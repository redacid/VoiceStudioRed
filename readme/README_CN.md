<div align="center">
  <img src="../../docs/logo.png" alt="VoiceStudioRed 标志" width="88" />
  <h1>VoiceStudioRed</h1>
  <p><strong>本地语音工作室：支持 646 种语言的声音克隆、声音设计、配音、听写、转录与有声朗读。</strong><br />
  在你自己的电脑和手机上运行。无需账号，无需 API 密钥；未经你同意，任何数据都不会离开设备。</p>
  <p>
    <a href="https://github.com/redacid/VoiceStudioRed/releases/latest">下载</a> ·
    <a href="#开始使用">开始使用</a> ·
    <a href="#在-runpod-上租用云-gpu">RunPod</a> ·
    <a href="#文档">文档</a> ·
    <a href="../../README.md">English</a> ·
    <a href="README_JA.md">日本語</a> ·
    <a href="README_KO.md">한국어</a> ·
    <a href="README_UK.md">Українська</a>
  </p>
  <p>
    <a href="https://github.com/redacid/VoiceStudioRed/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/redacid/VoiceStudioRed/ci.yml?branch=main" alt="持续集成状态" /></a>
    <a href="https://github.com/redacid/VoiceStudioRed/releases/latest"><img src="https://img.shields.io/github/v/release/redacid/VoiceStudioRed" alt="最新版本" /></a>
    <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-blue" alt="AGPL-3.0 许可证" /></a>
  </p>
</div>

![应用导览：声音克隆、声音设计、配音和模型管理](../../docs/media/electron/voicestudio.gif)

## 你可以做什么

| 创作 | 制作 | 连接 |
| :--- | :--- | :--- |
| 克隆声音或设计专属声音 | 用精准对时的语音为视频配音 | 面向智能体的本地 API 与 MCP |
| 使用悬浮窗口听写 | 故事、有声书与批量任务 | 可复用的配方与监视文件夹 |

从默认的 **VoiceStudioRed**（由 k2-fsa/OmniVoice 驱动）开始，或在模型管理器中从数十种其他引擎中挑选。参见[功能与引擎目录](../../docs/feature-catalog.md)。

<details>
<summary><strong>截图</strong></summary>

<table>
  <tr>
    <td><img src="../../docs/media/electron/voice-cloning.png" alt="使用内置演示声音的声音克隆工作区" width="100%" /></td>
    <td><img src="../../docs/media/electron/dubbing.png" alt="视频配音工作区" width="100%" /></td>
  </tr>
  <tr><td align="center">声音克隆</td><td align="center">视频配音</td></tr>
  <tr>
    <td><img src="../../docs/media/electron/voice-design.png" alt="在声音设计工作区中描述声音" width="100%" /></td>
    <td><img src="../../docs/media/electron/models.png" alt="安装和管理本地语音模型" width="100%" /></td>
  </tr>
  <tr><td align="center">声音设计</td><td align="center">本地模型</td></tr>
</table>

</details>

## 在 RunPod 上租用云 GPU

VoiceStudioRed 新功能：家里没有 GPU，或者长视频配音需要更强的 GPU？直接在应用中租用 [RunPod](https://www.runpod.io/) 的 GPU，并把它作为后端使用。**设置 → Sharing & Remote Access → RunPod GPU pod**：

- **选择 GPU**：按显存、每小时价格和当前可用性挑选（NVIDIA，CUDA 12.8+）。
- **Create pod**：Pod 运行 VoiceStudioRed GPU 镜像；应用等待它响应后自动切换过去，并显示它报告的设备，例如 `cuda (NVIDIA GeForce RTX 4090)`。
- **Stop pod** 停止计费并切回本地后端；**Start and connect** 恢复运行。默认情况下，退出应用时 Pod 也会停止。
- 把声音和模型放在**网络卷**上，即使删除 Pod 也不会丢失。

此功能需主动开启：只有在你填写自己的 RunPod API 密钥之后、并且只在你在这里操作时，应用才会联系 RunPod。密钥通过系统钥匙串加密保存，绝不会发送到 Pod。费用由 RunPod 直接向你收取。设置、镜像与 `make runpod-*` 命令行：[RunPod GPU pod 指南](../../docs/remote-gpu.md#runpod-gpu-pod)（英文）。

<table>
  <tr>
    <td><img src="../../docs/media/electron/runpod-gpu-picker.png" alt="RunPod GPU 选择器：显存、每小时价格与可用性" width="100%" /></td>
    <td><img src="../../docs/media/electron/runpod-connected.png" alt="正在运行的 RunPod Pod 作为应用后端" width="100%" /></td>
  </tr>
  <tr><td align="center">选择 GPU</td><td align="center">Pod 作为应用后端</td></tr>
</table>

## 支持平台

| 平台 | 下载 | 加速 | 状态 |
| :--- | :--- | :--- | :--- |
| **macOS**（Apple Silicon） | `.dmg` · [指南](../../docs/install/macos.md) | Metal（MPS） | 已暂停 |
| **Windows 10/11**（x64） | `.exe` · [指南](../../docs/install/windows.md) | NVIDIA CUDA · [AMD ROCm（可选）](../../docs/install/windows-rocm.md) · CPU | 稳定 |
| **Linux**（x64） | `.AppImage` · `.deb` · `.rpm` · `snap` · [Nix](../../docs/install/nix.md) · [指南](../../docs/install/linux.md) | NVIDIA CUDA · CPU | 稳定 |
| **Docker** | [`ghcr.io/redacid/voicestudiored`](../../docs/install/docker.md) | NVIDIA CUDA · AMD ROCm | 稳定 |
| **Android** 10+ | `.apk` · [指南](../../docs/mobile.md#install) | 设备端运行，可离线 | 预览版 |
| **iPhone / iPad**（iOS 17+） | `.ipa`（侧载） · [指南](../../docs/mobile.md#install) | 设备端运行，可离线 | 已暂停 |
| **Windows on ARM** | `.exe` · [指南](../../docs/install/windows.md) | CPU（x64 后端在模拟层中运行） | 实验性 |
| **Intel Mac** | `.dmg` · [原因](../../docs/install/macos.md) | 仅应用界面，需连接远程后端 | 已暂停 |

桌面端和手机安装包都在[最新发行版](https://github.com/redacid/VoiceStudioRed/releases/latest)中，Docker 镜像则发布在 GHCR。没有 GPU？应用在 CPU 上也能完整使用，只是速度较慢。原生 GGUF 引擎还能通过 Vulkan 使用 AMD、Intel 和 NVIDIA GPU；在 Windows 和 Linux 上，OmniVoice GGUF 会自动选择 GPU 和模型量化（[OmniVoice](../../docs/engines/omnivoice-gguf.md#vulkan-acceleration)、[CosyVoice](../../docs/engines/cosyvoice-gguf.md)）。各引擎在不同硬件上的速度：[性能说明](../../docs/performance.md)。

## 开始使用

**macOS / Linux**

```sh
curl -fsSL https://raw.githubusercontent.com/redacid/VoiceStudioRed/main/scripts/install.sh | sh
```

**Windows**（PowerShell）

```powershell
irm https://raw.githubusercontent.com/redacid/VoiceStudioRed/main/scripts/install.ps1 | iex
```

也可以从上表下载安装包。然后打开**声音克隆**，选择声音或添加一段清晰的参考录音，输入文本并生成。下载任何模型之前，应用都会先征求你的同意。

> [!NOTE]
> 在 macOS 上看到“VoiceStudioRed 已损坏，无法打开”，是 Gatekeeper 拦截了应用，并不是下载文件损坏。参见 [Gatekeeper 修复方法](../../docs/install/macos.md#gatekeeper-quarantine)。

<details>
<summary><strong>更多安装方式</strong>：指定版本、当前 main、卸载、从源码安装、通过编码智能体安装</summary>

```sh
curl -fsSL https://raw.githubusercontent.com/redacid/VoiceStudioRed/main/scripts/install.sh | sh -s -- --version X.Y.Z   # 安装指定版本
curl -fsSL https://raw.githubusercontent.com/redacid/VoiceStudioRed/main/scripts/install.sh | sh -s -- --main            # 构建当前 main
curl -fsSL https://raw.githubusercontent.com/redacid/VoiceStudioRed/main/scripts/install.sh | sh -s -- --uninstall       # 卸载应用，保留数据
```

前置要求与脚本行为：[安装脚本说明](../../docs/install/script.md)。

**从源码安装**

```bash
git clone https://github.com/redacid/VoiceStudioRed.git
cd VoiceStudioRed
bun install
bun run setup:api
bun run dev
```

参见 [Electron 设置](../../electron/README.md)。

**通过编码智能体安装**（Claude Code、Codex、Cursor 等），粘贴：

```text
Install the VoiceStudioRed app on this device and verify it works, following
https://github.com/redacid/VoiceStudioRed/blob/main/docs/install/agent.md
```

</details>

## 文档

| 需求 | 从这里开始 |
|---|---|
| 安装帮助 | [故障排查](../../docs/install/troubleshooting.md) · [模型下载](../../docs/downloading-models.md) |
| 指南 | [多说话人配音](../../docs/dubbing/multi-speaker-guide.md) · [富有表现力的语音](../../docs/expressive-speech.md) · [导出配音](../../docs/dubbing/export.md) |
| 模型与音质 | [引擎指南](../../docs/engines/README.md) · [whisper.cpp ASR](../../docs/engines/whisper-cpp.md) · [性能基准](../../docs/benchmarks.md) |
| 集成 | [本地 API](../../docs/speech-platform.md) · [MCP](../../docs/mcp.md) · [示例](../../examples/README.md) |
| 手机应用 | [iOS 与 Android](../../docs/mobile.md) |
| 开发 | [参与贡献](../../.github/CONTRIBUTING.md)· [更新日志](../../CHANGELOG.md) |

智能体技能：`npx skills add redacid/VoiceStudioRed`（音频工作用 **voicestudio**，仓库维护用 **voicestudio-maintainer**）。

## 团队

VoiceStudioRed 基于 [VoiceStudio](https://github.com/debpalash/VoiceStudio) 构建。

感谢所有贡献代码、报告、翻译和想法的人。[查看全部贡献者](https://github.com/redacid/VoiceStudioRed/graphs/contributors) · [参与贡献](../../.github/CONTRIBUTING.md)

## 许可证与负责任使用

[AGPL-3.0](../../LICENSE) 覆盖本应用，包括在其条款下的商业用途。模型权重、声音和生成内容各有其许可证，模型管理器会为每个模型列出（[清单](../../docs/licensing/model-inventory.md)）。只有在声音所有者许可的情况下才能克隆其声音。详情：[LICENSE-NOTICE.md](../../LICENSE-NOTICE.md)。
