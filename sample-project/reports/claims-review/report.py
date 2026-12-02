"""Paid claims by month and claim type   (created 2026-11-30)

Brief
- Question: How did paid claims move by month and by claim type?
- For whom: toolkit testers
- Success: what the reader must be able to say or do after reading
- Sources:
- Assumptions:
"""

QUESTION = "How did paid claims move by month and by claim type?"
FOR = "toolkit testers"           # the reader (the brief; not shown on the page)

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


# Only when a source is a .sql file. Must return a pandas DataFrame.
# def run_query(sql):
#     import pandas as pd
#     ...
