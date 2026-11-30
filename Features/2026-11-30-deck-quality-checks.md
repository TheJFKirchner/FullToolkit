# Deck quality checks, Escape in dev mode, and highlight-only marks

Status: built
Date: 2026-11-30

Feedback from the requester after looking at two decks that fresh agents built with the reworked presentation skill: some slides are mostly white space, capitalisation is uneven, and in dev mode the Escape key both cancels an edit and throws the viewer out to the overview. This request adds a white space warning and a capitalisation rule and warning to the deck tool, fixes two naming and label faults an audit found, and frees Escape in dev mode. It also records a change to dev mode's marks made the day before. All small; built with light testing.

## Decisions

| Question | Decision |
| --- | --- |
| Escape | In dev mode only, Escape cancels an edit and does nothing else; the overview is on the O key. The deck that is sent keeps Escape for the overview |
| White space | A warning in `check`, never a stop: a slide whose content area is under about half filled, or a card or column that is mostly empty. Title and section slides exempt; statement slides are not. Thresholds tuned on the two test decks |
| Capitalisation, first step | A read-only audit of both decks, sorted by cause, before any rule was written |
| House style | Sentence case for headlines and bullets, acronyms as the project writes them, no raw data names on a slide |
| After the audit | Fix the three things it found: labels under big numbers starting lowercase; acronyms lost in names built from column names ("Pmpm", "Hcc threshold"); month codes on chart axes ("2024-10") |
| Order | Escape first, then white space and capitalisation, then the dev mode slide flag as its own request |

## What the audit found (2026-11-30, two decks, slide files read, not rendered)

- All 19 headlines were already in sentence case; no data name reached a slide in lowercase or snake_case.
- Shown text with a case fault: 1 item on one deck, 7 on the other, all labels under a big number starting lowercase, plus one term with two casings ("National" on a reference line, "national" in the sentences).
- Names built from column names lost their acronyms; they show in dev mode's hover and card and as default series names.
- Monthly charts printed raw month codes on their axes.

## Also decided on 2026-11-29: marks are highlights only

Recorded here because it changed after the two dev mode request files were written, and overrides them.

- No mark is underlined, in reports, decks or dashboards.
- A figure that follows the data: a stronger green highlight, `rgba(22, 163, 74, 0.30)`, inside its light green sentence. Hover still names the figure. This replaces the dotted underline, and the requester's earlier answer to keep it.
- A typed number: the stronger red highlight only, no underline; once checked, stronger orange, no underline.
- Underlines on controls (corner links on hover, finding number buttons) were left as they are.

## Assumptions

1. Every new check is a warning in its own list: it never stops a build and never changes an exit code.
2. A plain build of an existing deck stays byte for byte the same; the month labels and acronym names apply when a slide is added or refilled.
3. Decks only. Reports and dashboards are not changed by this request, apart from the marks above.
4. Built on `feature/deck-sourced-figures`, since it is the same skill and small.

## Tasks

One builder (the files overlap), owning `.claude/skills/presentation/` only: Escape and the white space check; then the three capitalisation and label fixes. Checked by running `deck.js check` on copies of the two test decks.

## What was built

- Escape in dev mode cancels an edit and does nothing else; O opens and closes the overview. The built deck is unchanged.
- White space, in `check`, in its own list: a slide under 40% filled; a card 150px tall or more under 30% filled; a column of the main grid under 15% filled; a lower half under 12% filled beneath an upper half over 30%. Measured on drawn things (text lines, charts, tables, pictures, boxes with a background or border) in the area between the headline band and the footnote. Each line names the slide, gives the measure and ends with the cure.
- Capitals: one rule line in the skill and in the step where words are written, and a `capital:` list in `build` and `check` for a headline, bullet, text spot or footnote that starts lowercase. A text starting with a placeholder, a digit or a sign is skipped, and so are kickers and figure spots.
- Acronyms: names built from column names keep PMPM, PMPY, HCC, YTD, YoY, MoM, QoQ, ID, IBNR, ER and ICU in capitals; a deck adds its own with `--acronyms: "LOB SNF";` in the settings at the top of its `styles.css`.
- Month labels: on add and refill, a chart category axis whose labels are all `YYYY-MM` shows "Oct 2024" and keeps the codes beside them, so placeholders and named rows still work; `"months": "long"` or `"months": false` on that axis changes or turns it off.

## How it was checked

`deck.js build`, `refill` and `check` run on temporary copies of the two test decks (2026-11-30):

| | Client D readout | National trend readout |
| --- | --- | --- |
| White space warnings | 3 of 9 measured (headline 24%, scope's left card 21%, open questions 22%) | 3 of 8 measured (headline 39%, period comparison 11%, next 21%) |
| Capital warnings | 2 | 6 |
| After a refill | 24 month labels on the monthly chart, 108 figures filled, none changed | 24 month labels, 88 figures filled, none changed |
| Charts after the refill | every chart drew, no chart text cut off or overlapping | the same |
| Exit codes | 0 throughout | 0 throughout |

Escape and O were checked by the builder with a key probe in a hidden browser, on a copy.

## Known limits and open points

- Month labels and acronym names appear only when a slide is added or refilled; a deck built before this keeps its stored names and codes until then.
- The capital warning flags the second half of a label split over two lines ("X points lower" / "than the all-members figure"). Whether such continuation lines should pass is the requester's to decide.
- Thirteen items in `design-library/` carry sample labels that start lowercase (LY-11, LY-12, BD-03, BD-06, BD-07, CH-02, CH-05, CP-06, DE-01, DE-03, LV-01, LV-02, LV-03). Not changed: they are outside this request's files.
- Dev mode's hover and card show a figure's placeholder name (`hcc_threshold.first`), which is the spelling an author writes, not the display name.
- `refill` still prints "Facts for the words", wording from before figures were sourced by default.
- The white space thresholds were tuned on two decks; three slides in nine are flagged on each, including headline and closing slides.
