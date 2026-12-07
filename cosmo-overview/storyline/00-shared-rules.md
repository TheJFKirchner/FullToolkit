# Cosmo overview: rules every page follows (second version)

The first build was rejected: too long, too many small sections, question headings, and a product-page feel. This version is a plain, informative write-up.

## Who reads it

Colleagues who have never seen this repo. Many use Claude Code as a plain chat.

## Voice and shape

- Written by James, in the first person: "I set this up so that...". Plain, friendly, informative. Not marketing.
- Humble: Cosmo is only a name for this setup. Nothing in it is cutting edge.
- Each page: a title, an opening paragraph saying what this is and why I set it up, then at most four sections, then "Key files".
- Section headings are plain labels ("The interview"), never questions.
- Mostly text: short paragraphs and plain bullets or a table. It should read like a good internal write-up or documentation page.
- No hero graphics, no icon cards, no card grids, no numbered benefit tiles, no "Page N of 6" kickers, no decorative motion, no callout boxes except where the storyline says "note".
- Short. Do not add text, sections or visuals that the storyline does not list.

## The words (use exactly these)

| Say | Never say |
| --- | --- |
| main chat | orchestrator, planner, main agent |
| worker | subagent, helper, agent |
| skill | guide, playbook |
| the brain (its contents are "pages"; say once it is a wiki folder on disk) | |
| Claude Code on its own / Claude Code with Cosmo | |
| credits (made-up units, in the one animation that has a meter) | dollars |

- Never mention: a results log, a reviewer, a safety check, a branch, picking lines to promote.
- The running example: "Chart twelve months of claims trend and put it in a short report."
- The storyline's text is used as written, in its order. You write only captions, labels and alt text.

## Real examples, at real size

- Where the storyline says REAL, show the actual thing from this repo as a user would see it: the real file's content rendered as that file looks, or the real built page embedded at full reading width (a frame tall enough to use, scrolling inside if needed). Never a shrunken mock-up or a redrawn imitation.
- Sources are named in each storyline. All of them hold invented data, so they are safe to show; say "sample data" in the caption.
- A real built page that needs the internet (charts from a CDN) must be made to work offline first: pack it into one file (the `offline-html` skill at `.claude/skills/offline-html/` says how) and embed that copy, for example in a frame via `srcdoc`. If that cannot be done within your check budget, fall back to full-size real screenshots embedded in the page, and say so in your reply.
- A real markdown file is shown as rendered markdown inside a plain "file" frame with its file name on top. Trim a long file to the part that matters and mark the cut with "…".
- Read-only outside `cosmo-overview/`. Never change the sample project, the test wiki or the library.

## Animations

- Only the two the storylines name (main chat page, brain page). Each has a Next or Play button and a Reset, works at phone width, and shows its end state under `prefers-reduced-motion`.
- Everything else is static or is the real thing.

## Every page has

- The site header with the seven-page navigation, in this order and with these file names: Home `index.html`, Main chat and workers `main-chat.html`, The work loop `work-loop.html`, Deliverables `deliverables.html`, The design library `design-library.html`, The brain `brain.html`, Sharing through GitHub `github.html`.
- Last section: "Key files", the storyline's table.
- Plain "next page" and "home" text links under it.
- Footer line: "An overview for colleagues. Every page is a plain file and works offline."

## How it is built

- One standalone `.html` file per page in `cosmo-overview/`: all CSS and JavaScript inline, no network requests, opens offline from a double-click.
- Your page exists already from the first build. Rewrite it to this version: keep the site's colours, fonts, header and footer, keep any animation the storyline still names, remove everything else.
- A single reading column (about 70 characters wide) for text; real examples and the animation may be wider.
- Use the ui-ux-pro-max skill for readability and accessibility only (type scale, contrast, spacing, tap targets). Local files only; nothing sent to an outside service.
- Works at 1280px and 375px with nothing cut off.
- Touch no other page's file and no storyline file.

## Checking your page

- Hidden browser only (no visible window). Screenshots at 1280px and 375px, no console errors, no network requests, each interactive piece exercised. Two full checks at most; after the second, stop and report.
- Scratch and screenshots go in `storyline/_check/<page>/`.

## Reply

At most 10 lines: what each REAL example is and how it is embedded, the page's word count, the check result, anything you could not do or had to decide.
