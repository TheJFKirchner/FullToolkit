# Fills {figure|format} placeholders in words, by the same rules as the page's JavaScript (lib/format.js, host-runtime.js).
# Reads and writes nothing. The one Python filler: a report's build and a dashboard's Python commands both use it, and the
#   file is the same in the two starters (keep it so).
# Use: from pylib.fill import segments, render, refs, word_format, library_format, format_ok, WORD_FORMATS
# Formats: the word formats of lib/format.js (pct, money, compact, brief ...) and the library's number formats ($short,
#   .1%, ",", "$,.2" ...). A figure that is missing or has no known format is "[missing: ...]".
import math
import re

MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
NA = "n/a"
REF_RE = re.compile(r"\{([^{}]*)\}")
NOTE_RE = re.compile(r"\[\[(C\d+)\]\]")
LIB_SPEC = re.compile(r"^\+?((,|\$,|short|\$short)(\.[0-3])?|\$cents|\.[0-3]%)$")   # the library's number formats


def _num(v) -> bool:
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def _fixed(x: float, d: int) -> str:
    return f"{x:.{d}f}"


def _abbr(v: float) -> str:
    a = abs(v)
    div, unit = (1e9, "B") if a >= 1e9 else (1e6, "M") if a >= 1e6 else (1e3, "K") if a >= 1e3 else (1, "")
    s = _fixed(a / div, 1 if unit else 0)
    return (s[:-2] if s.endswith(".0") else s) + unit


def _digits(arg, default, hi, name):
    d = default if arg is None else arg
    try:
        n = int(d)
    except ValueError:
        raise ValueError(f'{name} decimals must be 0-{hi}, got "{arg}"')
    if not 0 <= n <= hi or str(n) != str(d).strip():
        raise ValueError(f'{name} decimals must be 0-{hi}, got "{arg}"')
    return n


def _round(v: float) -> int:   # Math.round
    return math.floor(v + 0.5)


def _brief(v, cur: bool, plus: bool) -> str:
    """The older reports' short form: one decimal under ten (4.2M, 9K), else whole (412K, 12M, 1,250); "$" before it with
    cur, a "+" before a positive value with plus."""
    if not _num(v):
        return NA
    neg, a, unit = v < 0, abs(v), ""
    for size, u in ((1e9, "B"), (1e6, "M"), (1e3, "K")):
        if a >= size:
            a, unit = a / size, u
            break
    s = (f"{a:.1f}".removesuffix(".0") if a < 10 else f"{a:,.0f}") + unit
    shown = bool(re.search(r"[1-9]", s))
    return ("-" if neg and shown else "+" if plus and v > 0 and shown else "") + ("$" if cur else "") + s


def word_format(fmt: str, v, arg=None) -> str:
    """lib/format.js FORMATS, in Python."""
    if fmt == "pct":
        d = _digits(arg, "1", 6, "pct")
        return f"{_fixed(abs(v) * 100, d)}%" if _num(v) else NA
    if fmt == "pts":
        d = _digits(arg, "1", 3, "pts")
        return f"{_fixed(abs(v) * 100, d)} points" if _num(v) else NA
    if fmt == "money":
        d = None if arg is None else _digits(arg, "0", 2, "money")
        if not _num(v):
            return NA
        d = d if d is not None else (2 if abs(v) < 100 else 0)
        return f"{'-' if v < 0 else ''}${abs(v):,.{d}f}"
    if fmt == "compact":
        return f"{'-' if v < 0 else ''}${_abbr(v)}" if _num(v) else NA
    if fmt == "short":
        return f"{'-' if v < 0 else ''}{_abbr(v)}" if _num(v) else NA
    if fmt in ("brief", "$brief", "+brief", "+$brief"):
        return _brief(v, "$" in fmt, fmt.startswith("+"))
    if fmt == "month":
        m = re.match(r"^(\d{4})-(\d{2})", str(v if v is not None else ""))
        if m:
            return f"{MONTHS[int(m.group(2)) - 1]} {m.group(1)}"
        return NA if v is None else str(v)
    if fmt == "int":
        return f"{_round(v):,}" if _num(v) else NA
    if fmt == "num":
        d = _digits(arg, "1", 6, "num")
        return f"{v:,.{d}f}" if _num(v) else NA
    if fmt == "change":
        d = _digits(arg, "1", 3, "change")
        if not _num(v):
            return NA
        return f"up {_fixed(v * 100, d)}%" if v > 0.005 else f"down {_fixed(-v * 100, d)}%" if v < -0.005 else "flat"
    if fmt == "direction":
        band = float(arg) if arg is not None else 0.5
        if not _num(v):
            return NA
        return "rose" if v > band / 100 else "fell" if v < -band / 100 else "was flat"
    if fmt == "signed":
        d = _digits(arg, "1", 3, "signed")
        return f"{'-' if v < 0 else '+'}{_fixed(abs(v) * 100, d)}%" if _num(v) else NA
    if fmt == "name":
        return NA if v is None or v == "" else str(v)
    if fmt in DECK_FORMATS:
        return _deck_figure(v, fmt, arg)
    if fmt == "month_long":
        m = re.match(r"^(\d{4})-(\d{2})", str(v if v is not None else ""))
        if m and 1 <= int(m.group(2)) <= 12:
            return f"{MONTHS_LONG[int(m.group(2)) - 1]} {m.group(1)}"
        return NA if v is None else str(v)
    if fmt == "year":
        m = re.match(r"^(\d{4})(?!\d)", str(v if v is not None else ""))
        return m.group(1) if m else NA if v is None else str(v)
    raise KeyError(fmt)


WORD_FORMATS = ("pct", "pts", "money", "compact", "short", "brief", "$brief", "+brief", "+$brief", "month", "int", "num",
                "change", "direction", "signed", "name")

# The slide-deck tool's older formats no existing format prints character for character (lib/format.js deckFigure): $abbr /
#   abbr 4.2M, 41M, 412K, 45.67; $amount $1,209.46; percent 5.2% (a fraction, its minus kept); :N exactly N decimals (0-3);
#   "+" before shows the sign, "abs-" drops it (abs-amount: the size as "," prints it). month_long "March 2026", year "2026".
#   Rounds as the page does (half away from zero on the shortest decimal of the value).
MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November",
               "December"]
DECK_FORMATS = tuple(s + k for k in ("$abbr", "abbr", "$amount", "amount", "percent")
                     for s in (("abs-",) if k == "amount" else ("", "+", "abs-")))
WORD_FORMATS = WORD_FORMATS + DECK_FORMATS + ("month_long", "year")


def _loc(x: float, lo: int, hi: int) -> str:
    """JavaScript's x.toLocaleString("en-US", {minimumFractionDigits: lo, maximumFractionDigits: hi})."""
    from decimal import ROUND_HALF_UP, Decimal
    s = f"{Decimal(repr(float(x))).quantize(Decimal(1).scaleb(-hi), rounding=ROUND_HALF_UP):,f}"
    if "." in s:
        whole, frac = s.split(".")
        frac = frac.rstrip("0")
        frac += "0" * max(0, lo - len(frac))
        s = whole + ("." + frac if frac else "")
    return s


def _deck_figure(v, fmt: str, arg=None) -> str:
    sign = "+" if fmt.startswith("+") else "abs" if fmt.startswith("abs-") else ""
    kind = fmt[1:] if sign == "+" else fmt[4:] if sign else fmt
    dec = None if arg is None else _digits(arg, "0", 3, kind)
    if not _num(v):
        return NA
    if kind == "percent":
        v = v * 100
    if sign == "abs":
        v = abs(v)
    neg, a, cur = "-" if v < 0 else "", abs(v), "$" if kind.startswith("$") else ""
    unit, size = ("B", 1e9) if a >= 1e9 else ("M", 1e6) if a >= 1e6 else ("K", 1e3) if a >= 1e3 else ("", 1)
    if kind.endswith("abbr"):
        hi = (0 if a >= 100 else 2) if size == 1 else (1 if a / size < 10 else 0)
        s = neg + cur + (_loc(a / size, 0, hi) if dec is None else _loc(a / size, dec, dec)) + unit
    elif kind == "percent":
        s = neg + (_loc(_round(a * 10) / 10, 0, 2) if dec is None else _loc(a, dec, dec)) + "%"
    else:
        s = neg + cur + (_loc(a, 0, 2) if dec is None else _loc(a, dec, dec))
    if not re.search(r"[1-9]", s):
        s = s.replace("-", "", 1)
    return "+" + s if sign == "+" and v > 0 and re.search(r"[1-9]", s) else s


def _short1(a: float, dp):
    units = [(1e12, "T"), (1e9, "B"), (1e6, "M"), (1e3, "K"), (1, "")]
    k, d = 0, 1 if dp is None else dp
    while k < len(units) - 1 and a < units[k][0]:
        k += 1
    n = round(a / units[k][0] * 10 ** d) / 10 ** d
    if n >= 1000 and k > 0:
        k -= 1
        n = round(a / units[k][0] * 10 ** d) / 10 ** d
    return _group(n, 0 if dp is None else d, d) + units[k][1]


def _group(a: float, lo: int, hi: int) -> str:
    s = f"{a:,.{hi}f}"
    if hi > lo and "." in s:
        whole, frac = s.split(".")
        frac = frac.rstrip("0")
        frac = frac + "0" * max(0, lo - len(frac))
        s = whole + ("." + frac if frac else "")
    return s


def library_format(v, spec: str) -> str:
    """The library's number formats (lib/host-runtime.js format), in Python: "", ",", "$,", "short", "$short", ".1%" ..."""
    if v is None or v == "" or (isinstance(v, float) and not math.isfinite(v)):
        return ""
    m = re.search(r"\{v(?:\.([0-3]))?\}", spec)
    if m:
        return re.sub(r"\{v(?:\.([0-3]))?\}", lambda x: library_format(v, ",." + x.group(1) if x.group(1) else ","), spec)
    if spec == "text":
        return str(v)
    if spec == "month":
        mm = re.match(r"^(\d{4})-(\d{2})", str(v))
        return f"{MONTHS[int(mm.group(2)) - 1]} {mm.group(1)[2:]}" if mm and 1 <= int(mm.group(2)) <= 12 else str(v)
    sign = spec.startswith("+")
    if sign:
        spec = spec[1:]
    try:
        n = float(v) if not isinstance(v, bool) else float("nan")
    except (TypeError, ValueError):
        return str(v)
    if math.isnan(n):
        return str(v)
    a = abs(n)
    pct = re.match(r"^\.(\d)%$", spec)
    dm = re.search(r"\.(\d)$", spec)
    dp = int(dm.group(1)) if dm and not pct else None
    base = spec if dp is None else spec[:-2]
    if pct:
        s = _fixed(a * 100, int(pct.group(1))) + "%"
    elif base in ("short", "$short"):
        s = _short1(a, dp)
    elif base == "$,":
        s = _group(_round(a), 0, 0) if dp is None else _group(a, dp, dp)
    elif base == "$cents":
        s = _group(a, 2, 2)
    else:
        s = _group(a, 0, 2) if dp is None else _group(a, dp, dp)
    if spec.startswith("$"):
        s = "$" + s
    shown = bool(re.search(r"[1-9]", s))
    return ("-" if n < 0 and shown else "+" if sign and n > 0 and shown else "") + s


def format_ok(fmt: str) -> bool:
    """A format the page knows: a word format, "month", "text", a library number format, or "{v} days"."""
    return bool(fmt) and (fmt in WORD_FORMATS or fmt in ("month", "text") or bool(LIB_SPEC.match(fmt))
                          or bool(re.search(r"\{v(\.[0-3])?\}", fmt)))


def format_one(value, fmt: str, arg=None) -> str:
    """One figure in one format (a word format first, as the page does); raises ValueError or KeyError when it cannot."""
    if fmt in WORD_FORMATS:
        return word_format(fmt, value, arg)
    if LIB_SPEC.match(fmt) or fmt in ("month", "text") or re.search(r"\{v(\.[0-3])?\}", fmt):
        return library_format(value, fmt)
    raise KeyError(fmt)


def refs(template: str) -> list:
    """Every {figure|format:arg} in a template: [(raw, inner, figure, format, arg)]."""
    out = []
    for m in REF_RE.finditer(str(template or "")):
        parts = [p.strip() for p in m.group(1).split("|")]
        metric, fmt = parts[0], parts[1] if len(parts) > 1 else ""
        f, _, arg = fmt.partition(":")
        out.append((m.group(0), m.group(1), metric, f.strip() or None, arg.strip() or None))
    return out


def segments(template, figures: dict, note_words: dict) -> list:
    """Text -> [(text, ref or None)], as app.js segmentsOf: each {figure|format} filled or "[missing: ...]", each [[C2]]
    the note's words (a [[C9]] the commentary file in use does not hold stays as written, so wording flags it)."""
    t = str(template or "")
    out, last = [], 0
    for m in REF_RE.finditer(t):
        if m.start() > last:
            out.append((t[last:m.start()], None))
        last = m.end()
        raw, inner, metric, fmt, arg = refs(m.group(0))[0]
        text = f"[missing: {inner}]"
        if metric and metric in figures and fmt:
            try:
                text = format_one(figures[metric], fmt, arg)
            except (ValueError, KeyError):
                pass
        out.append((text, (raw, metric, fmt)))
    if last < len(t):
        out.append((t[last:], None))
    filled = []
    for text, ref in out:
        if ref:
            filled.append((text, ref))
            continue
        filled.append((NOTE_RE.sub(lambda x: note_words.get(x.group(1), x.group(0)), text), None))
    return filled


def render(template, figures: dict, note_words: dict) -> str:
    return "".join(s for s, _ in segments(template, figures, note_words))
