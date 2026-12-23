#!/usr/bin/env node
/**
 * Record a captioned GIF tour of the desktop app from a YAML scenario (`make demo-gif`).
 *
 * Playwright drives the built Electron app with its real backend, on a data folder and an app
 * profile of their own (tmp/demo): the tour starts empty, and no personal voice, project or
 * setting can appear in it or be changed by it. Installed models are used from the shared
 * Hugging Face cache; nothing is downloaded. Long waits (loading a model, synthesis) become a
 * fast-forwarded timelapse. Every caption language is drawn on the same frames.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { _electron } from 'playwright';
import { startFakeRunPod } from './fake-runpod.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../..');
const electronPath = createRequire(path.join(repo, 'electron/package.json'))('electron');

const USAGE = `Usage: node scripts/demo/record.mjs [options]
  --scenario FILE    the scenario (default scripts/demo/scenario.yaml)
  --out DIR          where the GIFs go (default docs/media/electron)
  --lang LIST        caption languages, comma-separated (default: all in the scenario);
                     English is written to NAME.gif, others to NAME-<lang>.gif
  --width PX         GIF width (default 1120)
  --steps LIST       only these steps, e.g. 1,4,5: for trying out a scenario
  --work-dir DIR     the demo's data, profile, log and frames; emptied first (default tmp/demo)
  --var NAME=VALUE   override a scenario variable (repeatable)`;

// Timing of the GIF, in milliseconds.
const CURSOR_FRAMES = 6;
const CURSOR_FRAME_MS = 50;
const TYPE_FRAMES = 8;
const TYPE_FRAME_MS = 80;
const AFTER_ACTION_MS = 500;
const POINT_MS = 1200;
const TIMELAPSE_FRAME_MS = 150;
const TIMELAPSE_MAX_FRAMES = 16;
const MARKER = '.voicestudio-demo';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Bun reads YAML natively, so the recorder needs no YAML package. */
function readYaml(file) {
  const code = 'console.log(JSON.stringify(Bun.YAML.parse(await Bun.file(process.argv.at(-1)).text())))';
  const result = spawnSync(process.env.BUN_BIN || 'bun', ['-e', code, file], { encoding: 'utf8' });
  if (result.error) throw new Error(`bun is needed to read the scenario: ${result.error.message}`);
  if (result.status !== 0) throw new Error(`Cannot read ${file}:\n${result.stderr}`);
  return JSON.parse(result.stdout);
}

/** Replaces ${name} in every string of a value with the variable's value. */
function interpolate(value, vars) {
  if (typeof value === 'string')
    return value.replace(/\$\{(\w+)\}/g, (_, name) => {
      if (!(name in vars)) throw new Error(`Unknown variable \${${name}}`);
      return String(vars[name]);
    });
  if (Array.isArray(value)) return value.map((v) => interpolate(v, vars));
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, interpolate(v, vars)]));
  return value;
}

const freePort = () =>
  new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });

/** Empties the work folder, but only one this script made. */
function prepareWorkDir(dir) {
  if (fs.existsSync(dir) && fs.readdirSync(dir).length > 0 && !fs.existsSync(path.join(dir, MARKER)))
    throw new Error(`${dir} is not empty and not a demo folder; choose another --work-dir`);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(path.join(dir, 'frames'), { recursive: true });
  fs.writeFileSync(path.join(dir, MARKER), '');
}

/** The user's own data folder, as backend/core/config.py chooses it. */
function userDataDir() {
  if (process.env.OMNIVOICE_DATA_DIR) return process.env.OMNIVOICE_DATA_DIR;
  if (process.platform === 'darwin')
    return path.join(os.homedir(), 'Library/Application Support/OmniVoice');
  if (process.platform === 'win32') return path.join(process.env.APPDATA ?? '', 'OmniVoice');
  return path.join(os.homedir(), '.omnivoice');
}

/**
 * The scenario's models need their licences accepted. This never accepts one: it carries over the
 * acceptances the user already gave in their own app, which is opened read-only.
 */
function acceptedLicences(models) {
  if (models.length === 0) return [];
  const file = path.join(userDataDir(), 'omnivoice.db');
  let rows = [];
  if (fs.existsSync(file)) {
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      const read = db.prepare('SELECT key, value, updated_at FROM settings WHERE key = ?');
      rows = models.map((model) => read.get(`model_licence_accepted:${model.toLowerCase()}`));
    } finally {
      db.close();
    }
  }
  const missing = models.filter((_, i) => !rows[i]);
  if (missing.length > 0)
    throw new Error(
      `Install these models in the app and accept their licences there first ` +
        `(Settings → Models): ${missing.join(', ')}`,
    );
  return rows;
}

function carryOverLicences(dataDir, rows) {
  const db = new DatabaseSync(path.join(dataDir, 'omnivoice.db'), { timeout: 10_000 });
  try {
    const write = db.prepare('INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, ?)');
    for (const row of rows) write.run(row.key, row.value, row.updated_at);
  } finally {
    db.close();
  }
}

// ---- Driving the app and capturing frames -------------------------------------------------------

const CURSOR_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">' +
  '<path d="M4 2l16 10.5-7 1.2 4.2 7.6-3 1.6-4.2-7.7L4 20z" fill="#111" stroke="#fff" stroke-width="1.5"/></svg>';
const ROLES = ['button', 'link', 'tab', 'switch', 'textbox', 'heading', 'region', 'group', 'combobox', 'option'];

class Recorder {
  constructor(page, frameDir, css = '') {
    this.page = page;
    this.frameDir = frameDir;
    this.css = css;
    // The app reloads its page when it switches to another backend.
    page.on('load', () => this.injectOverlay().catch(() => {}));
    this.frames = []; // { file, ms, step, speed? }
    this.step = 0;
    this.count = 0;
    this.cursor = { x: 60, y: 60 };
  }

  /** The fake pointer (Playwright's clicks do not move the real one) and the highlight frame. */
  async injectOverlay() {
    await this.page.evaluate(
      ({ svg, css, x, y }) => {
        if (document.getElementById('demo-cursor')) return;
        const style = document.createElement('style');
        style.textContent =
          css +
          '#demo-cursor{position:fixed;z-index:2147483647;pointer-events:none;width:24px;height:24px}' +
          "#demo-cursor.click::before{content:'';position:absolute;left:-11px;top:-11px;width:24px;height:24px;" +
          'border-radius:50%;background:rgba(255,120,150,.6)}' +
          '#demo-highlight{position:fixed;z-index:2147483646;pointer-events:none;display:none;border-radius:10px;' +
          'border:3px solid rgb(244,63,94);box-shadow:0 0 0 5px rgba(244,63,94,.25)}';
        document.head.append(style);
        const cursor = document.createElement('div');
        cursor.id = 'demo-cursor';
        cursor.innerHTML = svg;
        cursor.style.left = `${x}px`;
        cursor.style.top = `${y}px`;
        const highlight = document.createElement('div');
        highlight.id = 'demo-highlight';
        document.body.append(cursor, highlight);
      },
      { svg: CURSOR_SVG, css: this.css, ...this.cursor },
    );
  }

  async shot(ms) {
    const file = path.join(this.frameDir, `raw-${String(++this.count).padStart(5, '0')}.png`);
    // A screenshot that meets a page reload never finishes: take it again.
    for (let attempt = 1; ; attempt++) {
      try {
        await this.page.screenshot({ path: file, timeout: 5000 });
        break;
      } catch (error) {
        if (attempt === 6) throw error;
        await this.injectOverlay().catch(() => {});
      }
    }
    const frame = { file, ms, step: this.step };
    this.frames.push(frame);
    return frame;
  }

  hold(ms) {
    this.frames.at(-1).ms += ms;
  }

  /** A target: one of ROLES, placeholder, text or css; `within` (CSS) and `nth` narrow it. */
  locate(spec) {
    const scope = spec.within ? this.page.locator(spec.within).filter({ visible: true }).first() : this.page;
    const exact = !spec.partial;
    const role = ROLES.find((r) => spec[r]);
    let locator;
    if (role) locator = scope.getByRole(role, { name: spec[role], exact });
    else if (spec.placeholder) locator = scope.getByPlaceholder(spec.placeholder, { exact });
    else if (spec.text) locator = scope.getByText(spec.text, { exact });
    else if (spec.css) locator = scope.locator(spec.css);
    else
      throw new Error(`A target needs ${ROLES.join(', ')}, placeholder, text or css: ${JSON.stringify(spec)}`);
    return locator.filter({ visible: true }).nth(spec.nth ?? 0);
  }

  /** Glides the pointer to an element, capturing the way there. */
  async moveTo(locator, click) {
    await locator.waitFor({ state: 'visible', timeout: 30_000 });
    await locator.scrollIntoViewIfNeeded();
    const box = await locator.boundingBox();
    const from = this.cursor;
    const to = { x: box.x + Math.min(box.width / 2, 60), y: box.y + Math.min(box.height / 2, 60) };
    for (let i = 1; i <= CURSOR_FRAMES; i++) {
      const t = i / CURSOR_FRAMES;
      const ease = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      await this.placeCursor(from.x + (to.x - from.x) * ease, from.y + (to.y - from.y) * ease, false);
      await this.shot(CURSOR_FRAME_MS);
    }
    this.cursor = to;
    if (click) {
      await this.placeCursor(to.x, to.y, true);
      await this.shot(120);
      await this.placeCursor(to.x, to.y, false);
    }
  }

  placeCursor(x, y, clicking) {
    return this.page.evaluate(
      ({ x, y, clicking }) => {
        const cursor = document.getElementById('demo-cursor');
        cursor.style.left = `${x}px`;
        cursor.style.top = `${y}px`;
        cursor.classList.toggle('click', clicking);
      },
      { x, y, clicking },
    );
  }

  /** Draws a frame around a part of the screen (null removes it). */
  highlight(box) {
    return this.page.evaluate((box) => {
      const { style } = document.getElementById('demo-highlight');
      style.display = box ? 'block' : 'none';
      if (!box) return;
      const pad = 5;
      style.left = `${box.x - pad}px`;
      style.top = `${box.y - pad}px`;
      style.width = `${box.width + 2 * pad}px`;
      style.height = `${box.height + 2 * pad}px`;
    }, box);
  }

  /** Points at a part of the screen and frames it, without clicking. */
  async point({ hold = 0, ...spec }) {
    const locator = this.locate(spec);
    await this.moveTo(locator, false);
    await this.highlight(await locator.boundingBox());
    await this.shot(POINT_MS + Number(hold) * 1000);
  }

  /** Opens a menu that opens on hover and closes when the mouse leaves: a click could toggle it back. */
  async hover(spec) {
    const locator = this.locate(spec);
    await this.moveTo(locator, false);
    await locator.hover();
    await sleep(500);
    await this.shot(AFTER_ACTION_MS);
  }

  async click(spec) {
    const locator = this.locate(spec);
    await this.moveTo(locator, true);
    await locator.click();
    // The real (invisible) mouse would leave hover styles and tooltips wherever it rests.
    await this.page.mouse.move(0, 0);
    await sleep(700);
    await this.shot(AFTER_ACTION_MS);
  }

  /** Scrolls the pane an element is in until the element is near its top. */
  async scroll(spec) {
    const locator = this.locate(spec);
    await locator.waitFor({ state: 'visible', timeout: 30_000 });
    // Not scrollIntoView: it also shifts the window's own fixed layout.
    await locator.evaluate((el) => {
      let pane = el.parentElement;
      while (pane && !(pane.scrollHeight > pane.clientHeight && /auto|scroll/.test(getComputedStyle(pane).overflowY)))
        pane = pane.parentElement;
      if (pane) pane.scrollTop += el.getBoundingClientRect().top - pane.getBoundingClientRect().top - 24;
    });
    await sleep(300);
    await this.shot(AFTER_ACTION_MS);
  }

  /** Opens a page of the app by its route, where no button leads there. */
  async open(route) {
    await this.page.evaluate((route) => (location.hash = route), route);
    await sleep(700);
    await this.shot(AFTER_ACTION_MS);
  }

  async press(key) {
    await this.page.keyboard.press(key);
    await sleep(400);
    await this.shot(AFTER_ACTION_MS);
  }

  async fill({ text, ...spec }) {
    const locator = this.locate(spec);
    await this.moveTo(locator, true);
    await locator.fill('');
    const size = Math.max(1, Math.ceil(text.length / TYPE_FRAMES));
    for (let i = 0; i < text.length; i += size) {
      await locator.pressSequentially(text.slice(i, i + size));
      await this.shot(TYPE_FRAME_MS);
    }
    this.hold(AFTER_ACTION_MS);
  }

  /** Captures the screen as it moves (a playing video, a waveform) for some seconds. */
  async watch(seconds) {
    const end = Date.now() + Number(seconds) * 1000;
    let last = Date.now();
    while (last < end) {
      await sleep(150);
      const frame = await this.shot(0);
      const now = Date.now();
      frame.ms = now - last;
      last = now;
    }
  }

  /**
   * Waits until a target shows up (for) or goes away (gone). With timelapse, the screen is
   * captured all along and played back faster, at most TIMELAPSE_MAX_FRAMES × 2 frames.
   */
  async wait({ for: shown, gone, timeout = 60, timelapse = false }) {
    const locator = this.locate(shown ?? gone);
    if (!timelapse) {
      await locator.waitFor({ state: shown ? 'visible' : 'hidden', timeout: timeout * 1000 });
      await this.shot(AFTER_ACTION_MS);
      return;
    }
    const start = Date.now();
    let snaps = [];
    let interval = 500;
    for (;;) {
      const finished = (await locator.isVisible()) === !!shown;
      snaps.push(await this.shot(0));
      if (finished) break;
      if (Date.now() - start > timeout * 1000) throw new Error(`Still waiting after ${timeout} s`);
      await sleep(interval);
      if (snaps.length >= 2 * TIMELAPSE_MAX_FRAMES) {
        // Keeps every other frame and captures half as often from now on.
        const dropped = new Set(snaps.filter((_, i) => i % 2 === 1));
        this.frames = this.frames.filter((f) => !dropped.has(f));
        snaps = snaps.filter((f) => !dropped.has(f));
        interval *= 2;
      }
    }
    const elapsed = Date.now() - start;
    const speed = Math.round(elapsed / (snaps.length * TIMELAPSE_FRAME_MS));
    for (const frame of snaps) {
      frame.ms = speed >= 2 ? TIMELAPSE_FRAME_MS : elapsed / snaps.length;
      if (speed >= 2) frame.speed = speed;
    }
    // The result, at normal speed.
    delete snaps.at(-1).speed;
    this.hold(AFTER_ACTION_MS);
    console.log(`   waited ${Math.round(elapsed / 1000)} s${speed >= 2 ? `, shown ${speed}× faster` : ''}`);
  }

  async run(action) {
    const [kind, arg] = Object.entries(action)[0];
    await this.injectOverlay();
    // A frame drawn by point stays until the next action.
    if (kind !== 'pause') await this.highlight(null);
    switch (kind) {
      case 'point':
      case 'click':
      case 'hover':
      case 'fill':
      case 'scroll':
      case 'press':
      case 'open':
      case 'wait':
      case 'watch':
        return this[kind](arg);
      case 'pause':
        return this.hold(Number(arg) * 1000);
      default:
        throw new Error(`Unknown action: ${kind}`);
    }
  }
}

// ---- Captions and the GIF -----------------------------------------------------------------------

/** How long a caption must stay on screen to be read, in the slowest language. */
const readingMs = (caption) =>
  Math.max(2200, ...Object.values(caption).map((text) => 600 + text.length * 55));

/** Draws a frame with its caption below it, and the fast-forward badge. */
async function compose(page, frame, caption, badge, scale) {
  const png = fs.readFileSync(frame.file).toString('base64');
  const url = await page.evaluate(
    async ({ png, caption, badge, scale }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${png}`;
      await image.decode();
      const band = Math.round(64 * scale);
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height + band;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0);
      ctx.fillStyle = '#120c14';
      ctx.fillRect(0, image.height, canvas.width, band);
      const family = '"Inter Variable", system-ui, "Noto Sans", "DejaVu Sans", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textBaseline = 'middle';
      // One line, shrunk until it fits.
      let size = 24;
      do ctx.font = `600 ${size-- * scale}px ${family}`;
      while (size > 12 && ctx.measureText(caption).width > canvas.width - 48 * scale);
      ctx.textAlign = 'center';
      ctx.fillText(caption, canvas.width / 2, image.height + band / 2);
      if (badge) {
        ctx.font = `700 ${18 * scale}px ${family}`;
        const width = ctx.measureText(badge).width + 28 * scale;
        const height = 34 * scale;
        const x = (canvas.width - width) / 2;
        const y = image.height - height - 12 * scale;
        ctx.fillStyle = 'rgba(225, 29, 72, 0.94)';
        ctx.beginPath();
        ctx.roundRect(x, y, width, height, height / 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillText(badge, canvas.width / 2, y + height / 2);
      }
      return canvas.toDataURL('image/png');
    },
    { png, caption, badge, scale },
  );
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
}

function makeGif(frames, dir, output, width) {
  const list = ['ffconcat version 1.0'];
  for (const frame of frames)
    list.push(`file '${path.basename(frame.file)}'`, `duration ${(frame.ms / 1000).toFixed(3)}`);
  // The concat demuxer drops the last duration unless the last file is listed again.
  list.push(`file '${path.basename(frames.at(-1).file)}'`);
  const listFile = path.join(dir, 'frames.txt');
  fs.writeFileSync(listFile, `${list.join('\n')}\n`);
  const filter =
    `scale=${width}:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];` +
    '[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle';
  const args = ['-y', '-v', 'error', '-f', 'concat', '-i', listFile];
  args.push('-vf', filter, '-fps_mode', 'vfr', '-loop', '0', output);
  const result = spawnSync('ffmpeg', args, { stdio: 'inherit' });
  if (result.error) throw new Error(`ffmpeg is needed to make the GIF: ${result.error.message}`);
  if (result.status !== 0) throw new Error(`ffmpeg exited with ${result.status}`);
}

// ---- Main ---------------------------------------------------------------------------------------

/** The environment of the demo's app: data of its own, offline, and none of the user's secrets. */
function demoEnv(workDir, port) {
  const env = {
    ...process.env,
    ELECTRON_RENDERER_URL: '',
    OMNIVOICE_DATA_DIR: path.join(workDir, 'data'),
    OMNIVOICE_ENV_FILE: path.join(workDir, 'env'),
    OMNIVOICE_PORT: String(port),
    HF_HUB_OFFLINE: '1',
    // Settings → Credentials shows part of a token found here.
    HF_TOKEN_PATH: path.join(workDir, 'no-token'),
    VOICESTUDIO_ALLOW_MULTIPLE_INSTANCES: '1',
    VOICESTUDIO_DISABLE_UPDATER: '1',
    VOICESTUDIO_ELECTRON_PROXY_PORT: '0',
  };
  for (const name of Object.keys(env)) if (/(TOKEN|KEY|SECRET|PASSWORD)$/i.test(name)) delete env[name];
  // VS Code terminals export it, which makes Electron boot as plain Node.
  delete env.ELECTRON_RUN_AS_NODE;
  return env;
}

async function launch(workDir, env, scenario) {
  const app = await _electron.launch({
    executablePath: electronPath,
    args: [
      path.join(repo, 'electron/out/main/index.js'),
      `--user-data-dir=${path.join(workDir, 'profile')}`,
    ],
    env,
    timeout: 60_000,
  });
  const log = fs.createWriteStream(path.join(workDir, 'app.log'));
  app.process().stdout.pipe(log);
  app.process().stderr.pipe(log);
  // The star badge is the app's only GitHub request: the tour stays offline.
  await app.context().route('https://api.github.com/**', (route) => route.abort());
  await app.context().addInitScript((storage) => {
    for (const [key, value] of Object.entries(storage))
      localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
  }, scenario.storage ?? {});
  return app;
}

async function waitForBackend(port) {
  const deadline = Date.now() + 5 * 60_000;
  while (Date.now() < deadline) {
    const ready = await fetch(`http://127.0.0.1:${port}/health`).then((r) => r.ok, () => false);
    if (ready) return;
    await sleep(500);
  }
  throw new Error('The backend did not start');
}

async function main() {
  const { values: opts } = parseArgs({
    options: {
      scenario: { type: 'string', default: path.join(here, 'scenario.yaml') },
      out: { type: 'string', default: path.join(repo, 'docs/media/electron') },
      lang: { type: 'string' },
      width: { type: 'string', default: '1120' },
      steps: { type: 'string' },
      'work-dir': { type: 'string', default: path.join(repo, 'tmp/demo') },
      var: { type: 'string', multiple: true, default: [] },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (opts.help) return console.log(USAGE);
  const raw = readYaml(path.resolve(opts.scenario));
  const vars = { ...raw.vars };
  for (const entry of opts.var) {
    const at = entry.indexOf('=');
    vars[entry.slice(0, at)] = entry.slice(at + 1);
  }
  const scenario = interpolate(raw, vars);
  if (opts.steps) scenario.steps = opts.steps.split(',').map((n) => scenario.steps[n - 1]);
  const languages = opts.lang?.split(',') ?? Object.keys(scenario.steps[0].caption);
  const workDir = path.resolve(opts['work-dir']);
  const outDir = path.resolve(opts.out);
  const licences = acceptedLicences(scenario.models ?? []);
  prepareWorkDir(workDir);
  const frameDir = path.join(workDir, 'frames');

  const port = await freePort();
  const env = demoEnv(workDir, port);
  let runpod = null;
  if (scenario.fake_runpod) {
    const onReady = (dataDir) => carryOverLicences(dataDir, licences);
    runpod = await startFakeRunPod({ repo, dir: workDir, env, port: await freePort(), onReady });
    Object.assign(env, runpod.env);
    // An unpackaged app does not know its version; the image name should show it.
    const { version } = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8'));
    const settings = { image: `redacid/voicestudiored:${version}-gpu` };
    fs.mkdirSync(path.join(workDir, 'profile'));
    fs.writeFileSync(path.join(workDir, 'profile/runpod.json'), JSON.stringify({ v: 1, settings }));
  }
  const app = await launch(workDir, env, scenario);
  let page;
  try {
    page = await app.firstWindow();
    console.log('Waiting for the backend…');
    await waitForBackend(port);
    carryOverLicences(path.join(workDir, 'data'), licences);
    await app.evaluate(({ BrowserWindow }, size) => {
      BrowserWindow.getAllWindows()[0].setContentSize(size.width, size.height);
    }, scenario.window);
    await page.reload();
    const recorder = new Recorder(page, frameDir, scenario.css);
    await recorder.locate(scenario.ready).waitFor({ timeout: 60_000 });
    await sleep(1500);
    await recorder.injectOverlay();

    for (const [i, step] of scenario.steps.entries()) {
      recorder.step = i;
      console.log(`${i + 1}. ${step.caption.en}`);
      const first = recorder.frames.length;
      await recorder.highlight(null);
      await recorder.shot(300);
      for (const action of step.actions ?? []) await recorder.run(action);
      const shown = recorder.frames.slice(first).reduce((sum, f) => sum + f.ms, 0);
      recorder.hold(Math.max(0, readingMs(step.caption) - shown));
    }

    const scale = await page.evaluate(() => window.devicePixelRatio);
    fs.mkdirSync(outDir, { recursive: true });
    for (const lang of languages) {
      const dir = path.join(frameDir, lang);
      fs.mkdirSync(dir);
      const frames = [];
      for (const [i, frame] of recorder.frames.entries()) {
        const caption = scenario.steps[frame.step].caption[lang];
        if (!caption) throw new Error(`Step ${frame.step + 1} has no "${lang}" caption`);
        const file = path.join(dir, `${String(i).padStart(5, '0')}.png`);
        const badge = frame.speed ? `×${frame.speed}` : null;
        fs.writeFileSync(file, await compose(page, frame, caption, badge, scale));
        frames.push({ file, ms: frame.ms });
      }
      const output = path.join(outDir, `${scenario.name}${lang === 'en' ? '' : `-${lang}`}.gif`);
      makeGif(frames, dir, output, Number(opts.width));
      const seconds = frames.reduce((sum, f) => sum + f.ms, 0) / 1000;
      const mb = fs.statSync(output).size / 1e6;
      console.log(`${output}: ${frames.length} frames, ${seconds.toFixed(0)} s, ${mb.toFixed(1)} MB`);
    }
  } catch (error) {
    const file = path.join(workDir, 'error.png');
    await page?.screenshot({ path: file }).catch(() => {});
    console.error(`Failed: ${error.message}\nScreen: ${file}\nApp log: ${path.join(workDir, 'app.log')}`);
    process.exitCode = 1;
  } finally {
    await app.close().catch(() => {});
    runpod?.close();
  }
}

await main();
