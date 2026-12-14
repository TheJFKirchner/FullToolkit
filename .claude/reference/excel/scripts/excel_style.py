# Write Excel workbooks in one fixed house style, and check a workbook against it.
# Run: python excel_style.py help | from-csv <csv> <out.xlsx> --grain <col> [--total] [--title T] [--sql <file>]... | check <xlsx> | copy-to <folder>
# Reads: only a CSV (from-csv) or an .xlsx (check; at most 5 rows of any data tab). Writes: the .xlsx given, or a copy of this file.
# Kept scripts: run `python excel_style.py copy-to <project folder>` once; the script then does `from excel_style import ...`
# from beside itself, with no path back to the skill. `help` prints every function's signature and docstring.
import argparse
import csv
import math
import re
import sys
from dataclasses import dataclass, field

from openpyxl import Workbook, load_workbook
from openpyxl.chart import BarChart, LineChart, PieChart, Reference
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter as L
from openpyxl.workbook.defined_name import DefinedName

HEAD = "1F3864"          # header fill: dark blue
GRAIN = "F8E0C0"         # grain column fill: light orange-tan
TAB = {"view": "2E75B6", "assumptions": "F2A33A", "data": "7F7F7F"}
KIND_RANK = {"view": 0, "assumptions": 1, "data": 2}
MAX_ROWS = 50000
THIN, THICK = Side(style="thin"), Side(style="thick")


def _fill(hex_):
    return PatternFill("solid", start_color=hex_, end_color=hex_)


def _border(top=THIN, bottom=THIN):
    return Border(left=THIN, right=THIN, top=top, bottom=bottom)


@dataclass
class Book:
    wb: Workbook
    views: list = field(default_factory=list)
    data: dict = field(default_factory=dict)      # tab -> (headers, n rows)
    assumptions: bool = False
    warnings: list = field(default_factory=list)


@dataclass
class View:
    ws: object
    row: int = 1
    maxcol: int = 1


@dataclass
class Table:
    ws: object
    header_row: int
    first: int
    last: int
    total_row: int
    left: int
    headers: list
    grain_col: int


def _q(name):
    return "'" + name.replace("'", "''") + "'"


def _numeric(v):
    return (isinstance(v, (int, float)) and not isinstance(v, bool)) or (isinstance(v, str) and v.startswith("="))


def _clean(v):
    """Turn pandas/numpy missing values into None so openpyxl can write them."""
    try:
        if v != v or (hasattr(v, "isoformat") and str(v) == "NaT"):
            return None
    except (TypeError, ValueError):
        pass
    return v.item() if hasattr(v, "item") and not hasattr(v, "isoformat") else v


def _norm(rows, headers=None):
    """Return (headers, list of row lists) from a DataFrame, numpy array, list of dicts or list of lists."""
    headers = None if headers is None else [str(h) for h in list(headers)]
    if hasattr(rows, "columns") and hasattr(rows, "iloc"):          # DataFrame
        cols = [str(c) for c in rows.columns]
        if headers is not None and all(h in cols for h in headers):  # headers pick/order columns
            rows = rows[[c for c in rows.columns if str(c) in headers]][[c for c in rows.columns if str(c) in headers]]
            idx = {str(c): i for i, c in enumerate(rows.columns)}
            vals = rows.values.tolist()
            return headers, [[_clean(r[idx[h]]) for h in headers] for r in vals]
        vals = rows.values.tolist()
        return (headers or cols), [[_clean(v) for v in r] for r in vals]   # headers rename in order
    rows = [r if isinstance(r, dict) else [_clean(v) for v in list(r)] for r in list(rows)]
    if rows and isinstance(rows[0], dict):
        headers = headers or list(rows[0].keys())
        return headers, [[_clean(r.get(h)) for h in headers] for r in rows]
    if headers is None:
        headers, rows = [str(h) for h in rows[0]], rows[1:]
    return headers, rows


def _style(ws, top, left, headers, nbody, grain, has_total, formats):
    """Apply header, borders, grain fill, total row, number formats and widths to one table."""
    ncols, last = len(headers), top + nbody + (1 if has_total else 0)
    hfont, hfill = Font(bold=True, color="FFFFFF"), _fill(HEAD)
    gfill, gborder, box = _fill(GRAIN), _border(), _border()
    for j in range(ncols):
        c = ws.cell(top, left + j)
        c.font, c.fill, c.border = hfont, hfill, box
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    fmt_cols = {j: formats[h] for j, h in enumerate(headers) if h in formats}
    tot_b, above_b = _border(top=THICK), _border(bottom=THICK)
    bold = Font(bold=True)
    for r in range(top + 1, last + 1):
        is_total = has_total and r == last
        b = tot_b if is_total else (above_b if has_total and r == last - 1 and r > top else box)
        for j in range(ncols):
            c = ws.cell(r, left + j)
            c.border = b
            if grain is not None and j == grain:
                c.fill = gfill
            if is_total:
                c.font = bold
            if j in fmt_cols:
                c.number_format = fmt_cols[j]
    for j, h in enumerate(headers):
        w = max(10, min(40, len(str(h)) + 2))
        if nbody and not (isinstance(ws.cell(top + 1, left + j).value, str) and ws.cell(top + 1, left + j).value.startswith("=")):
            w = max(w, min(40, len(str(ws.cell(top + 1, left + j).value or "")) + 2))
        elif nbody:
            w = max(w, 14)
        cur = ws.column_dimensions[L(left + j)].width or 0
        ws.column_dimensions[L(left + j)].width = max(cur, w)


def new_workbook():
    """Start a workbook; takes no arguments and returns the book every other call needs.
    book = new_workbook()
    view = add_view_tab(book, "Summary")
    """
    wb = Workbook()
    wb.remove(wb.active)
    return Book(wb)


def add_data_tab(book, name, rows, headers=None, grain=None, formats=None, sql=None):
    """Add data tab `name` (shown last, grey tab) from `rows`: a DataFrame, list of dicts or list of rows.
    headers: names (for a DataFrame, columns to pick, or new names in order; else the first row is the header).
    The tab is plain: no fill, bold, borders, number formats, widths or freeze panes; gridlines stay on.
    grain and formats are accepted for old callers and do nothing. sql: one query string or a list of them; each is
    written whole (line breaks kept) in one cell, in row 1 of the column three columns right of the table, several
    one under another (table ends in F: I1, I2, ...). Prints WARNING: above 50,000 rows and still writes.
    Data tabs hold no formulas and are never read back.
    add_data_tab(book, "Data", rows, headers=["Product", "Revenue"], sql="select product, revenue from sales")
    rev = data_range(book, "Data", "Revenue")   # use in view formulas
    """
    headers, rows = _norm(rows, headers)
    ws = book.wb.create_sheet(name)
    ws.sheet_properties.tabColor = TAB["data"]
    ws.append(headers)
    for r in rows:
        ws.append(r)
    queries = [sql] if isinstance(sql, str) else list(sql or [])
    for i, q in enumerate(queries):
        ws.cell(1 + i, len(headers) + 3).value = q
    book.data[name] = (headers, len(rows))
    if len(rows) > MAX_ROWS:
        msg = f"WARNING: data tab '{name}' has {len(rows):,} rows (over {MAX_ROWS:,}); written anyway"
        book.warnings.append(msg)
        print(msg)
    return ws


def data_range(book, tab, column):
    """Absolute range of column `column` of data tab `tab`, for hand-written formulas; book from new_workbook.
    rev = data_range(book, "Data", "Revenue")   # 'Data'!$C$2:$C$201
    """
    headers, n = book.data[tab]
    c = L(headers.index(column) + 1)
    return f"{_q(tab)}!${c}$2:${c}${n + 1}"


def data_sum(book, tab, value, by=None, key_cell=None, conditions=None):
    """Formula text summing data column `value` of data tab `tab`, for rows meeting every condition.
    `by` + `key_cell`: one equals condition ({r} in key_cell = the table row, e.g. "A{r}").
    `conditions`: more, as (column, cell) or (column, cell, op); op is "=" (default), "starts" (text starts with the
    cell's value), "contains", ">", ">=", "<" or "<="; `cell` is a cell reference or assumption name, never a typed number.
    No condition: a plain SUM. Typed-number rule: never type a number into the result.
    data_sum(book, "Data", "Revenue", by="Product", key_cell="A{r}", conditions=[("Month", "Report_Year", "starts")])
    data_sum(book, "Data", "Units")   # =SUM of the whole column
    """
    conds = ([(by, key_cell)] if by else []) + list(conditions or [])
    v = data_range(book, tab, value)
    if not conds:
        return f"=SUM({v})"
    parts = []
    for c in conds:
        col, cell, op = (c[0], c[1], c[2] if len(c) > 2 else "=")
        crit = {"=": cell, "starts": f'{cell}&"*"', "contains": f'"*"&{cell}&"*"'}.get(op, f'"{op}"&{cell}')
        parts.append(f"{data_range(book, tab, col)},{crit}")
    return f"=SUMIFS({v},{','.join(parts)})"


def add_assumptions(book, items, name="Assumptions"):
    """Add the Assumptions tab (call once, `name` stays "Assumptions"). `items`: (name, label, value, note[, number
    format]); each value becomes a named cell. Every typed number in the workbook lives here; formulas use the name.
    Typed-number rule: `check` fails any typed number in a formula except 0 and 1.
    add_assumptions(book, [("Cost_Rate", "Cost as share of revenue", 0.62, "Finance estimate, 2026")])
    # then in formulas: =B5*Cost_Rate
    """
    if book.assumptions:
        raise ValueError("Assumptions tab already added; pass all items in one call")
    ws = book.wb.create_sheet(name)
    ws.sheet_properties.tabColor = TAB["assumptions"]
    ws.sheet_view.showGridLines = False
    headers = ["Name", "Label", "Value", "Note"]
    for j, h in enumerate(headers):
        ws.cell(1, j + 1, h)
    fmts = {}
    for i, it in enumerate(items):
        nm, label, value, note = it[:4]
        if not re.match(r"^[A-Za-z_][A-Za-z0-9_.]*$", nm) or re.match(r"^[A-Za-z]{1,3}\d+$", nm):
            raise ValueError(f"bad assumption name: {nm}")
        if not label or not note:
            raise ValueError(f"assumption {nm} needs a label and a note")
        r = i + 2
        for j, v in enumerate([nm, label, value, note]):
            ws.cell(r, j + 1, v)
        if len(it) > 4:
            ws.cell(r, 3).number_format = it[4]
        ref = f"{_q(name)}!$C${r}"
        try:
            book.wb.defined_names[nm] = DefinedName(nm, attr_text=ref)
        except TypeError:
            book.wb.defined_names.append(DefinedName(nm, attr_text=ref))
    _style(ws, 1, 1, headers, len(items), 0, False, {})
    ws.column_dimensions["B"].width = 36
    ws.column_dimensions["D"].width = 50
    book.assumptions = True
    return ws


def add_view_tab(book, name, commentary=None):
    """Add view tab `name` (blue, read first). commentary: text or list of lines, put at the very top under a
    "Commentary" label; None for none. Returns the view that write_table and add_chart take.
    view = add_view_tab(book, "Summary", commentary=["Revenue is led by Widgets."])
    """
    ws = book.wb.create_sheet(name)
    ws.sheet_properties.tabColor = TAB["view"]
    ws.sheet_view.showGridLines = False
    v = View(ws)
    if commentary:
        lines = [commentary] if isinstance(commentary, str) else list(commentary)
        ws.cell(1, 1, "Commentary").font = Font(bold=True, size=12)
        for i, t in enumerate(lines):
            ws.cell(2 + i, 1, t)
        v.row = 2 + len(lines) + 1
    book.views.append(ws)
    return v


def write_table(book, view, headers, rows, grain, total=False, formats=None, footnote=None, title=None,
                total_cols=None, total_formulas=None, ratios=None):
    """Write a styled table on view tab `view` (from add_view_tab); returns a Table for add_chart.
    headers/rows: header names and rows (lists, dicts or a DataFrame; headers may be None for a DataFrame or when
    the first row is the header). A cell string starting '=' is a formula; {r} = its row.
    grain: header of the "by" column (tan fill). total: add a Total row: every numeric column is summed by itself,
    ratio columns are total over total; total_cols: sum only these; total_formulas: {header: formula with {first},
    {last}, {r}} for any other column. ratios: {header: (numerator header, denominator header)}: that column is
    numerator over denominator in every row (leave its cell None). formats: {header: number format}.
    footnote: small italic line under the table. title: bold label above it.
    Typed-number rule: a view cell holds no typed number and a formula only 0 or 1 as a typed number; put every
    other value on the Assumptions tab and use its name.
    t = write_table(book, view, ["Product", "Revenue", "Cost", "Cost share"], rows, grain="Product", total=True, ratios={"Cost share": ("Cost", "Revenue")})
    t = write_table(book, view, df, None, grain="Product", footnote="Source: invented rows")
    """
    headers, rows = _norm(rows, headers)
    if grain not in headers:
        raise ValueError(f"grain column {grain!r} not in headers")
    g, ws, formats = headers.index(grain), view.ws, formats or {}
    top = view.row
    if title:
        ws.cell(top, 1, title).font = Font(bold=True, size=12)
        top += 1
    left, n = 1, len(rows)
    first, last = top + 1, top + n
    for j, h in enumerate(headers):
        ws.cell(top, left + j, h)
    ratios = ratios or {}
    for h in ratios:
        formats.setdefault(h, "0.0%")
    for i, row in enumerate(rows):
        r = first + i
        for j, v in enumerate(row):
            if isinstance(v, str) and v.startswith("="):
                v = v.replace("{r}", str(r))
            ws.cell(r, left + j, v)
        for h, (nu, de) in ratios.items():
            ws.cell(r, left + headers.index(h), f'=IFERROR({L(left + headers.index(nu))}{r}/{L(left + headers.index(de))}{r},"")')
    trow = None
    if total and n:
        trow = last + 1
        tf = total_formulas or {}
        if total_cols is None:
            total_cols = [h for j, h in enumerate(headers) if j != g and h not in tf and h not in ratios and any(_numeric(x[j]) for x in rows)]
        ws.cell(trow, left + g, "Total")
        for h in total_cols:
            c = L(left + headers.index(h))
            ws.cell(trow, left + headers.index(h), f"=SUM({c}{first}:{c}{last})")
        for h, (nu, de) in ratios.items():
            ws.cell(trow, left + headers.index(h),
                    f'=IFERROR({L(left + headers.index(nu))}{trow}/{L(left + headers.index(de))}{trow},"")')
        for h, f in tf.items():
            ws.cell(trow, left + headers.index(h),
                    f.replace("{r}", str(trow)).replace("{first}", str(first)).replace("{last}", str(last)))
    _style(ws, top, left, headers, n, g, trow is not None, formats)
    end = trow or last
    if footnote:
        c = ws.cell(end + 1, left, footnote)
        c.font = Font(italic=True, size=8)
    view.row = end + (2 if footnote else 1) + 1
    view.maxcol = max(view.maxcol, left + len(headers) - 1)
    return Table(ws, top, first, last, trow, left, headers, left + g)


def add_chart(book, view, table, kind="bar", title=None, values=None, width=15, height=7.5):
    """Chart `table` (from write_table) on `view`: kind "bar", "line" or "pie"; title; values: headers to plot (default
    every numeric column; pie takes the first); width, height in cm. Placed right of the table, clear of every cell.
    add_chart(book, view, t, kind="bar", title="Revenue by product", values=["Revenue"])
    """
    ws = view.ws
    if values is None:
        first_row = [ws.cell(table.first, table.left + j).value for j in range(len(table.headers))]
        values = [h for j, h in enumerate(table.headers) if table.left + j != table.grain_col and _numeric(first_row[j])]
    ch = {"bar": BarChart, "line": LineChart, "pie": PieChart}[kind]()
    if kind == "pie":
        values = values[:1]
    for h in values:
        col = table.left + table.headers.index(h)
        ch.add_data(Reference(ws, min_col=col, min_row=table.header_row, max_row=table.last), titles_from_data=True)
    ch.set_categories(Reference(ws, min_col=table.grain_col, min_row=table.first, max_row=table.last))
    if title:
        ch.title = title
    if kind != "pie":
        ch.x_axis.delete = False
        ch.y_axis.delete = False
    ch.width, ch.height = width, height
    col = table.left + len(table.headers) + 1
    ws.add_chart(ch, f"{L(col)}{table.header_row}")
    view.row = max(view.row, table.header_row + math.ceil(height / 0.53) + 2)
    return ch


def finish(book, path):
    """Order the tabs (views, Assumptions, data), save `book` to `path` (.xlsx), print a summary and any warnings.
    finish(book, "out/report.xlsx")
    """
    wb = book.wb
    order = [s for s in wb._sheets if s.sheet_properties.tabColor and s.sheet_properties.tabColor.rgb[-6:] == TAB["view"]]
    order += [s for s in wb._sheets if s.sheet_properties.tabColor and s.sheet_properties.tabColor.rgb[-6:] == TAB["assumptions"]]
    order += [s for s in wb._sheets if s.sheet_properties.tabColor and s.sheet_properties.tabColor.rgb[-6:] == TAB["data"]]
    wb._sheets = order
    wb.active = 0
    if not book.views:
        book.warnings.append("WARNING: no view tab: people have nothing to read")
        print(book.warnings[-1])
    wb.save(path)
    print(f"Saved {path}: view tabs {[s.title for s in book.views]}; "
          f"assumptions {'yes' if book.assumptions else 'no'}; "
          f"data tabs {[f'{k} ({v[1]:,} rows)' for k, v in book.data.items()]}")
    for w in book.warnings:
        print(w)


# ---------------------------------------------------------------- checker

def _is_fill(c, hex_):
    return c.fill is not None and c.fill.fill_type == "solid" and str(c.fill.fgColor.rgb)[-6:] == hex_


def _kind(ws):
    tc = ws.sheet_properties.tabColor
    rgb = str(tc.rgb)[-6:] if tc is not None and tc.rgb else ""
    for k, v in TAB.items():
        if v == rgb:
            return k
    return None


def _find_tables(ws, maxrow):
    out, r = [], 1
    maxr = min(ws.max_row, maxrow) if maxrow else ws.max_row
    while r <= maxr:
        cols = [c.column for c in ws[r] if _is_fill(c, HEAD)]
        if not cols:
            r += 1
            continue
        left = right = cols[0]
        while right + 1 in cols:
            right += 1
        rr = r + 1
        while rr <= maxr and ws.cell(rr, left).border.left.style:
            rr += 1
        out.append((r, left, right, rr - 1))
        r = rr
    return out


def _literals(formula):
    f = re.sub(r'"[^"]*"', "", formula)
    f = re.sub(r"(?:'[^']*'|[A-Za-z_][\w.]*)!", "", f)
    f = re.sub(r"\$?[A-Za-z]{1,3}\$?\d+", "", f)
    f = re.sub(r"[A-Za-z_][\w.]*", "", f)
    return [x for x in re.findall(r"\d+(?:\.\d+)?", f) if float(x) not in (0.0, 1.0)]


def check(path):
    """Check the .xlsx at `path`; prints PASS/FAIL per rule with the cell or tab at fault; returns the failure count.
    Typed-number rule: no typed number in a formula except 0 and 1; none in a view table when a data tab exists.
    Reads at most 5 rows of any data tab.
    Data tabs must be plain: a fill, bold or border on a table cell (first 5 rows) fails; styling, widths and gridlines
    are not required. The SQL cells three columns right of the table are not part of the table.
    check("out/report.xlsx")
    """
    wb = load_workbook(path)
    kinds = {ws.title: _kind(ws) for ws in wb.worksheets}
    has_data = any(k == "data" for k in kinds.values())
    fails = {}
    notes = {}

    def bad(rule, where):
        fails.setdefault(rule, []).append(where)

    rules = ["Tab colours", "Tab order", "Gridlines off", "Table header", "Table borders", "Grain column",
             "Total row", "Assumptions named", "No typed numbers in formulas", "View figures are formulas",
             "Commentary on top", "Footnote under table", "Chart clear of cells", "Data tab plain", "Data tab size"]
    ranks = []
    for ws in wb.worksheets:
        k = kinds[ws.title]
        if k is None:
            bad("Tab colours", f"tab '{ws.title}' has no house tab colour")
            continue
        if ws.title == "Assumptions" and k != "assumptions":
            bad("Tab colours", "tab 'Assumptions' has the wrong colour")
        if k == "assumptions" and ws.title != "Assumptions":
            bad("Tab colours", f"assumptions-coloured tab '{ws.title}' is not named Assumptions")
        ranks.append((KIND_RANK[k], ws.title))
    for (a, an), (b, bn) in zip(ranks, ranks[1:]):
        if b < a:
            bad("Tab order", f"'{bn}' should come before '{an}'")
    for ws in wb.worksheets:
        if kinds[ws.title] != "data" and ws.sheet_view.showGridLines is not False:
            bad("Gridlines off", f"tab '{ws.title}'")

    tables = {}
    for ws in wb.worksheets:
        k = kinds[ws.title]
        if k == "data":
            tables[ws.title] = []
            n = 0
            while ws.cell(1, n + 1).value is not None:
                n += 1
            if n == 0:
                bad("Data tab plain", f"tab '{ws.title}' has no header row")
            for r in range(1, min(ws.max_row, 5) + 1):
                for col in range(1, n + 1):
                    c = ws.cell(r, col)
                    b = c.border
                    if c.fill.fill_type or c.font.b or any(getattr(b, e).style for e in ("left", "right", "top", "bottom")):
                        bad("Data tab plain", f"{ws.title}!{c.coordinate} has a fill, bold or border")
            continue
        tbs = _find_tables(ws, None)
        tables[ws.title] = tbs
        if not tbs:
            bad("Table header", f"tab '{ws.title}' has no dark-blue header row")
        for (top, left, right, last) in tbs:
            for col in range(left, right + 1):
                c = ws.cell(top, col)
                if not (c.font.b and c.font.color is not None and str(c.font.color.rgb)[-6:] == "FFFFFF"):
                    bad("Table header", f"{ws.title}!{c.coordinate} not bold white")
            for r in range(top, last + 1):
                for col in range(left, right + 1):
                    b = ws.cell(r, col).border
                    if not (b.left.style and b.right.style and b.top.style and b.bottom.style):
                        bad("Table borders", f"{ws.title}!{ws.cell(r, col).coordinate}")
            body = range(top + 1, last + 1)
            if k != "data":
                ok = False
                for col in range(left, right + 1):
                    if body and all(_is_fill(ws.cell(r, col), GRAIN) and ws.cell(r, col).border.right.style == "thin" for r in body):
                        ok = True
                if not ok:
                    bad("Grain column", f"{ws.title}!{ws.cell(top, left).coordinate} table has no tan grain column with a thin right border")
            tot = [r for r in body if any(ws.cell(r, col).value == "Total" for col in range(left, right + 1))]
            for r in tot:
                if r != last:
                    bad("Total row", f"{ws.title}!row {r} 'Total' is not the last row")
                for col in range(left, right + 1):
                    c = ws.cell(r, col)
                    if not c.font.b or c.border.top.style != "thick":
                        bad("Total row", f"{ws.title}!{c.coordinate} not bold with thick top border")

    if "Assumptions" in wb.sheetnames:
        ws = wb["Assumptions"]
        names = {}
        for nm, dn in wb.defined_names.items():
            names[dn.attr_text.replace("$", "").replace("'", "")] = nm
        for r in range(2, ws.max_row + 1):
            if ws.cell(r, 3).value is None:
                continue
            if f"Assumptions!C{r}" not in names:
                bad("Assumptions named", f"Assumptions!C{r} has no defined name")
            if not ws.cell(r, 2).value:
                bad("Assumptions named", f"Assumptions!B{r} label empty")
            if not ws.cell(r, 4).value:
                bad("Assumptions named", f"Assumptions!D{r} note empty")
    else:
        notes["Assumptions named"] = "no Assumptions tab"

    for ws in wb.worksheets:
        if kinds[ws.title] == "data":
            continue
        for row in ws.iter_rows():
            for c in row:
                v = c.value
                if isinstance(v, str) and v.startswith("="):
                    lit = _literals(v)
                    if lit:
                        bad("No typed numbers in formulas", f"{ws.title}!{c.coordinate} has {','.join(lit)}")
        if kinds[ws.title] == "view" and has_data:
            for (top, left, right, last) in tables[ws.title]:
                for r in range(top + 1, last + 1):
                    for col in range(left, right + 1):
                        v = ws.cell(r, col).value
                        if isinstance(v, (int, float)) and not isinstance(v, bool):
                            bad("View figures are formulas", f"{ws.title}!{ws.cell(r, col).coordinate} typed number")
    if not has_data:
        notes["View figures are formulas"] = "no data tab in workbook"

    for ws in wb.worksheets:
        if kinds[ws.title] != "view":
            continue
        tbs = tables[ws.title]
        crow = None
        ends = {(last + 1, left) for (_, left, _, last) in tbs}
        for row in ws.iter_rows():
            for c in row:
                if c.value == "Commentary" and crow is None:
                    crow = c.row
                if c.value is not None and c.font.i:
                    if (c.row, c.column) not in ends or (c.font.sz or 11) > 9:
                        bad("Footnote under table", f"{ws.title}!{c.coordinate} italic text not a small note directly under a table")
        if crow is not None:
            for row in (ws.iter_rows(max_row=crow - 1) if crow > 1 else []):
                for c in row:
                    if c.value is not None:
                        bad("Commentary on top", f"{ws.title}!{c.coordinate} sits above the Commentary label")
            if any(t[0] < crow for t in tbs):
                bad("Commentary on top", f"{ws.title}: a table sits above the Commentary label")
        else:
            notes["Commentary on top"] = "no commentary"
        for ch in ws._charts:
            a = ch.anchor
            fc, fr = a._from.col, a._from.row
            if getattr(a, "to", None) is not None:
                tc, tr = a.to.col, a.to.row
            else:
                w = getattr(a.ext, "width", None) or a.ext.cx
                h = getattr(a.ext, "height", None) or a.ext.cy
                wpx, hpx = w / 9525, h / 9525
                tc, acc = fc, 0
                while acc < wpx:
                    cw = ws.column_dimensions[L(tc + 1)].width or 8.43
                    acc += cw * 7 + 5
                    tc += 1
                tr, acc = fr, 0
                while acc < hpx:
                    rh = ws.row_dimensions[tr + 1].height or 15
                    acc += rh * 4 / 3
                    tr += 1
            for row in ws.iter_rows(min_row=fr + 1, max_row=tr + 1, min_col=fc + 1, max_col=tc + 1):
                for c in row:
                    if c.value is not None or c.border.left.style:
                        bad("Chart clear of cells", f"{ws.title}!{c.coordinate} is under a chart")
    if not any(ws._charts for ws in wb.worksheets):
        notes["Chart clear of cells"] = "no chart"

    warn = []
    for ws in wb.worksheets:
        if kinds[ws.title] == "data" and ws.max_row - 1 > MAX_ROWS:
            warn.append(f"WARNING: data tab '{ws.title}' has {ws.max_row - 1:,} rows (over {MAX_ROWS:,})")

    nfail = 0
    for rule in rules[:-1]:
        if rule in fails:
            nfail += 1
            w = fails[rule]
            more = f" (+{len(w) - 4} more)" if len(w) > 4 else ""
            print(f"FAIL  {rule}: " + "; ".join(w[:4]) + more)
        else:
            print(f"PASS  {rule}" + (f" ({notes[rule]})" if rule in notes else ""))
    print("PASS  Data tab size" if not warn else "\n".join(warn))
    print(f"{len(rules) - nfail} rules pass, {nfail} fail" + (" (with warnings)" if warn else ""))
    return nfail


def from_csv(csv_path, out, grain, total=False, title=None, sql_files=None):
    """Turn one CSV into a styled one-table workbook. csv_path: input; out: .xlsx to write; grain: the "by" column;
    total: add a Total row; title: label above the table. Figures are typed values (the CSV is the data).
    sql_files: paths of text files, each one query: then the CSV rows also go on a plain "Data" tab with the queries
    beside it, and the view's figures become formulas over that tab.
    from_csv("sales.csv", "sales.xlsx", grain="Product", total=True, sql_files=["sales.sql"])
    """
    with open(csv_path, newline="", encoding="utf-8-sig") as f:
        rd = list(csv.reader(f))
    headers, body = rd[0], rd[1:]
    if grain not in headers:
        sys.exit(f"grain column {grain!r} not in CSV columns {headers}")
    g = headers.index(grain)

    def conv(j, s):
        if s == "":
            return None
        if j == g:
            return s
        for t in (int, float):
            try:
                return t(s)
            except ValueError:
                pass
        return s

    rows = [[conv(j, s) for j, s in enumerate(r)] for r in body]
    book = new_workbook()
    view = add_view_tab(book, "Table")
    if sql_files:
        queries = []
        for p in sql_files:
            with open(p, encoding="utf-8-sig") as f:
                queries.append(f.read())
        add_data_tab(book, "Data", rows, headers=headers, sql=queries)
        gl = L(g + 1)
        vrows = []
        for i, r in enumerate(rows):
            vrows.append([v if (j == g or not _numeric(v)) else data_sum(book, "Data", headers[j], by=grain, key_cell=f"${gl}{{r}}")
                          for j, v in enumerate(r)])
        rows = vrows
    write_table(book, view, headers, rows, grain=grain, total=total, title=title)
    finish(book, out)


def help_text():
    """Print every public function's signature and docstring."""
    import inspect
    for f in (new_workbook, add_data_tab, data_range, data_sum, add_assumptions, add_view_tab, write_table,
              add_chart, finish, check, from_csv, copy_to):
        print(f"{f.__name__}{inspect.signature(f)}")
        print(inspect.getdoc(f) or "")
        print()
    print("Command line: python excel_style.py help | from-csv <csv> <out.xlsx> --grain <col> [--total] [--title T] [--sql <file>]... | check <xlsx> | copy-to <folder>")


def copy_to(folder):
    """Copy this module into `folder` (a project folder) so scripts there `from excel_style import ...` from beside it.
    copy_to("my-project/analytics")
    """
    import os
    import shutil
    os.makedirs(folder, exist_ok=True)
    dest = os.path.join(folder, "excel_style.py")
    shutil.copyfile(os.path.abspath(__file__), dest)
    print(f"Copied to {dest}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("from-csv")
    p.add_argument("csv")
    p.add_argument("out")
    p.add_argument("--grain", required=True)
    p.add_argument("--total", action="store_true")
    p.add_argument("--title")
    p.add_argument("--sql", action="append", default=[])
    sub.add_parser("help")
    p = sub.add_parser("copy-to")
    p.add_argument("folder")
    p = sub.add_parser("check")
    p.add_argument("xlsx")
    a = ap.parse_args()
    if a.cmd == "help":
        help_text()
    elif a.cmd == "copy-to":
        copy_to(a.folder)
    elif a.cmd == "from-csv":
        from_csv(a.csv, a.out, a.grain, a.total, a.title, a.sql)
    else:
        sys.exit(1 if check(a.xlsx) else 0)
