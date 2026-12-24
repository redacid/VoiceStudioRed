# VoiceStudioRed — Dependencies

Everything VoiceStudioRed needs, who installs it, and how to add what is
missing. Platform guides: [Linux](linux.md) · [macOS](macos.md) ·
[Windows](windows.md) · [Docker](docker.md).

## Check and install automatically

From a source checkout on Linux or macOS:

```bash
make deps-check   # report what is missing (nothing is changed)
make deps         # show the plan, ask, then install what is missing
```

`make deps` uses your package manager (`apt`, `dnf`, `pacman` or `zypper` with
`sudo`; Homebrew on macOS) for system packages, and the official per-user
installers for Bun, uv and Rust. It asks before changing anything; `YES=1 make
deps` skips the question. Choose groups with `DEPS_GROUPS`:

| Group | Contents | Needed for |
|---|---|---|
| `core` | git, curl, Bun, uv, Node.js 22+ | any source checkout (`make setup`, `make dev`, `make web`) |
| `native` | Rust, C toolchain, pkg-config, native helper libraries | `make dev` and desktop builds (dictation shortcut, typing, tray) |
| `packaging` | dpkg-deb, fakeroot, rpmbuild, readelf, zsyncmake | `make deb`, `make rpm`, `bun run dist` on Linux |

The default is `core native`; for packages run
`make deps DEPS_GROUPS="core native packaging"`. The same logic is in
`scripts/deps.sh` (`scripts/deps.sh check|install [group...]`). On Windows,
install the tools listed under [Windows](#windows) by hand.

## Packaged app (installers, AppImage, .deb, snap)

No toolchain is needed. On first launch the app sets up the rest itself:

| Component | Provided by |
|---|---|
| Python 3.11+ and the backend's Python packages (PyTorch, …) | bundled `uv`, from the versions pinned in `uv.lock` |
| FFmpeg / FFprobe | a copy found on the system, otherwise a checksummed static build the app downloads (**Settings → Audio tools**) |
| yt-dlp | installed with the Python packages; updated from **Settings → Audio tools** |
| Model weights | Hugging Face, when you install a model in the Model Manager |
| Native desktop helper | shipped inside the app |

Your system provides:

| Requirement | Required? | Notes |
|---|---|---|
| Linux x86_64, macOS on Apple Silicon, or Windows 10/11 x64 | required | Intel Macs: app UI with a remote backend only ([why](macos.md)) |
| ~10 GB free disk | required | app, Python environment and models; more for large models |
| NVIDIA driver | optional | CUDA acceleration; without it the CPU build of PyTorch is installed |
| AMD ROCm | optional | Linux: [AMD GPU (ROCm)](linux.md#amd-gpu-rocm); Windows: [opt-in setup](windows-rocm.md) |
| Hugging Face account and token | optional | gated models and diarization ([token setup](../setup/huggingface-token.md)) |
| Linux Wayland: `xdg-desktop-portal` with a GlobalShortcuts backend | for the global shortcut on Wayland | see [Wayland dictation shortcut](linux.md#wayland-dictation-shortcut) |
| Linux Wayland: `wtype`, `dotool` or `ydotool` | optional | only with `VOICESTUDIO_WAYLAND_UNTARGETED_INSERT=1` |

## Docker

| Requirement | Required? | Notes |
|---|---|---|
| Docker Engine (or Docker Desktop) | required | |
| NVIDIA driver + NVIDIA Container Toolkit | for `--gpus all` | check with `docker run --rm --gpus all nvidia/cuda:12.8.0-base-ubuntu22.04 nvidia-smi` |
| AMD ROCm driver (`/dev/kfd`, `/dev/dri`) | for the ROCm images | see [Docker](docker.md) |

Everything else is inside the image; models download into the data volume.

## Source checkout

| Tool | Version | Why | `make deps` group |
|---|---|---|---|
| git | any | clone and update the repository | core |
| curl | any | the Bun, uv and rustup installers | core |
| [Bun](https://bun.sh/) | as pinned in root `package.json` (`packageManager`) | JavaScript dependencies, scripts, Electron dev server | core |
| [uv](https://docs.astral.sh/uv/) | current | Python environment; provides the managed Python 3.11+ (`requires-python` in `pyproject.toml`) | core |
| [Node.js](https://nodejs.org/) | 22 or newer | Electron build tooling (`electron-vite`, dev scripts) | core |
| [Rust / Cargo](https://rustup.rs/) | stable (edition 2021) | builds `native/desktop-bridge` | native |
| C toolchain | gcc/clang; Xcode CLT on macOS; MSVC Build Tools on Windows | links the native helper | native |
| pkg-config + native helper libraries | see below | global shortcut, typing into other apps, clipboard, tray, audio | native (Linux) |
| FFmpeg | any recent | optional: the app downloads its own when none is found | — |
| dpkg-deb, fakeroot | any | `make deb` | packaging |
| rpmbuild | any | `make rpm` | packaging |
| readelf (binutils), zsyncmake (zsync) | any | AppImage update information in `bun run dist` | packaging |
| Docker | any | `make docker-*` image builds only | — |

The JavaScript and Python packages themselves come from `bun.lock` and
`uv.lock` (`make setup`); third-party licences are in those lockfiles.

### Linux packages

Native helper libraries (group `native`) and packaging tools (group
`packaging`) per distribution — what `make deps` installs:

| Need | Debian / Ubuntu / Mint | Fedora | Arch | openSUSE |
|---|---|---|---|---|
| C toolchain | `build-essential` | `gcc gcc-c++ make` | `base-devel` | `gcc gcc-c++ make` |
| pkg-config | `pkg-config` | `pkgconf-pkg-config` | `pkgconf` | `pkg-config` |
| ALSA (audio) | `libasound2-dev` | `alsa-lib-devel` | `alsa-lib` | `alsa-devel` |
| X11 | `libx11-dev` | `libX11-devel` | `libx11` | `libX11-devel` |
| XTest (typing) | `libxtst-dev` | `libXtst-devel` | `libxtst` | `libXtst-devel` |
| xkbcommon | `libxkbcommon-dev` | `libxkbcommon-devel` | `libxkbcommon` | `libxkbcommon-devel` |
| Wayland client | `libwayland-dev` | `wayland-devel` | `wayland` | `wayland-devel` |
| OpenSSL | `libssl-dev` | `openssl-devel` | `openssl` | `libopenssl-devel` |
| libxdo (typing) | `libxdo-dev` | `libxdo-devel` | `xdotool` | `xdotool-devel` |
| Node.js | `nodejs` | `nodejs` | `nodejs` | `nodejs` |
| .deb builds | `dpkg-dev fakeroot` | `dpkg fakeroot` | `dpkg fakeroot` | `dpkg fakeroot` |
| .rpm builds | `rpm` | `rpm-build` | `rpm-tools` | `rpm-build` |
| AppImage update info | `binutils zsync` | `binutils zsync` | `binutils zsync` | `binutils zsync` |

Package names can differ between releases, and `zsync` is not in every
distribution's main repositories; `make deps` reports anything it could not
install.

Distribution Node.js packages are often older than 22 (Ubuntu 24.04 and
Mint 22 ship 18). `make deps-check` reports the version it found; install 22+
from [nodejs.org](https://nodejs.org/), NodeSource, or a version manager such
as `fnm` or `nvm`.

Without the native helper, `make dev` still starts, but the dictation shortcut,
typing into other apps and the tray do not work, and **Settings → Dictation
shortcut** shows "Native desktop helper not found". Run `make deps`, then
`make native`, and restart the app.

### macOS

`make deps` installs the Xcode Command Line Tools (`xcode-select --install`),
Node.js through Homebrew, and Bun, uv and Rust through their installers. No
extra libraries are needed. Details: [Building from source](macos.md#building-from-source).

### Windows

Install by hand (see [Building from source](windows.md#building-from-source)):

- Git for Windows — `winget install --id Git.Git -e`
- Bun — `powershell -c "irm bun.sh/install.ps1 | iex"`
- uv — `powershell -c "irm https://astral.sh/uv/install.ps1 | iex"`
- Node.js 22+ — `winget install OpenJS.NodeJS.LTS`
- Rust — `winget install Rustlang.Rustup`
- Visual Studio 2022 Build Tools with **Desktop development with C++**
