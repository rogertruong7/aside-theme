#!/bin/sh
# Lets the Wallpaper New Tab list your Aside chats. Run once: sh native-host/install.sh
set -eu

NAME=com.rogertruong.aside_chats
EXTENSION_ID=${1:-lklhmdnhojdgbjjhncnnadlcjcgpenjp}
HOST="$(cd "$(dirname "$0")" && pwd)/aside_chats.py"
DIR="$HOME/Library/Application Support/Aside/NativeMessagingHosts"

chmod +x "$HOST"
mkdir -p "$DIR"
cat > "$DIR/$NAME.json" <<EOF
{
  "name": "$NAME",
  "description": "Lists Aside chats for Wallpaper New Tab",
  "path": "$HOST",
  "type": "stdio",
  "allowed_origins": ["chrome-extension://$EXTENSION_ID/"]
}
EOF
echo "Installed $DIR/$NAME.json for extension $EXTENSION_ID"
