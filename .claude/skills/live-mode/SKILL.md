---
name: live-mode
description: Build in the main conversation instead of sending the work to a builder. Use when the user asks to build live in a project ("build this live", "let's build this one together", "live mode"). Changes only who builds. Not for changes to the toolkit itself.
---

# Live mode

You build, in this conversation, what a builder would have been sent.

- Lifts two limits: you may open `.claude/reference/` and the project's files, and you may write code.
- Build as a builder does: `.claude/agents/builder-sonnet.md`, every section but "Reply".
- Nothing else changes: the tiers, the interview, the brief, the run plan and its yes, the checks, the recording.
- The run plan says who does each step: you, live, or a sub-agent. The user may split it.
- Readers, lookups and every sub-agent a skill names are used as before. Only the builder's work moves to you.
- Never a font file. Copy it.
- Stays on until the user says "live mode off". Then say a new session is the better way back: this one has read a great deal.
