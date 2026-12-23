# README media

## The tour GIFs

Two tours, each with English and Ukrainian captions: `voicestudio.gif` / `voicestudio-uk.gif` is the short one on the README, and `tour.gif` / `tour-uk.gif` shows every section of the app, RunPod in most detail. A script records them by driving the real desktop app through a scenario, so nobody has to click through it when the screens change:

```bash
make demo-gif               # the short tour: a few minutes on a CPU, mostly speech synthesis
make demo-tour              # the full tour
make demo-try STEPS=4,5     # try some steps; writes to tmp/demo-try, not here
make demo-try STEPS=2,3 DEMO_SCENARIO=scripts/demo/tour.yaml
```

- **Needs:** `make setup`, `ffmpeg`, and the models listed in the scenario installed, with their licences accepted in your own app. The script copies those acceptances and never accepts a licence itself. Without a display it uses `xvfb-run`; with one, the app's window is on screen while it records.
- **Your data stays out:** the app runs on data and a profile of its own in `tmp/demo`, emptied on every run, and nothing is downloaded. Tokens and keys in your environment are not passed to it.
- **RunPod is simulated:** [`scripts/demo/fake-runpod.mjs`](../../../scripts/demo/fake-runpod.mjs) answers in place of runpod.io on this computer, with made-up GPU offers and prices, and a second local backend plays the pod. The app's own RunPod code runs unchanged, but no account, key or payment is involved, and the `cuda` device it reports is made up too.
- **Scenario:** [`scenario.yaml`](../../../scripts/demo/scenario.yaml) (short) and [`tour.yaml`](../../../scripts/demo/tour.yaml) (full) list the steps, their captions in each language and the actions; the header of the first explains the format. The recorder is `scripts/demo/record.mjs` (`--help` lists its options, passed with `DEMO_ARGS="..."`).
- **When a step fails:** `tmp/demo/error.png` shows the screen at that moment and `tmp/demo/app.log` has the app's output. A renamed button is the usual cause.

## Screenshots

Captured from the VoiceStudioRed Electron renderer on Linux, December 20, 2026. These images show the development branch, not a claim about a published release. The browser capture runs the same renderer as Electron; native window decorations are excluded.

Only the bundled demo voice appears. Personal profiles, history, and projects are filtered from the capture context, and API mutations are blocked. The normal app and its local storage are left alone.

With the Electron development server running:

```bash
CHROMIUM_PATH=/usr/bin/chromium node scripts/capture-readme-electron.mjs
```

The script writes PNG screenshots here.

The RunPod panel talks to Electron main rather than the backend, so its two screenshots come from a separate script that fills the panel with made-up demo data (no RunPod account, key or pod is involved):

```bash
node scripts/capture-readme-runpod.mjs   # against `bun run --cwd electron dev:web` and a local backend
```

The README uses the GIF, the RunPod screenshots, and the cloning and dubbing screenshots. Design and model screenshots are captured as companion stills. The official logo and repository badges retain their existing assets.
