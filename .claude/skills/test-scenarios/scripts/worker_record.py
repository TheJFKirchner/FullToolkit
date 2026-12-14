# What a scenario's worker sub-agent did, read from its saved Claude Code record.
# Reads:  ~/.claude/projects/<project slug>/<session id>/subagents/agent-<id>.jsonl and its .meta.json
#         (or a record path given directly); for `table`, a results JSON list.
# Writes: nothing; prints markdown (or one JSON object with --json).
# Run:    python worker_record.py record <agent-id | path.jsonl> [--session-dir <folder>]
#                [--needed <page,page,...>] [--allowed-commands <regex>] [--json]
#         python worker_record.py table <results.json> [--session-dir <folder>]
# Shell lines are split into parts (&&, ||, ;, |, new lines), so reads through the shell count as
# reads and each part is tested against the allowed commands on its own.
# Standard library only, Python 3.10+.

from __future__ import annotations

import argparse
import glob
import json
import posixpath
import re
import shlex
import sys
from datetime import datetime
from pathlib import Path

# List prices in dollars per million tokens. Edit when prices change.
# Chosen by the record's model name: the first key it contains, else "default".
# write = cache write (plain input is priced the same), read = cache read.
PRICES = {
    "haiku":   {"write": 0.125, "read": 0.01, "output": 0.50},
    "sonnet":  {"write": 2.50,  "read": 0.10, "output": 10.00},
    "opus":    {"write": 5.00,  "read": 0.20, "output": 20.00},
    "default": {"write": 5.00,  "read": 0.20, "output": 20.00},
}

REPO = Path(__file__).resolve().parents[4]  # .claude/skills/test-scenarios/scripts -> repo root
CLAUDE_PROJECTS = Path.home() / ".claude" / "projects"

MAIN_ARG_KEYS = ("file_path", "command", "pattern", "path", "skill", "description",
                 "url", "query", "notebook_path", "prompt")
READ_TOOLS = {"Read"}
WRITE_TOOLS = {"Write", "Edit", "MultiEdit", "NotebookEdit"}
SHELL_TOOLS = {"Bash", "PowerShell"}
# Tools whose result is file or web content: only is_error counts as an error for them,
# because the text they return can legitimately contain "Error:" or "Traceback".
CONTENT_TOOLS = {"Read", "Grep", "Glob", "WebFetch", "WebSearch"}

ERROR_TEXT = re.compile(r"Traceback|Error:|not done:", re.IGNORECASE)
EXIT_CODE = re.compile(r"exit code:?\s*(-?\d+)", re.IGNORECASE)

# Shell parts: a shell line is split on &&, ||, ;, |, & and new lines (outside quotes and heredocs).
CD_VERBS = {"cd", "pushd", "popd", "set-location", "sl", "chdir"}
# A part whose verb is one of these only looks: never "ran unasked" (unless it writes a file).
LOOK_VERBS = {"ls", "dir", "pwd", "echo", "printf", "test", "[", "[[", "wc", "cat", "head", "tail",
              "sed", "grep", "egrep", "rg", "findstr", "find", "tree", "diff", "cmp", "cut", "sort",
              "uniq", "file", "stat", "which", "where", "type", "more", "less", "du", "basename",
              "dirname", "realpath", "readlink", "true", "false", ":", "sleep", "set", "export",
              "get-childitem", "gci", "get-content", "gc", "select-string", "test-path",
              "get-location", "get-item", "write-output", "write-host", "measure-object",
              "select-object", "sort-object", "format-table", "format-list", "resolve-path", "git"}
LOOK_GIT = {"status", "log", "diff", "show", "branch", "ls-files", "rev-parse", "blame"}
# A part whose verb is one of these prints a file's contents (sed only without -n is "printing" too).
SHOW_VERBS = {"cat", "head", "tail", "type", "more", "less", "gc", "get-content"}
SEARCH_VERBS = {"grep", "egrep", "rg", "findstr", "select-string", "sls"}
COPY_VERBS = {"cp", "copy", "copy-item", "cpi", "mv", "move", "move-item", "mi", "xcopy", "robocopy"}
HEREDOC = re.compile(r"<<-?\s*\\?(['\"]?)([A-Za-z_][\w.-]*)\1")
HELP_TOKEN = re.compile(r"^(--help|-h|-\?|/\?|-help)$", re.IGNORECASE)
NULL_TARGET = re.compile(r"^(/dev/null|\$null|nul)$", re.IGNORECASE)
AGENT_FOLDERS = ("/.claude/reference/", "/.claude/skills/", "/.claude/agents/")
NEVER_UNNEEDED = {"claude.md", "refresh-steps.md", "item.md"}


# ---------------------------------------------------------------- finding a record

def project_store() -> Path:
    slug = re.sub(r"[^A-Za-z0-9]", "-", str(REPO))
    return CLAUDE_PROJECTS / slug


def session_dirs(store: Path) -> list[Path]:
    """Session folders that hold sub-agent records, newest activity first."""
    found = []
    for d in store.glob("*/subagents"):
        files = list(d.glob("agent-*.jsonl"))
        if files:
            found.append((max(f.stat().st_mtime for f in files), d.parent))
    return [d for _, d in sorted(found, reverse=True)]


def find_record(agent: str, session_dir: str | None = None, base: Path | None = None) -> Path:
    p = Path(agent)
    if agent.endswith(".jsonl"):
        for cand in (p, (base / p) if base else None):
            if cand and cand.exists():
                return cand
        raise SystemExit(f"Record not found: {agent}")
    aid = agent[len("agent-"):] if agent.startswith("agent-") else agent
    name = f"agent-{aid}.jsonl"
    if session_dir:
        sd = Path(session_dir)
        for cand in (sd / "subagents" / name, sd / name):
            if cand.exists():
                return cand
        raise SystemExit(f"No record {name} in {sd}")
    for sd in session_dirs(project_store()):  # newest session first, then older ones
        cand = sd / "subagents" / name
        if cand.exists():
            return cand
    hits = sorted(CLAUDE_PROJECTS.glob(f"*/*/subagents/{name}"),
                  key=lambda f: f.stat().st_mtime, reverse=True)
    if hits:
        return hits[0]
    raise SystemExit(f"No record {name} under {CLAUDE_PROJECTS}")


# ---------------------------------------------------------------- reading a record

def ts(s: str | None) -> datetime | None:
    if not s:
        return None
    try:
        return datetime.fromisoformat(s.replace("Z", "+00:00"))
    except ValueError:
        return None


def result_text(content) -> str:
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        return "\n".join(x.get("text", "") for x in content if isinstance(x, dict) and x.get("type") == "text")
    return "" if content is None else str(content)


PATH_KEYS = {"file_path", "path", "notebook_path"}


def main_arg(inp: dict) -> str:
    """The call's main argument; a path is marked so `cut` keeps its end (the file name)."""
    if not isinstance(inp, dict):
        return ""
    for k in MAIN_ARG_KEYS:
        if inp.get(k):
            return ("\0" if k in PATH_KEYS else "") + str(inp[k])
    for v in inp.values():
        if isinstance(v, str) and v:
            return v
    return ""


def cut(s: str, n: int) -> str:
    s = str(s)
    tail = s.startswith("\0")
    s = " ".join(s.lstrip("\0").split())
    if len(s) <= n:
        return s
    return "..." + s[-(n - 3):] if tail else s[: n - 3] + "..."


def norm(p: str) -> str:
    return str(p).replace("\\", "/").lower().rstrip("/")


# ---------------------------------------------------------------- shell lines

def split_parts(cmd: str, ps: bool = False) -> list[tuple[str, bool]]:
    """A shell line's parts, each with whether it reads from a pipe. Splits on &&, ||, ;, |, a lone &
    and new lines outside quotes; a heredoc's body is dropped (its `<<EOF` stays on its part)."""
    parts: list[tuple[str, bool]] = []
    cur: list[str] = []
    state = {"piped": False}
    quote = None
    pending: list[str] = []
    esc = "`" if ps else "\\"
    i, n = 0, len(cmd)

    def flush(next_piped: bool) -> None:
        s = "".join(cur).strip()
        if s:
            parts.append((s, state["piped"]))
        cur.clear()
        state["piped"] = next_piped

    while i < n:
        ch = cmd[i]
        if quote:
            cur.append(ch)
            if ch == quote:
                quote = None
            elif ch == esc and quote == '"' and i + 1 < n:
                cur.append(cmd[i + 1])
                i += 1
            i += 1
            continue
        if ch in "'\"":
            quote = ch
            cur.append(ch)
            i += 1
            continue
        if ch == esc and i + 1 < n:
            if cmd[i + 1] == "\n":
                cur.append(" ")
            else:
                cur.append(cmd[i:i + 2])
            i += 2
            continue
        if ch == "#" and (not cur or cur[-1] in (" ", "\t")):
            j = cmd.find("\n", i)
            i = n if j == -1 else j
            continue
        if cmd.startswith("<<", i) and not cmd.startswith("<<<", i):
            m = HEREDOC.match(cmd, i)
            if m:
                pending.append(m.group(2))
                cur.append(m.group(0))
                i = m.end()
                continue
        if ch == "\n":
            flush(False)
            i += 1
            for delim in pending:  # skip each heredoc body up to its closing line
                while i < n:
                    j = cmd.find("\n", i)
                    line = cmd[i:] if j == -1 else cmd[i:j]
                    i = n if j == -1 else j + 1
                    if line.strip() == delim:
                        break
            pending.clear()
            continue
        if cmd.startswith("&&", i) or cmd.startswith("||", i):
            flush(False)
            i += 2
            continue
        if ch == ";":
            flush(False)
            i += 1
            continue
        if ch == "|":
            flush(True)
            i += 1
            continue
        if ch == "&" and not (cur and cur[-1] in ("<", ">")) and cmd[i + 1:i + 2] != ">":
            flush(False)
            i += 1
            continue
        cur.append(ch)
        i += 1
    flush(False)
    return parts


def clean_part(part: str) -> str:
    """A part without grouping and control words around it; "" when nothing is run."""
    p = part.strip()
    while True:
        q = re.sub(r"^(?:\(|\{|!(?=\s))\s*", "", p)
        q = re.sub(r"^(?:do|then|else|elif|if|while|until|time|exec|command|nohup)\s+", "", q)
        q = re.sub(r"^function\s+[\w-]+\s*(?:\(\))?\s*\{?\s*", "", q)
        q = re.sub(r"^[A-Za-z_][\w-]*\s*\(\)\s*\{?\s*", "", q)  # a function definition's head
        if q.endswith(")") and q.count(")") > q.count("("):
            q = q[:-1].rstrip()
        if q.endswith("}") and q.count("}") > q.count("{"):
            q = q[:-1].rstrip()
        if q == p:
            break
        p = q
    if not p or re.match(r"^(done|fi|esac|else|\{|\}|;;)$", p) or re.match(r"^(for|select|case)\s", p):
        return ""
    return p


ASSIGN = re.compile(r"""^([A-Za-z_]\w*)=("[^"]*"|'[^']*'|[^\s'"]*)\s*""")


def unquote(s: str) -> str:
    return s[1:-1] if len(s) >= 2 and s[0] == s[-1] and s[0] in "'\"" else s


def expand(s: str, vars_: dict, cwd: str | None) -> str:
    if cwd:
        s = s.replace("$(pwd)", cwd).replace("${PWD}", cwd).replace("$PWD", cwd)
    return re.sub(r"\$\{(\w+)\}|\$(\w+)", lambda m: vars_.get(m.group(1) or m.group(2), m.group(0)), s)


def to_words(s: str, ps: bool) -> list[str]:
    try:
        words = shlex.split(s, posix=not ps)
    except ValueError:
        words = s.split()
    return [unquote(w) for w in words] if ps else words


def verb_of(word: str) -> str:
    v = word.replace("\\", "/").rsplit("/", 1)[-1].lower()
    return v[:-4] if v.endswith(".exe") else v


def resolve(path: str, cwd: str | None) -> str:
    """An absolute path with forward slashes (a Git Bash /c/... path becomes C:/...)."""
    p = path.replace("\\", "/")
    m = re.match(r"^/([a-zA-Z])(/|$)", p)
    if m:
        p = m.group(1).upper() + ":/" + p[3:]
    if p.startswith("~"):
        p = str(Path.home()).replace("\\", "/") + p[1:]
    if cwd and not re.match(r"^[A-Za-z]:/", p) and not p.startswith("/"):
        p = cwd.replace("\\", "/").rstrip("/") + "/" + p
    return posixpath.normpath(p)


def expand_glob(path: str) -> list[str]:
    if any(c in path for c in "*?["):
        hits = sorted(glob.glob(path))
        if hits:
            return [h.replace("\\", "/") for h in hits]
    return [path]


def walk(cmd: str, cwd: str | None, ps: bool = False) -> list[dict]:
    """The parts of a shell line that run something, in order, each with the folder it ran in.
    Folder changes (cd, pushd, popd, Set-Location) and plain variable settings are followed, not kept."""
    vars_: dict[str, str] = {}
    out = []
    for raw, piped in split_parts(cmd, ps):
        text = clean_part(raw)
        if not text:
            continue
        rest = re.sub(r"^export\s+(?=[A-Za-z_]\w*=)", "", text)
        assigned = []
        while (m := ASSIGN.match(rest)):
            assigned.append((m.group(1), m.group(2)))
            rest = rest[m.end():]
        if not rest.strip():
            for k, v in assigned:
                vars_[k] = unquote(expand(v, vars_, cwd))
            continue
        exp = expand(rest, vars_, cwd)
        words = to_words(exp, ps)
        if not words:
            continue
        verb = verb_of(words[0])
        if verb in CD_VERBS:
            args = [w for w in words[1:] if not w.startswith("-")]
            if verb != "popd" and args:
                cwd = resolve(args[0], cwd)
            continue
        out.append({"text": rest.strip(), "exp": exp.strip(), "words": words, "verb": verb,
                    "cwd": cwd, "piped": piped})
    return out


REDIRECT_WORD = re.compile(r"^(\d*>>?|&>>?|<<?-?)(.*)$")


def file_args(words: list[str], value_opts: set[str] = frozenset(), path_opts: set[str] = frozenset(),
              opt_prefix: str = "-") -> list[str]:
    """The words after the verb that are not options, option values or redirections."""
    out, i = [], 1
    while i < len(words):
        w = words[i]
        lw = w.lower()
        m = REDIRECT_WORD.match(w)
        if m:
            i += 1 if m.group(2) else 2
            continue
        if lw in path_opts and i + 1 < len(words):
            out.append(words[i + 1])
            i += 2
            continue
        if lw in value_opts:
            i += 2
            continue
        if w.startswith(opt_prefix) and w != opt_prefix:
            i += 1
            continue
        out.append(w)
        i += 1
    return out


def has_opt(words: list[str], rx: str) -> bool:
    return any(re.match(rx, w) for w in words[1:])


def shown_files(part: dict, ps: bool) -> list[str]:
    """Files whose contents a show verb (cat, head, tail, sed, type, more, Get-Content) prints."""
    v, w = part["verb"], part["words"]
    if v in ("head", "tail"):
        args = file_args(w, {"-n", "-c", "--lines", "--bytes"})
    elif v in ("get-content", "gc"):
        args = file_args(w, {"-totalcount", "-tail", "-head", "-first", "-last", "-encoding",
                             "-delimiter", "-readcount"}, {"-path", "-literalpath"})
    elif v == "type":
        args = file_args(w)
        if not ps:  # in bash `type` describes a command; only a path-like word is a file
            args = [a for a in args if "/" in a or "\\" in a or "." in a]
    elif v in SHOW_VERBS:
        args = file_args(w)
    elif v == "sed":
        if has_opt(w, r"^(-[A-Za-z]*i|--in-place)"):
            return []
        args = file_args(w, {"-e", "-f", "--expression", "--file"})
        if not has_opt(w, r"^(-e|-f|--expression|--file)"):
            args = args[1:]  # the first word is the sed script
    else:
        return []
    return [p for a in args for p in expand_glob(resolve(a, part["cwd"]))]


def page_reads(part: dict, ps: bool) -> list[str]:
    """Files a part reads for its contents (the pages-read count): sed only with -n."""
    if part["verb"] == "sed" and not has_opt(part["words"], r"^-[A-Za-z]*n|^--quiet|^--silent"):
        return []
    return [p for p in shown_files(part, ps) if "$" not in p]  # a loop variable: file unknown


def searched_files(part: dict) -> list[str]:
    """Files or folders a search (grep, rg, findstr, Select-String) prints lines of; [] when it
    prints only counts or names."""
    v, w = part["verb"], part["words"]
    if v in ("grep", "egrep", "rg"):
        if has_opt(w, r"^(--(count|count-matches|files-with-matches|files-without-match|files|quiet|silent)$"
                      r"|-[A-Za-z]*[clLq])"):
            return []
        args = file_args(w, {"-e", "-f", "-m", "-A", "-B", "-C", "-g", "-t", "--glob", "--type",
                             "--max-count", "--regexp", "--file", "--include", "--exclude"})
        if not has_opt(w, r"^(-e|-f|--regexp|--file)"):
            args = args[1:]
        if not args and (v == "rg" or has_opt(w, r"^(-[A-Za-z]*[rR]|--recursive)")):
            args = ["."]
    elif v == "findstr":
        if has_opt(w, r"^/[mM]$"):
            return []
        args = file_args(w, opt_prefix="/")
        if not has_opt(w, r"^/[cCgG]:"):
            args = args[1:]
    elif v in ("select-string", "sls"):
        if has_opt(w, r"^-(quiet|q)$"):
            return []
        args = file_args(w, {"-pattern", "-encoding", "-context"}, {"-path", "-literalpath"})
        if not has_opt(w, r"^-pattern$"):
            args = args[1:]
    else:
        return []
    return [p for a in args for p in expand_glob(resolve(a, part["cwd"]))]


def is_font_file(path: str) -> bool:
    p = norm(path)
    name = p.rsplit("/", 1)[-1]
    return name in ("fonts.css", "theme-fonts.css") or (name.endswith(".css") and "/font-sets/" in "/" + p)


def in_font_folder(path: str) -> bool:
    """A folder inside (or named) font-sets: searching it prints font files' lines."""
    p = "/" + norm(path)
    return ("/font-sets/" in p or p.endswith("/font-sets")) and not re.search(r"\.[a-z0-9]+$", p)


def prints_font(part: dict, ps: bool) -> bool:
    if part["verb"] == "sed" or part["verb"] in SHOW_VERBS:
        return any(is_font_file(p) for p in shown_files(part, ps))
    return any(is_font_file(p) or in_font_folder(p) for p in searched_files(part))


def writes_file(text: str) -> bool:
    """The part sends output into a file (not stderr, not a null device)."""
    t = re.sub(r"\"[^\"]*\"|'[^']*'", '"x"', text)
    t = re.sub(r"<<-?\s*\S+", "", t)
    for m in re.finditer(r"(\d*)&?>>?\s*(\S*)", t):
        fd, target = m.group(1), m.group(2)
        if fd == "2" or not target or target.startswith("&") or NULL_TARGET.match(target):
            continue
        return True
    return False


def only_looks(part: dict) -> bool:
    v, w = part["verb"], part["words"]
    if v not in LOOK_VERBS or writes_file(part["text"]):
        return False
    if v == "sed" and has_opt(w, r"^(-[A-Za-z]*i|--in-place)"):
        return False
    if v == "find" and has_opt(w, r"^-(delete|exec|execdir|ok|okdir|fprint\w*|fls)$"):
        return False
    if v == "sort" and has_opt(w, r"^(-o|--output)"):
        return False
    if v == "git" and (len(w) < 2 or w[1] not in LOOK_GIT):
        return False
    return True


def asks_help(part: dict) -> bool:
    """A help flag (--help, -h). A bare `help` subcommand is not one: a page may ask for it."""
    return any(HELP_TOKEN.match(x) for x in part["words"][1:])


def redirect_targets(words: list[str]) -> list[str]:
    """Files a part sends its output into (not stderr, not a null device)."""
    out, i = [], 1
    while i < len(words):
        m = REDIRECT_WORD.match(words[i])
        if m and ">" in m.group(1) and not m.group(1).startswith("2"):
            target = m.group(2) or (words[i + 1] if i + 1 < len(words) else "")
            if target and not target.startswith("&") and not NULL_TARGET.match(target):
                out.append(target)
            i += 1 if m.group(2) else 2
            continue
        i += 1
    return out


def is_inline_script(part: dict) -> bool:
    """python - / python -c / node -e: code written on the spot, which can do anything."""
    v, w = part["verb"], part["words"]
    if re.match(r"^(python\d?(\.\d+)?|py|node)$", v):
        return any(x in ("-", "-c", "-e", "-p", "--eval", "--print") for x in w[1:])
    return False


MAKE_VERBS = {"mkdir", "md", "touch", "new-item", "ni", "rmdir", "rm", "del", "remove-item", "ri"}


def shell_writes(part: dict) -> list[str] | None:
    """What a part that only writes, moves, copies, makes or removes files touches, one line each;
    None when the part does something else."""
    v, w, cwd = part["verb"], part["words"], part["cwd"]
    if is_inline_script(part):
        return None
    if v == "git" and len(w) > 2 and w[1] == "mv":
        v, w = "mv", w[1:]
    targets = [resolve(t, cwd) for t in redirect_targets(w)]
    if v in ("cat", "echo", "printf", "set-content", "out-file", "add-content"):
        if v in ("set-content", "out-file", "add-content"):
            targets += [resolve(a, cwd) for a in file_args(w, {"-value", "-encoding", "-inputobject"},
                                                           {"-path", "-filepath", "-literalpath"})[:1]]
        return targets or None  # cat with no redirect only reads
    if v == "tee":
        return [resolve(a, cwd) for a in file_args(w)] + targets
    if v == "sed":
        if not has_opt(w, r"^(-[A-Za-z]*i|--in-place)"):
            return None
        args = file_args(w, {"-e", "-f", "--expression", "--file"})
        if not has_opt(w, r"^(-e|-f|--expression|--file)"):
            args = args[1:]
        return [p for a in args for p in expand_glob(resolve(a, cwd))]
    if v in COPY_VERBS:
        args = file_args(w, {"-destination", "-path", "-literalpath"} if v.endswith("-item") else set())
        if v.endswith("-item") or v in ("cpi", "mi"):
            dest = next((w[i + 1] for i, x in enumerate(w[:-1]) if x.lower() == "-destination"), None)
            if dest:
                args = args + [dest]
        if len(args) < 2:
            return [resolve(a, cwd) for a in args] or None
        dest, sources = resolve(args[-1], cwd), args[:-1]
        into_dir = args[-1].endswith(("/", "\\")) or Path(dest).is_dir() or len(sources) > 1
        lines = []
        for s in sources:
            to = dest.rstrip("/") + "/" + s.replace("\\", "/").rstrip("/").rsplit("/", 1)[-1] if into_dir else dest
            lines.append(f"{resolve(s, cwd)} moved to {to}" if v in ("mv", "move", "move-item", "mi") else to)
        return lines + targets
    if v in MAKE_VERBS:
        gone = v in ("rmdir", "rm", "del", "remove-item", "ri")
        args = file_args(w, {"-itemtype", "-type", "-value", "-name", "-m", "--mode"}, {"-path", "-literalpath"})
        return [resolve(a, cwd) + (" (removed)" if gone else "") for a in args] or None
    return None


def allowed_rx(allowed: str) -> re.Pattern:
    """The allowed pattern; a leading `cd |` alternative is dropped (folder changes are never tested)."""
    a = re.sub(r"^cd \|", "", allowed)
    return re.compile(a if a else r"(?!)")


def unasked_part(part: dict, rx: re.Pattern) -> bool:
    """A part nobody asked for: not one that only looks, and not one the allowed pattern matches.
    A help call (--help, -h, `script.py help`) is always reported: the pages should have said how."""
    if only_looks(part):
        return False
    if asks_help(part):
        return True
    return not (rx.search(part["text"]) or rx.search(part["exp"]))


def read_record(path: Path) -> dict:
    meta_path = path.with_name(path.name[: -len(".jsonl")] + ".meta.json")
    meta = {}
    if meta_path.exists():
        try:
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            meta = {}

    usage_by_id: dict[str, dict] = {}
    model = None
    first = last = None
    calls: list[dict] = []
    call_by_id: dict[str, dict] = {}
    final_text = ""

    with path.open(encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if not line:
                continue
            try:
                o = json.loads(line)
            except json.JSONDecodeError:
                continue
            t = ts(o.get("timestamp"))
            if t:
                first = t if first is None or t < first else first
                last = t if last is None or t > last else last
            kind = o.get("type")
            msg = o.get("message") if isinstance(o.get("message"), dict) else {}
            content = msg.get("content")
            if kind == "assistant":
                mid = msg.get("id") or o.get("uuid")
                if msg.get("usage"):
                    usage_by_id[mid] = msg["usage"]  # keep the last usage per message id
                else:
                    usage_by_id.setdefault(mid, {})
                model = msg.get("model") or model
                if isinstance(content, list):
                    for item in content:
                        if not isinstance(item, dict):
                            continue
                        if item.get("type") == "tool_use":
                            tid = item.get("id")
                            if tid in call_by_id:
                                continue
                            c = {"n": len(calls) + 1, "name": item.get("name", "?"),
                                 "input": item.get("input") or {}, "id": tid, "at": t,
                                 "done_at": None, "result": None, "is_error": False,
                                 "cwd": o.get("cwd")}
                            calls.append(c)
                            if tid:
                                call_by_id[tid] = c
                        elif item.get("type") == "text" and item.get("text", "").strip():
                            final_text = item["text"]
                elif isinstance(content, str) and content.strip():
                    final_text = content
            elif kind == "user" and isinstance(content, list):
                for item in content:
                    if isinstance(item, dict) and item.get("type") == "tool_result":
                        c = call_by_id.get(item.get("tool_use_id"))
                        if c and c["result"] is None:
                            c["result"] = result_text(item.get("content"))
                            c["is_error"] = bool(item.get("is_error"))
                            c["done_at"] = t
    return {"path": path, "meta": meta, "usage_by_id": usage_by_id, "model": model,
            "first": first, "last": last, "calls": calls, "final_text": final_text}


# ---------------------------------------------------------------- summarising

def price_family(model: str | None) -> str:
    m = (model or "").lower()
    return next((k for k in PRICES if k != "default" and k in m), "default")


def token_cost(usages, model: str | None) -> dict:
    """Tokens in the API's three priced kinds, and their cost at the list prices in PRICES."""
    plain = write = read = output = 0
    for u in usages:
        plain += u.get("input_tokens") or 0
        write += u.get("cache_creation_input_tokens") or 0
        read += u.get("cache_read_input_tokens") or 0
        output += u.get("output_tokens") or 0
    fam = price_family(model)
    pr = PRICES[fam]
    cost = ((write + plain) * pr["write"] + read * pr["read"] + output * pr["output"]) / 1_000_000
    return {"cache_write": write + plain, "plain_input": plain, "cache_read": read, "output": output,
            "cost": round(cost, 4), "prices": fam}


def is_agent_page(path: str) -> bool:
    """A page that can be "not needed": inside .claude/reference, .claude/skills or .claude/agents,
    and not a CLAUDE.md, refresh-steps.md, item.md or a design library's support/ list."""
    p = "/" + norm(path)
    if not p.endswith(".md") or not any(f in p for f in AGENT_FOLDERS):
        return False
    return p.rsplit("/", 1)[-1] not in NEVER_UNNEEDED and "/design-library/support/" not in p


def summarise(rec: dict, needed: list[str] | None = None, allowed: str | None = None) -> dict:
    calls = rec["calls"]
    model = rec["model"] or rec["meta"].get("model")
    tok = token_cost(rec["usage_by_id"].values(), model)

    first, last = rec["first"], rec["last"]
    minutes = round((last - first).total_seconds() / 60, 1) if first and last else None

    reads: dict[str, dict] = {}  # norm(path) -> path, times, how

    def add_read(path: str, how: str) -> None:
        r = reads.setdefault(norm(path), {"path": path, "times": 0, "how": set()})
        r["times"] += 1
        r["how"].add(how)

    rx = allowed_rx(allowed) if allowed is not None else None
    written: list[str] = []
    seen_written: set[str] = set()

    def add_written(line: str, key: str) -> None:
        if norm(key) not in seen_written:
            seen_written.add(norm(key))
            written.append(line)

    commands: list[str] = []
    errors: list[dict] = []
    font_reads: list[str] = []
    unasked: list[str] = []
    seen_unasked: set[str] = set()
    for c in calls:
        inp = c["input"] if isinstance(c["input"], dict) else {}
        name = c["name"]
        if name in READ_TOOLS and inp.get("file_path"):
            fp = str(inp["file_path"])
            if not (c["is_error"] or re.match(r"\s*(<[^>]+>\s*)?File does not exist", c["result"] or "")):
                add_read(fp, "Read")  # a read that failed read nothing
            if is_font_file(fp):
                font_reads.append(f"call {c['n']} Read: {fp}")
        if name == "Grep" and inp.get("output_mode") == "content":
            gp, gg = str(inp.get("path", "")), str(inp.get("glob", ""))
            if is_font_file(gp) or in_font_folder(gp) or (gg and is_font_file(gg)):
                font_reads.append(f"call {c['n']} Grep: {inp.get('pattern', '')} in {gp} {gg}".rstrip())
        if name in WRITE_TOOLS and inp.get("file_path"):
            add_written(str(inp["file_path"]), str(inp["file_path"]))
        if name in SHELL_TOOLS and inp.get("command"):
            cmd = str(inp["command"])
            commands.append(cmd)
            ps = name == "PowerShell"
            for part in walk(cmd, c.get("cwd"), ps):
                for p in page_reads(part, ps):
                    add_read(p, "shell")
                if prints_font(part, ps):
                    font_reads.append(f"call {c['n']} {name}: {cut(part['text'], 120)}")
                made = shell_writes(part)
                if made is not None:  # a file written, copied, moved, made or removed: not "ran unasked"
                    for m in made:
                        add_written(f"{m} (through the shell)", m)
                    continue
                if rx is not None and unasked_part(part, rx):
                    key = " ".join(part["text"].split())
                    if key not in seen_unasked:
                        seen_unasked.add(key)
                        unasked.append(f"call {c['n']}: {cut(part['text'], 120)}")
        text = c["result"] or ""
        bad = c["is_error"]
        if not bad and name not in CONTENT_TOOLS:
            if ERROR_TEXT.search(text):
                bad = True
            else:
                bad = any(int(m.group(1)) != 0 for m in EXIT_CODE.finditer(text))
        if bad:
            errors.append({"call": c["n"], "tool": name, "what": cut(main_arg(inp), 100),
                           "text": cut(text, 200)})

    def listed(r: dict) -> dict:
        return {"path": r["path"], "times": r["times"], "shell_only": r["how"] == {"shell"}}

    pages = [listed(r) for k, r in reads.items() if k.endswith(".md")]
    others = [listed(r) for k, r in reads.items() if not k.endswith(".md")]

    not_needed = None
    if needed is not None:
        wants = [norm(n.strip()).removeprefix("./") for n in needed if n.strip()]
        not_needed = [r["path"] for r in pages if is_agent_page(r["path"])
                      and not any(norm(r["path"]) == w or norm(r["path"]).endswith("/" + w) for w in wants)]

    if rx is None:
        unasked = None

    gap = None
    for a, b in zip(calls, calls[1:]):
        if a["at"] and b["at"]:
            secs = (b["at"] - a["at"]).total_seconds()
            if gap is None or secs > gap["seconds"]:
                gap = {"seconds": round(secs, 1), "after_call": a["n"], "tool": a["name"],
                       "what": cut(main_arg(a["input"]), 100)}
    durations = [{"call": c["n"], "tool": c["name"], "what": cut(main_arg(c["input"]), 100),
                  "seconds": round((c["done_at"] - c["at"]).total_seconds(), 1)}
                 for c in calls if c["at"] and c["done_at"]]
    slowest = sorted(durations, key=lambda d: d["seconds"], reverse=True)[:3]

    meta = rec["meta"]
    return {
        "record": str(rec["path"]),
        "worker_type": meta.get("agentType"),
        "description": meta.get("description"),
        "model": model,
        "first": first.isoformat() if first else None,
        "last": last.isoformat() if last else None,
        "minutes": minutes,
        "turns": len(rec["usage_by_id"]),
        "tool_calls": len(calls),
        "tokens": tok,
        "calls": [{"n": c["n"], "tool": c["name"], "what": cut(main_arg(c["input"]), 100)} for c in calls],
        "pages_read": pages,
        "other_files_read": others,
        "written": written,
        "commands": commands,
        "errors": errors,
        "pages_not_needed": not_needed,
        "commands_unasked": unasked,
        "font_file_reads": font_reads,
        "longest_gap": gap,
        "slowest_calls": slowest,
        "final_text": cut_keep_lines(rec["final_text"], 1500),
    }


def cut_keep_lines(s: str, n: int) -> str:
    s = (s or "").strip()
    return s if len(s) <= n else s[: n - 3] + "..."


def file_list(items: list[dict]) -> list[str]:
    return [f"- {i['path']}" + (f" (read {i['times']} times)" if i["times"] > 1 else "")
            + (" (through the shell)" if i.get("shell_only") else "") for i in items]


def kilo(n: int) -> str:
    return f"{n / 1000:,.1f}k"


def dollars(x: float) -> str:
    return f"${x:,.2f}" if x >= 10 else f"${x:.3f}"


def to_markdown(s: dict) -> str:
    t = s["tokens"]
    out = [f"# Worker record: {s['worker_type'] or '?'}"]
    if s["font_file_reads"]:
        out += [f"FONT FILE READ: {p}" for p in s["font_file_reads"]] + [""]
    out += [
        f"- Record: {s['record']}",
        f"- Job: {s['description'] or '?'}",
        f"- Model: {s['model'] or '?'}",
        f"- From {s['first']} to {s['last']}: {s['minutes']} minutes",
        f"- Turns: {s['turns']}; tool calls: {s['tool_calls']}",
        f"- Tokens: cache write {t['cache_write']:,} (plain input {t['plain_input']:,} included), "
        f"cache read {t['cache_read']:,}, output {t['output']:,}",
        f"- Cost: {dollars(t['cost'])} at {t['prices']} list prices",
    ]
    g = s["longest_gap"]
    if g:
        out.append(f"- Longest gap between tool calls: {g['seconds']} s, after call {g['after_call']} "
                   f"({g['tool']} {g['what']})")
    if s["slowest_calls"]:
        out.append("- Slowest tool calls: " + "; ".join(
            f"call {d['call']} {d['tool']} {d['what']} ({d['seconds']} s)" for d in s["slowest_calls"]))

    out += ["", "## Tool calls"] + ([f"{c['n']}. {c['tool']}: {c['what']}" for c in s["calls"]] or ["none"])
    out += ["", f"## Pages read ({len(s['pages_read'])})"] + (file_list(s["pages_read"]) or ["none"])
    out += ["", f"## Other files read ({len(s['other_files_read'])})"] + (file_list(s["other_files_read"]) or ["none"])
    out += ["", "## Files written or edited"] + ([f"- {p}" for p in s["written"]] or ["none"])
    out += ["", "## Shell commands"] + ([f"{i}. {cut(c, 300)}" for i, c in enumerate(s["commands"], 1)] or ["none"])
    if s["pages_not_needed"] is not None:
        out += ["", "## Pages it did not need"] + ([f"- {p}" for p in s["pages_not_needed"]] or ["none"])
    if s["commands_unasked"] is not None:
        out += ["", "## Commands nobody asked for"] + ([f"- {c}" for c in s["commands_unasked"]] or ["none"])
    out += ["", "## Errors"] + ([f"- call {e['call']} {e['tool']} {e['what']}: {e['text']}" for e in s["errors"]] or ["none"])
    out += ["", "## Final reply", "", s["final_text"] or "(no text reply)"]
    return "\n".join(out)


# ---------------------------------------------------------------- commands

def split_list(v: str | None) -> list[str] | None:
    if v is None:
        return None
    return [x.strip() for x in v.split(",") if x.strip()]


def cmd_record(a) -> None:
    rec = read_record(find_record(a.agent, a.session_dir))
    s = summarise(rec, split_list(a.needed), a.allowed_commands)
    print(json.dumps(s, indent=2, ensure_ascii=False) if a.json else to_markdown(s))


def cmd_table(a) -> None:
    src = Path(a.results)
    rows = json.loads(src.read_text(encoding="utf-8"))
    head = ["#", "Result", "Model", "Turns", "Tool calls", "Cache write", "Cache read", "Output", "Cost",
            "Minutes", "Pages read", "Pages it did not need", "Ran unasked", "Errors"]
    lines = ["| " + " | ".join(head) + " |", "|" + " --- |" * len(head)]
    details = []
    tot = {k: 0 for k in ("turns", "tool_calls", "cache_write", "cache_read", "output", "cost", "minutes",
                          "pages", "not_needed", "unasked", "errors")}
    for r in rows:
        sid = str(r.get("scenario", "?"))
        try:
            rec = read_record(find_record(str(r["agent"]), r.get("session_dir") or a.session_dir, src.parent))
        except SystemExit as e:
            lines.append(f"| {sid} | {r.get('result', '?')} | record not found: {e} |" + " |" * (len(head) - 3))
            continue
        needed = r.get("needed")
        if isinstance(needed, str):
            needed = split_list(needed)
        s = summarise(rec, needed, r.get("allowed_commands"))
        nn, un, t = s["pages_not_needed"], s["commands_unasked"], s["tokens"]
        result = str(r.get("result", "?")) + (" (FONT FILE READ)" if s["font_file_reads"] else "")
        model = re.sub(r"^claude-", "", s["model"] or "?")
        lines.append("| " + " | ".join([
            sid, result, model, str(s["turns"]), str(s["tool_calls"]), kilo(t["cache_write"]),
            kilo(t["cache_read"]), kilo(t["output"]), dollars(t["cost"]),
            str(s["minutes"]), str(len(s["pages_read"])),
            "-" if nn is None else str(len(nn)), "-" if un is None else str(len(un)),
            str(len(s["errors"]))]) + " |")
        for k, v in (("turns", s["turns"]), ("tool_calls", s["tool_calls"]), ("cache_write", t["cache_write"]),
                     ("cache_read", t["cache_read"]), ("output", t["output"]), ("cost", t["cost"]),
                     ("minutes", s["minutes"] or 0), ("pages", len(s["pages_read"])),
                     ("not_needed", len(nn or [])), ("unasked", len(un or [])), ("errors", len(s["errors"]))):
            tot[k] += v
        block = []
        if s["font_file_reads"]:
            block += [f"FONT FILE READ: {p}" for p in s["font_file_reads"]]
        if nn:
            block += ["Pages it did not need:"] + [f"- {p}" for p in nn]
        if un:
            block += ["Ran unasked:"] + [f"- {c}" for c in un]
        if s["errors"]:
            block += ["Errors:"] + [f"- call {e['call']} {e['tool']} {e['what']}: {e['text']}" for e in s["errors"]]
        if block:
            details += ["", f"### {sid} {r.get('title', '')}".rstrip()] + block
    lines.append("| " + " | ".join([
        "Total", "", "", str(tot["turns"]), str(tot["tool_calls"]), kilo(tot["cache_write"]),
        kilo(tot["cache_read"]), kilo(tot["output"]), dollars(tot["cost"]), str(round(tot["minutes"], 1)),
        str(tot["pages"]), str(tot["not_needed"]), str(tot["unasked"]), str(tot["errors"])]) + " |")
    print("\n".join(lines + details))


def main(argv=None) -> None:
    p = argparse.ArgumentParser(description="What a scenario's worker sub-agent did, from its saved record.")
    sub = p.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("record", help="one worker's record")
    r.add_argument("agent", help="agent id (with or without 'agent-') or path to its .jsonl")
    r.add_argument("--session-dir", help="session folder to look in (default: newest of this repo's Claude store)")
    r.add_argument("--needed", help="comma-separated page paths the scenario expected (suffix match)")
    r.add_argument("--allowed-commands", help="regex: shell commands the job asked for")
    r.add_argument("--json", action="store_true", help="print one JSON object")
    r.set_defaults(fn=cmd_record)
    t = sub.add_parser("table", help="one row per scenario from a results JSON list")
    t.add_argument("results")
    t.add_argument("--session-dir", help="session folder to look in for every row")
    t.set_defaults(fn=cmd_table)
    a = p.parse_args(argv)
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    a.fn(a)


if __name__ == "__main__":
    main()
