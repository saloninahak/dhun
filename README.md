<p align="center"><img src="docs/assets/touch-icon.png" width="96" height="96" alt="Dhun's icon: सा in black brush ink with a red dot"></p>

# Dhun

YouTube Music in its own window, with previous, play/pause and next on the Windows taskbar.

[Website](https://dhun-beta.vercel.app/) · [Download for Windows](https://github.com/saloninahak/dhun/releases/latest/download/Dhun-win-x64.zip)

## What it does

- Opens YouTube Music in one window.
- Adds previous, play/pause and next to the window's taskbar thumbnail. They work while Dhun is minimised.
- Keeps the play/pause icon in step with what's playing, including changes you make inside the window.

## What it never does

- Block ads or download music.
- Track you. Dhun itself sends nothing anywhere; only YouTube Music talks to Google, as it does in your browser.
- Register keyboard shortcuts or take over your media keys.
- Show notifications or start when Windows starts.
- See your password. You sign in on Google's own page.

## Install

1. Download the latest release.
2. Unzip it and run `Dhun.exe`. Keep the files together in their folder.
3. Windows may say it doesn't recognise the app, because Dhun isn't code-signed yet. Choose **More info**, then **Run anyway**.

You don't need YouTube Music Premium. Dhun runs on Windows 10 and 11.

## Build it yourself

You need [Node.js](https://nodejs.org) 22.12 or later. If PowerShell blocks `npm`, type `npm.cmd` instead.

```
npm install
npm start          # run Dhun from the source
npm run package    # build out\Dhun-win32-x64 and out\Dhun-win-x64.zip
npm run icons      # redraw the icons
```

## How it works

- `main.js` makes the window, sets its rules and draws the taskbar buttons.
- `preload.js` is the only code that touches the page. Every YouTube Music selector is in one list at its top. If YouTube changes its page and a button stops working, that list is the place to fix it. A missing button only logs a warning.
- The window runs with `contextIsolation` and `sandbox` on and `nodeIntegration` off. It only shows YouTube Music and Google's sign-in pages, and refuses every permission except copying to the clipboard and full screen.

## Not affiliated

YouTube and YouTube Music are trademarks of Google LLC. Dhun is an independent project, not made by, endorsed by or connected to Google.

## Licence

[MIT](LICENSE)
