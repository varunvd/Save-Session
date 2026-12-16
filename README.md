<div align="center">

<img src="icons/128.png" width="80" alt="">

# Save Session

**Save every open tab as a named session. Bring them all back later, exactly as they were.**

![Manifest V3](https://img.shields.io/badge/manifest-v3-0969da)
![No dependencies](https://img.shields.io/badge/dependencies-none-1a7f37)
![Chromium](https://img.shields.io/badge/works%20in-Chrome%20·%20Edge%20·%20Brave-555)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/popup-dark.png">
  <img src="docs/popup-light.png" width="380" alt="The Save Session popup listing three saved sessions, one expanded to show its tabs">
</picture>

</div>

---

Too many tabs open, but not ready to close them? Save them as a session, close the
window, and get on with your day. When you need them again, one click reopens every
window, with pinned tabs and tab groups back in place.

## Features

| | |
|---|---|
| 💾 **Named sessions** | Save all windows or just the current one, with a name or an automatic timestamp. Keep as many sessions as you like. |
| 🪟 **Restore exactly** | Each saved window reopens as its own window, with pinned tabs and tab groups (title, colour, collapsed) rebuilt. |
| 🔍 **Peek inside** | Expand a session to see its tabs. Click any tab to open just that page. |
| ⌨️ **Quick save** | Press <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd> to save everything without opening the popup. |
| 📦 **Export / import** | Back up sessions to a JSON file, or move them to another machine. A plain text list of URLs imports too. |
| 🌗 **Light & dark** | Follows your system theme. |
| 🔒 **Private** | Everything stays in your browser's local storage. There's no account, no sync server and no tracking. |

## Install

Save Session isn't on the Chrome Web Store yet, so load it unpacked:

1. Download or clone this repository.
   ```bash
   git clone https://github.com/varunvd/Save-Session.git
   ```
2. Open `chrome://extensions` (or `edge://extensions`, `brave://extensions`).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the `Save-Session` folder.
5. Pin the extension from the puzzle-piece menu so it's always one click away.

## Usage

| To… | Do this |
|---|---|
| Save your tabs | Open the popup, optionally type a name, pick **All windows** or **This window**, then click **Save tabs**. |
| Save instantly | Press <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd>. The icon flashes ✓ when the save is done. |
| Restore a session | Click **Restore** next to it. |
| Open one tab | Expand the session with ▸ and click the tab. |
| Rename | Double-click the session name, type, then press <kbd>Enter</kbd>. |
| Delete | Click ✕ and confirm. |
| Back up | Click **Export** to download a `.json` file. Use **Import** to load one back. |

To change the shortcut, go to `chrome://extensions/shortcuts`.

> **Note:** New-tab pages, `about:blank` and other blank pages are skipped when saving.
> Incognito windows reopen as incognito only if you've allowed the extension in incognito
> (**Details → Allow in Incognito**); otherwise they reopen as normal windows.

## Permissions

| Permission | Why it's needed |
|---|---|
| `tabs` | Read the URL and title of open tabs, and open them again. |
| `tabGroups` | Save and rebuild tab groups. |
| `storage`, `unlimitedStorage` | Keep sessions locally, with no size cap. |
| `favicon` | Show site icons in the session list. |

## Development

No build step and no dependencies. Edit the files, then click the reload icon on
`chrome://extensions`.

```
manifest.json        Manifest V3 config
src/
  sessions.js        Pure logic: capture, grouping, import/export (no chrome.* calls)
  browser.js         Storage, plus chrome.windows / tabs / tabGroups calls
  background.js      Service worker for the quick-save shortcut
popup/               Popup UI (HTML, CSS, JS)
tests/               Unit tests for src/sessions.js
docs/                README screenshots
```

Run the tests (Node 14 or newer):

```bash
npm test
```

### Export format

```json
{
  "app": "save-session",
  "version": 1,
  "sessions": [
    {
      "name": "Trip planning",
      "createdAt": 1797431400000,
      "windows": [
        {
          "incognito": false,
          "groups": [{ "id": 1, "title": "Flights", "color": "blue", "collapsed": false }],
          "tabs": [
            { "url": "https://example.com/", "title": "Example", "pinned": false, "groupId": 1 }
          ]
        }
      ]
    }
  ]
}
```

## What's new in v2

Version 2 is a complete rewrite of the original 2016 extension.

| v1 | v2 |
|---|---|
| Manifest V2, which current Chrome no longer runs | Manifest V3 |
| One save slot; each save overwrote the last | Unlimited named sessions |
| URLs joined with commas, so URLs containing commas broke | Structured storage |
| `storage.sync`, with a small size limit | `storage.local` with `unlimitedStorage` |
| Every tab reopened in the current window | Windows, pinned tabs and tab groups restored |
| No way to see a save's contents | Expandable tab list, rename, delete, export/import |
