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
    MG[merge_group]
    PRT[pull_request_target]
    SCH[schedule]
    ISS[issues / issue_comment]
    REL[release published]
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
    DOCK[docker.yml<br/>upstream only, jobs skip in the fork]
    SNAP[snap-store.yml<br/>package→upload; promote]
  end

  subgraph MAN[Manual]
    EBUILD[electron-build.yml]
    MAS[mac-app-store.yml]
    MSS[microsoft-store.yml<br/>validate→package→handoff→stage]
    PLAY[android-play-internal.yml]
    TF[ios-testflight.yml]
    VT[virustotal.yml]
  end

  subgraph CRON[Maintenance]
    CONTR[contributors-refresh.yml]
    DRIFT[docs-drift.yml]
    EVALS[evals.yml]
    SCAM[scam-guard.yml]
  end

  PR --> CI & SEC & MOB & INST & COSY & GAL & TTS
  PUSH --> CI & SEC & MOB & INST & TTS & DIMG & DOCK
  MG --> CI & MQ
  PRT --> CID & CANC
  TAG --> EREL & DIMG & SNAP
  MTAG --> MREL
  REL --> DOCK
  SCH --> SEC & CONTR & DRIFT & EVALS
  ISS --> SCAM
  WD --> EBUILD & MAS & MSS & PLAY & TF & VT

  EREL -- uses --> TTS
  EREL -- uses --> MREL
  EBUILD -- uses --> TTS
  EREL -. "gh workflow run (dispatch publish)" .-> DIMG
```

Most workflows also accept `workflow_dispatch`; the diagram shows it only for
the workflows that run on nothing else.

## Fork notes

- **Docker:** `docker-images.yml` publishes `-cpu`/`-gpu` images
  (`stable-*` on a stable `v*` tag). `docker.yml` is the upstream
  CUDA/ROCm/arm64 pipeline and runs only in `debpalash/VoiceStudio`. A
  dispatched `electron-release.yml` publish starts `docker-images.yml` on the
  release tag. Tags: [install/docker.md](install/docker.md#image-tags).
- **Phone apps:** `electron-release.yml` builds them through
  `mobile-release.yml` only when the `MOBILE_RELEASE` variable is `true`; iOS
  jobs also need `IOS_BUILDS` (see [FORK.md](../FORK.md)).
- **Store identities:** Snap `voicestudiored`, Android/iOS
  `com.voicestudiored.mobile`, desktop `com.voicestudiored.desktop`.
