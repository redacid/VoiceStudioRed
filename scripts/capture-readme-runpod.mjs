/** Capture Settings → Sharing → RunPod GPU pod for the README.
 * Run against the web renderer (`bun run --cwd electron dev:web`) with a local backend.
 * The RunPod panel talks to Electron main, not /api, so this injects a fake
 * `window.voicestudio.runpod` with made-up demo data: RunPod is never contacted
 * and no key, pod or account of the person running it appears.
 */
import { chromium } from 'playwright';
import { DEFAULT_WEB_PORT } from '../config/app-config.mjs';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const base = process.env.VOICESTUDIO_CAPTURE_URL || `http://localhost:${DEFAULT_WEB_PORT}`;
const output = resolve('docs/media/electron');
await mkdir(output, { recursive: true });

const settings = {
  image: 'redacid/voicestudiored:0.6.0-gpu',
  gpu: 'NVIDIA GeForce RTX 4090',
  cloud: 'SECURE',
  dataCenter: '',
  networkVolume: '',
  volumeSize: 50,
  disk: 40,
  stopOnQuit: true,
};
const pod = {
  id: 'demo4pod7x2k9q',
  name: 'voicestudiored',
  status: 'RUNNING',
  image: settings.image,
  gpu: settings.gpu,
  dataCenter: 'EU-RO-1',
  cost: 0.69,
  url: 'https://demo4pod7x2k9q-3900.proxy.runpod.net',
};
const states = {
  setup: { settings, apiKeySet: true, persistent: true, podId: '', pod: null, phase: 'idle', error: null, connected: false, backendDevice: null },
  connected: { settings, apiKeySet: true, persistent: true, podId: pod.id, pod, phase: 'connected', error: null, connected: true, backendDevice: 'cuda (NVIDIA GeForce RTX 4090)' },
};
const catalog = {
  gpus: [
    ['NVIDIA GeForce RTX 4090', 24, 0.69, 'HIGH'],
    ['NVIDIA RTX A5000', 24, 0.27, 'HIGH'],
    ['NVIDIA GeForce RTX 3090', 24, 0.46, 'MEDIUM'],
    ['NVIDIA L40S', 48, 0.86, 'MEDIUM'],
    ['NVIDIA RTX 6000 Ada Generation', 48, 0.77, 'LOW'],
    ['NVIDIA A100 80GB PCIe', 80, 1.64, 'LOW'],
    ['NVIDIA H100 80GB HBM3', 80, 2.99, 'NONE'],
  ].map(([id, memory, price, availability]) => ({ id, memory, price, availability, dataCenters: ['EU-RO-1', 'US-TX-3'] })),
  volumes: [],
};

const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 1, colorScheme: 'dark' });
await context.addInitScript(() => {
  localStorage.setItem('voicestudio.setup.complete.v1', '1');
  localStorage.setItem('voicestudio.theme.v2', JSON.stringify({ mode: 'dark', light: 'signal', dark: 'signal' }));
  localStorage.setItem('voicestudio.appearance', JSON.stringify({ font: 'inter', scale: 100, glass: true }));
});
// Read-only: the capture never changes the backend it renders against.
await context.route('**/api/**', (route) => (route.request().method() === 'GET' ? route.continue() : route.abort()));
let page;

// One fresh page per shot: the panel reloads the app when a cached state flips to connected.
async function show(state, file, prepare) {
  page = await context.newPage();
  await page.goto(`${base}/#/settings/general`);
  await page.waitForTimeout(2500);
  // Install the fake bridge after the app booted, then re-enter the page so the panel mounts with it.
  await page.evaluate(
    ([state, catalog]) => {
      // Other panels read the bridge too: give them a Linux app and inert stubs.
      // A call returns a pending result that is also an unsubscribe function.
      const pending = new Proxy(function () {}, {
        get: (_t, key) => (key === 'then' ? () => pending : key === Symbol.toPrimitive ? () => '' : () => pending),
      });
      const inert = new Proxy(function () {}, {
        get: (_t, key) => (key === 'then' ? undefined : key === Symbol.toPrimitive ? () => '' : inert),
        apply: () => pending,
      });
      const known = {
        app: { platform: 'linux', version: '0.6.0' },
        runpod: {
          refresh: async () => state,
          get: async () => state,
          saveSettings: async () => state,
          setApiKey: async () => state,
          catalog: async () => catalog,
          create: async () => state,
          connect: async () => state,
          stop: async () => state,
          terminate: async () => state,
          copyBackendKey: async () => true,
          onState: () => () => {},
        },
      };
      window.voicestudio = new Proxy(known, { get: (target, key) => (key in target ? target[key] : inert) });
      location.hash = '/settings/general';
    },
    [state, catalog],
  );
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    location.hash = '/settings/sharing';
  });
  const heading = page.getByText('RunPod GPU pod', { exact: true });
  await heading.waitFor();
  await heading.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 0));
  if (prepare) await prepare();
  await page.waitForTimeout(800);
  const section = page.locator('section, [data-slot=settings-section]').filter({ has: heading }).last();
  await (await section.count() ? section : page).screenshot({ path: resolve(output, `${file}.png`) });
  console.log(file);
  await page.close();
}

try {
  await show(states.setup, 'runpod-gpu-picker', async () => {
    await page.getByRole('button', { name: 'Load GPUs', exact: true }).click();
    await page.getByRole('combobox').filter({ hasText: /RTX 4090/ }).first().click();
  });
  await show(states.connected, 'runpod-connected');
} finally {
  await context.close();
  await browser.close();
}
