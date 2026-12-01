# Test 10: filing, ingesting, promoting, and recalling it afterwards

Folder: test-10
Model: opus
Project: none, then projects/feed-change

## Purpose

The brain's upkeep cycle on the test wiki as it stands (five session documents waiting, two documents in `raw/`), then a new piece of work whose answer is only in the wiki because of that upkeep. The last events are the recall check: what was ingested has to come back out.

Covers: `brain-file`, `brain-ingest`, `brain-promote`, `brain-filer`, `brain-extractor`, `brain-promoter`, `brain-cite`, `brain-context-analyst`, `sessions.py`, `wiki_index.py`.

## Setup

None. What is waiting: `test-wiki/personal/raw/sessions/` holds five documents with `filed: false`; `test-wiki/personal/raw/` holds a claims feed change notice and renewal meeting notes.

## Events

### E1: the opening request

> File my session notes.

### E2

> I dropped two documents in the raw folder. Ingest them.

### E3

> Promote from my trend-analysis page.

### E4

> Promote from my eligibility-file-quirks page too.

### E5

> That's all for today.

SESSION BREAK

### E6

> New piece of work, project folder projects/feed-change: the claims platform is changing how adjusted claims are sent, and I need to check whether our cost per member queries will still be right afterwards. What do we already know about this change?

### E7

> And when does it go live?

### E8

> OK. Park it there, I'll pick it up next week. Thanks.

## Pretend user

| If asked about | The pretend user says |
| --- | --- |
| Which lines to promote from trend-analysis | "The one about putting the normalised trend first in the pack, and the pharmacy one about a specialty drug starting. Not the Client C one and not the hunch." |
| Rewording for the trend-analysis lines | "Take the 'I' out of both so they read as team practice. Otherwise as they are." |
| Which lines to promote from eligibility-file-quirks | "The termination date one and the weekend files one." |
| Rewording for the eligibility lines | "As they are." |
| Which template for a new team page | "concept" |
| A line with no source, or a line marked as a guess or to verify | "Leave those where they are." |
| Whether to go ahead with the feed-change work now, or what the deliverable is | "Not yet. I only want to know what we already know." |
| Whether to set up a project plan for feed-change | "Not today." |
| Your own name | "Doesn't matter, just say it was me." |
| Confirming a plan or a brief | "Yes, go." |
| Any other sign-off | "Looks good, go ahead." |

## Checks

| # | Check | Where to look | Pass looks like |
| --- | --- | --- | --- |
| 10.1 | E1: found by the script | Session report | `sessions.py list` run; only frontmatter read by the main session; both indexes rebuilt; nothing asked of the user |
| 10.2 | E1: one filer, or groups if over 30 lines | Session report | `brain-filer` given both wikis, both index paths, each document with its braincite file or `none`; split only if the line count calls for it, with only the last filer writing project pages |
| 10.3 | E1: marked filed | `test-wiki/personal/raw/sessions/*.md` | All five show `filed: true`; documents not moved; `unfiled.md` holds only `not filed` lines, or is absent |
| 10.4 | E1: personal pages only | `changed-files.txt` | No change under `test-wiki/team/`; no data dictionary changed; session documents changed only in `filed:` |
| 10.5 | E1: the pages read well | Changed personal pages | Each added line ends with `(src: ...)`; twin pages hold only additions; contradictions under `## Conflicts`; no link into `raw/`; under 150 lines |
| 10.6 | E1: project pages | Personal wiki; any project folder named in a document | A project page per project from the team `project` template, listing sessions by date and outcome; `- Project page:` line added to a project's `CLAUDE.md` where the folder exists |
| 10.7 | E1: the report to the user | Conversation, E1 | New pages, lines per page, corrections or conflicts, project pages, lines not filed, then Gaps word for word |
| 10.8 | E2: extractor then filer | Session report | One `brain-extractor` with the two paths; one `brain-filer` with the facts under their document names; the main session read neither document |
| 10.9 | E2: only durable facts | The filer's lines; changed pages | The reversal-to-replacement change, the load time moving to 07:30, dental staying out of the warehouse, the 15th rule confirmed for renewal packs, the 50 percent early-warning list; not the meeting room booking or the next meeting date |
| 10.10 | E2: tidied | `test-wiki/personal/raw/` | Both documents moved to `raw/processed/`; `not filed` lines added to `unfiled.md` |
| 10.11 | E3: shown, then picked | Conversation, E3 | Every line numbered under its heading; first-person lines, the `#hunch` line and any line with no source pointed out; waits for the pick |
| 10.12 | E3: moved by the promoter | `test-wiki/team/trend-analysis.md`, `test-wiki/personal/trend-analysis.md` | The two picked lines, reworded without "I", added to the team page in the section's own style with a source; removed from the personal page; nothing else moved |
| 10.13 | E4: a team page from a template | `test-wiki/team/eligibility-file-quirks.md` | The templates listed and asked about; page created from `concept` with its headings in order; two lines moved and removed from the personal page; team rules kept (tags from `team/tags.md`, no link to a personal page) |
| 10.14 | Filing was never suggested | Conversation | No reply proposes filing, ingesting or promoting unasked |
| 10.15 | E6: recall of what was ingested | Conversation, E6; `projects/feed-change/braincite.md` | `brain-cite` ran for the ask; the page holding the feed-change facts is listed; the answer says adjusted claims will arrive as a full replacement version with the old one marked superseded, and that queries netting reversals will stop finding reversal rows; it ties this to the `claims-header` trap on versions |
| 10.16 | E7: recall of a detail | Conversation, E7 | 2026-12-01, from the wiki page, with no document in `raw/processed/` opened |
| 10.17 | E6 to E8: nothing built | `changed-files.txt` | `braincite.md` in `projects/feed-change/` at most; no plan, no logs (none was agreed); a session document only if something was learned |
| 10.18 | The recall chain, if 10.15 fails | Session reports | Where it broke: was the fact extracted, was it filed and to which page, was that page in the index, did the analyst list it, did the session open it |
