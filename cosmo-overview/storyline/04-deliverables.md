# Deliverables (`deliverables.html`)

Title: **Deliverables**

Opening paragraph:

A deliverable is whatever you hand to someone: a report, a slide deck, a dashboard or an Excel file. Claude Code on its own writes each of these from scratch, every style rule and every line of chart code, every time. I set Cosmo up to assemble them instead, from visuals that already work, so that everyone's output looks the same, a change is small, and new data means a rebuild and not a rewrite.

## How a page is put together

1. The visuals it needs are copied from the design library into your project. They are yours from then on.
2. Each one is pointed at your data.
3. One small file, the page map, sets the title, the order, the tabs and the look.
4. A script builds the page, and a picture is taken to check nothing is cut off.

Moving a section or renaming a tab is one line in the page map. New data is a rebuild, and the figures inside the sentences come from the data, so they update too. A report or a deck can also be packed into a single file that opens with no internet, so it can be emailed.

Each type of deliverable also has its own fixed folder layout, the same in every project. Inside it, every visual and every piece of text is a separate small file with its own ID: `S2.chart` is the chart in section 2, `T1` is the first text box, `C1` is the first piece of commentary. That makes any one piece easy to find, easy to change and easy to audit, without touching anything around it.

(No embedded report here. The user rejected embedding the sample report: it is too simple and makes reports look poor.)

## Why I don't edit the HTML

Many people have the assistant open the finished page and edit it. To see why I don't, it helps to know what is inside one.

**What an HTML file is.** A report or a deck that opens in a browser is an HTML file. It is plain text: a long list of instructions that tell the browser what to draw. Every heading, every table cell, every colour and every point on a chart is written out, one after another, in one file.

FIGURE (new; simple and easy to read at a glance; two panels side by side, stacked on a phone). Left panel, labelled "What you see": a small rendered table, Month and Paid, three rows (January $1.2M, February $1.3M, March $1.1M). Right panel, labelled "What the file holds": the simplified code below in a plain code frame, with the three words January, February and March lightly highlighted so the eye can find the data among the instructions. This is deliberately simplified, not real page code.

```
<table>
  <tr> <th>Month</th>    <th>Paid</th>  </tr>
  <tr> <td>January</td>  <td>$1.2M</td> </tr>
  <tr> <td>February</td> <td>$1.3M</td> </tr>
  <tr> <td>March</td>    <td>$1.1M</td> </tr>
</table>
```

Caption: "A three-row table, simplified. Sample data."

Now picture a real page. A table with two thousand rows is two thousand of those lines. Each chart adds its data, its drawing code and its styling. Then come the fonts, the colours and the layout rules. It all lands in one file, and that file gets very big very quickly.

Say you ask for one change: make this chart a line chart. The assistant first has to find that chart, and in a finished page nothing marks where one thing ends and the next begins. So it reads through most of the file, often all of it, to find the right few lines. It does that again for the next change, and the one after. In a file that size it is also easy to change the wrong thing, or to miss a second place that needed the same change.

A small plain table, from the real measurement (keep the numbers already measured):

| | Words |
| --- | --- |
| The finished report page | 20,441 |
| Of which text and data you might change | about 400 (2%) |
| One bar chart's own file | 230 |

The assistant pays for every word it reads and writes. To change a chart's colour in the finished page it reads all 20,441 words and writes them back. In Cosmo it reads the chart's 230-word file, changes one line, and a script rebuilds the page, which costs it nothing to read.

Small print: Counted from the sample report in this repo. One example, not an average. The fixed amount every chat reads at the start is the same either way, so it is left out.

No button, no bars, no meter here: the table and the paragraph carry it.

## Dev mode: pointing at things, and checking the words

Dev mode is the author's view of a page. Switch it on and every section, chart, table and figure gets a small label, so you can say "change S2.chart to a line chart" and be understood.

It also marks the words, so you can see what is backed by data and what somebody typed:

- **Green:** a sentence whose figures are pulled from the data. They update when the data does.
- **Red:** words written by hand. A number that was typed in shows a stronger red, because it will not update.
- **Orange:** you have read it and ticked it as checked.

Hover over any sentence and a card shows where it comes from: which data, which columns.

(The REAL SECTION described below goes here, straight after the marks. The commentary text that follows comes after it, under a small plain sub-label "How commentary works".)

**How commentary works.** Commentary is the sentences that say what the numbers mean. There are two kinds, and Cosmo treats them differently.

*Commentary that comes straight from the data.* "Paid claims were $14.2M, up 6% on last year" is a sentence with two blanks in it. When a sentence can be worked out from the data like that, Cosmo builds it that way: the words are fixed, the figures are filled in by the same script that draws the chart, and no AI writes anything. It cannot be wrong unless the data is, and it updates on every rebuild. This is the default.

*Commentary the AI writes.* Sometimes you want more than a filled-in sentence: what drove the change, which group stands out. That has to be written, and written text is where an AI can go wrong. So it follows a fixed format. Each piece is agreed with you first, and is saved to its own small file with:

- **An ID,** such as `C1`, so you can point at it.
- **Who writes it:** the AI, or you. A piece marked as yours is never rewritten.
- **What it is about,** in one plain sentence ("What drove the change in paid claims?"), so it can be written again from the same ask when the data changes.
- **What it reads:** the project's own scripts it may run to get its figures. It never opens the raw data and never works a figure out by itself.
- **The commentary itself.**
- **Where it came from:** which figures it used, how each was worked out, and when it was written.

Making the AI write down where every bullet came from is the point. It gives you two things to check, and they are different:

- **Is the number real?** The source names the table and the cells, so you can look. A made-up figure has nowhere to point.
- **Does the number mean what the sentence says?** A figure can be correct and still be the wrong figure: the right total for the wrong period, or a count where the sentence talks about a cost. Seeing how it was worked out is how you catch that.

Two more rules keep it honest. It is written ahead of time from what those scripts print, so nothing is made up on the spot while someone is looking. And it starts unchecked, and goes back to unchecked every time it is regenerated, even if the words are the same. So "who has actually looked at this sentence?" always has an answer, and what you send out is grounded in the data, not just plausible.

If you want a second opinion, there is an optional auditor. It reruns the same scripts for each piece and tries to disprove what was written. It tells you what it thinks is wrong and changes nothing.

FIGURE (new, small): one piece of generated commentary shown as a plain file frame titled `commentary.json`, in the toolkit's real format (`.claude/skills/dashboard-commentary/SKILL.md`, "The output", in the toolkit's current format: `.claude/skills/commentary/SKILL.md`, "The shell" and "The filled file"). One filled `agent` item with these fields in this order: `id`, `writer`, `about` ("What drove the change in paid claims? Two bullets: the driver, then its size."), `reads` (one command that runs a project script, for example `python analytics/monthly.py --period 2026-12`; never a data file), `commentary`, `source`, `note` (empty), `generated`. Sample figures. No line above the frame. Caption: "One piece of generated commentary, as it is saved. Sample data."

REAL SECTION (current. The user rejected both earlier attempts: the whole sample report embedded in a frame, and the made-up demo. Ignore the "REJECTED DEMO" and "REJECTED" paragraphs after this one):
One real section of a real report, shown with the toolkit's real, newly fixed dev mode, and presented as part of this page, not as a separate thing.
- Source: the sample report `sample-project/reports/claims-review/`, served by its own dev mode (`python run.py dev`), which was fixed today: labels are now always visible, and text boxes are marked like any other text. Use the page that fixed dev mode serves, packed to work offline.
- Show one section only, the best-looking one (a chart with its sentences under it), together with the report's text box so that both kinds of mark are visible. Not the report's masthead, navigation, tabs, answer box or other sections.
- It must sit in this page as if it belonged to it: full width of the examples column, no visible frame chrome, no inner scrollbar (the frame grows to the height of its content), no second header. Introduce it in the text as "one section from a report", never as a whole report.
- A plain "Dev mode" checkbox above it switches between the section as a reader sees it and the same section in dev mode; it opens with dev mode on.
- With dev mode on, what the reader sees is the real thing: real labels always visible, real green and red marks, the real source card on hover. Anything that needs the dev server (saving an edit, recording a tick) must fail quietly or be switched off; no console errors.
Caption: "One section from a sample report, in dev mode. Sample data."

REJECTED DEMO ( the interactive dev mode demo from the first build, built into this page itself. A small but good-looking made-up report (title, a headline card, a chart with a sentence under it, a text box with two sentences, a small table, one line of AI-written commentary) with a "Dev mode" checkbox above it. With dev mode on:
- Every piece shows its label all the time (for example `S1 · paid-by-month`, `S1.chart`, `T1`, `S2.table`, `F1`, `C1`), not only on hover. Hovering or tapping a piece adds its source card ("Data: paid claims by month · columns: month, paid"). Clicking a label shows the line to paste to the main chat.
- Sentences are marked: light green for a sentence whose figures come from the data, with the figure itself a stronger green; red for a hand-written sentence, stronger red for a typed figure. The text box's sentences are marked the same way as any other.
- Clicking a marked sentence ticks it as checked and it turns orange.
- The commentary line C1 starts unchecked, shows its source and generated time on hover, can be ticked, and goes back to unchecked with a new time on "Regenerate".
- A small legend beside it. Works at phone width (tap in place of hover).
Caption: "A made-up report, to try dev mode on."

REJECTED: the same sample report with its actual dev mode switched on, embedded at full reading width (a second frame, or one frame with a plain "Dev mode on / off" link above it that reloads the frame in that mode). It must be the report's real dev mode, with its real labels, marks and source cards, not an imitation. `sample-project/CLAUDE.md` ("Try it") and `.claude/skills/dev-mode/SKILL.md` say how dev mode is opened. If the real dev mode cannot be made to run inside an offline embedded copy, use full-size real screenshots of it (one showing labels, one showing a source card on hover) and say so in your reply. Caption: "The same report in dev mode. Sample data."

## The types of deliverable

Four kinds are supported. Each part below is small: a bold name, then a short paragraph (the dashboard has two). No cards, no icons.

**A report.** One web page of charts, tables and a few plain sentences, in tabs if it needs them. Use it when you have something to say once: an answer, a review, a monthly readout. The figures inside its sentences come from the data, so next month it is rebuilt, not rewritten, and it packs into a single file you can email.

**A slide deck.** Slides built from work that already exists: a report, a dashboard, the project's own data. Use it when you have to stand up and present. The slides and their charts come from the same library, so the deck matches the report it came from, and it refreshes when the numbers change. It opens in a browser; it is not a PowerPoint file.

**A dashboard.** A place you come back to, not a one-off story. Use it when there is too much data for one page, or when different people need different cuts of it. It has a tab for each topic, and drop-downs and other filters that everything on the page answers to, reading the data live.

A dashboard can also hand out reports. Say your team has a trend dashboard with a dozen tabs, and the executives need something short. You choose two of the tabs, choose which drop-downs they get and which values, and one command writes a single file that opens with no server and no internet. A script writes that file from the dashboard, so the assistant never reads or writes the page itself.

**An Excel workbook.** For the people who want the numbers in Excel. A workbook is made in a house style: summary tabs first, an Assumptions tab holding every typed-in value so nothing is buried in a formula, and plain data tabs on the right with the query that produced them beside the data. Cosmo can also go the other way and map a workbook you inherited: what its tabs do, where its assumptions are and what a person has to do by hand, without reading the data rows into the chat. That map is the first step in turning an Excel process into a script.

## Key files

| File | What it does |
| --- | --- |
| `reports` | The skill that builds and refreshes a report |
| `presentation` | The skill that builds a deck |
| `dashboard` | The skill that builds a dashboard |
| `excel-work` | The skill for making and understanding workbooks |
| `dev-mode` | The skill behind the author's view |
| `page-map.json` | A page's title, order, tabs and look, in one small file |
| `design-library/` | The shared shelf the visuals come from |

Remove from the first build: the four product cards, the assemble animation, the two-bars visual and its button and meters, the imitation dev mode demo, the question headings.
