// Builds out\Dhun-win32-x64 and out\Dhun-win-x64.zip. Not part of the app.
// Run from the project folder with: npm.cmd run package. Close Dhun first.
import { execFileSync } from 'node:child_process';
import { rmSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { packager } from '@electron/packager';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const [dir] = await packager({
  dir: root,
  platform: 'win32',
  arch: 'x64',
  out: join(root, 'out'),
  overwrite: true,
  asar: true,
  icon: join(root, 'icons', 'app.ico'),
  // Only the app itself goes in: main.js, preload.js, icons, package.json and the licence.
  ignore: [/^\/tools/, /^\/docs/, /^\/out/, /^\/node_modules/, /^\/\.git/, /^\/PLAN\.md$/, /^\/Dhun_Logo\.png$/, /^\/README\.md$/, /^\/CHANGELOG\.md$/],
});

// All of Electron's language packs stay: they also set the language YouTube Music is asked for.
console.log(`Packaged to ${dir}`);

// The zip people download. The name stays the same in every release, so the
// website's download link always points at the newest one.
const zip = join(root, 'out', 'Dhun-win-x64.zip');
rmSync(zip, { force: true });
execFileSync('tar', ['-a', '-c', '-f', zip, '-C', dirname(dir), basename(dir)]);
console.log(`Zipped to ${zip} (${(statSync(zip).size / 1048576).toFixed(1)} MB)`);
