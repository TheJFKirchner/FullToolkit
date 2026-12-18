# Control panel: one local page that lists registered items and runs their buttons.
# Reads every register/<project>/<id>/item.json (or --register FOLDER) and each value-form state's JSON file;
# writes only runs.json and state.txt beside the entries, and kept finals with their kept.json (keep.py) into an item's versions folder.
# Run: pythonw control_panel.py [--register FOLDER] [--port N] [--no-browser]   (CONTROL_PANEL_PORT sets the default port)
# Opens in its own app window; stops by itself a few seconds after that window is closed.

import argparse
import hashlib
import json
import os
import shlex
import shutil
import signal
import subprocess
import re
import threading
import time
import urllib.request
import uuid
from concurrent.futures import ThreadPoolExecutor
import tempfile
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from check_register import check, state_value
from keep import built_time, keep, last_run

HERE = Path(__file__).resolve().parent
WORKSPACE = HERE.parent
REGISTER = WORKSPACE / "register"
RUNS = {}
SAVING = threading.Lock()   # one runs.json write at a time
LAST_BEAT = None            # when the page last said it is still open
BEAT_GAP = 6                # seconds without a heartbeat before the panel stops (the page sends one every 2)
FIRST_BEAT_WAIT = 120       # seconds to wait for the very first heartbeat
# On Windows, no program the panel starts may open a console window.
NO_WINDOW = {"creationflags": subprocess.CREATE_NO_WINDOW} if os.name == "nt" else {}

FIX_LINE = "The fix belongs in Claude Code: open it there and ask for the fix."
CHANGED_LINE = "The recipe changed since it was registered. Register it again before running."
BROKEN_LINE = "This entry needs registering again before its buttons can run: the register check found problems."

# What a Claude Code session started from the panel may do.
ALLOWED_TOOLS = [
    "Read", "Glob", "Grep", "Edit", "Write", "Skill", "TodoWrite", "Agent",
    "Bash(python *)", "Bash(py *)", "Bash(node *)", "Bash(npm *)", "Bash(npx *)",
    "Bash(git hash-object *)",
]
CODE_FILES = ["py", "js", "jsx", "mjs", "cjs", "ts", "tsx", "css", "html", "sql",
              "md", "yaml", "yml", "toml", "cmd", "bat", "ps1", "sh", "command"]
DENIED_TOOLS = ["WebFetch", "WebSearch", "NotebookEdit"]
DENIED_TOOLS += ["Edit(//**/*.%s)" % ending for ending in CODE_FILES]
DENIED_TOOLS += ["Edit(//**/.claude/**)"]
SESSION_RULES = (
    "You were started from the control panel to rerun registered work. "
    "Run only what was asked: the recipe's steps and its commentary words. "
    "Never create or change a script, section, slide, tool or page file. "
    "If a step fails, report what failed and leave it: " + FIX_LINE + " "
    "If asked to build or change something, decline with that same line. "
    "A question for the person is asked plainly in your reply, all in one message; "
    "then stop and wait for their answer."
)


def fingerprint(path):
    # The same value as `git hash-object --no-filters <file>`.
    data = Path(path).read_bytes()
    return hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest()


def code_version():
    # Changes whenever a panel file changes, so a page newer than this server can say so.
    text = b"".join((HERE / name).read_bytes() for name in ["control_panel.py", "index.html", "check_register.py", "keep.py"])
    return hashlib.sha1(text).hexdigest()[:12]


VERSION = code_version()


def quiet_run(args, **options):
    # Runs a short command with no window and returns what it printed.
    return subprocess.run(args, capture_output=True, text=True, stdin=subprocess.DEVNULL, **NO_WINDOW, **options)


def changed_recipes(item):
    changed = []
    for recipe in item.get("recipes", []):
        if not os.path.isfile(recipe["file"]) or fingerprint(recipe["file"]) != recipe["fingerprint"]:
            changed.append(recipe["file"])
    return changed


def load_items():
    # Every entry in the register. One that fails the check keeps its problem lines and runs nothing.
    if not REGISTER.is_dir():
        return None
    items = []
    for path in sorted(REGISTER.glob("*/*/item.json")):
        entry, problems = check(path)
        if problems:
            entry = dict(entry or {}, id=path.parent.name, project=path.parent.parent.name, problems=problems)
            entry.setdefault("name", path.parent.name)
            entry.setdefault("type", "item")
        items.append(entry)
    return items


def entry_folder(item):
    return REGISTER / item["project"] / item["id"]


def read_runs(item):
    path = entry_folder(item) / "runs.json"
    return json.loads(path.read_text(encoding="utf-8")) if path.is_file() else []


def find_item(item_id):
    for item in load_items() or []:
        if item["id"] == item_id:
            return item
    return None


def fill(text, values):
    for name, value in values.items():
        text = text.replace("{" + name + "}", value)
    return text


class Run:
    def __init__(self, item, title, ai, steps=(), values=None, record=True):
        self.id = uuid.uuid4().hex[:10]
        self.item = item
        self.title = title
        self.ai = ai
        self.steps = [step["does"] for step in steps]
        self.values = values or {}
        self.record = record   # False for "Register again", which is not one of the item's buttons
        self.started = time.time()
        self.events = []
        self.state = "running"
        self.process = None
        self.stopped = False
        self.session = None
        RUNS[self.id] = self

    def add(self, kind, **fields):
        fields["kind"] = kind
        fields["at"] = time.time()
        self.events.append(fields)


def start_process(args, folder, stdin=subprocess.DEVNULL):
    env = dict(os.environ, PYTHONUNBUFFERED="1", PYTHONIOENCODING="utf-8")
    # A process group of its own on the Mac, so Stop can end the whole tree.
    extra = NO_WINDOW if os.name == "nt" else {"start_new_session": True}
    return subprocess.Popen(args, cwd=folder, stdin=stdin, stdout=subprocess.PIPE,
                            stderr=subprocess.STDOUT, text=True, encoding="utf-8",
                            errors="replace", env=env, **extra)


def read_state(item):
    # Runs the entry's state command and keeps its first printed line in state.txt.
    state = item["state"]
    env = dict(os.environ, PYTHONIOENCODING="utf-8")
    try:
        done = quiet_run(command_args(state["run"], {}), cwd=state["from"], encoding="utf-8",
                         errors="replace", env=env, timeout=20)
        lines = done.stdout.strip().splitlines()
        line = lines[0] if done.returncode == 0 and lines else "The state check failed."
    except (OSError, subprocess.TimeoutExpired):
        line = "The state check failed."
    (entry_folder(item) / "state.txt").write_text(line, encoding="utf-8")
    return line


def record_run(run, result):
    # Adds this run to the entry's runs.json (an AI run is updated after each turn), keeps the last 50.
    if not run.record:
        return
    record = {"run": run.id, "started": time.strftime("%Y-%m-%dT%H:%M:%S", time.localtime(run.started)),
              "button": run.title, "kind": "ai" if run.ai else "no-ai", "values": run.values,
              "result": result, "seconds": round(time.time() - run.started, 1)}
    with SAVING:
        runs = [old for old in read_runs(run.item) if old.get("run") != run.id] + [record]
        (entry_folder(run.item) / "runs.json").write_text(json.dumps(runs[-50:], indent=2), encoding="utf-8")
    if "run" in run.item["state"]:
        read_state(run.item)


def stop_run(run):
    run.stopped = True
    if run.process and run.process.poll() is None:
        if os.name == "nt":
            quiet_run(["taskkill", "/T", "/F", "/PID", str(run.process.pid)])
        else:
            os.killpg(run.process.pid, signal.SIGTERM)


# ---- No-AI buttons: run each step's command in turn ----

def command_args(run_line, values):
    # Each form value stays inside one argument; nothing goes through a shell.
    args = [fill(word, values) for word in shlex.split(run_line)]
    args[0] = shutil.which(args[0]) or args[0]
    return args


def run_steps(run, steps, values):
    result = "finished"
    for number, step in enumerate(steps, 1):
        run.add("step", number=number, does=step["does"], run=step["run"],
                keeps_running=bool(step.get("keeps_running")))
        try:
            run.process = start_process(command_args(step["run"], values), step.get("from") or run.item["folder"])
            for line in run.process.stdout:
                run.add("out", text=line.rstrip("\r\n"))
            code = run.process.wait()
        except OSError as error:
            run.add("out", text=str(error))
            code = 1
        if run.stopped:
            run.add("stopped")
            result = "stopped"
            break
        if code != 0:
            run.add("failed", number=number, does=step["does"], fix=FIX_LINE)
            result = "failed"
            break
    if result == "finished":
        run.add("finished", count=len(steps))
    record_run(run, "done" if result == "finished" else result)
    run.state = result


# ---- AI buttons: a headless Claude Code session, one process per turn ----

def claude_problem():
    claude = shutil.which("claude")
    if not claude:
        return "The claude command is not installed on this computer, so this button cannot run. Install Claude Code, then try again."
    status = quiet_run([claude, "auth", "status"])
    try:
        signed_in = json.loads(status.stdout).get("loggedIn", True)
    except ValueError:
        signed_in = True
    if not signed_in:
        return "Claude Code is not signed in. Open a terminal, run claude and sign in, then try again."
    return None


def claude_args(run, first_turn):
    args = [shutil.which("claude"), "-p", "--output-format", "stream-json", "--verbose",
            "--permission-mode", "dontAsk",
            "--allowedTools", " ".join(ALLOWED_TOOLS),
            "--disallowedTools", " ".join(DENIED_TOOLS),
            "--append-system-prompt", SESSION_RULES]
    folders = [run.item["folder"], run.item["results"]]
    folders += [str(Path(recipe["file"]).parent) for recipe in run.item.get("recipes", [])]
    for folder in dict.fromkeys(folders):
        args += ["--add-dir", folder]
    if first_turn:
        args += ["--session-id", run.session]
    else:
        args += ["--resume", run.session]
    return args


def describe_tool(part):
    data = part.get("input", {})
    if part["name"] == "Agent":
        return "Starts a sub-agent (%s): %s" % (data.get("subagent_type", "general"), data.get("description", ""))
    if part["name"] == "Skill" and data.get("skill"):
        return "Uses the skill: " + data["skill"]
    if part["name"] == "Bash":
        return "Runs: " + data.get("command", "")
    if "file_path" in data:
        return part["name"] + ": " + data["file_path"]
    return "Uses " + part["name"]


def claude_turn(run, message, first_turn):
    run.state = "running"
    failed = False
    try:
        run.process = start_process(claude_args(run, first_turn), str(WORKSPACE), stdin=subprocess.PIPE)
        # The message goes in on stdin, so it never passes through a command line.
        run.process.stdin.write(message)
        run.process.stdin.close()
        for line in run.process.stdout:
            try:
                event = json.loads(line)
            except ValueError:
                if line.strip():
                    run.add("note", text=line.rstrip())
                continue
            if event.get("type") == "assistant":
                # A sub-agent's own messages are shown small, as notes.
                by_sub_agent = bool(event.get("parent_tool_use_id"))
                for part in event["message"]["content"]:
                    if part["type"] == "text":
                        run.add("note" if by_sub_agent else "claude", text=part["text"])
                    if part["type"] == "tool_use":
                        run.add("tool", text=("Sub-agent: " if by_sub_agent else "") + describe_tool(part))
            if event.get("type") == "result":
                for denied in event.get("permission_denials", []):
                    run.add("tool", text="Not allowed from the panel: " + denied.get("tool_name", ""))
                if event.get("is_error"):
                    failed = True
                    run.add("error", text=str(event.get("result") or "Claude Code stopped with an error."))
        failed = run.process.wait() != 0 or failed
    except OSError as error:
        failed = True
        run.add("error", text=str(error))
    record_run(run, "stopped" if run.stopped else "failed" if failed else "done")
    run.state = "stopped" if run.stopped else "waiting"
    if run.stopped:
        run.add("stopped")


def start_ai(item, title, ask, values=None, record=True):
    run = Run(item, title, ai=True, values=values, record=record)
    problem = claude_problem()
    if problem:
        run.add("error", text=problem)
        record_run(run, "failed")
        run.state = "failed"
        return run
    run.session = str(uuid.uuid4())
    run.add("you", text=ask)
    threading.Thread(target=claude_turn, args=(run, ask, True), daemon=True).start()
    return run


# ---- Everything listening on a port on this computer ----

STOPPABLE = {}   # pid -> row, from the last scan: only these may be stopped


def all_processes():
    # pid -> name, parent pid and command line.
    processes = {}
    if os.name == "nt":
        command = "Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,CommandLine | ConvertTo-Json -Compress"
        out = quiet_run(["powershell", "-NoProfile", "-Command", command]).stdout
        for p in json.loads(out):
            processes[p["ProcessId"]] = {"name": p["Name"] or "", "parent": p["ParentProcessId"], "command": p["CommandLine"] or ""}
    else:
        out = quiet_run(["ps", "-A", "-o", "pid=,ppid=,comm=,command="]).stdout
        for line in out.splitlines():
            pid, parent, name, command = (line.split(None, 3) + ["", ""])[:4]
            processes[int(pid)] = {"name": os.path.basename(name), "parent": int(parent), "command": command}
    return processes


def listening():
    # (port, pid, address) for every listening TCP port.
    found = set()
    if os.name == "nt":
        out = quiet_run(["netstat", "-ano"]).stdout
        for line in out.splitlines():
            parts = line.split()
            if len(parts) == 5 and parts[0] == "TCP" and parts[3] == "LISTENING":
                found.add((int(parts[1].rsplit(":", 1)[1]), int(parts[4]), parts[1]))
    else:
        out = quiet_run(["lsof", "-nP", "-iTCP", "-sTCP:LISTEN", "-F", "pn"]).stdout
        pid = 0
        for line in out.splitlines():
            if line.startswith("p"):
                pid = int(line[1:])
            if line.startswith("n"):
                found.add((int(line.rsplit(":", 1)[1]), pid, line[1:]))
    return found


def page_title(url):
    try:
        with urllib.request.urlopen(url, timeout=1) as answer:
            text = answer.read(65536).decode("utf-8", "replace")
    except Exception:
        return ""
    match = re.search(r"<title[^>]*>(.*?)</title>", text, re.S | re.I)
    return match.group(1).strip() if match else ""


def panel_run_for(pid, processes):
    # The panel run whose process is this one or one of its parents.
    for _ in range(30):
        for run in RUNS.values():
            if run.process and run.process.pid == pid and run.process.poll() is None:
                return run
        pid = processes.get(pid, {}).get("parent")
        if not pid:
            return None
    return None


def item_for(command, items):
    # The registered item whose folder the command line names (the longest match).
    command = command.lower().replace("\\", "/")
    best = None
    for item in items:
        if item["folder"].lower().replace("\\", "/") in command:
            if best is None or len(item["folder"]) > len(best["folder"]):
                best = item
    return best


def ports_view():
    processes = all_processes()
    items = [item for item in load_items() or [] if not item.get("problems")]
    rows = {}
    for port, pid, address in sorted(listening()):
        if (port, pid) in rows:
            continue
        process = processes.get(pid, {"name": "", "command": ""})
        host = "localhost" if address.startswith("[::1]") else "127.0.0.1"
        row = {"port": port, "pid": pid, "name": process["name"], "command": process["command"],
               "url": "http://%s:%d/" % (host, port), "title": "", "item": None, "item_name": None,
               "run": None, "stoppable": False}
        run = panel_run_for(pid, processes)
        item = run.item if run else item_for(process["command"], items)
        if item:
            row["item"], row["item_name"] = item["id"], item["name"]
        if pid == os.getpid():
            row["group"], row["title"] = "panel", "This control panel"
        elif run:
            row["group"], row["run"], row["stoppable"] = "panel", run.id, True
        elif item or process["name"].lower().startswith(("python", "node", "py.exe")):
            row["group"], row["stoppable"] = "yours", True
        else:
            row["group"] = "other"
        rows[(port, pid)] = row
    rows = list(rows.values())
    # Ask each of the user's own ports for its page title, a few at a time.
    probe = [row for row in rows if row["group"] != "other" and not row["title"]]
    with ThreadPoolExecutor(8) as pool:
        for row, title in zip(probe, pool.map(lambda r: page_title(r["url"]), probe)):
            row["title"] = title
    STOPPABLE.clear()
    STOPPABLE.update({row["pid"]: row for row in rows if row["stoppable"]})
    return {"rows": rows, "scanned": time.strftime("%H:%M:%S")}, 200


def stop_port(body):
    row = STOPPABLE.get(int(body.get("pid", 0)))
    if row is None:
        return {"error": "The panel only stops a process it listed as yours or as started from the panel. Refresh and try again."}, 403
    if row["run"] and row["run"] in RUNS:
        stop_run(RUNS[row["run"]])
    elif os.name == "nt":
        quiet_run(["taskkill", "/T", "/F", "/PID", str(row["pid"])])
    else:
        os.kill(row["pid"], signal.SIGTERM)
    del STOPPABLE[row["pid"]]
    return {"ok": True}, 200


# ---- What the page can ask for ----

def is_open_button(button):
    # A button that serves something to look at: a no-AI one with a step that keeps running.
    return button["kind"] == "no-ai" and any(step.get("keeps_running") for step in button.get("steps", []))


def results_changed(item):
    # The newest modification time of the files directly inside the results folder.
    folder = Path(item.get("results", ""))
    if not item.get("results") or not folder.is_dir():
        return None
    return max((path.stat().st_mtime for path in folder.iterdir() if path.is_file()), default=None)


def kept_finals(item, last):
    # One block per hands_out file, in the entry's order: the file as it is now, and its kept copies, newest first.
    # A kept copy of <stem><ext> in version <name> is <versions>/<name>/<stem>-<name><ext>; its record is in that kept.json.
    folder = Path(item["versions"])
    versions = [path for path in folder.iterdir() if path.is_dir()] if folder.is_dir() else []
    blocks = []
    for file in item.get("hands_out", []):
        built = built_time(file)
        block = {"file": Path(file).name, "stem": Path(file).stem, "built": built,
                 "before_last_run": bool(built and last and built < last["started"]), "kept": []}
        for version in versions:
            kept = version / (Path(file).stem + "-" + version.name + Path(file).suffix)
            if kept.is_file():
                record_file = version / "kept.json"
                records = json.loads(record_file.read_text(encoding="utf-8")) if record_file.is_file() else {}
                # Copying sets the kept copy's modified time to when it was kept, so it orders old versions too.
                block["kept"].append({"name": version.name, "path": str(kept), "record": records.get(kept.name),
                                      "order": kept.stat().st_mtime})
        block["kept"].sort(key=lambda one: one["order"], reverse=True)
        blocks.append(block)
    return blocks


def register_view():
    items = load_items()
    if items is None:
        return {"found": False, "path": str(REGISTER), "items": []}
    for item in items:
        if item.get("problems"):
            item["changed"] = []
            continue
        item["changed"] = changed_recipes(item)
        item["last_run"] = last_run(item, entry_folder(item))
        item["results_changed"] = results_changed(item)
        # A value form is read from its file each time (the check above found it readable);
        # a command form shows the line its last check kept.
        state = item["state"]
        state_file = entry_folder(item) / "state.txt"
        # keep_name: the name "Keep as final" suggests, the current period.
        if "file" in state:
            item["state_line"] = "%s: %s" % (state["does"], state_value(state))
            item["keep_name"] = str(state_value(state))
        elif state_file.is_file():
            item["state_line"] = state_file.read_text(encoding="utf-8")
            item["keep_name"] = item["state_line"]
        if "versions" in item:
            item["finals"] = kept_finals(item, item["last_run"])
    return {"found": True, "path": str(REGISTER), "items": items}


def start_run(body):
    item = find_item(body.get("item"))
    if item is None:
        return {"error": "That item is not in the register."}, 404
    if item.get("problems"):
        return {"error": BROKEN_LINE}, 409
    if body.get("register_again"):
        ask = "Register this again: %s, type %s." % (item["folder"], item["type"])
        return {"run": start_ai(item, "Register again", ask, record=False).id}, 200
    button = item["buttons"][int(body.get("button"))]
    # A changed recipe stops every button except those that only serve a page to look at.
    if changed_recipes(item) and not is_open_button(button):
        return {"error": CHANGED_LINE}, 409
    values = {str(name): str(value) for name, value in body.get("values", {}).items()}
    if button["kind"] == "ai":
        return {"run": start_ai(item, button["label"], fill(button["ask"], values), values).id}, 200
    run = Run(item, button["label"], ai=False, steps=button["steps"], values=values)
    threading.Thread(target=run_steps, args=(run, button["steps"], values), daemon=True).start()
    return {"run": run.id}, 200


def state_now(body):
    item = find_item(body.get("item"))
    if item is None or item.get("problems") or "run" not in item["state"]:
        return {"error": "That item has no state command the panel can run."}, 409
    return {"line": read_state(item)}, 200


def reply(body):
    run = RUNS.get(body.get("run"))
    if run is None or run.state != "waiting":
        return {"error": "This session is not waiting for a reply."}, 409
    run.add("you", text=body["text"])
    run.state = "running"
    threading.Thread(target=claude_turn, args=(run, body["text"], False), daemon=True).start()
    return {"ok": True}, 200


def stop(body):
    run = RUNS.get(body.get("run"))
    if run is None:
        return {"error": "No such run."}, 404
    stop_run(run)
    if run.state == "waiting":
        run.add("stopped")
        run.state = "stopped"
    return {"ok": True}, 200


def open_thing(body):
    item = find_item(body.get("item"))
    if item is None:
        return {"error": "That item is not in the register."}, 404
    if item.get("problems"):
        return {"error": BROKEN_LINE}, 409
    if body["what"] == "folder":
        target = item["folder"]
    elif body["what"] == "results":
        target = item["results"]
    elif body["what"] == "version":
        # Only a kept file inside this item's own versions folder.
        target = body["file"]
        if not Path(target).resolve().is_relative_to(Path(item["versions"]).resolve()):
            return {"error": "The panel only opens kept finals inside the item's versions folder."}, 403
    else:
        target = item["links"][int(body["index"])]["open"]
    try:
        if os.name == "nt":
            os.startfile(target)
        else:
            quiet_run(["open", target], check=True)
    except (OSError, subprocess.CalledProcessError):
        return {"error": "Could not open " + target}, 404
    return {"ok": True, "opened": target}, 200


def keep_final(body):
    # "Keep as final": copies the ticked hands_out files under the typed name, with a note (no AI).
    item = find_item(body.get("item"))
    if item is None:
        return {"error": "That item is not in the register."}, 404
    if item.get("problems"):
        return {"error": BROKEN_LINE}, 409
    files = [str(file) for file in body.get("files", [])]
    if not files:
        return {"code": 1, "lines": ["Tick at least one file to keep."]}, 200
    code, lines = keep(item, entry_folder(item), str(body.get("name", "")), bool(body.get("replace")),
                       files, str(body.get("note", "")))
    return {"code": code, "lines": lines}, 200


def run_view(run_id, since):
    run = RUNS.get(run_id)
    if run is None:
        return {"error": "No such run."}, 404
    return {"title": run.title, "name": run.item["name"], "ai": run.ai, "item": run.item["id"], "state": run.state,
            "steps": run.steps, "events": run.events[since:], "next": len(run.events), "now": time.time()}, 200


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def send(self, data, status=200, kind="application/json"):
        body = data if isinstance(data, bytes) else json.dumps(data).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def from_this_computer(self):
        # Refuses pages from other sites that try to reach the panel.
        host = self.headers.get("Host", "").split(":")[0]
        return host in ("127.0.0.1", "localhost")

    def do_GET(self):
        global LAST_BEAT
        if not self.from_this_computer():
            return self.send({"error": "Refused."}, 403)
        path, _, query = self.path.partition("?")
        if path == "/":
            # The page carries the version of the files on disk now; /api/hello says which ones this server started with.
            page = (HERE / "index.html").read_bytes().replace(b"__PAGE_VERSION__", code_version().encode())
            self.send(page, kind="text/html; charset=utf-8")
        elif path == "/icon.ico":
            self.send((HERE / "icon.ico").read_bytes(), kind="image/x-icon")
        elif path == "/api/hello":
            self.send({"app": "control-panel", "version": VERSION})
        elif path == "/api/heartbeat":
            LAST_BEAT = time.time()
            self.send({"ok": True})
        elif path == "/api/register":
            self.send(register_view())
        elif path == "/api/ports":
            data, status = ports_view()
            self.send(data, status)
        elif path.startswith("/api/run/"):
            since = int(query.split("since=")[1]) if "since=" in query else 0
            data, status = run_view(path.split("/")[-1], since)
            self.send(data, status)
        else:
            self.send({"error": "Not found."}, 404)

    def do_POST(self):
        if not self.from_this_computer() or self.headers.get("Content-Type") != "application/json":
            return self.send({"error": "Refused."}, 403)
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        routes = {"/api/run": start_run, "/api/reply": reply, "/api/stop": stop, "/api/open": open_thing,
                  "/api/ports/stop": stop_port, "/api/state": state_now, "/api/keep": keep_final}
        if self.path not in routes:
            return self.send({"error": "Not found."}, 404)
        data, status = routes[self.path](body)
        self.send(data, status)


# ---- Its own window, and stopping when that window closes ----

def panel_answers(port):
    try:
        with urllib.request.urlopen("http://127.0.0.1:%d/api/hello" % port, timeout=1) as answer:
            return json.loads(answer.read()).get("app") == "control-panel"
    except Exception:
        return False


def find_browser():
    # Edge or Chrome, for a window of the panel's own; None if neither is installed.
    if os.name == "nt":
        places = [os.environ.get(name, "") for name in ["ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"]]
        paths = [os.path.join(place, "Microsoft/Edge/Application/msedge.exe") for place in places]
        paths += [os.path.join(place, "Google/Chrome/Application/chrome.exe") for place in places]
    else:
        paths = ["/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
                 "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]
    for path in paths:
        if os.path.isfile(path):
            return path
    return None


def open_window(address):
    browser = find_browser()
    if browser is None:
        webbrowser.open(address)
        return
    # A browser profile of its own, so the window is separate from the person's browser and keeps its timers running.
    profile = os.path.join(tempfile.gettempdir(), "control-panel-window")
    subprocess.Popen([browser, "--app=" + address, "--user-data-dir=" + profile, "--no-first-run",
                      "--no-default-browser-check", "--disable-background-timer-throttling",
                      "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"],
                     stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, **NO_WINDOW)


def stop_when_closed(server):
    # The page sends a heartbeat every 2 seconds; when they stop, the window was closed.
    global LAST_BEAT
    started = last_look = time.time()
    while True:
        time.sleep(1)
        now = time.time()
        if now - last_look > 5 and LAST_BEAT:
            LAST_BEAT = now   # the computer was asleep: give the page time to wake up
        last_look = now
        if LAST_BEAT is None and now - started > FIRST_BEAT_WAIT:
            break
        if LAST_BEAT is not None and now - LAST_BEAT > BEAT_GAP:
            break
    server.shutdown()


class Server(ThreadingHTTPServer):
    # On Windows, address reuse would let two panels share one port.
    allow_reuse_address = False
    daemon_threads = True


def main():
    global REGISTER
    parser = argparse.ArgumentParser(description="The control panel.")
    parser.add_argument("--register", help="a register folder other than the workspace's register/")
    parser.add_argument("--port", type=int, default=int(os.environ.get("CONTROL_PANEL_PORT", 8765)))
    parser.add_argument("--no-browser", action="store_true")
    options = parser.parse_args()
    if options.register:
        REGISTER = Path(options.register).resolve()

    port = options.port
    # A panel already running on this port: open its window and start nothing new.
    if panel_answers(port):
        if not options.no_browser:
            open_window("http://127.0.0.1:%d/" % port)
        return
    while True:
        try:
            server = Server(("127.0.0.1", port), Handler)
            break
        except OSError:
            port += 1

    address = "http://127.0.0.1:%d/" % port
    print("Control panel running at " + address, flush=True)
    if not options.no_browser:
        open_window(address)
    threading.Thread(target=stop_when_closed, args=(server,), daemon=True).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    # Stop what the panel itself started (served pages, Claude sessions), nothing else.
    for run in RUNS.values():
        stop_run(run)


if __name__ == "__main__":
    main()
