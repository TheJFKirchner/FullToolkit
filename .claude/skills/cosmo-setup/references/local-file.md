# The user's own file

`CLAUDE.local.md`, beside `.claude`. Loaded in every session. Never shared, never committed. Format: `starter-files.md`, "CLAUDE.local.md".

## Ask

Only what the file does not already hold. One round.

- Their name.
- Their role: the title, and what they are responsible for, in a sentence.
- What they work with: the lines of business, products, groups and data they handle.
- What they produce: each recurring report or deliverable: what it is, how often, who it is for.

## Use the role

Before the brain's questions, say what someone in that role usually deals with and ask which apply. Ask; never assume.

| Role | Usually deals with |
| --- | --- |
| Pricing actuary | renewals, trend, completion factors, stop loss, rate filings |
| Reserving actuary | reserve estimates, lag triangles, quarter close, reserve reviews |
| Data or reporting analyst | feeds and loads, recurring reports, data problems, one-off requests |
| Finance analyst | ledger ties, month-end close, budgets and forecasts |
| Underwriter | groups, contracts, quotes, renewal years |
| Account manager | client reports, renewal packs, meeting follow-ups |

- A role not listed: reason from its title the same way.
- "As a pricing actuary you probably work with renewals, trend and stop loss. Which of those, and what else?"
- What they confirm steers the brain's questions: which databases and metrics to ask about. It never adds a folder or a kind of page; those come only when the user asks.

## Write

After the yes to the whole proposal.

- The user's name, role, what they work with and what they produce, then the wiki lines.
- A git repo: add `CLAUDE.local.md` to `.gitignore` if it is not there. The shared `CLAUDE.md` is not touched.
- The file exists: change only the lines the user changed.
- The session document's `user` is this file's name.
