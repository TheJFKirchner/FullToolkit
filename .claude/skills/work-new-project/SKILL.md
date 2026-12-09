---
name: work-new-project
description: Use when the user starts a new project ("new project", "start a project on ...", "set up a project for ..."). Starts the data profile and the wiki search, then runs the work-grill interview for a new project. Work in an existing project is work-grill.
---

# Work: new project

Your next message is ONE message holding these calls, nothing else first:

1. Skill `work-grill`.
2. Read `.claude/skills/work-grill/references/project-plan.md`.
3. Agent `builder-haiku`: "Profile every file in `<project>/inputs/`. Follow `<workspace root>/.claude/skills/work-build/references/builder-analysis.md`, 'A profile'. Run inline, save nothing."
   - No data handed over yet: leave this call out.
4. Agent `brain-context-analyst`: the ask, the workspace root, the project folder.
   - The ask: a few sentences. What the user is working on, what they want to find out, the data and client. Ends with `Metrics:` and each measure the work will use.
   - Do not load `brain-cite` for this.

Then the interview. Read nothing else until something calls for it.
