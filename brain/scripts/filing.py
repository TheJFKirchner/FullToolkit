# Prepare and finish a wiki filing run: the mechanical steps around the brain-filer.
#
# Usage:
#   python brain/scripts/filing.py prepare "<workspace root>"
#       Reads: CLAUDE.local.md or CLAUDE.md (## Wikis), both wikis, session documents, raw/.
#       Writes: each wiki's brain-work/index.md, <personal wiki>/brain-work/filing-state.json.
#       Prints the block to hand to the filer.
#   python brain/scripts/filing.py finish "<workspace root>" [--ingest] < filer-reply.txt
#       Reads the filer's reply on standard input and filing-state.json.
#       Session filing: marks documents filed, rewrites raw/sessions/unfiled.md, adds project lines.
#       --ingest: moves raw documents to raw/processed/, appends not-filed lines to unfiled.md.
# Standard library only.
import json
import os
import re
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import sessions  # noqa: E402

STATE_NAME = "filing-state.json"
SPLIT_LIMIT = 30


def fwd(path):
    return os.path.abspath(path).replace("\\", "/")


def read_text(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def wiki_lines(path):
    """Return {key: value} for the Personal wiki, Team wiki and Wiki templates lines under ## Wikis."""
    found = {}
    if not os.path.isfile(path):
        return found
    in_section = False
    for line in read_text(path).splitlines():
        if line.startswith("#"):
            in_section = line.strip().lower() == "## wikis"
            continue
        if not in_section:
            continue
        m = re.match(r"^\s*(?:[-*]\s+)?(Personal wiki|Team wiki|Wiki templates)\s*:\s*(.*?)\s*$", line)
        if m:
            value = m.group(2).strip().strip("`").strip()
            if value:
                found[m.group(1)] = value
    return found


def find_wikis(root):
    found = wiki_lines(os.path.join(root, "CLAUDE.local.md"))
    if not found:
        found = wiki_lines(os.path.join(root, "CLAUDE.md"))

    def absolute(p):
        return fwd(p if os.path.isabs(p) else os.path.join(root, p))

    if "Personal wiki" not in found:
        print("No 'Personal wiki:' line under ## Wikis in CLAUDE.local.md or CLAUDE.md.")
        sys.exit(1)
    personal = absolute(found["Personal wiki"])
    team = absolute(found["Team wiki"]) if "Team wiki" in found else None
    if "Wiki templates" in found:
        templates = absolute(found["Wiki templates"])
    else:
        templates = (team or personal) + "/templates"
    return personal, team, templates


def frontmatter(path):
    lines = read_text(path).splitlines()
    out = {}
    if lines and lines[0].strip() == "---":
        for line in lines[1:]:
            if line.strip() == "---":
                break
            key, _, value = line.partition(":")
            out[key.strip()] = value.strip()
    return out


def section_bullets(path):
    count = 0
    section = None
    for line in read_text(path).splitlines():
        if line.startswith("## "):
            section = line[3:].strip().lower()
        elif section in ("facts", "corrections") and line.lstrip().startswith("- "):
            count += 1
    return count


def build_index(wiki):
    result = subprocess.run([sys.executable, os.path.join(HERE, "wiki_index.py"), wiki],
                            capture_output=True, text=True)
    if result.returncode != 0:
        print("index failed for %s: %s" % (wiki, (result.stderr or result.stdout).strip()))
        sys.exit(1)
    return [l for l in result.stdout.splitlines() if l.startswith("WARNING:")]


def prepare(root):
    personal, team, templates = find_wikis(root)
    warnings = []
    if not os.path.isdir(personal):
        print("Personal wiki folder not found: %s" % personal)
        sys.exit(1)
    if team and not os.path.isdir(team):
        print("Team wiki folder not found: %s" % team)
        sys.exit(1)
    if team:
        warnings += build_index(team)
    warnings += build_index(personal)

    folder = os.path.join(personal, "raw", "sessions")
    docs = []
    if os.path.isdir(folder):
        for name in sorted(os.listdir(folder)):
            path = os.path.join(folder, name)
            if not name.endswith(".md") or name == sessions.UNFILED or not os.path.isfile(path):
                continue
            if sessions.filed_value(sessions.read_lines(path)) == "false":
                docs.append(path)
    entries = []
    lines_to_file = 0
    for path in docs:
        fm = frontmatter(path)
        proj_folder = fm.get("folder", "")
        if proj_folder.lower() == "none":
            proj_folder = ""
        if proj_folder and not os.path.isabs(proj_folder):
            proj_folder = os.path.join(root, proj_folder)
        proj_folder = fwd(proj_folder) if proj_folder else ""
        cite = "none"
        if proj_folder and os.path.isfile(os.path.join(proj_folder, "braincite.md")):
            cite = proj_folder + "/braincite.md"
        entries.append({"path": fwd(path), "project": fm.get("project", ""), "folder": proj_folder, "braincite": cite})
        lines_to_file += section_bullets(path)

    unfiled = os.path.join(folder, sessions.UNFILED)
    unfiled_path = None
    if os.path.isfile(unfiled):
        unfiled_path = fwd(unfiled)
        lines_to_file += len([l for l in read_text(unfiled).splitlines() if l.strip()])

    raw_dir = os.path.join(personal, "raw")
    raw_docs = []
    if os.path.isdir(raw_dir):
        raw_docs = [fwd(os.path.join(raw_dir, n)) for n in sorted(os.listdir(raw_dir))
                    if os.path.isfile(os.path.join(raw_dir, n))]

    if not entries and not unfiled_path and not raw_docs:
        print("Nothing to file.")
        for w in warnings:
            print(w)
        return

    names = []
    if os.path.isdir(templates):
        names = sorted(n[:-3] for n in os.listdir(templates) if n.endswith(".md"))

    out = ["Personal wiki: %s" % personal,
           "Team wiki: %s" % (team or "none"),
           "Personal index: %s/brain-work/index.md" % personal,
           "Team index: %s" % ("%s/brain-work/index.md" % team if team else "none"),
           "Templates folder: %s" % templates,
           "Template names: %s" % (", ".join(names) if names else "none"),
           "",
           "Session documents to file:"]
    out += ["- %s (braincite.md: %s)" % (e["path"], e["braincite"]) for e in entries] or ["none"]
    out.append("Unfiled lines: %s" % (unfiled_path or "none"))
    out.append("Lines to file: %d" % lines_to_file)
    if lines_to_file > SPLIT_LIMIT:
        out.append("SPLIT: more than 30 lines; split as the brain-file skill says.")
    out += ["", "Documents waiting in raw/:"]
    out += ["- %s" % d for d in raw_docs] or ["none"]
    out += warnings
    print("\n".join(out))

    state_path = os.path.join(personal, "brain-work", STATE_NAME)
    os.makedirs(os.path.dirname(state_path), exist_ok=True)
    with open(state_path, "w", encoding="utf-8", newline="\n") as f:
        json.dump({"sessions": entries, "raw": raw_docs}, f, indent=2)


NOT_FILED = re.compile(r"^\s*\d+\.\s*not filed\s*\(.*?\)\s*:\s*(.+?)\s*$")
PROJECT_PAGE = re.compile(r"^\s*project page\s*:\s*(.+?)\s*\(new page\)\s*$")


def add_project_line(folder, project):
    line = "- Updates and documentation: [[%s]] (personal wiki page)" % project
    old_line = "- Project page: %s (personal wiki)" % project
    path = os.path.join(folder, "CLAUDE.md")
    if not os.path.isfile(path):
        os.makedirs(folder, exist_ok=True)
        with open(path, "w", encoding="utf-8", newline="\n") as f:
            f.write(line + "\n")
        return True
    lines = read_text(path).split("\n")
    if any(l.strip() == line for l in lines):
        return False
    for i, l in enumerate(lines):
        if l.strip() == old_line:
            lines[i] = line
            with open(path, "w", encoding="utf-8", newline="\n") as f:
                f.write("\n".join(lines))
            return True
    at = 0
    for i, l in enumerate(lines):
        if l.startswith("#"):
            at = i + 1
            break
    lines.insert(at, line)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines))
    return True


def finish(root, ingest):
    reply = sys.stdin.read()
    if not reply.strip():
        print("Nothing on standard input: pass the filer's reply. Nothing changed.")
        sys.exit(1)
    personal, _team, _templates = find_wikis(root)
    state_path = os.path.join(personal, "brain-work", STATE_NAME)
    if not os.path.isfile(state_path):
        print("No filing-state.json: run prepare first. Nothing changed.")
        sys.exit(1)
    with open(state_path, encoding="utf-8") as f:
        state = json.load(f)
    reply_lines = reply.splitlines()
    kept = []
    for l in reply_lines:
        m = NOT_FILED.match(l)
        if m:
            kept.append(m.group(1))
    unfiled = os.path.join(personal, "raw", "sessions", sessions.UNFILED)
    marked = moved = added = skipped = 0

    if ingest:
        if kept:
            os.makedirs(os.path.dirname(unfiled), exist_ok=True)
            existing = read_text(unfiled) if os.path.isfile(unfiled) else ""
            if existing and not existing.endswith("\n"):
                existing += "\n"
            with open(unfiled, "w", encoding="utf-8", newline="\n") as f:
                f.write(existing + "\n".join(kept) + "\n")
        dest = os.path.join(personal, "raw", "processed")
        for d in state.get("raw", []):
            if os.path.isfile(d):
                os.makedirs(dest, exist_ok=True)
                shutil.move(d, os.path.join(dest, os.path.basename(d)))
                moved += 1
    else:
        for e in state.get("sessions", []):
            if os.path.isfile(e["path"]):
                if not sessions.mark_filed(e["path"]).startswith("not marked"):
                    marked += 1
        if kept:
            os.makedirs(os.path.dirname(unfiled), exist_ok=True)
            with open(unfiled, "w", encoding="utf-8", newline="\n") as f:
                f.write("\n".join(kept) + "\n")
        elif os.path.isfile(unfiled):
            os.remove(unfiled)
        folders = {e["project"]: e["folder"] for e in state.get("sessions", [])}
        for l in reply_lines:
            m = PROJECT_PAGE.match(l)
            if not m:
                continue
            project = re.sub(r"\.md$", "", m.group(1).replace("\\", "/").rsplit("/", 1)[-1])
            if project in folders and not folders[project]:
                skipped += 1
                continue
            folder = folders.get(project)
            if folder and add_project_line(folder, project):
                added += 1

    os.remove(state_path)
    print("documents marked filed: %d" % marked)
    print("lines kept for next time: %d" % len(kept))
    print("project lines added: %d" % added)
    print("project lines skipped (no folder): %d" % skipped)
    print("documents moved: %d" % moved)


def main():
    args = sys.argv[1:]
    if len(args) == 2 and args[0] == "prepare" and os.path.isdir(args[1]):
        prepare(os.path.abspath(args[1]))
    elif len(args) in (2, 3) and args[0] == "finish" and os.path.isdir(args[1]) \
            and (len(args) == 2 or args[2] == "--ingest"):
        finish(os.path.abspath(args[1]), len(args) == 3)
    else:
        sys.exit('usage: python filing.py prepare "<workspace root>"\n'
                 '       python filing.py finish "<workspace root>" [--ingest]  (filer reply on standard input)')


if __name__ == "__main__":
    main()
