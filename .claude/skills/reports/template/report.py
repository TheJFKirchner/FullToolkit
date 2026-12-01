"""__TITLE__   (created __DATE__)

Brief
- Question: __QUESTION__
- For whom: __FOR__
- Success: what the reader must be able to say or do after reading
- Sources:
- Assumptions:
"""

QUESTION = "__QUESTION__"
FOR = "__FOR__"           # the reader (the brief; not shown on the page)
# The page top (title, description, who, when, period, logo) is typed in page.html's masthead block.

# name -> file, or a function returning a DataFrame. Paths are relative to this report folder.
# Sections call src("name"). A .sql file needs run_query(sql) below.
SOURCES = {}
PARAMS = {}               # only where this report differs from DEFAULTS in sections/_shared.py
KEEP = []                 # sources to save in data/ and reuse until --refresh (slow queries only)
# The design library, for add-section --use and theme (searched for when empty or moved).
LIBRARY = ""

# The agreed answer. Every result is a placeholder: {section_name.metric:format}
ANSWER = {
    "headline": "",
    "basis": "",          # required: which date, compared with what, exclusions, data through when
    "bullets": [],       # optional
    "kpis": [],           # optional: ("Label", "{section_name.metric:$short}", "optional note")
}

# The order of the sections; each one is a file in sections/. `python run.py add-section` adds one.
# Page look: `python run.py theme TH-02`; frame: `python run.py shell SH-02`; spacing: the top of page.html.
SECTIONS = []

# Reader inputs: control name -> "masthead" (under it) or a section id. `python run.py add-control` adds one; what each
# value shows is listed in the control's own file (data-shows).
CONTROLS = {}

# Summaries and notes (texts/NAME.visual.js): text name -> "masthead", "in <section id>" or "after <section id>".
# `python run.py add-text` adds one. A summary under the masthead takes the answer box's place.
TEXTS = {}


# Only when a source is a .sql file. Must return a pandas DataFrame.
# def run_query(sql):
#     import pandas as pd
#     ...
