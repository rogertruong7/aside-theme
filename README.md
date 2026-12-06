# Wallpaper New Tab for Aside

A Chrome-style new tab for the Aside browser: your own wallpaper, a "Google" wordmark and a search box.

Aside is built on Chromium, so a normal Chrome extension can replace its new tab page.

This is an unofficial personal project. It is not affiliated with or endorsed by Google or Aside. Google, the Google logo and the Chrome logo are trademarks of Google LLC. The Aside favicon belongs to its makers.

## Load it

1. In Aside, go to `aside://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick the `new-tab` folder from this repo.
4. Open a new tab. If Aside asks "Did you mean to change this page?", click **Keep it**.

## Autofill

In Search mode the box completes sites you've visited (Return goes there) and lists Google
suggestions and matching history underneath. Use ↑ ↓ to pick one and Esc to close the list.

## Chats and Ask

The new tab has Aside's chats sidebar (button at the bottom left) and a Search/Ask switch in the
search box. Press Tab while typing to switch.

They need a small helper, because Aside doesn't let other extensions read its chats or open its
pages. Load the extension first, then install the helper once.

On a Mac:

```sh
sh native-host/install.sh
```

On Windows, run this in PowerShell from this repo. It uses the Python that comes with Aside, or
[Python 3](https://www.python.org) if you have it (`winget install Python.Python.3.12`):

```powershell
powershell -ExecutionPolicy Bypass -File native-host\install.ps1
```

It finds Aside, its `.exe` and the extension's ID by itself, and says what to pass if it can't
(`-Browser <path to Aside's .exe>`, `-ExtensionId <id>`). Tried on Windows 11: the chat list
works. Ask uses the Aside CLI from `%LOCALAPPDATA%\Aside\CLI\current`.

The helper (`native-host/aside_chats.py`) reads your chat list from `~/.aside/u/0/state.db`
without changing it. When you click a chat, New chat, Projects or Settings, it asks macOS to open
that Aside page, which Aside allows. The page opens in a new tab and the new tab page closes.
⌘-click to keep it open.

**Ask** sends your prompt through the Aside CLI and opens the new chat straight away, while Aside answers. Set the CLI
up once:

```sh
aside login
aside settings save-sessions enable
```

The row under the box in Ask mode works like Aside's:

1. **Model** and thinking effort go with the prompt.
2. **Skip confirmation** is how the CLI runs chats. Pick **Ask first** to finish in Aside's box instead.
3. **+** (attach) and **Project** also open Aside's box with your text, since the CLI can't do those.
4. The mic dictates into the box, where the browser supports it.

Without the CLI, Ask opens Aside's own new tab with your text filled in. Press Return there to send
it.

Load the extension first: the installer finds its ID in Aside by itself. If it can't, pass the ID
shown on the extension's card in `aside://extensions`: `sh native-host/install.sh <id>`.

## Change the wallpaper

Open a new tab and click **Customise** (bottom right). Pick your own image, or a colour. The colour
shows when there's no image.

Untick **Show "Google" above search** to hide the Google wordmark.

The same settings, with a preview, are on the options page: in `aside://extensions`, click
**Details** on Wallpaper New Tab, then **Extension options**.

## Change the header colour

An extension can't do this in Aside. Aside draws its own tab strip and ignores Chrome themes,
including the colours in its "Customize Aside" panel.

Aside's own setting does work:

1. Click your profile picture (top right).
2. Click **…** next to your profile.
3. Pick **Change Color**. The tab strip takes that colour.

There are 8 colours to choose from. The toolbar under the tabs takes its colour from the page you're on.

## Undo

Remove "Wallpaper New Tab" in `aside://extensions`. Aside's own new tab comes back.
