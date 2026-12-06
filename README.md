# Wallpaper New Tab for Aside

A Chrome-style new tab for the Aside browser: your own wallpaper, a "Google" wordmark and a search box.

Aside is built on Chromium, so a normal Chrome extension can replace its new tab page.

This is an unofficial personal project. It is not affiliated with or endorsed by Google or Aside. Google, the Google logo and the Chrome logo are trademarks of Google LLC. The Aside favicon belongs to its makers.

## Load it

1. In Aside, go to `aside://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick the `new-tab` folder from this repo.
4. Open a new tab. If Aside asks "Did you mean to change this page?", click **Keep it**.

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
