# VoiceStudioRed — Install with Docker

For headless servers, dedicated GPUs, or "I want one command" deployments.
The docker image bundles the backend; the UI is served over HTTP and you open
it in a normal browser. It is built from the same maintained renderer as the
Electron desktop app; controls that require native desktop access are hidden.

Inference runs inside the container. Nothing is sent off the machine without
your explicit yes. This fork has no product analytics at all (see
[FORK.md](../../FORK.md)). Model weights download from Hugging Face when you install a model.

**Official images:** [`ghcr.io/redacid/voicestudiored`](https://github.com/redacid/VoiceStudioRed/pkgs/container/voicestudiored)
and, when the Docker Hub secrets are configured, `redacid/voicestudiored` on
Docker Hub — same images, same tags. VoiceStudioRed publishes `linux/amd64`
**CPU** (`-cpu`) and **NVIDIA CUDA** (`-gpu`) images; the AMD ROCm and ARM64
NVIDIA variants are built from source (see below).

## Architecture

The published CPU and GPU images are `linux/amd64`. On an ARM64 machine,
pulling them fails with `no matching manifest for linux/arm64/v8`; build the
ARM64 NVIDIA variant locally instead.

- **Apple Silicon:** use the [native macOS app](macos.md). Linux containers
  cannot use an Apple GPU through MPS or MLX.
- **AMD64 emulation on ARM64:** if Docker supports emulation, put
  `--platform linux/amd64` before the image name in both `docker pull` and
  `docker run` from the CPU instructions below. This is emulated CPU execution,
  not native ARM64 support or a GPU workaround, and it can be much slower. Use
  an AMD64 server when emulation is unavailable.
- **ARM64 with an NVIDIA GPU:** build the arm64 image as described in
  [Pull and run (ARM64 NVIDIA GPU)](#pull-and-run-arm64-nvidia-gpu). Jetson
  devices using L4T/JetPack are outside this image's support because they need
  JetPack-specific PyTorch packages.

## Image tags

> **Image ↔ version mapping** (each tag exists for both `-cpu` and `-gpu`)
>
> | Tag | What you get |
> |-----|--------------|
> | `:stable-cpu` / `:stable-gpu` | Most recent stable release — moves on a `vX.Y.Z` tag, never on a beta. Use this in production. |
> | `:0.6.8-cpu` / `:0.6.8-gpu` | Exact release version (also `:X.Y.Z-beta.N-*` for betas) |
> | `:latest-cpu` / `:latest-gpu` | **Rolling preview** — newest image from any build, including every push to `main` |
> | `:latest` / `:stable` | The same images as `:latest-gpu` / `:stable-gpu`. They also run without a GPU, but `-cpu` is a much smaller download |
> | `:sha-xxxxxxx-cpu` / `-gpu` | Exact commit — every `main` push and manual run |
>
> There are no `:X.Y` minor tags, no unsuffixed version tags (`:X.Y.Z`), and no
> published `-rocm` or `-cuda-arm64` images in VoiceStudioRed.
>
> **Note on desktop-only controls:** Electron updates, global shortcuts, native
> file pickers, and runtime management do **not** apply to Docker. To update a
> Docker deployment, pull the new image tag and recreate the container
> (`docker compose pull && docker compose up -d`).

Docker's NAT prevents the backend from proving that a browser is on the host,
so server-mode settings and diagnostics require an administrator API key even
when the published port is loopback-only. That includes the runtime log
(`GET /system/logs`), the log stream (`/system/logs/stream`), recent errors and
the last-run crash report: they are readable only from loopback or with the
key, because they contain host paths and crash records. Finished dubs, their
transcripts and exports, and the job lists (`/dub/*`, `/jobs`, `/batch/*`) likewise need a real
tier: loopback, the key or a signed-in session, a share PIN, or a trusted
network. So do the generation history and its audio (`/history`, `/audio/{id}/quality`,
and a generated render fetched as `/audio/<8-hex-id>.ogg|opus`): they hand back
recorded speech and its transcript text however old the render is. Saved projects
and handoff bundles, voice samples (`/profiles/{id}/audio`, `/voice_audio/*`) and where
a voice was used, the audiobook and story lists, export history and project glossaries
need the same tier; the list of voice names stays readable. Longform and
audiobook files served by the `/audio` mount keep working without a tier. Bare-server
bootstrap discovery stays open without a key (`GET /system/info`, `GET /stats/usage`).
Generate a key before using any Studio profile or `docker run` command below:

```bash
export OMNIVOICE_API_KEY="$(python3 -c 'import secrets; print(secrets.token_urlsafe(32))')"
```

Keep that shell open until the container starts. The web UI asks for this key
and exchanges it for a short-lived browser session; it does not persist the
master key.

## Pull and run (CPU)

```bash
docker pull ghcr.io/redacid/voicestudiored:stable-cpu

docker run -d --name omnivoice \
  -p 127.0.0.1:3900:3900 \
  -e OMNIVOICE_API_KEY="$OMNIVOICE_API_KEY" \
  -v omnivoice-data:/app/omnivoice_data \
  ghcr.io/redacid/voicestudiored:stable-cpu
```

> **Docker Hub mirror:** when configured, the same images are published to
> `redacid/voicestudiored` on Docker Hub with identical tags — swap the image
> for `redacid/voicestudiored:stable-cpu` if you prefer Docker Hub.

Open [http://localhost:3900](http://localhost:3900). The first run downloads
~2.4 GB of model weights — follow `docker logs -f omnivoice` to watch.

## Pull and run (NVIDIA GPU)

```bash
docker run -d --name omnivoice --gpus all \
  -p 127.0.0.1:3900:3900 \
  -e OMNIVOICE_API_KEY="$OMNIVOICE_API_KEY" \
  -v omnivoice-data:/app/omnivoice_data \
  ghcr.io/redacid/voicestudiored:stable-gpu
```

GPU mode requires the
[NVIDIA Container Toolkit](https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/latest/install-guide.html)
on the host.

## Pull and run (ARM64 NVIDIA GPU)

<a id="pull-and-run-arm64-nvidia-gpu"></a>

For ARM servers with an NVIDIA GPU (DGX Spark / GB10, GH200, GB200), build the
native `linux/arm64` image on the host (VoiceStudioRed publishes none):

```bash
docker build -f deploy/Dockerfile --platform linux/arm64 \
  --build-arg BASE_IMAGE=cuda-arm64-base --build-arg GPU_FLAVOR=cuda \
  -t voicestudiored:cuda-arm64 .
```

Then run it:

```bash
docker run -d --name omnivoice --gpus all \
  -p 127.0.0.1:3900:3900 \
  -e OMNIVOICE_API_KEY="$OMNIVOICE_API_KEY" \
  -v omnivoice-data:/app/omnivoice_data \
  voicestudiored:cuda-arm64
```

It needs the NVIDIA Container Toolkit and a driver that supports CUDA 12.9.
The image is built from Ubuntu 24.04 with PyTorch 2.10.0 for CUDA 12.9 on
GitHub's native arm64 runners. Differences from the x86-64 CUDA image:

- CTranslate2-based ASR engines (faster-whisper, WhisperX) report unavailable:
  NVIDIA ships no aarch64 build of the cuDNN 8 libraries they need. Use
  `pytorch-whisper` for GPU transcription.
- PyTorch engines such as OmniVoice and CosyVoice use the GPU.
- Jetson (L4T/JetPack) is not supported.

CI does not build or run this image; please report problems with your host
and `docker logs` output.

From a source checkout, `make` builds a two-layer image (`make help` lists
every target). A **base image** per flavor holds the system and Python
dependencies and is rebuilt only when `pyproject.toml` or `deploy/` pins
change; the **app image** adds the current source on top and rebuilds in
minutes:

| Image | Built from | Tag |
|---|---|---|
| CPU base | `deploy/Dockerfile.base`, `FLAVOR=cpu` | `redacid/voicestudiored:base-cpu` |
| GPU base (CUDA 12.8) | `deploy/Dockerfile.base`, `FLAVOR=cuda` | `redacid/voicestudiored:base-gpu` |
| App | `deploy/Dockerfile.app` on a base | `:<version>-cpu` / `:<version>-gpu`, plus `:latest-cpu` / `:latest-gpu` |

```bash
make docker-base-cpu          # or docker-base-gpu, or docker-base for both
make docker-app-cpu           # or docker-app-gpu, or docker-app for both
make docker-build             # both bases, then both app images
make docker-run-cpu           # run the local image in the foreground (or docker-run-gpu)
make docker-up FLAVOR=gpu     # run it in the background; docker-logs / docker-stop
docker login && make docker-push   # push bases and app images to Docker Hub
```

The run targets publish the UI on `http://localhost:3900` (`PORT=`) with the
`omnivoice-data` volume. They reuse `OMNIVOICE_API_KEY` from your shell, or
generate one on first run into the git-ignored `.env`.

Override `IMAGE`, `IMAGE_TAG`, `PLATFORM` (default `linux/amd64`),
`BASE_FROM_cpu` / `BASE_FROM_gpu` or `DOCKER_BUILD_ARGS` on the command line.

CI builds the same images with these targets
(`.github/workflows/docker-images.yml`) on every push to `main`, on `v*` tags
and on manual runs:

| Trigger | App tags (per flavor) |
|---|---|
| push to `main`, manual run | `:sha-<short>-cpu` / `-gpu`, `:latest-cpu` / `-gpu`, `:latest` |
| `vX.Y.Z` tag (must equal `package.json`) | `:X.Y.Z-cpu` / `-gpu`, `:latest-cpu` / `-gpu`, `:latest`; without `-beta.N` also `:stable-cpu` / `-gpu`, `:stable` |

The base is reused as `:base-<flavor>-<hash>` (`make docker-base-hash
FLAVOR=cpu|gpu`) and rebuilt only when its inputs change, or on a manual run
with **rebuild_base**. Images go to Docker Hub (`vars.DOCKERHUB_IMAGE`, default
`redacid/voicestudiored`) when the `DOCKERHUB_USERNAME` / `DOCKERHUB_TOKEN`
repository secrets are set, and always to `ghcr.io/<owner>/voicestudiored`.

All image variants verify installed dependency versions against
`deploy/uv-overrides.txt` after installation. The check strips surrounding
whitespace and line endings before parsing requirements, including with
`packaging` 26.3; an installed version below the required floor still fails the build.
They also apply the security floors from `pyproject.toml`
(`deploy/security-constraints.txt`): `deploy/security_floors.py` upgrades any
package the base image ships below its floor, and a package still below it
fails the build.

## Pull and run (AMD GPU / ROCm)

AMD GPUs use the dedicated **ROCm image variant**, which VoiceStudioRed does
not publish — build it once from the repository root:

```bash
docker build -f deploy/Dockerfile \
  --build-arg BASE_IMAGE=rocm/pytorch:rocm7.2.4_ubuntu24.04_py3.12_pytorch_release_2.10.0 \
  --build-arg GPU_FLAVOR=rocm -t voicestudiored:rocm .
```

The default (CUDA) image runs CPU-only on AMD hardware. The ROCm userspace ships inside the
image; the host only needs the `amdgpu` kernel driver. Pass the GPU through
as plain device nodes (no container toolkit needed):

```bash
docker run -d --name omnivoice \
  --device /dev/kfd --device /dev/dri \
  -p 127.0.0.1:3900:3900 \
  -e OMNIVOICE_API_KEY="$OMNIVOICE_API_KEY" \
  -v omnivoice-data:/app/omnivoice_data \
  voicestudiored:rocm
```

### AMD GPU on WSL2

WSL exposes AMD compute through `/dev/dxg`, not native Linux's `/dev/kfd` and
`/dev/dri`. First install ROCm and `librocdxg` in the WSL distribution and
confirm the host-side `rocminfo` lists the GPU. Then use the WSL-specific
bridge flags from AMD's `librocdxg` container contract (to run it in a WSL
distro directly, without a container, see [wsl-amd-rocm.md](wsl-amd-rocm.md)):

```bash
docker run -d --name omnivoice \
  --device /dev/dxg \
  -v /usr/lib/wsl/lib/libdxcore.so:/usr/lib/libdxcore.so \
  -v /opt/rocm/lib/librocdxg.so:/usr/lib/librocdxg.so \
  -v /opt/rocm/share/rocdxg/dids.conf:/usr/share/rocdxg/dids.conf \
  -e HSA_ENABLE_DXG_DETECTION=1 \
  --cap-add SYS_PTRACE \
  --security-opt seccomp=unconfined \
  --ipc=host --shm-size 8G \
  -p 127.0.0.1:3900:3900 \
  -e OMNIVOICE_API_KEY="$OMNIVOICE_API_KEY" \
  -v omnivoice-data:/app/omnivoice_data \
  voicestudiored:rocm
```

The image currently uses ROCm 7.2.x, so `HSA_ENABLE_DXG_DETECTION=1` is
required; AMD removed that requirement only in ROCk 7.13. The ptrace and
unconfined-seccomp flags weaken container isolation, so keep the published port
on `127.0.0.1` and do not run untrusted workloads in this container. See AMD's
[`librocdxg` WSL container instructions](https://github.com/ROCm/librocdxg#4-container-launch--wsl-specific-flags)
for the driver/runtime compatibility matrix.

#### WSL2 architecture compatibility matrix

VoiceStudioRed classifies the architecture result separately from device-node
visibility. `/dev/dxg` alone is not proof of acceleration; a supported claim
also needs the runtime probe, application routing, a completed workload, and
GPU-utilization evidence.

| Classification | Evidence required | VoiceStudioRed behavior |
|---|---|---|
| **Supported** | The native GFX tag is in the shipped PyTorch architecture list, and the named hardware has a published successful workload with GPU-utilization evidence. | Report the measured provider and device from Settings and diagnostics. |
| **Best-effort override** | The native tag is absent, a mapped target is present in the PyTorch build, and `HSA_OVERRIDE_GFX_VERSION` is applied. No hardware validation is implied. | Attempt the mapped kernels; capture execution evidence and treat failures as unsupported for that host. |
| **Unverified** | The bridge or override is configured, but no published end-to-end result exists for the named card and stack. | Do not advertise the card as supported; run the checks below before relying on it. |
| **Unsupported** | Neither the native tag nor a usable mapped target is present, or the runtime/workload rejects the device. | Use an intentional CPU route or a different supported accelerator. |

| Hardware / architecture | Current classification | Detail |
|---|---|---|
| AMD Radeon RX 6700 XT / `gfx1031` through WSL2 ROCDXG | **Unverified** | VoiceStudioRed can map `gfx1031` to `gfx1030` when that target exists in the PyTorch build, but no RX 6700 XT end-to-end validation has been published. |

For an RX 6700 XT result to move out of **Unverified**, record the Windows AMD
driver, WSL kernel/distribution, image and ROCDXG/ROCm versions,
`torch.version.hip`, device name/count and compiled architecture list, effective
HSA override, `rocminfo`, VoiceStudioRed self-check and engine-routing output, and
one successful PyTorch TTS and ASR workload with utilization plus cold/warm
latency. Record whether either workload fell back to CPU and, when it did, the
CPU fallback stage and reason reported by VoiceStudioRed. A CPU-only completion
does not qualify as successful GPU validation.

The same flags work with **Podman** (`podman run --device /dev/kfd
--device /dev/dri …`); in a **Quadlet** unit that's two `AddDevice=` lines:

```ini
# ~/.config/containers/systemd/omnivoice.container
[Container]
Image=voicestudiored:rocm
AddDevice=/dev/kfd
AddDevice=/dev/dri
PublishPort=127.0.0.1:3900:3900
Volume=omnivoice-data:/app/omnivoice_data
Environment=OMNIVOICE_API_KEY=replace-with-a-long-random-key
```

> **Consumer cards and APUs (RX 6000/7000/9000, Strix Point/Halo):** the backend
> auto-sets `HSA_OVERRIDE_GFX_VERSION` when — and only when — your card's GFX
> ID is missing from the shipped ROCm build's architecture list, picking the
> closest same-generation target that list contains (never across a
> generation), so try without any override first. Overriding a natively-supported GPU (gfx1151 on
> ROCm 7.x, for example) only forces it onto foreign kernels. If the GPU still
> isn't used, force a same-generation value on the container, for example
> `-e HSA_OVERRIDE_GFX_VERSION=11.0.0` for an RX 7000 (gfx11xx) card or
> `10.3.0` for an RX 6000 (gfx103x) card. It is deliberately **not** baked into
> the image, because the right value depends on your card, and a value you set
> is always respected as-is. **Never set it on an RX 9000 (RDNA4, gfx12xx)
> card:** the ROCm image supports those natively, and an RDNA3 value maps them
> onto kernels they cannot run.
>
> **Rootless / non-root hosts:** if `/dev/kfd` is group-owned, the container
> user needs those groups too — add `--group-add` for your host's `render` and
> `video` GIDs (`getent group render video`).

Verify the container sees the GPU:

```bash
docker exec <container> python3 -c \
  "import torch; ok = torch.cuda.is_available(); print(ok, torch.cuda.get_device_name(0) if ok else 'unavailable')"
```

Use `omnivoice` for the `docker run` examples above. Docker Compose names the
ROCm container `voicestudiored-rocm` (CPU: `voicestudiored`, NVIDIA:
`voicestudiored-gpu`); `docker compose ps` shows the exact active name.

(ROCm-built PyTorch reports through `torch.cuda.*` — `True` plus your card's
name means torch can see the GPU.) That check alone isn't proof the app is
using it: **Settings → Performance & Device** shows the device VoiceStudioRed
actually resolved.
**Model Catalogue** should report both `omnivoice` and
`omnivoice-subprocess` as accelerated on ROCm, rather than a CPU-fallback
warning.
If it reads `cpu` while the command above prints `True`, the backend log line
starting `Falling back to CPU:` names the architecture mismatch it hit.

The image installs and launches VoiceStudioRed through that same `python3`
interpreter. To verify this invariant on an older or custom image, compare
`docker exec <container> python3 -c "import sys, torch; print(sys.executable,
torch.version.hip)"` with `docker exec <container> sh -c 'tr "\\0" " "
</proc/1/cmdline'`; PID 1 must begin with `python3 -m uvicorn`.

If the command prints `False`, run **Settings → About → Run self-check**;
the GPU row says why. Native Linux has three common answers:

| What it says | What to do |
|---|---|
| `/dev/kfd is not present` | The container was started without `--device /dev/kfd --device /dev/dri`, or the host's `amdgpu` driver isn't loaded. |
| `this process cannot open it` | A group problem. Run `ls -l /dev/kfd /dev/dri/render*` **on the host**, and pass those GIDs with `--group-add`. The numbers differ between machines — a `--group-add 39` copied from someone else's command grants nothing. |
| `no GPU was enumerated` | The device nodes are fine and the runtime still found nothing — usually a card newer than the image's ROCm. Check `rocminfo` on the host, and see the `HSA_OVERRIDE_GFX_VERSION` note above. |

On WSL, the self-check instead distinguishes a missing `/dev/dxg` permission,
the pre-7.13 `HSA_ENABLE_DXG_DETECTION` opt-in, and incomplete ROCDXG runtime
mounts.

## Docker Compose (recommended)

```bash
# Generate this once in the shell that runs Compose.
export OMNIVOICE_API_KEY="$(python3 -c 'import secrets; print(secrets.token_urlsafe(32))')"

# CPU
docker compose -f deploy/docker-compose.yml --profile cpu up -d

# NVIDIA GPU
docker compose -f deploy/docker-compose.yml --profile gpu up -d

# AMD GPU (ROCm)
docker compose -f deploy/docker-compose.yml --profile rocm up -d
```

> **ARM64 hosts:** Compose has no per-command `--platform` flag, so the
> override that works for `docker pull` and `docker run` does not reach it.
> Set `DOCKER_DEFAULT_PLATFORM=linux/amd64` in the shell you run Compose from,
> or the image resolves to the ARM64 manifest that does not exist and fails
> with `no matching manifest for linux/arm64/v8`. Only the CPU profile makes
> sense under emulation — it is not a GPU workaround.
>
> ```bash
> export DOCKER_DEFAULT_PLATFORM=linux/amd64
> docker compose -f deploy/docker-compose.yml --profile cpu pull
> docker compose -f deploy/docker-compose.yml --profile cpu up -d
> ```
>
> In PowerShell, set both the administrator key and target platform for the
> current session before issuing the same Compose commands. This uses .NET and
> does not require Python on the host:
>
> ```powershell
> $randomBytes = [byte[]]::new(32)
> $generator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
> try {
>   $generator.GetBytes($randomBytes)
> } finally {
>   $generator.Dispose()
> }
> # URL-safe encoding matters when the key is supplied through ?api_key=,
> # where an unescaped plus sign would otherwise decode as a space.
> $env:OMNIVOICE_API_KEY = [Convert]::ToBase64String($randomBytes).Replace('+', '-').Replace('/', '_').TrimEnd('=')
> $env:DOCKER_DEFAULT_PLATFORM = 'linux/amd64'
> docker compose -f deploy/docker-compose.yml --profile cpu pull
> docker compose -f deploy/docker-compose.yml --profile cpu up -d
> ```
>
> Either way the setting lives only in that shell and the processes it starts.
> The [architecture limits](#architecture) still apply: this is emulated CPU
> inference, not native ARM64 support.

The `docker-compose.yml` shipped in `deploy/` defaults to `127.0.0.1:3900`
on the host. The backend inside the container binds to `0.0.0.0` so the
host port mapping can forward — the host-side `127.0.0.1` binding is what
enforces loopback-only.

## LAN access

<a id="lan-access"></a>

To expose VoiceStudioRed on your LAN (e.g. you're running it on a homelab box and
opening the UI from a laptop), change the host port mapping:

```yaml
# deploy/docker-compose.yml
services:
  omnivoice:
    ports:
      - "0.0.0.0:3900:3900"   # ← was 127.0.0.1:3900:3900
```

The VoiceStudioRed frontend defaults to the **same origin** the page was served
from, so opening the UI from `http://<lan-ip>:3900` Just Works for both the
page load *and* the API/media requests it makes afterwards.

If you front the app with a **reverse proxy** and the API and UI land on
different origins, pin the API base explicitly. Use **`OMNIVOICE_PUBLIC_API_BASE`**
— a *runtime* env var the backend injects into the page, so it works with the
prebuilt image via `docker run -e` (the older `VITE_OMNIVOICE_API` is inlined at
*build* time and cannot be set on a prebuilt image):

```bash
docker run -e OMNIVOICE_API_KEY="$OMNIVOICE_API_KEY" \
  -e OMNIVOICE_PUBLIC_API_BASE=https://api.your-host.example \
  -e OMNIVOICE_ALLOWED_ORIGINS=https://ui.your-host.example \
  -p 0.0.0.0:3900:3900 \
  ghcr.io/redacid/voicestudiored:stable-cpu
```

List the UI's origin in `OMNIVOICE_ALLOWED_ORIGINS` so the API accepts its
requests. Video previews and download links send no `Origin`; the API accepts
them when their `Referer` is that origin, so keep the browser's default
referrer policy on the UI host (a proxy that sets `Referrer-Policy: no-referrer`
breaks them).

> `OMNIVOICE_PUBLIC_API_BASE` must be a plain `http(s)://…` URL; anything else
> is ignored and the app falls back to same-origin. If you build from source you
> may instead bake `VITE_OMNIVOICE_API` at build time, but the runtime var above
> is simpler and image-agnostic.

> **Security:** Loopback-only publishing is the safe default. On a trusted LAN,
> set a long random `OMNIVOICE_API_KEY` with `docker run -e` or Compose; the
> browser will prompt for it. The optional six-digit share PIN permits casual
> consumption access but does not authorize administration or dictation. On any
> untrusted network, plain HTTP is not safe for the API key or session cookie.
> Keep the backend on an encrypted private overlay such as Tailscale/ZeroTier;
> do not expose it directly to the public internet. See [API
> authentication](../api-auth.md) for the complete access model.

### Share PIN for the host's own browser (opt-in)

<a id="trust-host-loopback"></a>

When network sharing is on, the share PIN also applies to the browser on the
Docker host itself: Docker forwards a published port through its proxy, so
`http://127.0.0.1:3900` arrives inside the container from the bridge gateway
(for example `172.17.0.1`), not from loopback. That is the default and stays
so. If the host is yours alone, you can let it skip the PIN:

```bash
docker run -d -p 127.0.0.1:3900:3900 \
  -e OMNIVOICE_API_KEY="$OMNIVOICE_API_KEY" \
  -e OMNIVOICE_TRUST_HOST_LOOPBACK=1 \
  -v voicestudio_data:/app/omnivoice_data \
  ghcr.io/redacid/voicestudiored:stable-cpu
```

With `OMNIVOICE_TRUST_HOST_LOOPBACK=1`, requests whose socket address is
exactly the container's default gateway skip the PIN on the main port.
Everything else is unchanged:

- Other LAN machines, other containers and requests on the LAN-share port
  still need the PIN.
- `X-Forwarded-For`, `X-Real-IP` and `Forwarded` headers are never used for
  this check; Uvicorn only applies them for peers listed in
  `FORWARDED_ALLOW_IPS` (default `127.0.0.1`).
- It replaces the PIN only. It does not replace `OMNIVOICE_API_KEY` and never
  unlocks admin routes.

> **Risk:** anything that can reach the gateway address skips the PIN, which
> means every local user and process on the host, and anything a host-side
> proxy forwards. Keep the main port published on `127.0.0.1` only. Docker
> Desktop (macOS, Windows) does not keep the real client address for
> published ports, so on `0.0.0.0:3900:3900` it would present LAN clients
> from the same gateway address, and they would skip the PIN too. Do not set
> this behind a reverse proxy on the host unless that proxy is listed in
> `FORWARDED_ALLOW_IPS`.

## Volume mounts

Persist one path across container restarts:

| Mount | Purpose |
|-------|---------|
| `omnivoice-data:/app/omnivoice_data` | Project DB, user voices, settings, encrypted HF token, **and the Hugging Face model cache** — survives upgrades |

The image sets `HF_HOME=/app/omnivoice_data/huggingface`, so downloaded models
already live in that volume; mounting a host cache at
`/root/.cache/huggingface` has no effect. To reuse an existing host cache
instead, bind it to the image's cache path:
`-v ~/.cache/huggingface:/app/omnivoice_data/huggingface`. The container runs
as root, so files it adds there are root-owned on the host.

## Troubleshooting

- **"Enter access PIN" on the Docker host:** see [Recovering from a lost share PIN](#recovering-from-a-lost-share-pin) below.
- **Container reports an older or newer version than expected:** `:latest`
  follows `main`, not releases. For a released version, pull `:stable` or the
  exact `:X.Y.Z-cpu` / `:X.Y.Z-gpu` tag and recreate the container. The running version is shown
  in **Settings → About → Version** (read live from the backend).
- **Checking which version is running:** `docker exec <container> python3 -c "import importlib.metadata; print(importlib.metadata.version('omnivoice'))"`, or hit the `/health` endpoint — it returns `{"status": "ok", "device": ..., "engine": ..., "version": "0.3.x"}`, where `device` is what the active TTS engine generates on (`vulkan (...)`, `cuda (...)`, `rocm (...)`, `xpu (...)`, `mps` or `cpu`). GPU names are included only when the runtime identifies them or the host has a single accelerator family; otherwise the label is the bare family. An unverified native device is `unknown`; a conservative CPU timeout budget does not establish CPU execution. Explicit native CPU selection still reports `cpu`. Use the container name listed by `docker compose ps` (or `omnivoice` for the `docker run` examples).
- **Watching startup:** the port answers within about a second of container
  start, but heavy initialization (PyTorch, API routes, database migration)
  continues in the background. During that window `/health` returns **503**
  with the current step, and `GET /startup/progress` returns the full
  step-by-step ledger (`status`, current `step`/`label`, per-step states) —
  useful when a start seems slow and you want to see where it actually is.
  The Docker `HEALTHCHECK` flips healthy only once `/health` is 200.
- **"Loopback origin required" errors (and a blank version):** the desktop
  build restricts the `/system/*` and `/api/settings/*` routes to a loopback
  origin, but Docker's NAT makes every request look non-loopback, so the gate
  used to 403 the whole admin UI (issue #261). The image now ships with
  `OMNIVOICE_SERVER_MODE=1`, which relaxes that gate for the headless
  deployment. Admin mutations still require `OMNIVOICE_API_KEY`, and so do the
  runtime log, log stream, recent errors and last-run crash report (they carry
  host paths and crash records); all commands
  above pass it into the container, and the UI prompts for it on first use.
  Exposure is governed by your `-p` port mapping (keep the `127.0.0.1:` prefix
  to stay local) plus authentication. If you front
  the container with your own auth proxy on loopback, set `OMNIVOICE_SERVER_MODE=0`
  to re-enable the strict gate.
- **"Request refused: VoiceStudioRed was addressed by an unrecognized host name":**
  without an API key, the backend answers only to `localhost`, IP addresses and
  configured names, so another website cannot rebind its domain onto it. Open
  it by IP address, sign in with the API key, or add the name with
  `-e OMNIVOICE_ALLOWED_HOSTS=nas.lan` (see
  [API authentication](../api-auth.md#requests-from-other-websites-and-host-names)).
- **URL import refused as a private network address:** imports fetch public
  addresses only. To import from a media server on your network, set
  `-e OMNIVOICE_ALLOW_PRIVATE_URL_IMPORTS=1`.
- **Media-preview 404 in LAN mode:** see the [LAN access](#lan-access) section
  above — the `window.location.host` fix shipped in v0.3.
- **GPU not detected (NVIDIA):** verify `docker run --rm --gpus all nvidia/cuda:12.8.0-base-ubuntu22.04 nvidia-smi` succeeds first.
- **GPU not detected (AMD):** make sure you built and run the `voicestudiored:rocm`
  image (the published images are CPU and CUDA only) and passed `--device /dev/kfd --device /dev/dri`. Check
  the container sees the card with
  `docker exec omnivoice rocminfo | grep -i gfx`. On consumer cards, run
  **without** any `HSA_OVERRIDE_GFX_VERSION` first — the backend sets it
  itself when your card needs it, and overriding a natively-supported GPU
  only forces it onto foreign kernels. See
  [Pull and run (AMD GPU / ROCm)](#pull-and-run-amd-gpu--rocm) above for when
  to set one by hand.
- More entries: [docs/install/troubleshooting.md](troubleshooting.md).

### Recovering from a lost share PIN

If you enable **Settings → Sharing & Remote Access** and then lose the browser's
PIN cookie, even `http://127.0.0.1:3900/` on the Docker host can ask for the PIN.
Docker forwards that connection through its bridge, so the backend sees a
non-loopback peer (for example, `172.17.0.1`). The host's loopback port binding
limits who can connect; it does not make the peer inside the container loopback.

The PIN lives only in the running backend process, not in `prefs.json`. The API
key and share PIN are separate gates: signing in with `OMNIVOICE_API_KEY` does
not bypass an active PIN gate on ordinary HTTP requests.

To recover, restart the existing container. This interrupts running jobs and
clears the in-memory sharing state and server-side administrator sessions. It
does not erase the administrator credential stored in the browser:

```bash
docker restart omnivoice
```

Replace `omnivoice` with your container's name if different. Reopen
`http://127.0.0.1:3900/` once startup completes and sign in with the same
`OMNIVOICE_API_KEY` supplied when the container was created. Restarting keeps
the existing data volume, voices, projects, settings and downloaded models;
there is no need to delete the container or its volume.

For host-only Docker use, leave in-app network sharing off and retain
`-p 127.0.0.1:3900:3900`. For access from another device, follow
[LAN access](#lan-access) and keep the administrator API key configured.

On a host you alone use, set `OMNIVOICE_TRUST_HOST_LOOPBACK=1` to let that
browser skip the share PIN without trusting a Docker subnet. It applies only
to the container's default gateway on the main port, and it does not replace
`OMNIVOICE_API_KEY`. See
[Share PIN for the host's own browser](#trust-host-loopback).

`OMNIVOICE_TRUSTED_NETWORKS` can exempt selected peer addresses from the PIN
and API-key consumption gates, but it does **not** grant administrator access.
Do not trust an entire Docker subnet just to dismiss the PIN prompt: other
containers or forwarded clients may share that network identity. See
[trusted networks](../api-auth.md#trusted-networks) before choosing this deployment policy.

### CTranslate2 compatibility

CUDA images include an isolated cuDNN 8 compatibility library directory for WhisperX and faster-whisper alongside the base PyTorch cuDNN 9 runtime. The image build verifies the compatibility libraries exist. ROCm images skip this NVIDIA-only dependency.
