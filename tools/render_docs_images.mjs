#!/usr/bin/env node
// Render the documentation images in docs/images/ from their sources in docs/diagrams/.
//
//   node tools/render_docs_images.mjs                 render every diagram
//   node tools/render_docs_images.mjs ci-pipeline     render the named diagrams only
//   node tools/render_docs_images.mjs --ui http://127.0.0.1:8080
//                                                     also capture web UI screenshots from a
//                                                     running server that is serving this repository
//
// Sources:
//   *.mmd   Mermaid, themed by docs/diagrams/mermaid-config.json, rendered with mermaid-cli via npx
//   *.html  poster diagrams styled by docs/diagrams/poster.css, captured with headless Chrome;
//           the page size comes from <meta name="render-size" content="WIDTHxHEIGHT">
//
// Needs Node 18+ and Chrome, Chromium or Edge. Set CHROME_PATH to pick a browser.
// The first run downloads mermaid-cli through npx; no browser is downloaded.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'docs', 'diagrams');
const OUT = join(ROOT, 'docs', 'images');
const MERMAID_CLI = '@mermaid-js/mermaid-cli@11.17.1';
const IS_WINDOWS = process.platform === 'win32';

// Web UI screenshots: [output name, path on the server, window width, window height].
// The file viewer page must fit the window: headless Chrome captures a blank frame when
// the #L anchor scrolls the page.
const UI_SHOTS = [
  ['ui-search', '/?q=TrigramIndex', 1280, 860],
  ['ui-file-viewer', '/file.html?path=include%2Fcodescope%2Fsnapshot.hpp&q=IndexSnapshot#L33', 1280, 1000],
];

function fail(message) {
  console.error(`render_docs_images: ${message}`);
  process.exit(1);
}

function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const candidates = IS_WINDOWS
    ? [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
      ]
    : process.platform === 'darwin'
      ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium']
      : ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  const found = candidates.find((p) => existsSync(p));
  if (!found) fail('no Chrome, Chromium or Edge found; set CHROME_PATH');
  return found;
}

function run(command, args, options = {}) {
  // npx is a .cmd script on Windows, which Node only starts through a shell.
  const useShell = IS_WINDOWS && options.shell;
  const quoted = useShell ? args.map((a) => (/[\s&|<>^"]/.test(a) ? `"${a}"` : a)) : args;
  const result = spawnSync(command, quoted, { stdio: ['ignore', 'pipe', 'pipe'], shell: useShell, env: options.env ?? process.env });
  if (result.status !== 0) {
    fail(`${command} failed (${result.status}):\n${result.stdout ?? ''}${result.stderr ?? ''}`);
  }
}

function chromeShot(chrome, profile, url, out, width, height, scale) {
  run(chrome, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
    `--user-data-dir=${profile}`,
    '--blink-settings=preferredColorScheme=1', // light theme, whatever the OS uses
    `--force-device-scale-factor=${scale}`,
    `--window-size=${width},${height}`,
    '--virtual-time-budget=5000',
    `--screenshot=${out}`,
    url,
  ]);
}

const args = process.argv.slice(2);
const uiIndex = args.indexOf('--ui');
const uiBase = uiIndex >= 0 ? args[uiIndex + 1] : null;
if (uiIndex >= 0 && !uiBase) fail('--ui needs the server URL, e.g. http://127.0.0.1:8080');
const only = new Set(args.filter((a, i) => !a.startsWith('--') && !(uiIndex >= 0 && i === uiIndex + 1)));

const chrome = findChrome();
const work = mkdtempSync(join(tmpdir(), 'codescope-docs-'));
const profile = join(work, 'profile');
const puppeteerConfig = join(work, 'puppeteer.json');
writeFileSync(puppeteerConfig, JSON.stringify({ executablePath: chrome }));
mkdirSync(OUT, { recursive: true });

try {
  const sources = readdirSync(SRC).filter((f) => /\.(mmd|html)$/.test(f)).sort();
  for (const file of sources) {
    const name = basename(file).replace(/\.(mmd|html)$/, '');
    if (only.size && !only.has(name)) continue;
    const input = join(SRC, file);
    const output = join(OUT, `${name}.png`);
    const text = readFileSync(input, 'utf8');

    if (file.endsWith('.mmd')) {
      const width = /%%\s*render-width:\s*(\d+)/.exec(text)?.[1] ?? '1200';
      run('npx', ['-y', MERMAID_CLI, '-q', '-c', join(SRC, 'mermaid-config.json'), '-p', puppeteerConfig,
                  '-i', input, '-o', output, '-w', width, '-s', '2', '-b', 'white'],
          { shell: true, env: { ...process.env, PUPPETEER_SKIP_DOWNLOAD: '1' } });
    } else {
      const size = /<meta name="render-size" content="(\d+)x(\d+)">/.exec(text);
      if (!size) fail(`${file} has no <meta name="render-size" content="WIDTHxHEIGHT">`);
      chromeShot(chrome, profile, pathToFileURL(input).href, output, size[1], size[2], 1.25);
    }
    console.log(`rendered docs/images/${name}.png`);
  }

  if (uiBase) {
    for (const [name, path, width, height] of UI_SHOTS) {
      if (only.size && !only.has(name)) continue;
      chromeShot(chrome, profile, uiBase.replace(/\/$/, '') + path, join(OUT, `${name}.png`), width, height, 1.25);
      console.log(`captured docs/images/${name}.png`);
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
