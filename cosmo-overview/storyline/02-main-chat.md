# Main chat and workers (`main-chat.html`)

Title: **Main chat and workers**

Opening paragraph:

In Cosmo, the chat you talk to does not do the work itself. I set it up as a manager: it talks with you, plans, and hands each job to a worker, which is a separate chat that starts empty, does one job, and reports back in a few lines. I did this for one reason. A chat re-reads its whole conversation every time you send a message, so the more it carries, the slower, dearer and more forgetful it gets.

## Why one long chat runs out

Claude Code on its own is one chat that does everything. It opens every file, writes every line of code, hits every error, and carries all of it for the rest of the conversation. How much it can hold at once is its context window; think of it as a desk.

- Each step costs more than the one before, because everything above it is read again.
- It gets slower as the desk fills.
- What you agreed at the start gets buried, and eventually falls off the far end.

For a quick question none of this matters. For a real piece of work it does.

## What handing off changes

The main chat writes a short brief. A worker starts with an empty desk, reads the files, writes the code, hits the errors, and sends back a few lines. Then it is gone, and so is its mess. Jobs that don't touch the same files run at the same time, and a small job goes to a smaller, cheaper model.

ANIMATION (the user likes this visual and wants it kept, with four changes: many more steps, real boxes for the workers, the brief and the reply shown as things, and blocks sized in proportion). Two context windows side by side, "Claude Code on its own" and "Claude Code with Cosmo", with no credit meter, no cost figure and no number of any kind (the user removed them: people would take them for a real metric); Next, Back if simple, and Reset; a short line of text under the buttons says what just happened at each step, and a small "Step n of 10" counter.

Layout of the Cosmo side: the main chat's window, and beside it a "Workers" area. Each worker is its own labelled box (for example "Builder: the report", later "Builder: trend tab" and "Builder: regions tab") holding that worker's own small context window. Between the main chat and a worker, two things travel and are shown as labelled items the reader can read: "What the main chat sends" (the brief, two or three short lines) going out, and "What the main chat gets back" (the reply, three short lines) coming in. They stay visible beside the worker box after they travel.

Sizing: the windows are taller than before, and the single chat fills more slowly. Blocks are sized in proportion to how much text they really are. The data file and the chart code are the big ones (each several times the height of a small block); analysis code and the report page are medium; the request, an error, a fix, a brief and a reply are small. After the first ask the single chat is around a third full, not half.

Ten steps, one per press:
1. You ask: "Chart twelve months of claims trend and put it in a short report." The request (small) lands in both windows.
2. On its own: it opens the data file (big). With Cosmo: the main chat writes a brief (small); the brief travels to a new worker box, "Builder: the report".
3. On its own: analysis code (medium), an error (small), the fix (small). With Cosmo: the same blocks, data file included, pile up inside the worker's window. The main chat does not move.
4. On its own: the chart code (big) and the report page (medium). With Cosmo: the same, inside the worker.
5. With Cosmo: the worker's reply (three lines) travels back and lands in the main chat as one small block. The worker box closes; its mess goes with it. On its own: nothing changes; everything is still on the desk.
6. You ask: "Can we work on this report? Change the trend tab and the regions tab." The request lands in both windows.
7. On its own: it re-reads the report page and writes the trend tab's chart code (big). With Cosmo: two briefs go out at once, to two worker boxes side by side.
8. On its own: the regions tab: more data (big), more chart code (big). The window passes "full". With Cosmo: both workers fill at the same time.
9. On its own: the earliest blocks fade off the desk, and a note appears: "What did we agree counts as a big change?" With Cosmo: two replies travel back and land as two small blocks; both worker boxes close.
10. The end state, with a one-line caption under each side. On its own: "One chat did all of it, and carried all of it." With Cosmo: "The main chat holds two requests, three briefs and three replies."

No credits anywhere on the page. The animation shows only how full each window gets.

THIRTEEN STEPS (this list replaces the ten steps above; the user asked for the interview to be shown, for the split into pieces to be shown, and for the models to be shown):

Model tags, always visible: the single chat's window is tagged "Opus". The main chat's window is tagged "Opus". Each worker box carries its own tag: "Haiku" for the worker that looks through files, "Sonnet" for the builders. One line of small print: "The main chat runs on the largest model. Workers run on smaller ones: Haiku to look things up, Sonnet to build."

The interview is shown on the Cosmo side as small blocks in the main chat (questions out, your answers in), and the split is shown as the plan block dividing into labelled pieces, one brief per piece.

1. You ask: "Chart twelve months of claims trend and put it in a short report." The request (small) lands in both windows.
2. On its own: it starts building at once and opens the data file (big). With Cosmo: the main chat sends a Haiku worker to look through the files. What the main chat sends: "Which files hold monthly paid claims, and which months do they cover?" The worker box "Looks through the files · Haiku" fills with file listings and peeks.
3. With Cosmo: the Haiku worker's reply comes back, two lines ("claims.csv, January 2025 to December 2026. One row per adjustment, so a claim can repeat."), and the worker closes. On its own: analysis code (medium).
4. With Cosmo: the interview. The main chat asks three questions (one small block, "3 questions"), and your answers land (one small block, "your answers"). On its own: an error (small) and a fix (small); it guessed, and nobody was asked.
5. With Cosmo: the plan (small). It splits into two pieces, shown as two labels coming off the plan block: "the monthly figures" and "the report". On its own: the chart code (big).
6. With Cosmo: one brief goes out to "Builder: figures and report · Sonnet" (one worker here, since the report needs the figures). The worker fills: data file (big), code (medium), an error, a fix, chart code (big), report page (medium). On its own: the report page (medium).
7. With Cosmo: the builder's three-line reply comes back and the worker closes; its mess goes with it. On its own: nothing changes; everything is still on the desk.
8. You ask: "Can we work on this report? Change the trend tab and the regions tab." The request lands in both windows.
9. With Cosmo: a second, shorter interview: one question ("Same 15% flag on the regions tab?") and your answer, as two small blocks. Then the split: two pieces, "trend tab" and "regions tab", which share no file. On its own: it re-reads the report page and starts the trend tab's chart code (big).
10. With Cosmo: two briefs go out at once to two Sonnet builders side by side, "Builder: trend tab · Sonnet" and "Builder: regions tab · Sonnet". On its own: the regions tab's data (big).
11. With Cosmo: both builders fill at the same time. On its own: the regions tab's chart code (big); the window passes "full".
12. With Cosmo: two replies come back as two small blocks and both workers close. On its own: the earliest blocks fade off the desk and a note appears: "What did we agree counts as a big change?"
13. The end state, with a one-line caption under each side. On its own: "One chat did all of it, and carried all of it." With Cosmo: "The main chat holds the requests, the interviews, the plan, and a few lines back from each worker."

The step counter reads "Step n of 13".
Caption: "An illustration, to show the shape. The block sizes are not measurements."

## What the main chat does, and what it leaves alone

It talks with you, asks the questions, writes the plan and the briefs, picks the worker, checks what comes back, and keeps notes on what was learned. It never opens your data and never writes code, not even a one-line fix.

The same thinking applies to skills. There are about fifteen, and reading them all at the start would half fill the desk. So the main chat sees one line about each, opens only the short front page of the one a request needs, and passes the detailed pages to the worker doing the job.

The workers:

- **The reader** answers one question about a file and changes nothing.
- **The quick builder** does small jobs with a known answer, on a small model.
- **The builder** does jobs that need judgement across several steps.
- **The design workers** suggest which library visuals fit, and save a visual you like back to the library.

## A real hand-off

REAL: one brief and the reply it got, shown at full size as two plain text blocks. Write the brief in the actual format the toolkit uses (read `.claude/skills/work/references/build.md` for the brief's real shape and the builder reply's real lines, and `.claude/agents/builder-sonnet.md` for the reply format), for the trend tab of the claims report, using the sample project's real file names where a brief would name them (`sample-project/index.md` lists them). Keep both to what a real one would hold; do not prettify.

One line under it: That reply is everything the main chat reads. The files, the code and the errors stayed with the worker.

Closing line: None of this is worth it for a quick question or a one-line change. Handing off pays once the job is bigger than the brief it takes to explain it.

## Key files

| File | What it does |
| --- | --- |
| `main-agent-instructions.md` | How the main chat behaves: what it does itself, what it hands off, what it writes down |
| `CLAUDE.md` | The workspace rules every chat and every worker reads |
| `.claude/agents/` | One file per worker: the reader, the two builders, the two design workers |

Remove from the first build: the shelf-of-skills visual, the worker cards, the does/never columns as a visual (they are plain text now), and the question headings.
