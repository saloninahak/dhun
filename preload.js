// Runs inside the YouTube Music page. This is the only file that touches the page.
const { ipcRenderer } = require('electron');

// Every page control Dhun uses. If YouTube Music changes its page, fix it here.
const SELECTORS = {
  previous: 'ytmusic-player-bar .previous-button',
  playPause: 'ytmusic-player-bar #play-pause-button',
  next: 'ytmusic-player-bar .next-button',
};

function press(name) {
  let button = null;
  try {
    button = Object.hasOwn(SELECTORS, name) ? document.querySelector(SELECTORS[name]) : null;
  } catch {
    // A broken selector counts as a missing button.
  }
  if (button) button.click();
  else console.warn(`[dhun] can't find the ${name} button on the page`);
}

// The page's own play and pause events say whether music is playing.
function report(event) {
  if (event.target instanceof HTMLMediaElement) {
    ipcRenderer.send('dhun:playing', !event.target.paused);
  }
}

if (location.origin === 'https://music.youtube.com') {
  ipcRenderer.on('dhun:press', (_event, name) => press(name));
  for (const type of ['play', 'pause', 'ended']) {
    document.addEventListener(type, report, true);
  }
}
