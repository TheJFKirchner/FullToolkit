# A predefined report: this dashboard as one offline HTML file with a few filter values.
# Writes <project folder>/exports/example.html from the project's data as it is now.
# Run from the dashboard folder: python reports/example.py (no arguments). Copy this file per report and change the settings.
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from tool import export  # noqa: E402

NAME = "example"            # the file: exports/example.html
TITLE = "Example report"    # the title at the top; None keeps the dashboard's title
TABS = None                 # the tab ids to include, e.g. ["main"]; None: every tab
SECTIONS = None             # the section ids to include, e.g. ["S1"]; None: every section of those tabs
CAP = 100                   # the most filter combinations it works out; each one adds to the file's size

# Each filter the file offers, with its allowed values in the order shown; the file opens on the first.
# export.ALL is the filter's "all" choice: leave it out and the file has no "all" for that filter.
# A filter not named here is left off the file and its figures use every row.
# A range, date range, toggle or search takes its values as the page writes them: "100..500", "2026-01-01..2026-03-31", "off", "text".
# Values can be worked out here in plain Python first, e.g. the latest three months from the data, then listed below.
FILTERS = {
    "group": ["a", "b", export.ALL],
}

export.write(NAME, FILTERS, title=TITLE, tabs=TABS, sections=SECTIONS, cap=CAP)
