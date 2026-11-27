"""Check whether an HTML file opens with no internet and no files beside it, and pack it into one file that does.

Reads:  one .html file, the files it names beside it, and the web addresses it loads.
Writes: <name>-offline.html beside the source (pack only). The source is never changed.
Run:    python offline.py check <file.html>      what the file still needs from outside
        python offline.py pack  <file.html>      write the one-file copy, then check and test it
        python offline.py test  <file.html>      open it in a browser with the network cut off
Needs:  Python 3.8+, nothing to install. `test` needs Edge or Chrome. `pack` needs internet once.
"""
import base64
import mimetypes
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.parse
import urllib.request
from pathlib import Path

TIMEOUT = 60          # seconds for one download
WAIT_MS = 6000        # how long the test lets the page run
BAD = re.compile(r"Uncaught|Failed to load resource|net::ERR|is not defined|SyntaxError", re.I)

SCRIPT = re.compile(r"<script\b([^>]*?)\bsrc\s*=\s*([\"'])(.*?)\2([^>]*)>\s*</script\s*>", re.I | re.S)
LINK = re.compile(r"<link\b[^>]*>", re.I | re.S)
SRC_TAG = re.compile(r"<(img|source|video|audio|embed|input)\b[^>]*?\bsrc\s*=\s*([\"'])(.*?)\2[^>]*>", re.I | re.S)
IFRAME = re.compile(r"<(iframe|object)\b[^>]*?\b(?:src|data)\s*=\s*([\"'])(.*?)\2", re.I | re.S)
STYLE = re.compile(r"(<style\b[^>]*>)(.*?)(</style\s*>)", re.I | re.S)
ANY_SCRIPT = re.compile(r"<script\b[^>]*>.*?</script\s*>", re.I | re.S)
INLINE_JS = re.compile(r"<script\b(?![^>]*\bsrc\s*=)[^>]*>(.*?)</script\s*>", re.I | re.S)
CSS_URL = re.compile(r"url\(\s*([\"']?)(.*?)\1\s*\)", re.I)
CSS_IMPORT = re.compile(r"@import\s+(?:url\(\s*)?([\"']?)([^\"')\s;]+)\1\s*\)?[^;]*;", re.I)
ATTR = lambda tag, name: (re.search(r"\b%s\s*=\s*([\"'])(.*?)\1" % name, tag, re.I | re.S) or [None, None, None])[2]

_cache = {}


def is_remote(ref):
    return ref.startswith(("http://", "https://", "//"))


def is_embedded(ref):
    return ref.startswith(("data:", "blob:", "#", "about:", "javascript:")) or not ref.strip()


def resolve(ref, base):
    """base is a Path (a folder) or a web address. Returns a web address or a Path."""
    if ref.startswith("//"):
        return "https:" + ref
    if is_remote(ref):
        return ref
    if isinstance(base, str):
        return urllib.parse.urljoin(base, ref)
    clean = urllib.parse.unquote(ref.split("#")[0].split("?")[0])
    return (base / clean).resolve()


def fetch(target):
    """Bytes and media type of a web address or a local file. Raises OSError with a plain reason."""
    key = str(target)
    if key in _cache:
        return _cache[key]
    if isinstance(target, str):
        req = urllib.request.Request(target, headers={"User-Agent": "offline-html"})
        try:
            with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
                data = r.read()
                kind = (r.headers.get_content_type() or "").lower()
        except Exception as e:  # any network failure is the same to the user
            raise OSError(f"could not download ({e.__class__.__name__}: {e})")
    else:
        if not target.is_file():
            raise OSError("file not found")
        data = target.read_bytes()
        kind = ""
    if not kind or kind in ("application/octet-stream", "text/plain"):
        kind = mimetypes.guess_type(key.split("?")[0])[0] or "application/octet-stream"
    _cache[key] = (data, kind)
    return data, kind


def data_uri(target):
    data, kind = fetch(target)
    return f"data:{kind};base64,{base64.b64encode(data).decode('ascii')}"


def folder_of(target):
    return target.rsplit("/", 1)[0] + "/" if isinstance(target, str) else target.parent


def outside_scripts(html, fn):
    """Apply fn to the parts of the page that are not script code; script blocks pass through untouched."""
    out, at = [], 0
    for m in ANY_SCRIPT.finditer(html):
        out.append(fn(html[at:m.start()]))
        out.append(m.group(0))
        at = m.end()
    out.append(fn(html[at:]))
    return "".join(out)


def find_needs(html):
    """Everything the page loads from outside itself: (kind, reference)."""
    needs = []
    for m in SCRIPT.finditer(html):
        if not is_embedded(m.group(3)):
            needs.append(("script", m.group(3)))
    html = ANY_SCRIPT.sub("", html)      # tags written inside script code are not part of the page
    for m in LINK.finditer(html):
        tag = m.group(0)
        rel, href = (ATTR(tag, "rel") or "").lower(), ATTR(tag, "href")
        if not href or is_embedded(href):
            continue
        if "stylesheet" in rel:
            needs.append(("stylesheet", href))
        elif "icon" in rel:
            needs.append(("icon", href))
        elif any(w in rel for w in ("preload", "modulepreload", "manifest")):
            needs.append(("other link", href))
    for m in SRC_TAG.finditer(html):
        if not is_embedded(m.group(3)):
            needs.append((m.group(1).lower(), m.group(3)))
    for m in IFRAME.finditer(html):
        if not is_embedded(m.group(3)):
            needs.append(("frame (cannot be packed)", m.group(3)))
    for m in STYLE.finditer(html):
        for u in CSS_URL.finditer(m.group(2)):
            if not is_embedded(u.group(2)):
                needs.append(("file named in the page's styles", u.group(2)))
        for u in CSS_IMPORT.finditer(m.group(2)):
            needs.append(("stylesheet imported by the page's styles", u.group(2)))
    return needs


def find_runtime(html):
    """Web addresses inside the page's own scripts: loaded while it runs, so they cannot be packed."""
    found = []
    for m in INLINE_JS.finditer(html):
        body = m.group(1)
        if len(body) > 200000:      # a packed library: its addresses are comments and licence text
            continue
        for call in re.finditer(r"(?:fetch|import|XMLHttpRequest|WebSocket|EventSource)\b[^;\n]{0,80}?([\"'])(https?://[^\"']+)\1", body):
            found.append(call.group(2))
    return sorted(set(found))


def pack_css(css, base, problems):
    def imp(m):
        target = resolve(m.group(2), base)
        try:
            data, _ = fetch(target)
            return pack_css(data.decode("utf-8", "replace"), folder_of(target), problems)
        except OSError as e:
            problems.append(f"stylesheet {m.group(2)}: {e}")
            return m.group(0)

    def url(m):
        ref = m.group(2)
        if is_embedded(ref):
            return m.group(0)
        try:
            return f'url("{data_uri(resolve(ref, base))}")'
        except OSError as e:
            problems.append(f"file {ref}: {e}")
            return m.group(0)

    return CSS_URL.sub(url, CSS_IMPORT.sub(imp, css))


def pack(html, base):
    problems = []

    def script(m):
        before, ref, after = m.group(1), m.group(3), m.group(4)
        if is_embedded(ref):
            return m.group(0)
        try:
            data, _ = fetch(resolve(ref, base))
        except OSError as e:
            problems.append(f"script {ref}: {e}")
            return m.group(0)
        attrs = re.sub(r"\b(integrity|crossorigin|defer|async)(\s*=\s*([\"']).*?\3)?", "", before + after, flags=re.I | re.S)
        code = re.sub(r"</(script)", r"<\\/\1", data.decode("utf-8", "replace"), flags=re.I)
        return f"<script{' ' + attrs.strip() if attrs.strip() else ''}>/* packed from {ref} */\n{code}\n</script>"

    def link(m):
        tag = m.group(0)
        rel, href = (ATTR(tag, "rel") or "").lower(), ATTR(tag, "href")
        if not href or is_embedded(href):
            return tag
        target = resolve(href, base)
        try:
            if "stylesheet" in rel:
                data, _ = fetch(target)
                css = pack_css(data.decode("utf-8", "replace"), folder_of(target), problems)
                media = ATTR(tag, "media")
                return f"<style{' media=' + chr(34) + media + chr(34) if media else ''}>/* packed from {href} */\n{css}\n</style>"
            if "icon" in rel:
                return tag.replace(href, data_uri(target))
        except OSError as e:
            problems.append(f"{rel or 'link'} {href}: {e}")
        return tag

    def src(m):
        ref = m.group(3)
        if is_embedded(ref):
            return m.group(0)
        try:
            return m.group(0).replace(ref, data_uri(resolve(ref, base)))
        except OSError as e:
            problems.append(f"{m.group(1).lower()} {ref}: {e}")
            return m.group(0)

    def rest(part):
        part = LINK.sub(link, part)
        part = SRC_TAG.sub(src, part)
        return STYLE.sub(lambda m: m.group(1) + pack_css(m.group(2), base, problems) + m.group(3), part)

    html = SCRIPT.sub(script, html)
    return outside_scripts(html, rest), problems


def find_browser():
    spots = [
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    ]
    for s in spots:
        if Path(s).is_file():
            return s
    for name in ("msedge", "google-chrome", "chrome", "chromium", "chromium-browser", "microsoft-edge"):
        if shutil.which(name):
            return shutil.which(name)
    return None


def offline_test(path, picture=None):
    """Open the file in a headless browser that cannot reach any network. Returns (problems, note)."""
    browser = find_browser()
    if not browser:
        return None, "no Edge or Chrome found, so the file was not opened"
    with tempfile.TemporaryDirectory(prefix="offline-html-") as profile:
        cmd = [browser, "--headless", "--disable-gpu", "--no-first-run", "--disable-extensions",
               f"--user-data-dir={profile}", "--host-resolver-rules=MAP * ~NOTFOUND",
               "--enable-logging=stderr", "--v=0", f"--virtual-time-budget={WAIT_MS}"]
        cmd += [f"--screenshot={picture}", "--window-size=1280,1600"] if picture else ["--dump-dom"]
        cmd.append(Path(path).resolve().as_uri())
        try:
            run = subprocess.run(cmd, capture_output=True, timeout=120)
        except subprocess.TimeoutExpired:
            return ["the browser did not finish within two minutes"], ""
    log = run.stderr.decode("utf-8", "replace")
    problems = []
    for line in log.splitlines():
        if "CONSOLE" in line and BAD.search(line):
            said = re.search(r'CONSOLE[:(]\d+\)?\]\s*"(.*?)", source: (\S*)', line)
            text = said.group(1) if said else line[-200:]
            if text not in problems:
                problems.append(text)
    dom = run.stdout.decode("utf-8", "replace") if not picture else ""
    drawn = max(dom.count("_echarts_instance_"), dom.count("<canvas"))
    note = f"{drawn} chart(s) drawn" if drawn else ""
    return problems, note


def report_needs(needs, runtime, path):
    remote = [n for n in needs if is_remote(n[1])]
    local = [n for n in needs if not is_remote(n[1])]
    if not needs and not runtime:
        print(f"OK: {path.name} is one file and loads nothing from outside.")
        return True
    print(f"{path.name} needs:")
    for kind, ref in remote:
        print(f"  internet   {kind}: {ref}")
    for kind, ref in local:
        print(f"  beside it  {kind}: {ref}")
    for ref in runtime:
        print(f"  while running (cannot be packed)  {ref}")
    print(f"Opens with no internet: {'no' if remote or runtime else 'yes'}. One file: {'no' if local else 'yes'}.")
    return False


def main(argv):
    if len(argv) < 3 or argv[1] not in ("check", "pack", "test"):
        print(__doc__)
        return 2
    path = Path(argv[2])
    if not path.is_file():
        print(f"STOP: no such file: {path}")
        return 2
    opts = argv[3:]
    picture = opts[opts.index("--picture") + 1] if "--picture" in opts and opts.index("--picture") + 1 < len(opts) else None
    html = path.read_text(encoding="utf-8", errors="replace")

    if argv[1] == "check":
        return 0 if report_needs(find_needs(html), find_runtime(html), path) else 1

    if argv[1] == "test":
        problems, note = offline_test(path, picture)
        if problems is None:
            print(f"NOT TESTED: {note}.")
            return 2
        missing = [f"not loaded, it comes from the internet: {ref}" for _, ref in find_needs(html) if is_remote(ref)]
        missing += [f"not found beside the file: {ref}" for _, ref in find_needs(html)
                    if not is_remote(ref) and not (path.resolve().parent / urllib.parse.unquote(ref.split("#")[0].split("?")[0])).is_file()]
        problems = missing + problems
        if problems:
            print(f"FAILS with the network cut off: {path.name}")
            for p in problems:
                print(f"  {p}")
            return 1
        print(f"OK: {path.name} opened with the network cut off and reported no errors{'; ' + note if note else ''}.")
        if picture:
            print(f"Picture: {picture}")
        return 0

    # pack
    out = Path(opts[opts.index("--out") + 1]) if "--out" in opts and opts.index("--out") + 1 < len(opts) else path.with_name(path.stem + "-offline.html")
    if out.resolve() == path.resolve():
        print("STOP: the copy cannot have the same name as the source.")
        return 2
    needs = find_needs(html)
    if not needs:
        print(f"Nothing to pack: {path.name} already loads nothing from outside. No copy written.")
        return 0 if report_needs(needs, find_runtime(html), path) else 1
    packed, problems = pack(html, path.resolve().parent)
    out.write_text(packed, encoding="utf-8")
    print(f"Wrote {out} ({out.stat().st_size / 1024:,.0f} KB; the source was {path.stat().st_size / 1024:,.0f} KB and is unchanged).")
    for p in problems:
        print(f"  NOT PACKED  {p}")
    clean = report_needs(find_needs(packed), find_runtime(packed), out)
    tested, note = offline_test(out)
    if tested is None:
        print(f"NOT TESTED: {note}.")
    elif tested:
        print("FAILS with the network cut off:")
        for p in tested:
            print(f"  {p}")
    else:
        print(f"OK: opened with the network cut off and reported no errors{'; ' + note if note else ''}.")
    return 0 if clean and not problems and not tested else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
