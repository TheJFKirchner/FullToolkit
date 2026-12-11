# Change the look

The look is two files in `theme/`. A section file holds none of it.

- Theme (colours, rounding, chart colour order): copy a library theme's CSS over `theme/theme.css`.
- Fonts: copy a library font set's CSS over `theme/fonts.css`.
- Which one: the `design-plus` skill's main page, "Which visual". The brief names one: that one.
- One colour or size changed for this dashboard: edit the value in `theme/theme.css`. Never in a section, never in `tool/`.
- The page top: `title`, `description` and `source` in the map.
- A tab's name or order: its `label`, and its place in the map's `tabs`.
- A chart's own look (bar width, labels, axes): its settings in the section file. `change-a-section.md`.
- A filter's control: `filters.md`.
- The layout of cards, tables and panels is the tool's: not changed for one dashboard. Wanted anyway: `not done:`, saying what.

## Refresh the tool

Only when asked. Copy `tool/`, `package.json`, `vite.config.js`, `app.yaml`, `requirements.txt` and `refresh.py` from `.claude/skills/dashboard/starter/`, file over file. Never over anything else. Then `npm install` and `python tool/check.py`.

## Then

- `python tool/check.py`.
- Your reply: what changed and which library item it came from.
