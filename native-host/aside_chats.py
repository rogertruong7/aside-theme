#!/usr/bin/python3 -I
"""Native messaging host: your Aside chats for the Wallpaper New Tab.

- {"limit": n} reads Aside's local chat list (~/.aside/u/0/state.db) read-only and
  returns titles and ids.
- {"open": url} opens one of Aside's pages (a chat, Projects, Settings, or its new tab
  in Ask mode). Aside blocks other extensions from opening its pages, but lets macOS
  hand it a link, so this asks macOS to.

It sends nothing over the network and changes no data.
"""
import json
import re
import sqlite3
import struct
import subprocess
import sys
from pathlib import Path

ACCOUNT = "0"
DB = Path.home() / ".aside" / "u" / ACCOUNT / "state.db"
ASIDE = r"chrome-extension://fjdhphbdlfjogobdofoaagnlnkoibdge/"
# Only Aside's own pages: chats, New chat, Projects, Settings, and its new tab in Ask mode.
ASIDE_URL = re.compile(
    ASIDE + r"(main\.html#/u/\d+/(tasks/(new|[A-Za-z0-9_-]+/?)|projects|settings)"
    r"|newtab\.html\?mode=ask&q=[A-Za-z0-9%._~!*'()-]*)"
)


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


def list_chats(limit):
    db = sqlite3.connect(f"{DB.as_uri()}?mode=ro", uri=True, timeout=2)
    try:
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
    return [
        {"id": r[0], "title": r[1], "status": r[2], "pinned": r[3] is not None, "updatedAt": r[4] * 1000, "unread": bool(r[5])}
        for r in rows
    ]


def main():
    message = read_message() or {}
    try:
        if "open" in message:
            url = message["open"]
            if not ASIDE_URL.fullmatch(url):
                return send({"error": "Not an Aside page"})
            subprocess.run(["/usr/bin/open", "-b", "at.studio.AsideBrowser", url], check=True, timeout=10)
            return send({"ok": True})
        limit = max(1, min(int(message.get("limit", 60)), 200))
        send({"account": ACCOUNT, "chats": list_chats(limit)})
    except Exception as error:  # report, don't crash, so the page can explain
        send({"error": str(error)})


if __name__ == "__main__":
    main()
