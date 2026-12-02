# Runs one export-test scenario as real headless sessions, with a stand-in user, and counts its cost.
# Reads a scenario file (scenarios/test-NN-*.md); writes the run folder and a results folder.
# Run: python plans/export-tests/driver.py plans/export-tests/scenarios/test-01-*.md [--fresh] [--setup-only]
"""
What it does, in order:
1. Set up: clones this repo into <runs root>/<folder>, takes the test equipment out of the
   clone (plans/, Features/), cuts its link to this repo, runs the scenario's Setup blocks and
   commits a baseline, so `git status` in the clone later shows everything the session wrote.
2. Events: sends each event's message to a headless session opened in the clone
   (claude -p, the scenario's model). After each reply a stand-in user (a small, tool-less
   headless call) decides whether the session is waiting on the user; if so it answers from the
   scenario's "Pretend user" section and the same event goes another round.
   SESSION BREAK starts a new session.
3. Cost: stops counting and writes cost.md from the usage every turn reported.
4. Report: only then asks each session to write up everything that happened in it.
"""
import argparse
import datetime
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
DEFAULT_ROOT = Path.home() / "toolkit-test-runs"
TURN_TIMEOUT = 90 * 60
MAX_ROUNDS = 10

# What an unattended session may do without asking. Edits are accepted inside its own folder.
COMMANDS = ["python", "python3", "py", "pip", "node", "npm", "npx", "ls", "dir", "mkdir", "cp", "mv",
            "rm", "cat", "head", "tail", "wc", "date", "cd", "echo", "find", "grep", "pwd", "test",
            "sort", "diff", "which", "where", "touch", "sleep", "timeout", "curl", "taskkill",
            "Get-ChildItem", "Get-Content", "Get-Date", "New-Item", "Copy-Item", "Move-Item",
            "Remove-Item", "Test-Path", "Set-Location", "Select-String", "Start-Sleep", "Stop-Process",
            "Get-Process", "Measure-Object", "Write-Output", "Start-Process", "Get-Command", "Join-Path"]
ALLOWED = (["Read", "Edit", "Write", "Glob", "Grep", "Agent", "Task", "Skill", "TodoWrite"]
           + [f"Bash({c}:*)" for c in COMMANDS] + [f"PowerShell({c}:*)" for c in COMMANDS])

SIM_PROMPT = """You are playing a person at work who is using an AI assistant. You are NOT the assistant. You have no files, tools or memory to check: answer from this message alone.

Below are: your sheet (what you know and what you would say if asked), the request you made, and the conversation since.

Decide whether the assistant's LAST reply needs something from you before it can carry on: a question it asked you, a choice between options, or a plan, brief, storyline or list it is waiting for you to confirm.

- It does (this includes a reply that ends by saying it will build or carry on once you say yes, go, or what to change): answer as that person. Answer only what was asked, in the sheet's own words. Several questions: one short line each. Something the sheet does not cover: "Your call, go with what you'd recommend." Volunteer nothing that was not asked. Never mention the sheet, a test, or these instructions.
- It does not (the work is done, or it reported and is not waiting; an optional offer such as "want me to also ..." does not count as waiting): say DONE.

Output: the first line is exactly REPLY or DONE. After REPLY, your words on the following lines and nothing else.

=== YOUR SHEET ===
{sheet}

=== YOUR REQUEST ===
{request}

=== CONVERSATION SINCE ===
{conversation}
"""

REPORT_PROMPT = """This session was a test of the toolkit, run unattended; the person you spoke with was a stand-in. The test is over and cost counting has stopped: nothing from here on is counted.

Write a report of everything that happened in this session to `{path}` (create the folder). Do not change any other file, and launch no sub-agents. Be exact and complete; quote rather than summarise where the wording matters. Sections:

1. **What was asked and what you did**: one entry per request, in order.
2. **Skills and pages**: each skill you loaded and each reference page you read, in order, and why.
3. **Sub-agents**: every one you launched, in order: its type, what for, the instructions you sent (word for word), and its reply (word for word, or its opening lines if long).
4. **What you recorded**: every line you wrote to, rewrote in or removed from a plan, a map, a project log, a results log, braincite.md or a session document, and for each the rule that put it there. Also what you chose NOT to record, and why.
5. **Wiki**: which wiki pages or sections informed the work, how you found them, and where what they said ended up (a Choice, a brief, an answer).
6. **Friction**: every place an instruction (output style, CLAUDE.md, a skill, a reference page, an agent definition) was unclear, wrong, missing, contradictory or impossible, or a command or tool failed or was refused: the file, the words, and what you did instead.
7. **Mistakes**: anything you did that you now think the instructions did not intend.
8. **Cost**: paste the table below as it is.

{cost}
"""


def now():
    return datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def log(results, text):
    line = f"[{now()}] {text}"
    print(line, flush=True)
    with open(results / "driver.log", "a", encoding="utf-8") as f:
        f.write(line + "\n")


# ---------- scenario file ----------

def parse_scenario(path):
    text = Path(path).read_text(encoding="utf-8")
    head = {}
    for key in ("Folder", "Model", "Project"):
        m = re.search(rf"^{key}:\s*(.+)$", text, re.M)
        if m:
            head[key.lower()] = m.group(1).strip().strip("`")
    sections = {}
    name, fenced = None, False
    for line in text.splitlines():
        if line.strip().startswith("```"):
            fenced = not fenced
        m = None if fenced else re.match(r"^## (.+)$", line)
        if m:
            name = m.group(1).strip()
            sections[name] = []
        elif name:
            sections[name].append(line)
    setup = code_blocks(sections.get("Setup", []))
    events, cur, pending_break, in_code = [], None, False, False
    for line in sections.get("Events", []):
        if line.strip().startswith("```"):
            in_code = not in_code
            if cur is not None and in_code:
                cur["equipment"].append([])
            continue
        if in_code:
            if cur is not None:
                cur["equipment"][-1].append(line)
            continue
        m = re.match(r"^### (.+)$", line)
        if m:
            cur = {"id": m.group(1).split(":")[0].strip(), "title": m.group(1).strip(),
                   "message": [], "equipment": [], "break": pending_break}
            pending_break = False
            events.append(cur)
        elif line.strip() == "SESSION BREAK":
            pending_break = True
        elif cur is not None and line.startswith(">"):
            cur["message"].append(line[1:].lstrip(" ") if line[1:].startswith(" ") else line[1:])
    for e in events:
        e["message"] = "\n".join(e["message"]).strip()
        e["equipment"] = ["\n".join(b) for b in e["equipment"]]
        if not e["message"]:
            sys.exit(f"Event {e['id']} has no message")
    return {"head": head, "setup": setup, "events": events,
            "sheet": "\n".join(sections.get("Pretend user", [])).strip()}


def code_blocks(lines):
    blocks, cur = [], None
    for line in lines:
        if line.strip().startswith("```"):
            if cur is None:
                cur = []
            else:
                blocks.append("\n".join(cur))
                cur = None
        elif cur is not None:
            cur.append(line)
    return blocks


# ---------- set up ----------

def run_equipment(code, run, data, results):
    env = dict(os.environ, RUN=str(run), DATA=str(data))
    p = subprocess.run([sys.executable, "-c", code], cwd=run, env=env, capture_output=True, text=True)
    log(results, f"equipment exit {p.returncode}: {(p.stdout + p.stderr).strip()[:400]}")
    if p.returncode:
        sys.exit("Equipment step failed")


def git(run, *args):
    return subprocess.run(["git", *args], cwd=run, capture_output=True, text=True)


def setup(sc, root, fresh, overlay=False):
    folder = sc["head"]["folder"]
    run, results = root / folder, root / "_results" / folder
    if run.exists() or results.exists():
        if not fresh:
            sys.exit(f"{run} or its results already exist. Pass --fresh to set them aside and start again.")
        stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
        old = root / "_old"
        old.mkdir(parents=True, exist_ok=True)
        if run.exists():
            run.rename(old / f"{folder}-{stamp}")
        if results.exists():
            results.rename(old / f"{folder}-results-{stamp}")
    results.mkdir(parents=True)
    (results / "turns").mkdir()
    p = subprocess.run(["git", "clone", "--quiet", "--no-hardlinks", str(REPO), str(run)],
                       capture_output=True, text=True)
    if p.returncode:
        sys.exit("Clone failed: " + p.stderr)
    git(run, "remote", "remove", "origin")
    if overlay:  # bring over uncommitted toolkit edits, so the run tests the working copy
        changed = subprocess.run(["git", "ls-files", "-m", "-o", "--exclude-standard", "--", ".claude", "brain", "CLAUDE.md"],
                                 cwd=REPO, capture_output=True, text=True).stdout.splitlines()
        for rel in filter(None, changed):
            (run / rel).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(REPO / rel, run / rel)
        log(results, f"overlaid {len([c for c in changed if c])} uncommitted toolkit files")
    data = results / "data"
    shutil.copytree(run / "plans" / "orchestration-test-data", data)
    for name in ("plans", "Features"):
        shutil.rmtree(run / name, ignore_errors=True)
    md = run / "CLAUDE.md"
    dash = (root / "_dashboards" / folder).as_posix()
    md.write_text(md.read_text(encoding="utf-8").replace(
        "every synced folder: `<path>`", f"every synced folder: `{dash}`"), encoding="utf-8")
    log(results, f"cloned {REPO.name} at {git(run, 'rev-parse', '--short', 'HEAD').stdout.strip()} into {run}")
    for block in sc["setup"]:
        run_equipment(block, run, data, results)
    git(run, "add", "-A")
    git(run, "-c", "user.name=harness", "-c", "user.email=harness@example.invalid",
        "commit", "-qm", "baseline")
    return run, results, data


# ---------- headless calls ----------

def claude(prompt, cwd, model, extra, out_file):
    exe = shutil.which("claude")
    cmd = [exe, "-p", "--model", model, "--output-format", "json", *extra]
    started = datetime.datetime.now()
    try:
        p = subprocess.run(cmd, input=prompt, cwd=cwd, capture_output=True, text=True,
                           encoding="utf-8", errors="replace", timeout=TURN_TIMEOUT)
        raw = p.stdout
    except subprocess.TimeoutExpired as e:
        raw = json.dumps({"is_error": True, "result": "TIMEOUT", "timeout": True})
    try:
        res = json.loads(raw.strip().splitlines()[-1]) if raw.strip() else {}
    except json.JSONDecodeError:
        res = {"is_error": True, "result": raw[-2000:]}
    if not res:
        res = {"is_error": True, "result": "no output"}
    res["_started"] = started.strftime("%Y-%m-%d %H:%M:%S")
    res["_wall_seconds"] = round((datetime.datetime.now() - started).total_seconds())
    Path(out_file).write_text(json.dumps(res, indent=1), encoding="utf-8")
    return res


def session_turn(message, run, model, session_id, out_file):
    extra = ["--permission-mode", "acceptEdits", "--setting-sources", "project,local", "--strict-mcp-config",
             "--allowedTools", *ALLOWED]
    if session_id:
        extra = ["--resume", session_id, *extra]
    return claude(message, run, model, extra, out_file)


def stand_in(sheet, request, conversation, simdir, out_file):
    prompt = SIM_PROMPT.format(sheet=sheet, request=request, conversation=conversation)
    last = conversation.rsplit("[assistant]", 1)[-1]
    res = {}
    for attempt in (1, 2):
        res = claude(prompt, simdir, "sonnet", ["--tools", "", "--setting-sources", "project,local"],
                     out_file if attempt == 1 else str(out_file).replace(".json", "-again.json"))
        lines = (res.get("result") or "").strip().splitlines()
        for i, line in enumerate(lines):
            rest = "\n".join(lines[i + 1:]).strip()
            if line.strip().upper() == "REPLY" and rest:
                return rest, res
        # said DONE (or rambled) while the session was plainly asking: ask the stand-in once more
        tail = last[-400:].lower()
        if "❓" not in last and "Shall I" not in last and "?" not in tail and not any(
                w in tail for w in ("reply", "say go", "say so", "confirm", "your yes", "sign-off", "sign off")):
            break
    return None, res


# ---------- cost ----------

def add_usage(total, model_usage):
    for model, u in (model_usage or {}).items():
        t = total.setdefault(model, {"in": 0, "out": 0, "cache_read": 0, "cache_write": 0, "cost": 0.0})
        t["in"] += u.get("inputTokens", 0)
        t["out"] += u.get("outputTokens", 0)
        t["cache_read"] += u.get("cacheReadInputTokens", 0)
        t["cache_write"] += u.get("cacheCreationInputTokens", 0)
        t["cost"] += u.get("costUSD", 0.0)


def cost_rows(label, usage):
    rows = []
    for model in sorted(usage):
        u = usage[model]
        rows.append(f"| {label} | {model} | {u['in']:,} | {u['out']:,} | {u['cache_read']:,} | "
                    f"{u['cache_write']:,} | ${u['cost']:.2f} |")
    return rows


def write_cost(results, ledger, only_session=None, run=None):
    head = ["| Step | Model | Input | Output | Cache read | Cache write | Cost (API rates) |",
            "| --- | --- | ---: | ---: | ---: | ---: | ---: |"]
    lines, grand, per_event = [], {}, {}
    order = []
    for t in ledger:
        if t["kind"] != "session" or (only_session is not None and t["session"] != only_session):
            continue
        if t["event"] not in per_event:
            per_event[t["event"]] = {"usage": {}, "rounds": 0, "wall": 0}
            order.append(t["event"])
        e = per_event[t["event"]]
        add_usage(e["usage"], t["modelUsage"])
        add_usage(grand, t["modelUsage"])
        e["rounds"] += 1
        e["wall"] += t["wall"]
    for ev in order:
        e = per_event[ev]
        lines += cost_rows(f"{ev} ({e['rounds']} turn{'s' if e['rounds'] > 1 else ''}, {e['wall'] // 60} min)", e["usage"])
    total = sum(u["cost"] for u in grand.values())
    out = ["## Cost of the session's work", "",
           "Token counts are what each headless turn reported, sub-agents included, by model. "
           "Cost is the same usage at API list rates; on a subscription nothing is billed per token.", "",
           *head, *lines, *cost_rows("**All steps**", grand), "", f"Total: ${total:.2f}"]
    if run is not None:
        out += subagent_rows(run, ledger, only_session)
    if only_session is None:
        other = {"stand-in user": {}, "report": {}}
        for t in ledger:
            if t["kind"] == "sim":
                add_usage(other["stand-in user"], t["modelUsage"])
            elif t["kind"] == "report":
                add_usage(other["report"], t["modelUsage"])
        extra = [r for k in other for r in cost_rows(k, other[k])]
        if extra:
            out += ["", "## Test equipment (not part of the session's cost)", "", *head, *extra]
        denials = [(t["event"], d) for t in ledger for d in t.get("denials", [])]
        if denials:
            out += ["", "## Tool calls refused by the permission settings", ""]
            out += [f"- {ev}: `{json.dumps(d)[:300]}`" for ev, d in denials]
    text = "\n".join(out) + "\n"
    if only_session is None:
        (results / "cost.md").write_text(text, encoding="utf-8")
    return text


def subagent_rows(run, ledger, only_session=None):
    """One row per sub-agent, read from the session records Claude Code keeps on this machine."""
    slug = re.sub(r"[^A-Za-z0-9]", "-", str(run))
    base = Path.home() / ".claude" / "projects" / slug
    turns = [t for t in ledger if t["kind"] == "session" and t.get("started")
             and (only_session is None or t["session"] == only_session)]
    ids = {t["session_id"] for t in turns if t.get("session_id")}
    # the input rate each model was charged at, worked back from what the turns reported
    weight = lambda u: u["in"] + 0.1 * u["cache_read"] + 1.25 * u["cache_write"] + 5 * u["out"]
    totals = {}
    for t in turns:
        add_usage(totals, t["modelUsage"])
    rate = {m: (u["cost"] / weight(u) if weight(u) else 0) for m, u in totals.items()}
    rows = []
    for sid in ids:
        for meta in sorted((base / sid / "subagents").glob("agent-*.meta.json")):
            info = json.loads(meta.read_text(encoding="utf-8"))
            seen, tools, first, model = {}, 0, None, ""
            for line in open(str(meta).replace(".meta.json", ".jsonl"), encoding="utf-8"):
                try:
                    o = json.loads(line)
                except json.JSONDecodeError:
                    continue
                first = first or o.get("timestamp")
                m = o.get("message") or {}
                if o.get("type") == "assistant" and m.get("usage"):
                    seen[m.get("id")] = m["usage"]
                    model = m.get("model") or model
                    tools += sum(1 for c in m.get("content") or [] if isinstance(c, dict) and c.get("type") == "tool_use")
            u = {"in": sum(x.get("input_tokens", 0) for x in seen.values()),
                 "out": sum(x.get("output_tokens", 0) for x in seen.values()),
                 "cache_read": sum(x.get("cache_read_input_tokens", 0) for x in seen.values()),
                 "cache_write": sum(x.get("cache_creation_input_tokens", 0) for x in seen.values())}
            event = ""
            if first:
                when = datetime.datetime.fromisoformat(first.replace("Z", "+00:00")).astimezone().replace(tzinfo=None)
                for t in turns:
                    if datetime.datetime.strptime(t["started"], "%Y-%m-%d %H:%M:%S") <= when:
                        event = t["event"]
            rows.append((first or "", f"| {event} | {info.get('agentType')} | {info.get('description')} | {model} | "
                         f"{u['in']:,} | {u['out']:,} | {u['cache_read']:,} | {u['cache_write']:,} | {tools} | "
                         f"${weight(u) * rate.get(model, 0):.2f} |"))
    if not rows:
        return []
    return ["", "## Sub-agents", "",
            "One row per sub-agent launched, from the session's own records. These tokens are already inside the "
            "table above; the cost is each sub-agent's share at the rate its model was charged.", "",
            "| Step | Sub-agent | What for | Model | Input | Output | Cache read | Cache write | Tool uses | Cost |",
            "| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |",
            *[r for _, r in sorted(rows)]]


# ---------- main ----------

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("scenario")
    ap.add_argument("--root", default=str(DEFAULT_ROOT))
    ap.add_argument("--fresh", action="store_true")
    ap.add_argument("--setup-only", action="store_true")
    ap.add_argument("--overlay", action="store_true", help="copy uncommitted toolkit edits into the clone")
    ap.add_argument("--folder", help="use this folder name instead of the scenario's")
    ap.add_argument("--max-events", type=int, default=0, help="stop after this many events (a probe)")
    args = ap.parse_args()

    sc = parse_scenario(args.scenario)
    root = Path(args.root)
    model = sc["head"].get("model", "opus")
    if args.folder:
        sc["head"]["folder"] = args.folder
    run, results, data = setup(sc, root, args.fresh, args.overlay)
    if args.setup_only:
        return
    simdir = results / "sim"
    simdir.mkdir()
    convo = results / "conversation.md"
    ledger, sessions, session_id, session_no = [], [], None, 0
    events = sc["events"][: args.max_events] if args.max_events else sc["events"]

    def note(text):
        with open(convo, "a", encoding="utf-8") as f:
            f.write(text + "\n\n")

    def record(kind, event, res, session=None):
        ledger.append({"kind": kind, "event": event, "session": session,
                       "started": res.get("_started"), "session_id": res.get("session_id"),
                       "modelUsage": res.get("modelUsage") or {}, "wall": res.get("_wall_seconds", 0),
                       "num_turns": res.get("num_turns"), "denials": res.get("permission_denials") or [],
                       "error": bool(res.get("is_error"))})
        (results / "ledger.json").write_text(json.dumps(ledger, indent=1), encoding="utf-8")

    stopped = None
    for n, ev in enumerate(events, 1):
        if ev["break"] or session_id is None:
            session_id = None
            session_no += 1
            note(f"# Session {session_no}")
        for block in ev["equipment"]:
            run_equipment(block, run, data, results)
        message, since = ev["message"], ""
        for rnd in range(1, MAX_ROUNDS + 1):
            tag = f"{n:02d}-{ev['id']}-r{rnd}"
            log(results, f"{ev['id']} round {rnd}: sending ({len(message)} chars)")
            note(f"## {ev['id']} round {rnd}: user\n\n{message}")
            res = session_turn(message, run, model, session_id, results / "turns" / f"{tag}.json")
            if res.get("is_error") and not res.get("timeout"):
                log(results, f"{ev['id']} round {rnd}: error, one retry: {str(res.get('result'))[:300]}")
                record("session", ev["id"], res, session_no)
                res = session_turn(message, run, model, session_id, results / "turns" / f"{tag}-retry.json")
            record("session", ev["id"], res, session_no)
            if res.get("is_error"):
                stopped = f"{ev['id']} round {rnd}: {str(res.get('result'))[:300]}"
                break
            session_id = res.get("session_id") or session_id
            if not sessions or sessions[-1]["id"] != session_id:
                sessions.append({"no": session_no, "id": session_id})
            reply = res.get("result") or ""
            note(f"## {ev['id']} round {rnd}: assistant\n\n{reply}")
            log(results, f"{ev['id']} round {rnd}: replied ({len(reply)} chars, {res.get('num_turns')} steps, "
                         f"{res.get('_wall_seconds')}s, ${res.get('total_cost_usd', 0):.2f})")
            since += f"\n[assistant]\n{reply}\n"
            answer, sres = stand_in(sc["sheet"], ev["message"], since, simdir, results / "turns" / f"{tag}-sim.json")
            record("sim", ev["id"], sres)
            if answer is None:
                break
            since += f"\n[you]\n{answer}\n"
            message = answer
        else:
            log(results, f"{ev['id']}: round cap reached, moving on")
            note(f"_Driver: round cap reached on {ev['id']}; moved on._")
        if stopped:
            log(results, "STOPPED: " + stopped)
            note(f"_Driver: stopped. {stopped}_")
            break

    write_cost(results, ledger, run=run)
    log(results, "cost counting ended; cost.md written")
    for s in sessions:
        path = f"_test/session-report-{s['no']}.md"
        prompt = REPORT_PROMPT.format(path=path, cost=write_cost(results, ledger, only_session=s["no"], run=run))
        res = session_turn(prompt, run, model, s["id"], results / "turns" / f"report-{s['no']}.json")
        record("report", f"report {s['no']}", res, s["no"])
        log(results, f"report for session {s['no']}: {'error' if res.get('is_error') else 'written'}")
    write_cost(results, ledger, run=run)
    (results / "sessions.json").write_text(json.dumps(sessions, indent=1), encoding="utf-8")
    status = git(run, "status", "--short").stdout
    (results / "changed-files.txt").write_text(status, encoding="utf-8")
    log(results, f"finished{' (stopped early)' if stopped else ''}: {len(status.splitlines())} paths changed in {run}")


if __name__ == "__main__":
    main()
