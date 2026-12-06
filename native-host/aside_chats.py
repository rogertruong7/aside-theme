#!/usr/bin/python3 -I
"""Native messaging host: your Aside chats for the Wallpaper New Tab.

- {"limit": n} reads Aside's local chat list (~/.aside/u/0/state.db) read-only and
  returns titles and ids.
- {"open": url} opens one of Aside's pages (a chat, Projects, Settings, or its new tab
  in Ask mode). Aside blocks other extensions from opening its pages, but lets the
  system hand it a link, so this does that: macOS `open`, or on Windows Aside's .exe
  (found by install.ps1 and kept in config.json next to this file).
- {"ask": text} starts a chat with that prompt through the Aside CLI (aside exec), then
  opens it. Needs the CLI installed and signed in, with save-sessions enabled.

Apart from what the Aside CLI does for "ask", it sends nothing over the network and
changes no data.
"""
import json
import re
import shutil
import sqlite3
import struct
import subprocess
import tempfile
import time
import os
import sys
from pathlib import Path

ACCOUNT = "0"
DB = Path.home() / ".aside" / "u" / ACCOUNT / "state.db"
ASIDE = r"chrome-extension://fjdhphbdlfjogobdofoaagnlnkoibdge/"
# Only Aside's own pages: chats, New chat, Projects, Settings, and its new tab in Ask mode.
ASIDE_URL = re.compile(
    ASIDE + r"(main\.html#/u/\d+/(tasks/(new|[A-Za-z0-9_-]+/?)|projects|settings)"
    r"|main\.html#/u/\d+/tasks/new\?projectId=[A-Za-z0-9_-]+"
    r"|newtab\.html\?mode=ask&q=[A-Za-z0-9%._~!*'()-]*)"
)

WINDOWS = sys.platform == "win32"
if WINDOWS:  # native messaging is raw bytes; text mode would mangle \r\n in the length prefix
    import msvcrt
    msvcrt.setmode(sys.stdin.fileno(), os.O_BINARY)
    msvcrt.setmode(sys.stdout.fileno(), os.O_BINARY)
HERE = Path(__file__).resolve().parent


def is_browser(path):
    """Aside's browser is also called Aside.exe and its folder is often on PATH, ahead of
    the CLI. Running it with exec arguments opens them as tabs, so never take it for the CLI."""
    return Path(path).parent.name.lower() == "application"


def find_cli():
    home = Path.home()
    candidates = []
    if WINDOWS:
        # The Windows CLI installs to %LOCALAPPDATA%\Aside\CLI\current\aside.exe.
        local = os.environ.get("LOCALAPPDATA")
        if local:
            candidates.append(Path(local) / "Aside" / "CLI" / "current" / "aside.exe")
        for folder in os.environ.get("PATH", "").split(os.pathsep):
            if folder:
                candidates += [Path(folder) / "aside.exe", Path(folder) / "aside.cmd"]
        candidates.append(home / ".local" / "bin" / "aside.exe")
    else:
        found = shutil.which("aside")
        if found:
            candidates.append(Path(found))
        candidates.append(home / ".local" / "bin" / "aside")
    for candidate in candidates:
        try:
            if candidate.is_file() and not (WINDOWS and is_browser(candidate)):
                return candidate
        except OSError:
            continue
    return None


CLI = find_cli()
ASIDE_PAGE = "chrome-extension://fjdhphbdlfjogobdofoaagnlnkoibdge/main.html#/u/{account}/tasks/{id}/"


def open_in_aside(url):
    if not WINDOWS:
        subprocess.run(["/usr/bin/open", "-b", "at.studio.AsideBrowser", url], check=True, timeout=10)
        return
    # A running Aside takes the link and opens it in a new tab.
    try:
        browser = json.loads((HERE / "config.json").read_text())["browser"]
    except (OSError, ValueError, KeyError):  # installed without config.json: look in the usual places
        bases = [os.environ.get("LOCALAPPDATA"), os.environ.get("ProgramFiles"), os.environ.get("ProgramFiles(x86)")]
        found = [Path(b) / "Aside" / "Application" / "Aside.exe" for b in bases if b]
        browser = next((str(p) for p in found if p.is_file()), None)
        if not browser:
            raise RuntimeError("Can't find Aside.exe. Run native-host\\install.ps1 again.")
    subprocess.Popen([browser, url], **detached())


def detached():
    """Popen options that let a child outlive this helper (which the browser ends)."""
    if not WINDOWS:
        return {"start_new_session": True}
    flags = subprocess.DETACHED_PROCESS | subprocess.CREATE_NEW_PROCESS_GROUP
    return {"creationflags": flags | subprocess.CREATE_BREAKAWAY_FROM_JOB, "close_fds": True}


def spawn(args, **options):
    try:
        return subprocess.Popen(args, **options, **detached())
    except OSError:
        if not WINDOWS:
            raise
        # The browser's job may not allow breaking away; run inside it instead.
        options_without_breakaway = detached()
        options_without_breakaway["creationflags"] &= ~subprocess.CREATE_BREAKAWAY_FROM_JOB
        return subprocess.Popen(args, **options, **options_without_breakaway)


def start_chat(text, model=None, effort=None):
    """Start an Aside chat with this prompt and open it. Returns the session id."""
    if CLI is None or not os.access(CLI, os.X_OK):
        raise RuntimeError("Aside CLI not installed")
    prompt = text.strip()
    if prompt.startswith("-"):  # keep it from being read as an option
        prompt = " " + prompt
    # The CLI prints the new chat's id within a fraction of a second, then waits for the
    # answer. Open the chat as soon as the id shows; the CLI finishes on its own, writing
    # to a log file rather than a pipe so it outlives this helper.
    args = [str(CLI), "exec", "--timeout", "30s"]
    if model and re.fullmatch(r"[A-Za-z0-9._-]+/[A-Za-z0-9._-]+", model):
        args += ["--model", model]
    if effort in EFFORTS:
        args += ["--effort", effort]
    clean_old_logs()
    log = tempfile.NamedTemporaryFile("w+", prefix="aside-ask-", suffix=".log", delete=False)
    run = spawn(args + [prompt], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=log)
    if not WINDOWS:
        os.unlink(log.name)  # the open file keeps working; nothing is left behind
    session = None
    deadline = time.monotonic() + 15
    while time.monotonic() < deadline:
        log.seek(0)
        output = log.read()
        found = re.search(r"created new session: (\S+)", output)
        if found:
            session = found.group(1)
            break
        if run.poll() is not None:
            raise RuntimeError((output.strip().splitlines() or ["Aside CLI failed"])[-1][:200])
        time.sleep(0.02)
    log.close()
    if not session:
        raise RuntimeError("Aside CLI didn't start a chat")
    if not re.fullmatch(r"[A-Za-z0-9_-]+", session):
        raise RuntimeError("Unexpected session id from Aside CLI")
    open_in_aside(ASIDE_PAGE.format(account=ACCOUNT, id=session))
    return session


def clean_old_logs():
    """Windows can't delete a file that's still open, so remove earlier runs' logs here."""
    if not WINDOWS:
        return
    for old in Path(tempfile.gettempdir()).glob("aside-ask-*.log"):
        try:
            if time.time() - old.stat().st_mtime > 3600:
                old.unlink()
        except OSError:
            pass


def read_message():
    raw = sys.stdin.buffer.read(4)
    if len(raw) < 4:
        return None
    (length,) = struct.unpack("=I", raw)
    return json.loads(sys.stdin.buffer.read(length))


def send(message):
    data = json.dumps(message).encode()
    sys.stdout.buffer.write(struct.pack("=I", len(data)))
    sys.stdout.buffer.write(data)
    sys.stdout.buffer.flush()


EFFORTS = {"off", "minimal", "low", "medium", "high", "xhigh", "max", "ultrabrowse"}


def list_chats(limit):
    db = sqlite3.connect(f"{DB.as_uri()}?mode=ro", uri=True, timeout=2)
    try:
        models = [
            {"model": r[0], "effort": r[1]}
            for r in db.execute(
                """
                SELECT json_extract(model, '$.provider') || '/' || json_extract(model, '$.modelId') AS m,
                       json_extract(model, '$.thinkingLevel')
                FROM sessions WHERE json_extract(model, '$.modelId') IS NOT NULL
                GROUP BY m ORDER BY MAX(updated_at) DESC LIMIT 8
                """
            )
        ]
        projects = [
            {"id": r[0], "name": r[1]}
            for r in db.execute(
                "SELECT id, name FROM projects WHERE archived_at IS NULL ORDER BY last_active_at DESC"
            )
        ]
        rows = db.execute(
            """
            SELECT id, title, status, pinned_at, updated_at, read_at < updated_at
            FROM sessions
            WHERE archived_at IS NULL AND ephemeral = 0 AND incognito = 0
              AND parent_id IS NULL
            ORDER BY updated_at DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
    finally:
        db.close()
    chats = [
        {"id": r[0], "title": r[1], "status": r[2], "pinned": r[3] is not None, "updatedAt": r[4] * 1000, "unread": bool(r[5])}
        for r in rows
    ]
    return {"chats": chats, "models": models, "projects": projects}


def main():
    message = read_message() or {}
    try:
        if "open" in message:
            url = message["open"]
            if not ASIDE_URL.fullmatch(url):
                return send({"error": "Not an Aside page"})
            open_in_aside(url)
            return send({"ok": True})
        if "ask" in message:
            text = str(message["ask"])[:20000]
            if not text.strip():
                return send({"error": "Nothing to ask"})
            session = start_chat(text, message.get("model"), message.get("effort"))
            return send({"ok": True, "session": session})
        limit = max(1, min(int(message.get("limit", 60)), 200))
        send({"account": ACCOUNT, **list_chats(limit)})
    except Exception as error:  # report, don't crash, so the page can explain
        send({"error": str(error)})


if __name__ == "__main__":
    main()
