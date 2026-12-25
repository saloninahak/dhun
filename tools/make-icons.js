// Draws Dhun's icons and the website's images. Not part of the app.
// Run from the project folder with: npm.cmd run icons
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { app, BrowserWindow } = require('electron');

// Keep this tool's own Electron profile out of AppData.
app.setPath('userData', path.join(os.tmpdir(), 'dhun-make-icons'));

const ROOT = path.join(__dirname, '..');
const ICONS = path.join(ROOT, 'icons');
const SITE = path.join(ROOT, 'docs', 'assets');
const LOGO = path.join(ROOT, 'Dhun_Logo.png');
// Taskbar buttons: Windows wants 16 px at 100% scaling, 20 at 125%, 24 at 150% and 32 at 200%.
const BUTTON_SIZES = [16, 20, 24, 32];
// White icons for a dark taskbar, near-black ones for a light taskbar.
const COLORS = { white: '#ffffff', black: '#1f1f1f' };
const BUTTONS = ['previous', 'play', 'pause', 'next'];
// The app icon, with every size Windows asks for, plus sizes for the website.
const APP_SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256];
const SITE_SIZES = [48, 64, 180];

// Runs in a hidden page. Shapes are planned on a 24-unit grid, then snapped to whole pixels.
function drawButton(name, size, color) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  g.fillStyle = color;
  const s = size / 24;
  const top = Math.round(5 * s);
  const bottom = size - top;
  const radius = Math.max(0.75, s);

  // A filled shape with softly rounded corners.
  const shape = (points) => {
    const [ax, ay] = points[points.length - 1];
    const [bx, by] = points[0];
    g.beginPath();
    g.moveTo((ax + bx) / 2, (ay + by) / 2);
    points.forEach(([x, y], i) => {
      const [nx, ny] = points[(i + 1) % points.length];
      g.arcTo(x, y, nx, ny, radius);
    });
    g.closePath();
    g.fill();
  };
  const bar = (x, width) => {
    g.beginPath();
    g.roundRect(x, top, width, bottom - top, radius);
    g.fill();
  };

  if (name === 'play') {
    const left = Math.round(8 * s);
    const tip = Math.round(19 * s);
    shape([[left, top], [tip, size / 2], [left, bottom]]);
  } else if (name === 'pause') {
    const width = Math.round(4 * s);
    let gap = Math.round(4 * s);
    if ((size - 2 * width - gap) % 2) gap += 1;
    const x = (size - 2 * width - gap) / 2;
    bar(x, width);
    bar(x + width + gap, width);
  } else {
    // Previous and next: a triangle and a bar, mirrored.
    const barWidth = Math.max(2, Math.round(2.5 * s));
    const gap = 2;
    let width = Math.round(0.75 * (bottom - top));
    if ((size - width - gap - barWidth) % 2) width += 1;
    const x = (size - width - gap - barWidth) / 2;
    if (name === 'next') {
      shape([[x, top], [x + width, size / 2], [x, bottom]]);
      bar(x + width + gap, barWidth);
    } else {
      bar(x, barWidth);
      const left = x + barWidth + gap;
      shape([[left + width, top], [left + width, bottom], [left, size / 2]]);
    }
  }
  return canvas.toDataURL('image/png');
}

// The app icon: the logo cropped to its ink, on a softly rounded paper tile.
async function drawApp(logo, sizes) {
  const image = await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error("can't read Dhun_Logo.png"));
    i.src = logo;
  });

  // Find the ink: pixels much darker than the paper, or clearly red.
  const probe = document.createElement('canvas');
  const k = 512 / image.width;
  probe.width = 512;
  probe.height = Math.round(image.height * k);
  const p = probe.getContext('2d', { willReadFrequently: true });
  p.drawImage(image, 0, 0, probe.width, probe.height);
  const { data } = p.getImageData(0, 0, probe.width, probe.height);
  let [left, top, right, bottom] = [probe.width, probe.height, 0, 0];
  for (let y = 0; y < probe.height; y++) {
    for (let x = 0; x < probe.width; x++) {
      const i = 4 * (y * probe.width + x);
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      if ((r + g + b) / 3 < 140 || (r > 150 && g < 110 && b < 110)) {
        left = Math.min(left, x); right = Math.max(right, x);
        top = Math.min(top, y); bottom = Math.max(bottom, y);
      }
    }
  }
  // A square around the ink, with some breathing room, in the original's pixels.
  const side = (Math.max(right - left, bottom - top) / k) * 1.22;
  const cropX = ((left + right) / 2) / k - side / 2;
  const cropY = ((top + bottom) / 2) / k - side / 2;

  // Shrink in halves for clean small sizes.
  const shrink = (target) => {
    let canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1024;
    canvas.getContext('2d').drawImage(image, cropX, cropY, side, side, 0, 0, 1024, 1024);
    while (canvas.width / 2 >= target) {
      const half = document.createElement('canvas');
      half.width = half.height = canvas.width / 2;
      const h = half.getContext('2d');
      h.imageSmoothingQuality = 'high';
      h.drawImage(canvas, 0, 0, half.width, half.height);
      canvas = half;
    }
    return canvas;
  };

  const out = {};
  for (const size of sizes) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const g = canvas.getContext('2d');
    g.imageSmoothingQuality = 'high';
    const margin = Math.round(size / 16);
    const tile = size - 2 * margin;
    g.save();
    g.beginPath();
    g.roundRect(margin, margin, tile, tile, tile * 0.22);
    g.clip();
    g.drawImage(shrink(tile), margin, margin, tile, tile);
    g.restore();
    // A faint edge so the paper tile still shows on a light taskbar.
    const line = Math.max(1, size / 64);
    g.strokeStyle = 'rgba(0, 0, 0, 0.14)';
    g.lineWidth = line;
    g.beginPath();
    g.roundRect(margin + line / 2, margin + line / 2, tile - line, tile - line, tile * 0.22);
    g.stroke();
    out[size] = canvas.toDataURL('image/png');
  }
  return out;
}

// The website's logo: ink only, the paper made see-through, the red dot taken out
// (the page draws its own dot). Also returns where the dot was.
async function drawInk(logo, width) {
  const image = await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error("can't read Dhun_Logo.png"));
    i.src = logo;
  });
  const full = document.createElement('canvas');
  full.width = image.width;
  full.height = image.height;
  const f = full.getContext('2d', { willReadFrequently: true });
  f.drawImage(image, 0, 0);
  const all = f.getImageData(0, 0, full.width, full.height);
  const d = all.data;
  const lum = (i) => (d[i] + d[i + 1] + d[i + 2]) / 3;
  const isRed = (i) => d[i] - (d[i + 1] + d[i + 2]) / 2 > 25;

  // The paper's shade, from the top-left corner.
  let paper = 0;
  for (let y = 20; y < 70; y++) for (let x = 20; x < 70; x++) paper += lum(4 * (y * full.width + x));
  paper /= 2500;

  // Where the black ink and the red dot are, and the dot's colour.
  const ink = [full.width, full.height, 0, 0];
  const red = [full.width, full.height, 0, 0];
  const grow = (b, x, y) => {
    b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y);
    b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y);
  };
  let [rs, gs, bs, n] = [0, 0, 0, 0];
  for (let y = 0; y < full.height; y += 2) {
    for (let x = 0; x < full.width; x += 2) {
      const i = 4 * (y * full.width + x);
      if (isRed(i)) {
        grow(red, x, y);
        if (d[i] - (d[i + 1] + d[i + 2]) / 2 > 80) { rs += d[i]; gs += d[i + 1]; bs += d[i + 2]; n++; }
      } else if (lum(i) < paper - 60) {
        grow(ink, x, y);
      }
    }
  }

  // Paper becomes transparent; the ink keeps its brush texture as soft edges.
  // The dot and its faint rim are cleared too, since the page draws its own dot.
  const cx = (red[0] + red[2]) / 2;
  const cy = (red[1] + red[3]) / 2;
  const clear = ((red[2] - red[0]) / 2) * 1.3;
  for (let i = 0; i < d.length; i += 4) {
    const x = (i / 4) % full.width;
    const y = Math.floor(i / 4 / full.width);
    const nearDot = Math.hypot(x - cx, y - cy) < clear;
    // Below 18 shades darker than the paper is paper texture, not ink.
    const alpha = isRed(i) || nearDot ? 0 : Math.min(1, Math.max(0, (paper - lum(i) - 18) / (paper - 35 - 18)));
    d[i] = d[i + 1] = d[i + 2] = 21;
    d[i + 3] = Math.round(alpha * 255);
  }
  f.putImageData(all, 0, 0);

  // Crop to the ink and the dot, with a little room.
  const pad = 0.04 * (ink[2] - ink[0]);
  const left = Math.min(ink[0], red[0]) - pad;
  const top = Math.min(ink[1], red[1]) - pad;
  const w = Math.max(ink[2], red[2]) + pad - left;
  const h = Math.max(ink[3], red[3]) + pad - top;
  const out = document.createElement('canvas');
  out.width = width;
  out.height = Math.round(h * (width / w));
  const o = out.getContext('2d');
  o.imageSmoothingQuality = 'high';
  o.drawImage(full, left, top, w, h, 0, 0, out.width, out.height);
  const hex = (v) => Math.round(v / n).toString(16).padStart(2, '0');
  return {
    png: out.toDataURL('image/webp', 0.9),
    width: out.width,
    height: out.height,
    dot: {
      x: ((red[0] + red[2]) / 2 - left) / w,
      y: ((red[1] + red[3]) / 2 - top) / h,
      size: (red[2] - red[0]) / w,
      color: `#${hex(rs)}${hex(gs)}${hex(bs)}`,
    },
  };
}

// The picture shown when someone shares the website link.
async function drawCard(ink) {
  const image = await new Promise((resolve) => { const i = new Image(); i.onload = () => resolve(i); i.src = ink.png; });
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const g = canvas.getContext('2d');
  g.fillStyle = '#f3f1ea';
  g.fillRect(0, 0, 1200, 630);
  const h = 400;
  const w = h * (ink.width / ink.height);
  const x = 110;
  const y = (630 - h) / 2;
  g.drawImage(image, x, y, w, h);
  g.fillStyle = ink.dot.color;
  g.beginPath();
  g.arc(x + ink.dot.x * w, y + ink.dot.y * h, (ink.dot.size * w) / 2, 0, Math.PI * 2);
  g.fill();
  const tx = x + w + 70;
  g.fillStyle = '#151515';
  g.font = '600 120px "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';
  g.fillText('Dhun', tx, 290);
  g.fillStyle = '#4a4741';
  g.font = '38px "Segoe UI", system-ui, sans-serif';
  g.fillText('YouTube Music on your', tx, 362);
  g.fillText('Windows taskbar', tx, 410);
  g.fillStyle = '#8a8478';
  g.font = '28px "Segoe UI", system-ui, sans-serif';
  g.fillText('Free  ·  Open source  ·  Windows 10 and 11', tx, 480);
  return canvas.toDataURL('image/png');
}

// An .ico file holding one PNG per size.
function ico(images) {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, png }, i) => {
    const at = 6 + 16 * i;
    head.writeUInt8(size % 256, at);
    head.writeUInt8(size % 256, at + 1);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(png.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  return Buffer.concat([head, ...images.map((image) => image.png)]);
}

const png = (dataUrl) => Buffer.from(dataUrl.split(',')[1], 'base64');

app.whenReady().then(makeAll).catch((err) => {
  console.error('icons not written:', err.message);
  app.exit(1);
});

async function makeAll() {
  const win = new BrowserWindow({ show: false });
  await win.loadURL('about:blank');
  const run = (fn, ...args) => win.webContents.executeJavaScript(
    `(${fn})(${args.map((a) => JSON.stringify(a)).join(', ')})`);

  for (const [colorName, color] of Object.entries(COLORS)) {
    fs.mkdirSync(path.join(ICONS, colorName), { recursive: true });
    for (const name of BUTTONS) {
      for (const size of BUTTON_SIZES) {
        fs.writeFileSync(path.join(ICONS, colorName, `${name}-${size}.png`), png(await run(drawButton, name, size, color)));
      }
    }
  }
  if (!fs.existsSync(LOGO)) {
    console.log('Dhun_Logo.png not found, so only the taskbar button icons were redrawn');
    app.quit();
    return;
  }
  const logo = `data:image/png;base64,${fs.readFileSync(LOGO).toString('base64')}`;
  const appIcons = await run(drawApp, logo, [...new Set([...APP_SIZES, ...SITE_SIZES])]);
  fs.writeFileSync(path.join(ICONS, 'app.ico'), ico(APP_SIZES.map((size) => ({ size, png: png(appIcons[size]) }))));

  // Website images.
  fs.mkdirSync(SITE, { recursive: true });
  fs.writeFileSync(path.join(SITE, 'favicon.png'), png(appIcons[48]));
  fs.writeFileSync(path.join(SITE, 'app.png'), png(appIcons[64]));
  fs.writeFileSync(path.join(SITE, 'touch-icon.png'), png(appIcons[180]));
  for (const name of BUTTONS) {
    for (const size of [16, 32]) {
      fs.copyFileSync(path.join(ICONS, 'white', `${name}-${size}.png`), path.join(SITE, `${name}-${size}.png`));
    }
  }
  const ink = await run(drawInk, logo, 900);
  fs.writeFileSync(path.join(SITE, 'sa.webp'), png(ink.png));
  fs.writeFileSync(path.join(SITE, 'card.png'), png(await run(drawCard, ink)));
  const pct = (v) => `${(v * 100).toFixed(2)}%`;
  console.log(`sa.webp ${ink.width}x${ink.height}; dot at ${pct(ink.dot.x)}, ${pct(ink.dot.y)}, size ${pct(ink.dot.size)}, colour ${ink.dot.color}`);

  console.log('icons written');
  app.quit();
}
