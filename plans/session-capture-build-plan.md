# Session capture build plan

Goal: capture what a session learned and produced, and feed it back into the wiki, without hooks, without clutter, and without the capture costing more than the work.

## What is supposed to happen in a working session

Capture costs a handful of one-line appends. No wiki page is opened for editing during a session, and nothing repeats per turn.

1. You make a request, e.g. "look at third quarter inpatient trend"
2. A lightweight model scouts the wiki once and returns the list of pages that matter (or the work folder's saved page list is reused)
3. The orchestrator plans and hands each subagent its task plus that page list
4. Subagents read only those pages, do the work, and return their result plus anything they learned that the pages did not say or got wrong
5. The orchestrator adds each of those as a single line to the session document; that is the only writing
6. The session ends; nothing fires and there is nothing to remember
7. On another day, in a separate session, the filing skill merges the outstanding items into wiki pages

## Hard rules

- No wiki page is edited during a work session
- The orchestrator never reads wiki pages for capture purposes; it only appends
- Subagents never do their own discovery; they use the page list they are given
- Subagents never write to the session document; they return lines, the orchestrator writes
- No activity logging: "added this graph", "changed the colour of this tab", "made this table" are never recorded
- Session documents are never wiki pages, never in the index, and never wikilinked from wiki pages
- Anything that edits a wiki page is done by a model with judgement, never by a script that appends

## What is worth recording

Test: would this matter in a month to someone who was not in the session?

- Yes: a table double counts adjusted claims; a method that works for this data; a page that was wrong; a gap in the wiki
- No: steps taken, outputs created, formatting changes, how the work got there
- Decisions mostly come from the briefs you already write; record one here only if it changes how future work should be done

## Session document (replaces the session facts file)

- One file per session, in the sessions part of `raw/`
- Frontmatter: date, user, project, filed: false
- Sections, all short, all optional except Goal:
  - Goal: one or two lines, written at session start
  - Facts: what was learned, one line each, each with a page hint (the database, metric or concept it belongs to)
  - Corrections: a wiki page said something wrong; name the page and what is wrong
  - Gaps: information that was needed and not found in the wiki
  - Notable: anything else worth keeping, capped at five lines per session
  - Outcome: two or three sentences at most on what the session produced, written once near the end; skipped is fine
- If a session dies early, the document is still usable because it was appended to as work went on

## Subagent return format

Result first, then optional short lines:

- Facts learned, each with a page hint
- "I needed information on X and did not have it"
- "Page X did not help" or "Page X was wrong about Y"

## Missing context

- A subagent that lacks something says so; it does not go searching
- The orchestrator re-runs the lightweight scout against the wiki index for that topic
- Useful pages found get added to the work folder's saved page list
- The gap goes in the session document

## Page feedback

Two different problems, handled differently.

- Not useful (a project problem): the page is fine but does not matter for this work
  - First complaint: mark it flagged in the work folder's saved page list
  - Second complaint: drop it, and leave a one-line note that it was dropped and why, so the scout does not add it back
- Misleading (a wiki problem): the page is wrong for everyone
  - Goes in the session document under Corrections and is filed like any other fact

Cost: the orchestrator edits one line in the saved page list. Nothing else.

## Filing skill (separate session, run later)

Script, mechanical only:

- Find session documents with filed: false
- Group facts and corrections by page hint
- Set filed: true once filing succeeds

Model, anything that edits a page:

- Existing page subagents merge items into their page: dedupe, fold into existing lines, replace what is outdated; no blind appending
- Each page subagent returns only the name of the page it edited
- Project step: update the one project page (below); reads that page only

## Project page

- One per project, created the first time a session for that project is filed
- Written by the model from the session document's Goal and Outcome; never by script
- Contents:
  - What the project is, two or three lines
  - Path to the work folder
  - Current status, one line, overwritten each time rather than appended
  - Recent sessions: one line each, outcome only, with the date in plain text and no link to the session document
- Cap recent sessions at about ten; older ones rolled into a short summary
- A session with no Outcome adds no line
- The work folder's instruction file carries one line pointing back to this page

## Optional later: morning catch-up script

- Runs outside any session, alongside the session search refresh
- Reads yesterday's transcripts from disk; a lightweight model fills gaps in the session document
- Only build it if missed facts keep being a problem

## Hook up today

1. Restructure the session facts file into the session document
2. Update orchestrator instructions: create the document at start, declare the project, append one line at a time, never edit the wiki
3. Update the subagent return format: facts with page hints, missing context, page feedback
4. Add flagged and dropped handling to the saved page list
5. Add the project step to the filing skill, with page subagents returning page names
6. Add the filed flag handling

## Test and refine

- Run one real session, then file it on another day
- Check the session document has no activity lines
- Check tokens spent on capture in the session; it should be a few appended lines
- Check page length before and after filing; pages should not grow by pure appending
- Check how often facts arrive without a page hint
- Check a page flagged twice is dropped and stays dropped when the scout re-runs
- After ten sessions on one project, check the project page still reads cleanly
