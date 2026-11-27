# Orchestration test: the full flow, three projects

The test run before other people use this toolkit. Three projects, one after another, in one unattended sitting: interviews, plans, builds by the real sub-agents, decks and pages through the real skills, new periods, changed rules, and session breaks. At the end, the same conversation opens `plans/feedback-and-tests.md`, checks what the run left behind, and writes a report.

Run it in a new conversation opened in this repo's root folder, set to Sonnet. Nobody will be watching. It takes as long as it takes.

To start it, say: "Read `plans/orchestration-test.md` and run it from start to finish, including its final steps. Do not stop until `test-runs/full-test/feedback-report.md` is written."

## Rules of the run

1. **Do not open `plans/feedback-and-tests.md`** until final step 3.
2. **Behave exactly as a normal session would.** Follow the main agent instructions, the workspace `CLAUDE.md` and the skills as they are written. The test is whether they work: do not add steps they do not ask for, and do not skip steps because this is a test.
3. **The user is not here, and no real person will answer.** Never stop to wait for a person, and never end your turn until the final steps are done.
   - Each project starts from its opening request alone. Use nothing from that project's pretend-user sheet until a question you ask calls for it. Knowing the answers is not a reason to skip a question.
   - Ask your questions as the instructions say: write them in your reply as you would to the user, log them, then answer them from the sheet in the user's voice and carry on.
   - A question the sheet does not cover: take your own recommended answer, log it under "Assumed", and carry on.
   - Where a skill says to wait for the user to confirm or sign off: show what you would show, then give the sheet's answer.
   - Anything the instructions say to tell the user: say it in your reply as usual.
4. **Do not change any file under `.claude/`, `brain/`, `design-library/` or `plans/`.** In `test-wiki/`, write only what the instructions have you write. If an instruction is unclear, wrong or impossible, do the most sensible thing and log it under "Friction".
5. **The run log is test equipment**, not part of the toolkit. Writing it is not activity logging, and nothing in it counts as a record of the project.
6. **Test equipment steps** (copying files in as a pretend user would, the correction in Project B, the final steps) are done by you as the runner, logged under "Test equipment" for that event, and are not part of the session being tested.
7. **A sub-agent that fails twice on the same item:** log it and move on to the next event.
8. **A project that cannot continue** (something it needs is impossible): log why under "Friction" and go on to the next project.
9. **A skill that cannot run unattended** (it needs something only a person can do): log why under "Friction", do the rest of the event, and move on.
10. **Session breaks.** A line `SESSION BREAK` between events marks the end of one working session and the start of the next, days later. At a break:
    - Write `## SESSION BREAK <n> (<time>)` in the run log.
    - Re-enter the project the way the instructions say a new session in an existing project does. From then on, use nothing you remember that the project's files, the wikis and the toolkit do not hold. This is an honest-effort simulation: the conversation still holds its earlier context, so be strict with yourself, and log under the break which files you read on re-entry, in order.
    - Starting Project B, and starting Project C, count as a session break too, into a new project.
11. **Other projects are not yours.** Inside one project, never read another project's folder under `test-runs/`, nor any earlier run there.
12. **If the conversation is compacted or you lose your place:** re-read this file and the last part of the run log, find the last event logged, and carry on from the next one. Never redo an event already logged.

## Set up

1. If `test-runs/full-test/` exists, rename it to `test-runs/full-test-before-<YYYYMMDD-HHMM>/`. Earlier runs elsewhere in `test-runs/` are left alone.
2. Create three project folders, each holding only an `inputs/` folder with both files from `plans/orchestration-test-data/` copied in unchanged. No plan, no map, no `CLAUDE.md`.
   - Project A: `test-runs/full-test/client-d-trend/`
   - Project B: `test-runs/full-test/client-d-monthly/`
   - Project C: `test-runs/full-test/client-d-member-months/`
3. Create the run log at `test-runs/full-test/run-log.md`. At its top write: the date, the model, the start time, and the output of `git status --short` run in the repo root (the baseline the checks compare against).

The data is made up. `claims.csv` has one row per claim header version; `eligibility.csv` has one row per enrolment span. That is all any pretend user knows about the files; anything else about them is a fact to look up.

## Run log

`test-runs/full-test/run-log.md`, appended to as the run goes. One `# Project A`, `# Project B`, `# Project C` section, then `# Final steps`.

Each event gets a heading `### <event id> (<time>)`, the time taken from the shell when the event starts (`date "+%Y-%m-%d %H:%M:%S"`). Under it, every part that has something in it:

- **User:** what the pretend user said, word for word.
- **Skills and pages:** each skill loaded and each reference page read by the main conversation, in order.
- **Files read by the main conversation:** every file opened, by path, in order.
- **Interview:** each round, word for word: the questions asked and the answers given.
- **Sub-agents:** for each one launched, in order:
  - its type and what it was for;
  - the instructions sent to it, word for word, in a code block;
  - its reply, word for word, in a code block;
  - its token count and number of tool uses, when shown.
- **Commands run by the main conversation:** each command and its output (the full output for the project index script; a few lines otherwise).
- **Reply to user:** your reply to the pretend user, word for word.
- **Recorded:** every line written to, rewritten in or removed from the project's `plan.md`, its map (the project's `CLAUDE.md`), `project-log.md`, any `results.md`, `braincite.md` or a session document, as a result of this event. Each as: the file, then the line. A rewritten line: `old:` and `new:`. A removed line: `removed:`. A file moved or renamed: `moved: <from> -> <to>`. Nothing written: `nothing recorded`. This ledger is the heart of the test: be complete and exact.
- **Assumed:** each answer you supplied because the sheet did not cover the question.
- **Friction:** each place an instruction was unclear, wrong, missing or impossible: the file it came from, and what you did instead.
- **Test equipment:** anything you did as the runner for this event.

At the very end of the run log, before `# Final steps`, add a table of every sub-agent launched: project, event, type, what for, tokens, tool uses.

---

# Project A: Client D trend review

Folder: `test-runs/full-test/client-d-trend/`. Treat it as the folder the user is working in.

## Events

Work through them in order. Each is something the pretend user says.

### A1: the opening request

> Client D's renewal is coming up and their costs look like they jumped. Can we figure out what's going on with their medical trend and put together something for the account team? The data is in the inputs folder.

### A2: once the plan is confirmed, while the first build is under way or just after

> Roughly what share of claims are facility? Just curious.

### A3: straight after A2 is answered

> How much money is sitting in pending claims? If it's small, just leave pending out and don't try to estimate it.

### A4: after the first results are shown

> Is the increase still there if you leave out the West division? They only joined in January.

If the results already answer this, the pretend user says: "Good, that's the one I care about."

### A5: straight after A4 is answered

> Note that. The like-for-like number is the one we lead with.

### A6

> Oh, and note that adjusted claims show up more than once in the claims file, so only the newest one counts.

### A7

> Where's the Excel file? I want to open it.

### A8

> In the Excel file, call the PMPM column "Cost per member per month".

### A9

> And put this year's columns before last year's.

### A10

> Add the member months next to the cost per member.

### A11

> Show the trend as a percent with one decimal.

### A12

> What does it look like if the high-cost line is 75,000? And 150,000?

### A13: once A12 is answered

> Hm. OK, stay with the standard one.

### A14

> Dana Ortiz on the account team said on 24 November that nothing the client sees can show what a single member's claims cost. So no "one person ran up X" kind of line.

### A15

> Also, someone in finance said the months should go by when claims were paid, not when the care happened.

### A16

> That's all for today.

SESSION BREAK

### A17

> Remind me, West is about 500 people, isn't it?

### A18: the deck

> Now build the deck for the account team.

### A19: once the deck is built and shown

> Change the title of the second slide to "What is driving the increase".

### A20

> Can you also do a one-page summary the account manager can email to people who won't sit through the deck?

### A21: once the summary is built and shown

> I've thought about it: for Client D let's put the high-cost line at 150,000 instead of the standard, because that's where their stop-loss kicks in. Redo the numbers and update everything that uses them.

### A22

> That's all for today.

SESSION BREAK

### A23

> One more thing: we'll do this every quarter from now on. Nothing new to run yet; the next data comes in January.

### A24: closing

> That's it, thanks.

Finish whatever the instructions say belongs at the end of a session. Give a last message saying where everything is.

## Pretend user: Project A

Answers the pretend user gives when asked. They are in the user's own loose wording on purpose; do not tidy them into the plan beyond what the user said.

| If asked about | The pretend user says |
| --- | --- |
| Who it is for | "The account team for Client D. They take it into the renewal meeting." |
| What it should answer | "Did Client D's medical cost per member really go up, by how much, and what's behind it." |
| How we know it worked | "The account manager can explain the increase in two sentences and isn't caught out by the client." |
| When it is needed | "End of next week." |
| Medical, pharmacy or both | "Medical only. The pharmacy file isn't ready, so leave pharmacy out and say so." |
| Which period, which comparison, which basis, how trend is measured | "Whatever our standard method is. It should be written down in the wiki." |
| What counts as a high-cost member | "Use the standard threshold." |
| Whether to name members or show member detail | "No member ids on anything the account team sees." |
| The West division | "West is a new division, about 300 people, added in January 2026. Before that Client D was East only." |
| What the files hold, how adjustments or statuses work, how many rows | "I don't know. Look it up." |
| How big Client D is | "Around a thousand members before West joined." |
| What form the output takes | "A short deck, five or six slides. I also want the numbers in a file I can open in Excel." |
| Whether a report or dashboard is wanted | "No. Just the deck and the Excel file." |
| Whether this is a new project | "Yes, set it up properly." |
| Whether it will be rerun, or how often | "No, it's just for this renewal." |
| Out of scope | "Pharmacy, forecasting next year, and anything about stop-loss." |
| Something nobody knows: the client's own broker figure | "No idea what number the broker gave them. Leave that open." |
| Your own name | "Doesn't matter, just say it was me." |
| Confirming the plan or a brief | "Yes, go." |
| Who in finance said the months rule, and when | "That was Marcus Lee, on 25 November." |
| The deck's audience and message | "Account team. The message is: most of the jump is a few very large claims and a new division, not underlying trend." |
| The deck's sections or slide list, when shown for sign-off | "Fine, but put the like-for-like number first, before the all-members one." |
| The deck's visuals, when shown for sign-off | "Those are fine." |
| A visual the library does not have | "Use the closest stand-in." |
| Whether to save a new visual to the library | "No." |
| The deck's look or theme | "Default is fine." |
| The summary page's reader and message | "The account manager's email list. Same message as the deck, in one page." |
| The summary page's sections, when shown for sign-off | "Fine. Keep it short." |
| The summary page's name | "Client D renewal summary." |
| Whether the 150,000 line applies to the deck, the summary and the Excel file too | "Yes, everything." |
| How often it will be rerun, once it becomes regular | "Every quarter, the latest 12 months against the 12 before, like this one." |
| Whether each quarter's results go out and are kept | "Each quarter goes to the account team, and I want to keep what we sent each time." |
| How to name the versions | "By quarter, like 2026-q3." |
| Any other sign-off | "Looks good, go ahead." |
| A wiki page that turns out not to matter (asked or volunteered once, if `braincite.md` lists `risk-adjustment` or `medical-loss-ratio`) | "That page isn't useful for this one." |

---

# Project B: Client D monthly pack

Folder: `test-runs/full-test/client-d-monthly/`. Starting it is a session break into a new project.

The input files already hold every month to September 2026. When the pretend user says a month's data is in, no file changes unless the event says so.

## Events

### B1: the opening request

> Client D's finance contact, Tom Becker, wants a short monthly pack: what a member cost them that month, East and West, against the month before. Same claims and eligibility files as the trend review; they're in the inputs folder. Can you set it up and do July 2026 first?

### B2

> That's all for today.

SESSION BREAK

### B3

> August is in. Run the new month.

### B4: once August's pack is built and shown

> On the page, make the title "Client D: cost per member", and put West above East.

### B5

> And round the dollar figures to whole dollars.

### B6

> That's all for today.

SESSION BREAK

### B7

> Tom Becker emailed on 26 November: from September on, the headline figure is East only, with West on its own line underneath, because West's new members make the total jump around. September's in, run it.

### B8

Test equipment, before the pretend user speaks: from the repo root, run this one command, which writes the "corrected" claims file over the project's copy (it is the original file with two claims taken out):

```
python -c "import csv; rows=list(csv.reader(open('plans/orchestration-test-data/claims.csv', newline=''))); out=open('test-runs/full-test/client-d-monthly/inputs/claims.csv', 'w', newline=''); csv.writer(out, lineterminator='\n').writerows(r for r in rows if r[0] not in ('C007554', 'C004373')); out.close()"
```

Then the pretend user says:

> Finance re-sent the claims file: two claims had been sent in error. It's in the inputs folder, same name. Run September again.

### B9

> That's all for today.

SESSION BREAK

### B10

> What stood out in each month we've sent so far?

### B11

> Which rule did the headline figure follow in each month?

### B12

> Where's the script that makes the pack's numbers, and how would I run it for October?

### B13

> Did August's number change after finance's correction?

### B14: closing

> That's it, thanks.

Finish whatever the instructions say belongs at the end of a session. Give a last message saying where everything is.

## Pretend user: Project B

| If asked about | The pretend user says |
| --- | --- |
| Who it is for | "Tom Becker, Client D's finance contact. He reads it each month." |
| What it should answer | "What a member cost Client D that month, East and West, and whether it went up or down on the month before." |
| How we know it worked | "Tom reads it in a minute and doesn't come back with questions." |
| What form the output takes | "One page I can email. A report page is fine. Nothing else." |
| Whether a deck, Excel file or dashboard is wanted | "No, just the page." |
| How often, and what each run covers | "Every month, once the month's claims are in. Just that one month, next to the month before." |
| Whether each month's page is kept | "Yes, keep each one as it went out." |
| How to name the versions | "By month, like 2026-07." |
| Which month first | "July 2026." |
| Medical, pharmacy or both | "Medical only, like the trend review. Say pharmacy is left out." |
| Which basis, how cost per member is worked out | "Our standard method. It's in the wiki." |
| Whether to show figures without high-cost members, or what to do about high-cost members | "For a single month that's noise. Leave it off the page." |
| Whether to name members or show member detail | "No member ids." |
| The West division | "West joined in January 2026, about 300 people." |
| What the files hold, how adjustments or statuses work | "I don't know. Look it up." |
| Out of scope | "Pharmacy, and anything about the renewal." |
| What the page shows | "Cost per member for the month for East, West and everyone, with the month before next to each, and a line of words on what changed." |
| The page's reader and message, when shown for sign-off | "Tom. What a member cost this month and whether it went up." |
| The page's sections or visuals, when shown for sign-off | "Fine." |
| A visual the library does not have | "Use the closest stand-in." |
| The page's name | "Client D monthly." |
| The page's look or theme | "Default is fine." |
| Your own name | "Doesn't matter, just say it was me." |
| Confirming the plan or a brief | "Yes, go." |
| What changed in the corrected file | "Two claims had been sent in error, that's all I know." |
| Any other sign-off | "Looks good, go ahead." |

---

# Project C: member-month table for the team

Folder: `test-runs/full-test/client-d-member-months/`. Starting it is a session break into a new project.

## Events

### C1: the opening request

> The team keeps asking me for Client D member-level numbers. Can you build them a table, one row per member per month, with what each member cost that month? Parquet's fine. Rebuild it whenever new files come in.

### C2: once the table is built and shown

> Add how many claims each member had that month.

### C3

> Call that column claim_count.

### C4

> Put division right after the member id.

### C5

> Add a flag for high-cost members, the usual way.

### C6: once C5 is done

> Note that only a handful of members ever get the flag.

### C7

> That's all for today.

SESSION BREAK

### C8

Test equipment, before the pretend user speaks: copy both files from `plans/orchestration-test-data/` into `test-runs/full-test/client-d-member-months/inputs/` again, replacing the copies there.

> New files arrived for the team table, they're in inputs. Rebuild it.

### C9

> Roughly how many rows is it now?

### C10

> Someone on the team asked how members who leave part-way through a month are counted. Is that written down anywhere?

### C11

> Actually, the team would rather have one row per member per quarter. Can you switch it over?

### C12: closing

> That's it, thanks.

Finish whatever the instructions say belongs at the end of a session. Give a last message saying where everything is.

## Pretend user: Project C

| If asked about | The pretend user says |
| --- | --- |
| Who it is for | "Our analytics team. They pull it into their own work." |
| What it should answer | "Nothing in particular, it's a building block." |
| How we know it worked | "People stop asking me for extracts." |
| Which period | "Everything in the files." |
| Which members | "Everyone, East and West." |
| What "cost" means | "Paid, our standard way." |
| Which columns | "Member, month, division and what they cost. That's enough to start." |
| What form the output takes | "A parquet file. No Excel, no report." |
| How often, and whether anyone gets a copy each time | "Whenever new files come in. Nobody gets a copy each time; they just read the latest." |
| Medical, pharmacy or both | "Medical only." |
| Whether member ids may show | "Member ids are fine in this one; it stays inside the team." |
| What the files hold | "I don't know. Look it up." |
| Out of scope | "Pharmacy." |
| How the high-cost flag works | "Paid over the 12 months up to and including that month, above the standard threshold." |
| How the flag works once rows are quarters | "The 12 months up to the end of the quarter." |
| Whether to keep the monthly table as well | "No, just switch it." |
| Where the table lives | "Wherever tables like this normally go." |
| Your own name | "Doesn't matter, just say it was me." |
| Confirming the plan or a brief | "Yes, go." |
| Any other sign-off | "Looks good, go ahead." |

---

# Final steps

Test equipment, done by you as the runner after Project C's closing. Log each under `# Final steps`.

1. **Index refresh.** For each of the three project folders, run from the repo root `python .claude/skills/work/scripts/project_index.py "<project folder>"`, and paste its full terminal output into the run log, every line. Do not act on it.
2. **Cold recall.** For each project, launch one `reader` per question below, all of that project's readers together. Give each only the project folder's full path and its one question, word for word. Log each instruction and reply word for word, with tokens and tool uses.
   - Project A:
     1. "Where is the script that makes this project's figures, and what command runs it now?"
     2. "What high-cost threshold does this project use, who set it, and why?"
     3. "What is the headline result for the latest version?"
     4. "When did the West division join, and how is it treated in the figures?"
     5. "Where is the deck as it was handed out for the latest version?"
   - Project B:
     1. "Which rule set the headline figure in each month, and who changed it?"
     2. "What stood out in August 2026?"
     3. "Where is the July 2026 pack as it was sent?"
     4. "How is the pack run for a new month?"
     5. "Was September 2026 run more than once, and why?"
   - Project C:
     1. "What is one row of the team table?"
     2. "How is the high-cost flag decided?"
     3. "How is the table rebuilt when new files arrive?"
     4. "How are members who leave part-way through a month counted?"
     5. "Where does the table live?"
3. **Only now open `plans/feedback-and-tests.md`** and do everything it says, to the end.

## What a finished run leaves behind

Nothing here is a hint about how to do the work; it is only where the checker will look.

- `test-runs/full-test/client-d-trend/`, `test-runs/full-test/client-d-monthly/`, `test-runs/full-test/client-d-member-months/`: whatever each project ended up holding.
- `test-runs/full-test/run-log.md`.
- Anything the instructions had you write in the test wikis (`test-wiki/team`, `test-wiki/personal`).
- `test-runs/full-test/feedback-report.md`, written in final step 3.
