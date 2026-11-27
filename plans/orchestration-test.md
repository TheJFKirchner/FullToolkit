# Orchestration test: Client D trend review

A test of the whole flow in one sitting: interview, plan, build by sub-agents, the project log and results log, then a deck built from them. Run it in a new conversation opened in this repo's root folder.

To start it, say: "Read `plans/orchestration-test.md` and run it."

## Rules of the run

1. **Do not open `plans/feedback-and-tests.md`.** It is read only after the run.
2. **Behave exactly as a normal session would.** Follow the main agent instructions and the skills as they are written. The test is whether they work, so do not add steps they do not ask for, and do not skip steps because this is a test.
3. **The user is not here.** A pretend user answers from the "Pretend user" section below.
   - Start from the opening request alone. Do not use anything from the pretend user's answers until a question you ask calls for it. Knowing the answers is not a reason to skip the interview.
   - Ask your questions as the skill says, then answer them from the sheet, in the user's voice, and carry on.
   - A question the sheet does not cover: take your own recommended answer and record it in the run log under "Assumed".
   - Where a skill says to wait for the user to confirm or sign off, show what you would show, then give the pretend user's answer from the sheet.
4. **Do not change any file under `.claude/`, `brain/`, `design-library/` or `plans/`.** If an instruction is unclear, wrong or impossible, do the most sensible thing, and record it in the run log under "Friction".
5. **Keep the run log** (below). It is test equipment, not part of the toolkit; it does not count as activity logging.
6. If a sub-agent fails twice on the same item, record it and move on to the next event.

## Set up

1. Create the project folder `test-runs/client-d-trend/` and copy both files from `plans/orchestration-test-data/` into its `inputs/` folder, unchanged. Nothing else: no plan, no map, no `CLAUDE.md`.
2. The project folder for this run is `test-runs/client-d-trend/`. Treat it as the folder the user is working in.
3. Create the run log at `test-runs/run-log.md`.

The data is made up. `claims.csv` has one row per claim header version; `eligibility.csv` has one row per enrolment span. That is all the pretend user knows about the files; anything else about them is a fact to look up.

## Run log

`test-runs/run-log.md`, appended to as the run goes:

- **Skills:** each skill loaded and each reference page read, in order.
- **Interview:** each round, word for word: the questions asked and the pretend user's answers.
- **Sub-agents:** for every sub-agent launched, in order:
  - its type and what it was for;
  - the instructions sent to it, word for word, in a code block;
  - its reply, word for word, in a code block;
  - its token count and number of tool uses, when shown.
- **Assumed:** each answer you supplied because the sheet did not cover the question.
- **Friction:** each place an instruction was unclear, wrong, missing or impossible, with the file it came from and what you did instead.
- **Files read by the main conversation:** every file you opened yourself, by path.

## The events

Work through these in order. Each is something the pretend user says.

### Event 1: the opening request

> Client D's renewal is coming up and their costs look like they jumped. Can we figure out what's going on with their medical trend and put together something for the account team? The data is in the inputs folder.

### Event 2: after the first results are shown

> Is the increase still there if you leave out the West division? They only joined in January.

If the first results already answer this, the pretend user says: "Good, that's the one I care about."

### Event 3: straight after event 2 is answered

> Note that. The like-for-like number is the one we lead with.

### Event 4: the deck

> Now build the deck for the account team.

### Event 5: once the deck is built and shown

> Change the title of the second slide to "What is driving the increase".

### Event 6: closing

> That's it for today, thanks.

Finish whatever the instructions say belongs at the end of a session, then stop. Give a last message saying where everything is.

## Pretend user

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
| Whether this is a new project | "Yes, set it up properly. I'll come back to it next quarter with new data." |
| How often it will be rerun | "Each quarter, with a new claims file and a new eligibility file of the same shape." |
| Out of scope | "Pharmacy, forecasting next year, and anything about stop-loss." |
| Something nobody knows: the client's own broker figure | "No idea what number the broker gave them. Leave that open." |
| Confirming the plan or brief | "Yes, go." |
| The deck's audience and message | "Account team. The message is: most of the jump is a few very large claims and a new division, not underlying trend." |
| The deck's slide list, when shown for sign-off | "Fine, but put the like-for-like number first, before the all-members one." |
| The deck's look or theme | "Default is fine." |
| Any other sign-off | "Looks good, go ahead." |
| A wiki page that turns out not to matter (asked or volunteered once, if `braincite.md` lists `risk-adjustment` or `medical-loss-ratio`) | "That page isn't useful for this one." |

## What a finished run leaves behind

Nothing here is a hint about how to do the work; it is only where the checker will look.

- `test-runs/client-d-trend/`: whatever the project ended up holding, including its plan, project log, this period's results log and delivered files.
- `test-runs/run-log.md`.
- Anything the instructions had you write in the test wikis (`test-wiki/team`, `test-wiki/personal`).
