// Dhun's site: the working thumbnail and its little ragas.
// Everything happens in the browser. No tracking and no network calls.
const $ = (id) => document.getElementById(id);
const stage = $('stage');
const playPauseButton = $('playPause');
const playPauseIcon = $('playPauseIcon');
const dots = [...document.querySelectorAll('.dot')];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Notes are steps above Sa (0). Negative numbers are the octave below.
const SA = 261.63;
const SONGS = [
  { title: 'Yaman', mood: 'evening raga', beat: 0.42,
    notes: [[-1, 1], [2, 1], [4, 2], [2, 1], [0, 2], [-3, 1], [-1, 1], [2, 1], [0, 3],
      [4, 1], [6, 1], [7, 2], [6, 1], [4, 1], [2, 1], [4, 1], [0, 4]] },
  { title: 'Bhairav', mood: 'morning raga', beat: 0.46,
    notes: [[0, 1], [1, 1], [4, 1], [5, 1], [7, 2], [8, 2], [7, 1], [5, 1], [4, 1], [5, 1], [1, 1], [0, 4]] },
  { title: 'Desh', mood: 'raga for the rain', beat: 0.4,
    notes: [[0, 1], [2, 1], [5, 1], [7, 1], [11, 1], [12, 3], [10, 1], [9, 1], [7, 2],
      [5, 1], [4, 1], [2, 1], [4, 1], [0, 4]] },
];

let audio = null;
let master = null;
let drone = [];
let timer = 0;
let waiting = [];
let song = 0;
let step = 0;
let nextAt = 0;
let playing = false;

function setUpAudio() {
  if (audio) return;
  const Context = window.AudioContext || window.webkitAudioContext;
  audio = new Context();
  master = audio.createGain();
  master.gain.value = 0;
  const warm = audio.createBiquadFilter();
  warm.type = 'lowpass';
  warm.frequency.value = 2400;
  master.connect(warm).connect(audio.destination);
}

// One soft, plucked note.
function note(freq, at, length) {
  const body = audio.createOscillator();
  body.type = 'triangle';
  body.frequency.value = freq;
  const air = audio.createOscillator();
  air.frequency.value = freq * 2;
  const airLevel = audio.createGain();
  airLevel.gain.value = 0.28;
  const shape = audio.createGain();
  shape.gain.setValueAtTime(0.0001, at);
  shape.gain.exponentialRampToValueAtTime(0.28, at + 0.015);
  shape.gain.exponentialRampToValueAtTime(0.11, at + 0.2);
  shape.gain.exponentialRampToValueAtTime(0.0001, at + length + 0.35);
  body.connect(shape);
  air.connect(airLevel).connect(shape);
  shape.connect(master);
  for (const o of [body, air]) {
    o.start(at);
    o.stop(at + length + 0.4);
  }
}

// A quiet Sa and Pa underneath, like a tanpura.
function startDrone() {
  drone = [[SA / 2, 0.07], [(SA * 3) / 4, 0.045]].map(([freq, level]) => {
    const o = audio.createOscillator();
    o.frequency.value = freq;
    const g = audio.createGain();
    g.gain.value = level;
    o.connect(g).connect(master);
    o.start();
    return o;
  });
}

function stopDrone() {
  for (const o of drone) o.stop(audio.currentTime + 0.4);
  drone = [];
}

function schedule() {
  const tune = SONGS[song];
  while (nextAt < audio.currentTime + 0.25) {
    const [semitones, beats] = tune.notes[step];
    const length = beats * tune.beat;
    note(SA * 2 ** (semitones / 12), nextAt, length);
    const index = step;
    waiting.push(setTimeout(() => beat(index, tune), Math.max(0, (nextAt - audio.currentTime) * 1000)));
    waiting = waiting.slice(-48);
    nextAt += length;
    step += 1;
    if (step === tune.notes.length) {
      step = 0;
      nextAt += tune.beat * 2; // A breath before it begins again.
    }
  }
}

// Each note moves the progress bar and makes the red dots beat.
function beat(index, tune) {
  $('progress').style.width = `${((index + 1) / tune.notes.length) * 100}%`;
  if (still) return;
  for (const d of dots) {
    d.animate([{ scale: 1 }, { scale: 1.18 }, { scale: 1 }], { duration: 360, easing: 'ease-out' });
  }
}

function showPlaying(value) {
  playing = value;
  stage.classList.toggle('playing', value);
  const name = value ? 'pause' : 'play';
  playPauseIcon.src = `assets/${name}-16.png`;
  playPauseIcon.srcset = `assets/${name}-16.png 1x, assets/${name}-32.png 2x`;
  const label = value ? 'Pause' : 'Play';
  playPauseButton.title = label;
  playPauseButton.setAttribute('aria-label', label);
}

function play() {
  setUpAudio();
  audio.resume();
  master.gain.cancelScheduledValues(audio.currentTime);
  master.gain.setTargetAtTime(0.5, audio.currentTime, 0.05);
  if (!drone.length) startDrone();
  nextAt = audio.currentTime + 0.08;
  clearInterval(timer);
  timer = setInterval(schedule, 40);
  schedule();
  showPlaying(true);
}

function pause() {
  clearInterval(timer);
  for (const t of waiting) clearTimeout(t);
  waiting = [];
  if (audio) {
    master.gain.setTargetAtTime(0, audio.currentTime, 0.05);
    stopDrone();
  }
  showPlaying(false);
}

function jump(to) {
  const wasPlaying = playing;
  if (wasPlaying) pause();
  song = (to + SONGS.length) % SONGS.length;
  step = 0;
  $('song').textContent = SONGS[song].title;
  $('mood').textContent = SONGS[song].mood;
  $('progress').style.width = '0';
  if (wasPlaying) play();
}

playPauseButton.addEventListener('click', () => (playing ? pause() : play()));
$('next').addEventListener('click', () => jump(song + 1));
// Like YouTube Music: Previous first goes back to the start of the tune.
$('previous').addEventListener('click', () => jump(step > 2 ? song : song - 1));

document.addEventListener('visibilitychange', () => {
  if (document.hidden && playing) pause();
});
