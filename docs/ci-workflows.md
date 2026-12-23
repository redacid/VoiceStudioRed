# CI workflows

How the GitHub Actions workflows in `.github/workflows/` trigger and call each
other in VoiceStudioRed. Release steps and channel checks live in
[RELEASING.md](RELEASING.md).

```mermaid
flowchart LR
  subgraph TRG[Triggers]
    PR[pull_request → main]
    PUSH[push main]
    TAG[push tag v*]
    MTAG[push tag mobile-v*]
    REL[release published]
    MG[merge_group]
    PRT[pull_request_target]
    SCH[schedule]
    ISS[issues / issue_comment]
    WD[workflow_dispatch]
  end

  subgraph CI_G[Checks]
    CI[ci.yml<br/>approve-external→changes→<br/>test-python / test-electron / electron-smokes →test<br/>installer, ui-crawler, electron-ui,<br/>linux-native-package, smoke-matrix]
    SEC[security.yml<br/>changes→codeql/bandit/deps; secrets]
    MOB[mobile.yml<br/>android, ios, *-inference, screenshots]
    INST[install-smoke.yml]
    COSY[cosyvoice-dependencies.yml]
    GAL[gallery-pin.yml]
    MQ[merge-queue-checks.yml]
    CID[commit-identity.yml]
    CANC[cancel-closed-pr-runs.yml]
  end

  subgraph REUSE[Reusable, workflow_call]
    TTS[build-omnivoice-tts.yml]
    MREL[mobile-release.yml<br/>android + ios → release]
  end

  subgraph RELG[Release]
    EREL[electron-release.yml<br/>validate→omnivoice-tts→package<br/>validate→mobile<br/>→release]
    DIMG[docker-images.yml<br/>cpu/gpu images: GHCR + Docker Hub]
    DHO[dockerhub-overview.yml<br/>Docker Hub overview]
    DOCS[docs-site.yml<br/>GitHub Pages]
    SNAP[snap-store.yml<br/>package→upload; promote]
  end

  subgraph MAN[Manual]
    EBUILD[electron-build.yml]
    VT[virustotal.yml]
  end

  subgraph CRON[Maintenance]
    DRIFT[docs-drift.yml]
    EVALS[evals.yml]
    SCAM[scam-guard.yml]
  end

  PR --> CI & SEC & MOB & INST & COSY & GAL & TTS & DOCS
  PUSH --> CI & SEC & MOB & INST & TTS & DIMG & DHO & DOCS
  MG --> CI & MQ
  PRT --> CID & CANC
  TAG --> EREL & DIMG & SNAP
  REL --> DOCS
  MTAG --> MREL
  SCH --> SEC & DRIFT & EVALS
  ISS --> SCAM
  WD --> EBUILD & VT

  EREL -- uses --> TTS
  EREL -- uses --> MREL
  EREL -- uses --> DOCS
  EBUILD -- uses --> TTS
```

Most workflows also accept `workflow_dispatch`; the diagram shows it only for
the workflows that run on nothing else.

## Fork notes

- **Docker:** `docker-images.yml` publishes `-cpu`/`-gpu` images
  (`stable-*` on a stable `v*` tag) on `main` and `v*` tag pushes; publishing
  a release builds nothing. The upstream CUDA/ROCm/arm64 `docker.yml` was
  removed. Tags: [install/docker.md](install/docker.md#image-tags).
  Every push goes through `scripts/docker_push.sh`, which retries a dropped
  upload up to four times.
- **Docker Hub overview:** `dockerhub-overview.yml` syncs
  `deploy/dockerhub-overview.md` to the Docker Hub repository when that file
  changes on `main` (same script as `make dockerhub-overview`).
- **Documentation site:** `docs-site.yml` runs `make docs-publish` for every
  published stable release: MkDocs builds `docs/` from the release tag and pushes
  it to the `gh-pages` branch, which GitHub Pages serves at
  <https://redacid.github.io/VoiceStudioRed/>. Pull requests and `main` pushes
  that touch the docs only build it (`make docs`), which fails on a broken link or a
  page missing from the menu.
- **Phone apps:** `electron-release.yml` builds them through
  `mobile-release.yml` only when the `MOBILE_RELEASE` variable is `true`; iOS
  jobs also need `IOS_BUILDS` (see [FORK.md](../FORK.md)).
- **macOS:** installer legs, the `darwin-arm64` GGUF build and the CI macOS
  jobs run only when the `MAC_BUILDS` variable is `true` (paused; see
  [FORK.md](../FORK.md)).
- **Store identities:** Snap `voicestudiored`, Android/iOS
  `com.voicestudiored.mobile`, desktop `com.voicestudiored.desktop`.
- **Stores:** only the Snap Store. The Microsoft Store, Mac App Store,
  TestFlight and Google Play workflows, their `microsoft-store` and
  `mac-app-store` build profiles, and the weekly contributors refresh were
  removed.
