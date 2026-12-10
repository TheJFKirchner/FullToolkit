# Cuts a pictures file (*.visual.js) into marked blocks, one picture each, and finds a block by its id across a folder.
# Reads: every *.visual.js in the folder it is given. Writes: nothing itself; replace_block() returns a file's new text.
# The form: a block starts at a marker line `// ==== <id> ====` (start of line; trailing spaces allowed; the id: letters,
#   digits, _, -, .) and runs to the next marker or the end of the file. Before the first marker: only comment lines and
#   blank lines. A block's content is what one picture file held: line 1 saying where it came from, // note: lines, the
#   header consts, the body, export const css. Each block stands alone.
# Reuse: a block whose first non-blank line is `// same as: <other id>` draws the other block's picture (same file), with
#   each const it declares replacing the other's const of that name and its // note: lines replacing the other's.
# Standard library only, nothing tool-specific: the report and dashboard starters hold byte-identical copies.
import re
from pathlib import Path

MARKER = re.compile(r"^// ==== ([A-Za-z0-9_.-]+) ====[ \t]*$")
NEAR_MARKER = re.compile(r"^\s*//\s*====")
SAME_AS = re.compile(r"^//\s*same as:\s*(\S*)\s*$")
NOTE = re.compile(r"^//\s*note:")
CONST = re.compile(r"^const\s+([A-Za-z_$][\w$]*)\s*=")
MARKER_FORM = "// ==== <id> ==== (the id: letters, digits, _, - and .)"


class Block:
    """One marked block. file: the file as the tool names it (visuals/paid.visual.js); id; ref: file#id; line: the marker's
    line; first, last: the lines of its content (1-based, blank lines at either end left out); text: its content with \\n
    line ends and one \\n at the end, as a picture file of its own would read; same_as: the reused block's id, or None."""

    def __init__(self, file, bid, line, first, last, text, same_as):
        self.file, self.id, self.line, self.first, self.last = file, bid, line, first, last
        self.text, self.same_as = text, same_as
        self.ref = f"{file}#{bid}"

    def __repr__(self):
        return f"Block({self.ref}, lines {self.first}-{self.last})"


def lines_of(text):
    """[(content, line end)] of a text, keeping each line's own end ('\\r\\n', '\\n', '\\r', or '' for the last)."""
    parts = re.split(r"(\r\n|\n|\r)", str(text or ""))
    out = [(parts[i], parts[i + 1] if i + 1 < len(parts) else "") for i in range(0, len(parts), 2)]
    if out and out[-1] == ("", ""):
        out.pop()
    return out


def split(text, file):
    """A pictures file's text cut into blocks. -> (blocks in file order, faults). A fault is one plain line naming the file
    (and the line) and the fix; one holding ': warning:' is information only."""
    rows = lines_of(text)
    blocks, faults, starts = [], [], []
    for i, (ln, _) in enumerate(rows):
        m = MARKER.match(ln)
        if m:
            starts.append((i, m.group(1)))
        elif NEAR_MARKER.match(ln):
            faults.append(f"{file} line {i + 1}: \"{ln.strip()}\" looks like a block marker but is not one: write it as "
                          f"{MARKER_FORM}")
    head_end = starts[0][0] if starts else len(rows)
    for i in range(head_end):
        t = rows[i][0].strip()
        if t and not t.startswith("//") and not NEAR_MARKER.match(rows[i][0]):
            faults.append(f"{file} line {i + 1}: only comment lines and blank lines may come before the first block marker "
                          "(// ==== <id> ====): move this line into a block, or delete it")
            break
    if not starts:
        faults.append(f"{file}: warning: holds no block: each picture starts at a marker line {MARKER_FORM}")
    for k, (i, bid) in enumerate(starts):
        end = starts[k + 1][0] if k + 1 < len(starts) else len(rows)
        body = [rows[j][0] for j in range(i + 1, end)]
        a, b = 0, len(body)
        while a < b and not body[a].strip():
            a += 1
        while b > a and not body[b - 1].strip():
            b -= 1
        content = body[a:b]
        same = SAME_AS.match(content[0].strip()) if content else None
        blocks.append(Block(file, bid, i + 1, i + 2 + a, i + 1 + b, "\n".join(content) + "\n" if content else "",
                            same.group(1) if same else None))
        if not content:
            faults.append(f"{file} line {i + 1}: the block {bid} is empty: put its picture under the marker, or delete the marker")
    return blocks, faults


class Pictures:
    """Every block of every *.visual.js in a folder. index: {id: the first block with that id}; blocks: all, in file order;
    faults: the files' faults, then each id written twice."""

    def __init__(self, blocks, faults):
        self.blocks, self.faults, self.index = blocks, list(faults), {}
        for blk in blocks:
            if blk.id in self.index:
                was = self.index[blk.id]
                self.faults.append(f"{blk.ref}: the block {blk.id} is written twice: {was.file} line {was.line} and "
                                   f"{blk.file} line {blk.line}; rename one, or delete it")
            else:
                self.index[blk.id] = blk

    def find(self, bid):
        """The block with this id, or None."""
        return self.index.get(bid)

    def users(self, bid):
        """The ids of the blocks that reuse this one (`// same as: <bid>`), in file order."""
        return [b.id for b in self.blocks if b.same_as == bid and self.index.get(b.id) is b]


def read_folder(folder, name=None, pattern="*.visual.js"):
    """Every pictures file in folder (sorted by name). name: the folder as messages name it (default its own name).
    -> Pictures (empty when the folder is missing)."""
    folder, blocks, faults = Path(folder), [], []
    name = name if name is not None else folder.name
    for p in sorted(folder.glob(pattern)) if folder.is_dir() else []:
        if not p.is_file():
            continue
        bs, fs = split(p.read_bytes().decode("utf-8-sig"), f"{name}/{p.name}" if name else p.name)
        blocks += bs
        faults += fs
    return Pictures(blocks, faults)


def _statements(text):
    """The top-level statements of a block's text: [(kind, name, first line, last line)] (0-based lines); kind is
    "comment", "blank", "const" (a const statement, which may span lines) or "code" (anything else, one line each)."""
    rows = text.split("\n")
    out, i = [], 0
    while i < len(rows):
        t = rows[i].strip()
        if not t:
            out.append(("blank", None, i, i))
        elif t.startswith("//"):
            out.append(("comment", None, i, i))
        elif CONST.match(rows[i]):
            j = _const_end(rows, i)
            out.append(("const", CONST.match(rows[i]).group(1), i, j))
            i = j
        else:
            out.append(("code", None, i, i))
        i += 1
    return out


def _const_end(rows, i):
    """The last line of the const statement starting on line i: where its brackets close and the statement ends (a ; or the
    line's end), strings and comments skipped."""
    depth, q, started = 0, None, False
    for j in range(i, len(rows)):
        s = rows[j]
        k = s.index("=") + 1 if j == i else 0
        while k < len(s):
            ch = s[k]
            if q:
                if ch == "\\":
                    k += 1
                elif ch == q:
                    q = None
            elif ch in "\"'`":
                q, started = ch, True
            elif s.startswith("//", k):
                break
            elif ch in "([{":
                depth, started = depth + 1, True
            elif ch in ")]}":
                depth -= 1
            elif ch == ";" and depth <= 0:
                return j
            elif not ch.isspace():
                started = True
            k += 1
        if q != "`" and depth <= 0 and started:
            return j
    return len(rows) - 1


def resolve(block, pictures):
    """The picture a block draws. -> (text, faults). A plain block: its own text. A `same as` block: the reused block's
    whole text, each const this block declares put in place of the reused block's const of that name, its // note: lines
    in place of the reused block's (kept when it has none). text is None when the reused block cannot be used."""
    if block.same_as is None:
        faults = []
        rows = block.text.split("\n")
        for n, ln in enumerate(rows[1:], 2):
            if SAME_AS.match(ln.strip()):
                faults.append(f"{block.ref} line {block.first + n - 1}: \"// same as:\" is read only as the block's first "
                              "line: move it there (and keep only comments and consts under it), or delete it")
        return block.text, faults
    other = pictures.find(block.same_as) if block.same_as else None
    head = f"{block.ref}: same as: {block.same_as or '(no id)'}"
    if other is None:
        return None, [f"{head}: no block has that id: name a block in {block.file}"]
    if other.same_as is not None:
        return None, [f"{head}: that block is itself a \"same as\" ({other.id} is the same as {other.same_as}): name the "
                      f"block that holds the picture, {other.same_as}"]
    faults = []
    if other.file != block.file:
        faults.append(f"{head}: that block is in {other.file}; a reused block must be in the same file: move one of them")
    mine = _statements(block.text)
    rows = block.text.split("\n")
    consts = {name: rows[a:b + 1] for kind, name, a, b in mine if kind == "const"}
    const_at = {name: a for kind, name, a, b in mine if kind == "const"}
    note_at = [a for kind, _, a, _ in mine[1:] if kind == "comment" and NOTE.match(rows[a].strip())]
    notes = [rows[a] for a in note_at]
    body = [a for kind, _, a, _ in mine if kind == "code"]
    if body:
        faults.append(f"{block.ref} line {block.first + body[0]}: a \"same as\" block holds only comment lines and header "
                      f"consts; its picture is {other.id}'s: delete the other lines, or delete \"// same as:\" and write "
                      "its own picture")
    theirs = _statements(other.text)
    orows = other.text.split("\n")
    have = {}
    for kind, name, a, b in theirs:
        if kind == "const" and name not in have and _in_header(theirs, a):
            have[name] = (a, b)
    for name in consts:
        if name not in have:
            faults.append(f"{block.ref}: const {name} is not in {other.id}, so it changes nothing: take it out, or name a "
                          f"const {other.id} has ({', '.join(have) or 'none'})")
    out, put_notes = [], False
    origin = []   # where each line of the picture comes from: (the block, its 0-based line in the block's text)
    skip_to = -1
    for idx, ln in enumerate(orows):
        if idx <= skip_to:
            continue
        hit = next((name for name, (a, b) in have.items() if a == idx and name in consts), None)
        if hit:
            out += consts[hit]
            origin += [(block, const_at[hit] + k) for k in range(len(consts[hit]))]
            skip_to = have[hit][1]
            continue
        if notes and idx > 0 and NOTE.match(ln.strip()) and _in_header(theirs, idx):
            if not put_notes:
                out += notes
                origin += [(block, a) for a in note_at]
                put_notes = True
            continue
        if notes and not put_notes and idx > 0 and not ln.strip().startswith("//"):
            out += notes   # the reused block has no note lines: this block's go under its comments
            origin += [(block, a) for a in note_at]
            put_notes = True
        out.append(ln)
        origin.append((other, idx))
    block.origin = origin
    return "\n".join(out), faults


LINE_WORDS = re.compile(r"(?<![\w-])(lines? )(\d+)(?: to (\d+))?")


def file_line(block, n):
    """Line n (1-based) of the picture a block draws, as (the block that holds it, its line in that block's file); None
    when it is not known (a "same as" block not yet resolved, or a line past its end)."""
    if block.same_as is None:
        return block, block.first + n - 1
    origin = getattr(block, "origin", None) or []
    if not 1 <= n <= len(origin):
        return None
    b, i = origin[n - 1]
    return b, b.first + i


def say_lines(block, msg):
    """A message about the picture a block draws, each "line N" (or "lines N to M") in it said as the line of the pictures
    file: one number for one error, whichever command says it. A line a "same as" block takes from the block it reuses is
    said as "in <reused id>, line N of <file>"."""
    def one(m):
        a = file_line(block, int(m.group(2)))
        z = file_line(block, int(m.group(3))) if m.group(3) else None
        if a is None or (m.group(3) and (z is None or z[0] is not a[0])):
            return m.group(0)
        said = m.group(1) + str(a[1]) + (f" to {z[1]}" if z else "")
        return said if a[0] is block else f"in {a[0].id}, {said} of {a[0].file}"
    return LINE_WORDS.sub(one, str(msg))


def _in_header(stmts, idx):
    """Whether line idx is among the comments and consts at the top of a block (before its first other line)."""
    for kind, _, a, b in stmts:
        if kind == "code":
            return idx < a
        if a <= idx <= b:
            return True
    return True


def replace_block(text, bid, content):
    """A pictures file's text with one block's content replaced; every other byte, the line ends included, stays. The new
    content takes the line ends of the block's marker line. -> the new text, or None when the file has no block bid (or has
    it twice)."""
    rows = lines_of(text)
    blocks, _ = split(text, "")
    hits = [b for b in blocks if b.id == bid]
    if len(hits) != 1:
        return None
    b = hits[0]
    nl = rows[b.line - 1][1] or ("\r\n" if "\r\n" in text else "\n")
    new = [x for x in re.split(r"\r\n|\n|\r", str(content))]
    if new and new[-1] == "":
        new.pop()
    if b.first > b.last:   # an empty block: the content goes straight under the marker
        if not rows[b.line - 1][1]:
            rows[b.line - 1] = (rows[b.line - 1][0], nl)
        at = b.line
        tail = rows[at:]
        piece = [(x, nl) for x in new]
        if not tail and piece:
            piece[-1] = (piece[-1][0], "")
        rows = rows[:at] + piece + tail
    else:
        last_end = rows[b.last - 1][1]
        piece = [(x, nl) for x in new]
        if piece:
            piece[-1] = (piece[-1][0], last_end)
        rows = rows[:b.first - 1] + piece + rows[b.last:]
    return "".join(c + e for c, e in rows)
