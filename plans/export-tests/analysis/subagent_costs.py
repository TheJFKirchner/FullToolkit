# Totals the cost of each sub-agent an orchestrator launched, from the session records.
# Reads the orchestrator's .jsonl and the other agent records beside it; prints a markdown table.
# Run: python subagent_costs.py <orchestrator agent .jsonl>
import json, sys, glob, os
RATES = {"opus": 5e-6, "sonnet": 3e-6, "haiku": 1e-6}
def span(path):
    ts = [json.loads(l).get("timestamp") for l in open(path, encoding="utf-8")]
    ts = [t for t in ts if t]
    return min(ts), max(ts)
def usage(path):
    seen, model, tools = {}, "", 0
    for l in open(path, encoding="utf-8"):
        o = json.loads(l); m = o.get("message") or {}
        if o.get("type") == "assistant" and m.get("usage"):
            seen[m["id"]] = m["usage"]; model = m.get("model") or model
            tools += sum(1 for c in m.get("content") or [] if isinstance(c, dict) and c.get("type") == "tool_use")
    g = lambda k: sum(u.get(k, 0) for u in seen.values())
    i, o_, r, w = g("input_tokens"), g("output_tokens"), g("cache_read_input_tokens"), g("cache_creation_input_tokens")
    rate = next((v for k, v in RATES.items() if k in model), 5e-6)
    return model, len(seen), tools, i, o_, r, w, (i + 0.1 * r + 1.25 * w + 5 * o_) * rate
orch = sys.argv[1]; a, b = span(orch)
print("| Sub-agent | What for | Model | Calls | Tool uses | Re-read | Stored | Written | Cost |")
print("| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |")
tot = 0
rows = []
for meta in glob.glob(os.path.join(os.path.dirname(orch), "agent-*.meta.json")):
    p = meta.replace(".meta.json", ".jsonl")
    if os.path.abspath(p) == os.path.abspath(orch): continue
    s, e = span(p)
    if not (a <= s <= b): continue
    info = json.load(open(meta, encoding="utf-8"))
    if info.get("agentType") in ("general-purpose",): continue
    model, calls, tools, i, o_, r, w, cost = usage(p)
    rows.append((s, f"| {info.get('agentType')} | {info.get('description')} | {model} | {calls} | {tools} | {r:,} | {w + i:,} | {o_:,} | ${cost:.2f} |")); tot += cost
for _, r in sorted(rows): print(r)
print(f"| | **Total** | | | | | | | **${tot:.2f}** |")
m = usage(orch); print(f"\nOrchestrator: {m[0]}, {m[1]} calls, {m[2]} tool uses, re-read {m[5]:,}, stored {m[6]+m[3]:,}, written {m[4]:,}, cost ${m[7]:.2f}")
