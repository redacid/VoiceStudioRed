# VoiceStudioRed — origin, licence and modifications

**VoiceStudioRed** is an independently maintained project based on
[VoiceStudio](https://github.com/debpalash/VoiceStudio) by Palash Debnath and the
VoiceStudio contributors. It is **not affiliated with, endorsed by, or supported
by** the VoiceStudio authors or Yupcha Softwares Private Limited. "VoiceStudio"
names the original project only to state where this code comes from. Report
problems with VoiceStudioRed to <https://github.com/redacid/VoiceStudioRed>,
never to the original project.

## Copyright and licence

- Copyright 2024-present Palash Debnath and VoiceStudio contributors
  (original work).
- Copyright 2026-present the VoiceStudioRed contributors (modifications listed
  below).

VoiceStudioRed is distributed under the same **GNU Affero General Public
License, version 3 only (AGPL-3.0-only)** as VoiceStudio — full text in
[`LICENSE`](LICENSE), the original notice in [`LICENSE-NOTICE.md`](LICENSE-NOTICE.md)
(kept unchanged). No additional restrictions are imposed. Components under other
licences keep them (`omnivoice/` — Apache-2.0, by Han Zhu; `electron/T3CODE-LICENSE.txt`
— MIT; third-party dependencies — see `uv.lock`, `bun.lock`,
`native/desktop-bridge/Cargo.lock`). VoiceStudioRed does not hold, use or need
the VoiceStudio commercial licence; its paid "Pro" features are not part of
this code.

## Corresponding source (AGPL-3.0 §6 and §13)

The complete corresponding source of every build, package and image published
by VoiceStudioRed is <https://github.com/redacid/VoiceStudioRed>.

- Docker images built with `make docker-app*` carry the exact commit in the
  `org.opencontainers.image.revision` label and in `BUILD_COMMIT`, and ship
  `LICENSE`, `LICENSE-NOTICE.md` and this file.
- If you run a **modified** version as a network service that other people use,
  AGPL-3.0 §13 requires you to offer those users the source of the version you
  run — e.g. a visible link to the matching commit or tag. A private instance
  used only by its operator (such as a personal RunPod pod) carries no such
  obligation.

## Modifications from VoiceStudio (AGPL-3.0 §5a)

Based on VoiceStudio `main` at commit `8a65b404b` (2026-10). The authoritative
list is the git history of this repository compared with that commit.

| Date | Change |
| --- | --- |
| 2026-12-19 | Two-layer Docker images (`deploy/Dockerfile.base`, `deploy/Dockerfile.app`), Makefile targets for building, pushing and running them. |
| 2026-12-19 | RunPod GPU integration: `scripts/runpod.mjs`, Electron main `runpod/` module and Settings panel (calls `api.runpod.io` only with the user's own API key, only when the user uses it). |
| 2026-12-19 | Persona export and voice-library UI changes; CSRF allows the RunPod HTTPS proxy origin inside a pod. |
| 2026-12-19 | Local `.deb` / `.rpm` builds (`make deb`, `make rpm`) with the in-app updater baked off (`__UPDATER_DISABLED__`). |
| 2026-12-19 | **No CLA.** Contributions are accepted under AGPL-3.0-only (inbound = outbound); the CLA workflow, agreement texts, signature audit and CLA merge-queue checks are removed. `.github/scripts/cla_check.py` remains only as the GitHub helper for the commit-identity check. |
| 2026-12-19 | **iOS builds paused.** The `ios` and `ios-inference` jobs in `mobile.yml` and the `ios` job in `mobile-release.yml` run only when the repository variable `IOS_BUILDS` is `true`; desktop releases ship without the iPhone IPA until then. Android is unaffected. |
| 2026-12-19 | **Desktop releases without phone signing:** `electron-release.yml` builds the phone apps only when the repository variable `MOBILE_RELEASE` is `true` (needs the `mobile-release` environment's signing secrets); the Tauri sunset feeds are copied only upstream. |
| 2026-12-19 | **Docker images built in CI** by `.github/workflows/docker-images.yml` with the Makefile targets (cpu/gpu base + app, base reused by input hash), pushed to Docker Hub and GHCR with AGPL-3.0 OCI labels. The upstream `docker.yml` (CUDA/ROCm/arm64 images) is removed; ROCm and arm64 images are built from source. |
| 2026-12-19 | `make deps` / `make deps-check` (`scripts/deps.sh`) check and install source-build dependencies (apt, dnf, pacman, zypper, Homebrew); full list in `docs/install/dependencies.md`. `make native` / `make native-check` build the native helper for `make dev`; a missing helper now reports how to build it (also in Settings → Dictation shortcut) and is picked up without restarting. |
| 2026-12-19 | **Product analytics removed.** No SDK, project token, tracking endpoint or uninstall ping. See `tests/test_fork_no_analytics.py`. |
| 2026-12-19 | **Renamed to VoiceStudioRed** with a new logo (red tile, equalizer bars). Internal identifiers (`omnivoice` package, `OMNIVOICE_*`/`VOICESTUDIO_*` variables, data directories, protocol headers, mobile module names) are unchanged so existing data keeps working; the desktop app reuses an existing `VoiceStudio` Electron profile directory. |
| 2026-12-20 | **Own store and distribution identities:** Snap `voicestudiored`, Android/iOS `com.voicestudiored.mobile` (app group `group.com.voicestudiored.mobile`), one-line installers served from raw.githubusercontent.com (the upstream `voicestudio.sh` worker is not deployed), Docker `stable-cpu`/`stable-gpu` tags on stable `v*` tags with Compose using them (ROCm built from source). Workflow map in `docs/ci-workflows.md`. |
| 2026-12-20 | **Own contacts, no upstream people or stores:** contact `sr@ios.in.ua`, security reports `security@ios.in.ua` (guarded by `tests/test_contact_emails.py`); the website link and store metadata point to the repository. Home (desktop and phone) and the README credit the original project with a "Based on VoiceStudio" link instead of maintainer cards and contributor portraits; `CODEOWNERS`, the contributor refresh workflow and scripts, the legacy Support/Contact/donation UI, and the Microsoft Store, Mac App Store, TestFlight and Google Play workflows are removed (Snap Store stays), together with the dormant `microsoft-store` and `mac-app-store` distribution profiles, their updater feed, `mas` target and sandbox file-access code. The voice gallery still reads the upstream `omnivoice-gallery`. |
| 2026-12-19 | **Pro upsell removed** (pricing page, sidebar/command-palette entries, Support tile). Nothing in this code was gated by Pro. |
| 2026-12-19 | **Online services of the original project removed:** VoiceStudio Cloud sign-in and settings sync are permanently off (no upstream endpoints); phone content reports default to an unresolvable `.invalid` host; donation, sponsor and funding links removed. Update checks, issue links, galleries and the star badge point to the VoiceStudioRed repository. |
| 2026-12-21 | **Android back in releases:** the fork's own upload key (`mobile-release` environment secrets) signs the APK/AAB, and `MOBILE_RELEASE` is `true`, so every release from 0.6.2 attaches `VoiceStudioRed-<version>-android.apk` and `.aab`. iOS stays paused (`IOS_BUILDS`). |
| 2026-12-22 | **macOS builds paused.** The release's macOS installer legs, the `darwin-arm64` GGUF runtime build and the CI `Desktop UI (macOS)` / `Smoke (macOS*)` jobs run only when the repository variable `MAC_BUILDS` is `true`; while it is off the release check does not require `.dmg` files. Hosted macOS runners kept cancelling release legs for lack of capacity. The release legs live in `scripts/prepare_electron_release.py` (`PACKAGE_LEGS`). See `tests/test_fork_mac_builds_paused.py`. |

## Privacy

VoiceStudioRed sends **no telemetry or product analytics** and talks to no
service run by the original project. The remaining network calls are
user-initiated (model downloads, dependency install, update checks against
this repository's releases, optional galleries), plus RunPod API calls when you
use the RunPod integration.

## Models, outputs and voices

The AGPL covers the application code only. **Model weights, tokenizers and
generated audio are under their own licences**, which VoiceStudioRed does not
change or clear. Notably, the default `k2-fsa/OmniVoice` weights are **CC-BY-NC
(non-commercial)**, and its audio tokenizer carries separate Boson Higgs Audio 2
and Meta Llama community terms; the About panel keeps their required
attributions. Check each model's licence in the Model Manager and
[`docs/licensing/model-inventory.md`](docs/licensing/model-inventory.md) before
any commercial use. Docker images contain no model weights; users download them
at runtime from Hugging Face.

Clone or imitate a voice only with the explicit consent of the person it
belongs to, and follow the law where you use it. You are responsible for what
you generate.

## No warranty

As stated in AGPL-3.0 §15–16, this software is provided **"as is", without
warranty of any kind**, and its contributors accept no liability for its use.
