"""WORD: the report's title

Brief
- Question: WORD: the question this report answers
- For whom:
- Success: what the reader must be able to say or do after reading
- Sources:
- Assumptions:
"""

QUESTION = "WORD: the question this report answers"
FOR = ""           # the reader (the brief; not shown on the page)
# The page top's words (title, description, prepared by, date, logo) are in page-map.json, with the order of the sections
# and a purpose per section.

# The data: load.py (TABLES, SETTINGS). The tables: calculations/<topic>.py. A section's words: words/<topic>.json.

# The agreed answer. Every result is a placeholder: {<topic>.<table>.<figure>|format}, e.g. {paid.by_month.total|$brief}
ANSWER = {
    "headline": "",
    "basis": "",          # required: which date, compared with what, exclusions, data through when
    "bullets": [],       # optional
    "kpis": [],           # optional: ("Label", "{<topic>.<table>.<figure>|$brief}", "optional note")
}
