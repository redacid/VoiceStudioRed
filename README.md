> [!IMPORTANT]
> **VoiceStudioRed** is an independent project based on [VoiceStudio](https://github.com/debpalash/VoiceStudio)
> by Palash Debnath and the VoiceStudio contributors. It is not affiliated with or endorsed by them.
> AGPL-3.0-only; no analytics, no paid plans. Changes, source and model-licence notes: [FORK.md](FORK.md).

<div align="center">
  <img src="docs/logo.png" alt="VoiceStudioRed" width="88" />
  <h1>VoiceStudioRed</h1>
  <p><strong>The local voice studio: clone, design, dub, dictate, transcribe and narrate in 646 languages.</strong><br />
  Runs on your own computer and phone. No accounts, no API keys, and nothing leaves your device unless you say yes.</p>
  <p>
    <a href="https://github.com/redacid/VoiceStudioRed/releases/latest">Download</a> ·
    <a href="#get-started">Get started</a> ·
    <a href="#rent-a-cloud-gpu-on-runpod">RunPod</a> ·
    <a href="#documentation">Docs</a> ·
    <a href="docs/readme/README_CN.md">简体中文</a> ·
    <a href="docs/readme/README_JA.md">日本語</a> ·
    <a href="docs/readme/README_KO.md">한국어</a> ·
    <a href="docs/readme/README_UK.md">Українська</a>
  </p>
  <p>
    <a href="https://github.com/redacid/VoiceStudioRed/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/redacid/VoiceStudioRed/ci.yml?branch=main" alt="CI" /></a>
    <a href="https://github.com/redacid/VoiceStudioRed/releases/latest"><img src="https://img.shields.io/github/v/release/redacid/VoiceStudioRed" alt="Latest release" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-blue" alt="AGPL-3.0" /></a>
  </p>
</div>

![A tour of the app: voice cloning, voice design, dubbing, and model management](docs/media/electron/voicestudio.gif)

## What you can do

| Create | Produce | Connect |
| :--- | :--- | :--- |
| Clone a voice or design your own | Dub videos with timed speech | Local API & MCP for agents |
| Dictate with a floating widget | Stories, audiobooks & batch jobs | Reusable recipes & watch folders |

Start with **VoiceStudioRed** (default, powered by k2-fsa/OmniVoice), or pick from dozens of other engines in the Model Manager. See the [features & engine catalog](docs/feature-catalog.md).

<details>
<summary><strong>Screenshots</strong></summary>

<table>
  <tr>
    <td><img src="docs/media/electron/voice-cloning.png" alt="Voice cloning workspace with the bundled demo voice" width="100%" /></td>
    <td><img src="docs/media/electron/dubbing.png" alt="Video dubbing workspace" width="100%" /></td>
  </tr>
  <tr><td align="center">Voice cloning</td><td align="center">Video dubbing</td></tr>
  <tr>
    <td><img src="docs/media/electron/voice-design.png" alt="Describe a voice in the voice design workspace" width="100%" /></td>
    <td><img src="docs/media/electron/models.png" alt="Install and manage local speech models" width="100%" /></td>
  </tr>
  <tr><td align="center">Voice design</td><td align="center">Local models</td></tr>
</table>

</details>

## Rent a cloud GPU on RunPod

New in VoiceStudioRed: no GPU at home, or need a bigger one for a long dub? Rent one on [RunPod](https://www.runpod.io/) straight from the app and use it as the backend. **Settings → Sharing & Remote Access → RunPod GPU pod**:

- **Pick a GPU** by memory, hourly price and current availability (NVIDIA, CUDA 12.8+).
- **Create pod**: it runs the VoiceStudioRed GPU image; the app waits until it answers, then switches to it and shows the device it reports, e.g. `cuda (NVIDIA GeForce RTX 4090)`.
- **Stop pod** halts billing and returns to the local backend; **Start and connect** resumes it. By default the pod also stops when you quit the app.
- Keep voices and models on a **network volume** so they outlive the pod.

It is opt-in: RunPod is contacted only after you enter your own RunPod API key, and only when you act there. The key is stored encrypted with the OS keychain and never reaches the pod. RunPod bills you directly. Setup, images and the `make runpod-*` CLI: [RunPod GPU pod guide](docs/runpod.md).

See it in action, then every other section of the app. The pod in this tour is simulated and the prices are samples.

<img src="docs/media/electron/tour.gif" alt="The full tour: renting a GPU on RunPod, then every section of the app" width="100%" loading="lazy" />

<table>
  <tr>
    <td><img src="docs/media/electron/runpod-gpu-picker.png" alt="RunPod GPU picker with memory, hourly price and availability" width="100%" /></td>
    <td><img src="docs/media/electron/runpod-connected.png" alt="A running RunPod pod used as the app's backend" width="100%" /></td>
  </tr>
  <tr><td align="center">Choose a GPU</td><td align="center">The pod is the app's backend</td></tr>
</table>

## Platforms

| Platform | Download | Acceleration | Status |
| :--- | :--- | :--- | :--- |
| **macOS** (Apple Silicon) | `.dmg` · [guide](docs/install/macos.md) | Metal (MPS) | Paused |
| **Windows 10/11** (x64) | `.exe` · [guide](docs/install/windows.md) | NVIDIA CUDA · [AMD ROCm (opt-in)](docs/install/windows-rocm.md) · CPU | Stable |
| **Linux** (x64) | `.AppImage` · `.deb` · `.rpm` · `snap` · [Nix](docs/install/nix.md) · [guide](docs/install/linux.md) | NVIDIA CUDA · CPU | Stable |
| **Docker** | [`ghcr.io/redacid/voicestudiored`](docs/install/docker.md) | NVIDIA CUDA · AMD ROCm | Stable |
| **Android** 10+ | `.apk` · [guide](docs/mobile.md#install) | On-device, offline | Preview |
| **iPhone / iPad** (iOS 17+) | `.ipa` (sideload) · [guide](docs/mobile.md#install) | On-device, offline | Paused |
| **Windows on ARM** | `.exe` · [guide](docs/install/windows.md) | CPU (x64 backend under emulation) | Experimental |
| **Intel Mac** | `.dmg` · [why](docs/install/macos.md) | App UI only, connects to a remote backend | Paused |

macOS installers are paused while GitHub's hosted macOS runners keep cancelling release builds; [0.6.1](https://github.com/redacid/VoiceStudioRed/releases/tag/v0.6.1) is the latest `.dmg`, and [source builds](docs/install/macos.md) still work. Desktop and phone installers are on the [latest release](https://github.com/redacid/VoiceStudioRed/releases/latest); Docker images come from GHCR. No GPU? The app is fully usable on the CPU, just slower. Native GGUF engines can also use Vulkan on AMD, Intel and NVIDIA GPUs; OmniVoice GGUF picks its GPU and model size automatically on Windows and Linux ([OmniVoice](docs/engines/omnivoice-gguf.md#vulkan-acceleration), [CosyVoice](docs/engines/cosyvoice-gguf.md)). Speed by engine and hardware: [performance](docs/performance.md).

## Get started

**macOS / Linux**

```sh
curl -fsSL https://raw.githubusercontent.com/redacid/VoiceStudioRed/main/scripts/install.sh | sh
```

**Windows** (PowerShell)

```powershell
irm https://raw.githubusercontent.com/redacid/VoiceStudioRed/main/scripts/install.ps1 | iex
```

Or download an installer from the table above. Then open **Voice cloning**, pick a voice or add a clean reference recording, type your text and generate. The app asks before it downloads any model.

> [!NOTE]
> On macOS, "VoiceStudioRed is damaged and can't be opened" means Gatekeeper blocked the app, not that the download is broken. See the [Gatekeeper fix](docs/install/macos.md#gatekeeper-quarantine).

<details>
<summary><strong>More install options</strong>: a specific version, current main, uninstall, from source, with a coding agent</summary>

```sh
curl -fsSL https://raw.githubusercontent.com/redacid/VoiceStudioRed/main/scripts/install.sh | sh -s -- --version X.Y.Z   # a specific release
curl -fsSL https://raw.githubusercontent.com/redacid/VoiceStudioRed/main/scripts/install.sh | sh -s -- --main            # build current main
curl -fsSL https://raw.githubusercontent.com/redacid/VoiceStudioRed/main/scripts/install.sh | sh -s -- --uninstall       # remove the app, keep your data
```

Prerequisites and behavior: [installer guide](docs/install/script.md).

**From source**

```bash
git clone https://github.com/redacid/VoiceStudioRed.git
cd VoiceStudioRed
make deps     # check and install missing build dependencies (Linux, macOS)
bun install
bun run setup:api
bun run dev
```

See [Dependencies](docs/install/dependencies.md) and [Electron setup](electron/README.md).

**With a coding agent** (Claude Code, Codex, Cursor, …), paste:

```text
Install the VoiceStudioRed app on this device and verify it works, following
https://github.com/redacid/VoiceStudioRed/blob/main/docs/install/agent.md
```

</details>

## Documentation

Everything below is also a searchable website: **[redacid.github.io/VoiceStudioRed](https://redacid.github.io/VoiceStudioRed/)**, updated with every stable release.

| Need | Start here |
|---|---|
| Setup help | [Troubleshooting](docs/install/troubleshooting.md) · [Model downloads](docs/downloading-models.md) |
| Guides | [Multi-speaker dubbing](docs/dubbing/multi-speaker-guide.md) · [Expressive speech](docs/expressive-speech.md) · [Exporting dubs](docs/dubbing/export.md) |
| Models & quality | [Engine guides](docs/engines/README.md) · [whisper.cpp ASR](docs/engines/whisper-cpp.md) · [Benchmarks](docs/benchmarks.md) |
| Integrations | [Local API](docs/speech-platform.md) · [MCP](docs/mcp.md) · [Examples](examples/README.md) |
| Phone apps | [iOS and Android](docs/mobile.md) |
| Development | [Contributing](.github/CONTRIBUTING.md) · [Changelog](CHANGELOG.md) |

Agent skills: `npx skills add redacid/VoiceStudioRed` (**voicestudio** for audio work, **voicestudio-maintainer** for the repo).

## Credits

VoiceStudioRed is built on [VoiceStudio](https://github.com/debpalash/VoiceStudio), created by
Palash Debnath with Shimul Debnath and the VoiceStudio contributors.

Thank you to everyone who sends code, reports, translations and ideas. [All contributors](https://github.com/redacid/VoiceStudioRed/graphs/contributors) · [Contribute](.github/CONTRIBUTING.md)

## License & responsible use

[AGPL-3.0](LICENSE) covers the app, including commercial use under its terms. Model weights, voices and generated output have their own licences, which the Model Manager shows for each model ([inventory](docs/licensing/model-inventory.md)). Clone a voice only with its owner's permission. Details: [LICENSE-NOTICE.md](LICENSE-NOTICE.md).
