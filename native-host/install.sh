#!/bin/sh
# Lets the Wallpaper New Tab list your Aside chats and start them. Run once, after loading
# the new-tab folder in aside://extensions: sh native-host/install.sh
#
# It finds the extension's ID by itself: Aside records which folder each unpacked
# extension was loaded from. To give the ID yourself: sh native-host/install.sh <id>
set -eu

NAME=com.rogertruong.aside_chats
REPO="$(cd "$(dirname "$0")/.." && pwd)"
HOST="$REPO/native-host/aside_chats.py"
ASIDE="$HOME/Library/Application Support/Aside"
DIR="$ASIDE/NativeMessagingHosts"

if [ $# -gt 0 ]; then
  IDS="$1"
else
  # Every Aside profile that has this repo's new-tab folder loaded.
  IDS=$(/usr/bin/python3 -I - "$ASIDE" "$REPO/new-tab" <<'PY'
import json, os, sys
from pathlib import Path
aside, folder = Path(sys.argv[1]), os.path.realpath(sys.argv[2])
ids = set()
for prefs in list(aside.glob("*/Preferences")) + list(aside.glob("*/Secure Preferences")):
    try:
        settings = json.loads(prefs.read_text())["extensions"]["settings"]
    except (OSError, ValueError, KeyError):
        continue
    for ext_id, ext in settings.items():
        if ext.get("path") and os.path.realpath(ext["path"]) == folder:
            ids.add(ext_id)
print(" ".join(sorted(ids)))
PY
)
fi

if [ -z "$IDS" ]; then
  echo "Couldn't find Wallpaper New Tab in Aside." >&2
  echo "Load $REPO/new-tab in aside://extensions (Load unpacked) first, then run this again." >&2
  echo "Or give its ID (shown on its card there): sh native-host/install.sh <id>" >&2
  exit 1
fi

ORIGINS=""
for id in $IDS; do
  case "$id" in
    *[!a-p]*) echo "Not an extension ID: $id" >&2; exit 1 ;;
  esac
  [ ${#id} -eq 32 ] || { echo "Not an extension ID: $id" >&2; exit 1; }
  ORIGINS="$ORIGINS${ORIGINS:+, }\"chrome-extension://$id/\""
done

chmod +x "$HOST"
mkdir -p "$DIR"
cat > "$DIR/$NAME.json" <<EOF
{
  "name": "$NAME",
  "description": "Lists and starts Aside chats for Wallpaper New Tab",
  "path": "$HOST",
  "type": "stdio",
  "allowed_origins": [$ORIGINS]
}
EOF
echo "Installed $DIR/$NAME.json for extension $IDS"
echo "Reopen the new tab to see your chats."
