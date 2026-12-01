# Lists every call the main session made during a run's first request, with context size and cost.
# Reads a Claude Code session record (.jsonl); prints a markdown table.
# Run: python startup_ledger.py <session.jsonl> <stop at this UTC time, HH:MM:SS>
import json, sys, os
RATE = {"in": 5e-6, "read": 0.5e-6, "write": 6.25e-6, "out": 25e-6}  # Opus, per token, as charged in the run
path, upto = sys.argv[1], sys.argv[2]
rows, calls, order, results, prompts, attach = [], {}, [], {}, 0, []
for line in open(path, encoding="utf-8"):
    o = json.loads(line)
    m = o.get("message") or {}
    t = o.get("type")
    if (o.get("timestamp") or "")[11:19] > upto:
        break
    if t == "user":
        c = m.get("content")
        if isinstance(c, str) or (isinstance(c, list) and any(x.get("type") == "text" for x in c if isinstance(x, dict)) and not any(x.get("type") == "tool_result" for x in c if isinstance(x, dict))):
            txt = c if isinstance(c, str) else " ".join(x.get("text", "") for x in c if isinstance(x, dict))
            order.append(("user", len(txt), txt[:60].replace("\n", " ")))
        elif isinstance(c, list):
            for x in c:
                if isinstance(x, dict) and x.get("type") == "tool_result":
                    body = x.get("content")
                    n = len(body) if isinstance(body, str) else sum(len(y.get("text", "")) for y in body or [] if isinstance(y, dict))
                    results[x["tool_use_id"]] = n
    elif t == "attachment":
        a = o.get("attachment") or {}
        attach.append((a.get("type"), len(json.dumps(a))))
        order.append(("attachment", len(json.dumps(a)), a.get("type")))
    elif t == "assistant" and m.get("usage"):
        if m["id"] not in calls:
            calls[m["id"]] = {"ts": o["timestamp"][11:19], "did": [], "u": m["usage"]}
            order.append(("call", m["id"], None))
        calls[m["id"]]["u"] = m["usage"]
        for c in m.get("content") or []:
            if c.get("type") == "tool_use":
                i = c["input"]
                d = i.get("file_path") or i.get("skill") or i.get("description") or i.get("command") or ""
                d = str(d).replace("\\", "/").split("/test-01/")[-1][:70]
                calls[m["id"]]["did"].append((c["name"], d, c["id"], len(json.dumps(i))))
            elif c.get("type") == "text" and c["text"].strip():
                calls[m["id"]]["did"].append(("Reply to user", f"{len(c['text'])} characters", None, 0))
print("| # | Time | What the Opus session did | Sent out (chars) | Came back (chars) | Context it re-read (tokens) | New tokens stored | Tokens written | Cost of this call |")
print("| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |")
n = 0; tot = {"read": 0, "write": 0, "out": 0, "in": 0, "cost": 0}
for kind, a, b in order:
    if kind != "call":
        continue
    c = calls[a]; u = c["u"]; n += 1
    r, w, out, i = u.get("cache_read_input_tokens", 0), u.get("cache_creation_input_tokens", 0), u.get("output_tokens", 0), u.get("input_tokens", 0)
    cost = r * RATE["read"] + w * RATE["write"] + out * RATE["out"] + i * RATE["in"]
    for k, v in (("read", r), ("write", w), ("out", out), ("in", i), ("cost", cost)):
        tot[k] += v
    did = "<br>".join(f"{x[0]}: {x[1]}" for x in c["did"]) or "(thinking only)"
    sent = sum(x[3] for x in c["did"]); back = sum(results.get(x[2], 0) for x in c["did"] if x[2])
    print(f"| {n} | {c['ts']} | {did} | {sent:,} | {back:,} | {r:,} | {w + i:,} | {out:,} | ${cost:.3f} |")
print(f"| | | **Total** | | | {tot['read']:,} | {tot['write'] + tot['in']:,} | {tot['out']:,} | **${tot['cost']:.2f}** |")
print()
print("Reminders the app attached during these calls:", {k: (sum(1 for t, _ in attach if t == k), sum(s for t, s in attach if t == k)) for k in {t for t, _ in attach}})
