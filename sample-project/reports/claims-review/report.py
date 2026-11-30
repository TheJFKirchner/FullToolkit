"""Paid claims by month and claim type   (created 2026-11-30)

Brief
- Question: How did paid claims move by month and by claim type?
- For whom: toolkit testers
- Success: what the reader must be able to say or do after reading
- Sources:
- Assumptions:
"""

TITLE = "Paid claims by month and claim type"
QUESTION = "How did paid claims move by month and by claim type?"
FOR = "toolkit testers"           # the reader (the brief; not shown on the page)

# The page top (the masthead: `python run.py masthead MH-02` swaps it). Empty "" leaves a field out and the masthead
# closes up round it. DESCRIPTION and PERIOD may hold placeholders: "Data through {section_name.last_month}".
DESCRIPTION = "A sample report on made-up claims data."   # one or two lines under the title
PREPARED_BY = "Toolkit sample project"          # who made it: a team or a name
DATE = None               # None: the build date; or your own words ("Updated 3 July")
PERIOD = "Data through September 2026"               # the data's period: "Data through June"
LOGO = ""                 # an image file beside this report (.svg follows the theme's colours), or ""

# name -> file, or a function returning a DataFrame. Paths are relative to this report folder.
# Sections call src("name"). A .sql file needs run_query(sql) below.
SOURCES = {'claims': '../../inputs/claims.csv'}
PARAMS = {}               # only where this report differs from DEFAULTS in sections/_shared.py
KEEP = []                 # sources to save in data/ and reuse until --refresh (slow queries only)
# The design library, for add-section --use and theme (searched for when empty or moved).
LIBRARY = "../../../design-library"

# The agreed answer. Every result is a placeholder: {section_name.metric:format}
ANSWER = {
    "headline": "Paid claims totalled {paid_by_month.total:$short} over {paid_by_month.groups} months, led by {paid_by_type.largest_label} claims",
    "basis": "Paid date, paid claims only, October 2024 to September 2026",          # required: which date, compared with what, exclusions, data through when
    "bullets": [],       # optional
    "kpis": [],           # optional: ("Label", "{section_name.metric:$short}", "optional note")
}

# The order of the sections; each one is a file in sections/. `python run.py add-section` adds one.
# Page look: `python run.py theme TH-02`; frame: `python run.py shell SH-02`; spacing: the top of page.html.
SECTIONS = [
    "s1_paid_by_month",
    "s2_paid_by_type",
]

# Reader inputs: control name -> "masthead" (under it) or a section id. `python run.py add-control` adds one.
CONTROLS = {
    "view": "masthead",
}

# Summaries and notes: text name -> "masthead", "in <section id>" or "after <section id>". `python run.py add-text`
# adds one. A summary under the masthead takes the answer box's place and its headline and basis from ANSWER.
TEXTS = {
    "summary": "after s2_paid_by_type",
}


# Only when a source is a .sql file. Must return a pandas DataFrame.
# def run_query(sql):
#     import pandas as pd
#     ...
