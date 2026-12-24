> [!IMPORTANT]
> **VoiceStudioRed** — незалежний проєкт на основі [VoiceStudio](https://github.com/debpalash/VoiceStudio)
> від Palash Debnath та учасників VoiceStudio. Він не пов'язаний з ними й не схвалений ними.
> AGPL-3.0-only; без аналітики та платних планів. Зміни, вихідний код і нотатки щодо ліцензій моделей: [FORK.md](../../FORK.md).

<div align="center">
  <img src="../../docs/logo.png" alt="VoiceStudioRed" width="88" />
  <h1>VoiceStudioRed</h1>
  <p><strong>Локальна голосова студія: клонування та створення голосів, дубляж, диктування, розшифрування й озвучення 646 мовами.</strong><br />
  Працює на вашому комп'ютері й телефоні. Без акаунтів і API-ключів; без вашої згоди ніщо не залишає пристрій.</p>
  <p>
    <a href="https://github.com/redacid/VoiceStudioRed/releases/latest">Завантаження</a> ·
    <a href="#швидкий-старт">Швидкий старт</a> ·
    <a href="#runpod-хмарний-gpu-в-оренду">RunPod</a> ·
    <a href="#документація">Документація</a> ·
    <a href="../../README.md">English</a> ·
    <a href="README_CN.md">简体中文</a> ·
    <a href="README_JA.md">日本語</a> ·
    <a href="README_KO.md">한국어</a>
  </p>
  <p>
    <a href="https://github.com/redacid/VoiceStudioRed/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/redacid/VoiceStudioRed/ci.yml?branch=main" alt="CI" /></a>
    <a href="https://github.com/redacid/VoiceStudioRed/releases/latest"><img src="https://img.shields.io/github/v/release/redacid/VoiceStudioRed" alt="Остання версія" /></a>
    <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-blue" alt="AGPL-3.0" /></a>
  </p>
</div>

![Огляд застосунку: клонування голосу, створення голосу, дубляж і керування моделями](../../docs/media/electron/voicestudio-uk.gif)

## Можливості

| Створюйте | Виробляйте | Інтегруйте |
| :--- | :--- | :--- |
| Клонуйте голос або створіть власний за описом | Дублюйте відео з точною синхронізацією мовлення | Локальний API і MCP для агентів |
| Диктуйте через плаваючий віджет | Історії, аудіокниги й пакетні завдання | Багаторазові рецепти й папки, що відстежуються |

Почніть із **VoiceStudioRed** (типово, на основі k2-fsa/OmniVoice) або оберіть один із десятків інших рушіїв у менеджері моделей. Див. [каталог можливостей і рушіїв](../../docs/feature-catalog.md).

<details>
<summary><strong>Скриншоти</strong></summary>

<table>
  <tr>
    <td><img src="../../docs/media/electron/voice-cloning.png" alt="Робоча область клонування голосу з демонстраційним голосом" width="100%" /></td>
    <td><img src="../../docs/media/electron/dubbing.png" alt="Робоча область дубляжу відео" width="100%" /></td>
  </tr>
  <tr><td align="center">Клонування голосу</td><td align="center">Дубляж відео</td></tr>
  <tr>
    <td><img src="../../docs/media/electron/voice-design.png" alt="Опис голосу в робочій області створення голосу" width="100%" /></td>
    <td><img src="../../docs/media/electron/models.png" alt="Встановлення й керування локальними моделями мовлення" width="100%" /></td>
  </tr>
  <tr><td align="center">Створення голосу</td><td align="center">Локальні моделі</td></tr>
</table>

</details>

## RunPod: хмарний GPU в оренду

Нове у VoiceStudioRed: немає GPU вдома або потрібен потужніший для довгого дубляжу? Орендуйте його на [RunPod](https://www.runpod.io/) прямо із застосунку й використовуйте як бекенд. **Налаштування → Sharing & Remote Access → RunPod GPU pod**:

- **Оберіть GPU** за обсягом пам'яті, погодинною ціною та поточною доступністю (NVIDIA, CUDA 12.8+).
- **Create pod**: под запускає GPU-образ VoiceStudioRed; застосунок чекає, доки він відповість, перемикається на нього й показує пристрій, про який той звітує, наприклад `cuda (NVIDIA GeForce RTX 4090)`.
- **Stop pod** зупиняє оплату й повертає локальний бекенд; **Start and connect** відновлює под. Типово под також зупиняється, коли ви закриваєте застосунок.
- Зберігайте голоси й моделі на **мережевому томі**, щоб вони пережили под.

Це вмикається лише за вашим бажанням: до RunPod застосунок звертається тільки після того, як ви введете власний API-ключ RunPod, і лише коли ви щось робите в цьому розділі. Ключ зберігається зашифрованим у сховищі ключів ОС і ніколи не потрапляє до поду. Оплату RunPod стягує з вас напряму. Налаштування, образи та CLI `make runpod-*`: [посібник RunPod GPU pod](../../docs/runpod.md) (англійською).

Подивіться, як це працює, а далі всі інші розділи застосунку. Под у цьому турі імітовано, ціни наведено для прикладу.

<img src="../../docs/media/electron/tour-uk.gif" alt="Повний тур: оренда GPU на RunPod, потім усі розділи застосунку" width="100%" loading="lazy" />

<table>
  <tr>
    <td><img src="../../docs/media/electron/runpod-gpu-picker.png" alt="Вибір GPU на RunPod з пам'яттю, погодинною ціною та доступністю" width="100%" /></td>
    <td><img src="../../docs/media/electron/runpod-connected.png" alt="Запущений под RunPod як бекенд застосунку" width="100%" /></td>
  </tr>
  <tr><td align="center">Вибір GPU</td><td align="center">Под — бекенд застосунку</td></tr>
</table>

## Платформи

| Платформа | Завантаження | Прискорення | Статус |
| :--- | :--- | :--- | :--- |
| **macOS** (Apple Silicon) | `.dmg` · [інструкція](../../docs/install/macos.md) | Metal (MPS) | Призупинено |
| **Windows 10/11** (x64) | `.exe` · [інструкція](../../docs/install/windows.md) | NVIDIA CUDA · [AMD ROCm (за бажанням)](../../docs/install/windows-rocm.md) · CPU | Стабільна |
| **Linux** (x64) | `.AppImage` · `.deb` · `.rpm` · `snap` · [Nix](../../docs/install/nix.md) · [інструкція](../../docs/install/linux.md) | NVIDIA CUDA · CPU | Стабільна |
| **Docker** | [`ghcr.io/redacid/voicestudiored`](../../docs/install/docker.md) | NVIDIA CUDA · AMD ROCm | Стабільна |
| **Android** 10+ | `.apk` · [інструкція](../../docs/mobile.md#install) | На пристрої, офлайн | Попередня |
| **iPhone / iPad** (iOS 17+) | `.ipa` (sideload) · [інструкція](../../docs/mobile.md#install) | На пристрої, офлайн | Призупинено |
| **Windows on ARM** | `.exe` · [інструкція](../../docs/install/windows.md) | CPU (бекенд x64 в емуляції) | Експериментальна |
| **Intel Mac** | `.dmg` · [чому](../../docs/install/macos.md) | Лише інтерфейс, підключається до віддаленого бекенду | Призупинено |

Інсталятори для комп'ютера й телефона — в [останньому релізі](https://github.com/redacid/VoiceStudioRed/releases/latest); Docker-образи — з GHCR. Немає GPU? Застосунком можна повноцінно користуватися на CPU, просто повільніше. Нативні рушії GGUF також можуть використовувати Vulkan на GPU AMD, Intel і NVIDIA; OmniVoice GGUF сам обирає GPU й розмір моделі на Windows і Linux ([OmniVoice](../../docs/engines/omnivoice-gguf.md#vulkan-acceleration), [CosyVoice](../../docs/engines/cosyvoice-gguf.md)). Швидкість за рушіями та обладнанням: [продуктивність](../../docs/performance.md).

## Швидкий старт

**macOS / Linux**

```sh
curl -fsSL https://raw.githubusercontent.com/redacid/VoiceStudioRed/main/scripts/install.sh | sh
```

**Windows** (PowerShell)

```powershell
irm https://raw.githubusercontent.com/redacid/VoiceStudioRed/main/scripts/install.ps1 | iex
```

Або завантажте інсталятор із таблиці вище. Потім відкрийте **Voice cloning**, оберіть голос або додайте чистий еталонний запис, введіть текст і згенеруйте мовлення. Перед завантаженням будь-якої моделі застосунок запитає вашого дозволу.

> [!NOTE]
> Повідомлення macOS «VoiceStudioRed is damaged and can't be opened» означає, що застосунок заблокував Gatekeeper, а не що завантаження пошкоджене. Див. [як це виправити](../../docs/install/macos.md#gatekeeper-quarantine).

<details>
<summary><strong>Інші способи встановлення</strong>: певна версія, поточний main, видалення, з вихідного коду, за допомогою агента</summary>

```sh
curl -fsSL https://raw.githubusercontent.com/redacid/VoiceStudioRed/main/scripts/install.sh | sh -s -- --version X.Y.Z   # певний реліз
curl -fsSL https://raw.githubusercontent.com/redacid/VoiceStudioRed/main/scripts/install.sh | sh -s -- --main            # зібрати поточний main
curl -fsSL https://raw.githubusercontent.com/redacid/VoiceStudioRed/main/scripts/install.sh | sh -s -- --uninstall       # видалити застосунок, зберегти дані
```

Вимоги та поведінка: [посібник інсталятора](../../docs/install/script.md).

**З вихідного коду**

```bash
git clone https://github.com/redacid/VoiceStudioRed.git
cd VoiceStudioRed
make deps     # перевірити й доставити залежності для збирання (Linux, macOS)
bun install
bun run setup:api
bun run dev
```

Див. [Залежності](../../docs/install/dependencies.md) і [налаштування Electron](../../electron/README.md).

**За допомогою агента** (Claude Code, Codex, Cursor, …) вставте:

```text
Install the VoiceStudioRed app on this device and verify it works, following
https://github.com/redacid/VoiceStudioRed/blob/main/docs/install/agent.md
```

</details>

## Документація

Усе це є й на сайті з пошуком: **[redacid.github.io/VoiceStudioRed](https://redacid.github.io/VoiceStudioRed/)** (англійською), він оновлюється з кожним стабільним релізом.

| Потрібно | Почніть тут |
|---|---|
| Допомога з налаштуванням | [Усунення несправностей](../../docs/install/troubleshooting.md) · [Завантаження моделей](../../docs/downloading-models.md) |
| Посібники | [Дубляж кількома голосами](../../docs/dubbing/multi-speaker-guide.md) · [Виразне мовлення](../../docs/expressive-speech.md) · [Експорт дубляжу](../../docs/dubbing/export.md) |
| Моделі та якість | [Посібники з рушіїв](../../docs/engines/README.md) · [whisper.cpp ASR](../../docs/engines/whisper-cpp.md) · [Бенчмарки](../../docs/benchmarks.md) |
| Інтеграції | [Локальний API](../../docs/speech-platform.md) · [MCP](../../docs/mcp.md) · [Приклади](../../examples/README.md) |
| Застосунки для телефона | [iOS і Android](../../docs/mobile.md) |
| Розробка | [Як долучитися](../../.github/CONTRIBUTING.md) · [Журнал змін](../../CHANGELOG.md) |

Навички для агентів: `npx skills add redacid/VoiceStudioRed` (**voicestudio** для роботи з аудіо, **voicestudio-maintainer** для репозиторію).

Документація англійською; цей файл — переклад головного [README](../../README.md).

## Подяки

VoiceStudioRed побудовано на [VoiceStudio](https://github.com/debpalash/VoiceStudio), створеному
Palash Debnath разом із Shimul Debnath та учасниками VoiceStudio.

Дякуємо всім, хто надсилає код, звіти, переклади та ідеї. [Усі учасники](https://github.com/redacid/VoiceStudioRed/graphs/contributors) · [Долучитися](../../.github/CONTRIBUTING.md)

## Ліцензія та відповідальне використання

[AGPL-3.0](../../LICENSE) охоплює застосунок, зокрема комерційне використання на її умовах. Ваги моделей, голоси та згенерований результат мають власні ліцензії, які менеджер моделей показує для кожної моделі ([перелік](../../docs/licensing/model-inventory.md)). Клонуйте голос лише з дозволу його власника. Подробиці: [LICENSE-NOTICE.md](../../LICENSE-NOTICE.md).
