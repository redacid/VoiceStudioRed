# VoiceStudioRed — GitHub Code Scanning

Базовий звіт від 20.12.2026 для гілки `main`. [Поточні результати на GitHub](https://github.com/redacid/VoiceStudioRed/security/code-scanning) можуть відрізнятися від цього знімка.

З 616 сповіщень відкрито **615** у 169 файлах за 46 правилами. Одне виправлено — [#573](https://github.com/redacid/VoiceStudioRed/security/code-scanning/573). Усі таблиці нижче охоплюють лише відкриті сповіщення.

**68 сповіщень стосуються безпеки**, ще 547 — якості коду. На дату базового знімка ручну перевірку ще не проводили. Кілька правил можуть вказувати на одну причину, можливі хибні спрацювання.

## Рівні діагностики

| Рівень | Кількість | Частка |
|---|---:|---:|
| Critical | 0 | 0% |
| High | 29 | 4,7% |
| Medium | 20 | 3,3% |
| Warning | 68 | 11,1% |
| Error | 4 | 0,7% |
| Note | 494 | 80,3% |
| **Разом** | **615** | **100%** |

High і Medium — оцінки безпеки CodeQL. Warning, Error та Note — загальні рівні діагностики. До 68 Warning входять 19 попереджень Bandit і 49 попереджень CodeQL щодо якості коду.

## Потенційні вразливості CodeQL

Номер у правій колонці веде до одного прикладу з групи.

| Рівень | Проблема | Кількість | Основні файли | Приклад |
|---|---|---:|---|---|
| High | Перевірка файлових шляхів | 22 | `video_retime.py`, `models.py`, `dub_export.py` | [#45][45] |
| High | Конфіденційні дані в логах | 3 | `runpod.mjs` | [#553][553] |
| High | Неконтрольований динамічний виклик методу | 1 | `useRealtimeEvents.js` | [#560][560] |
| High | Неповна перевірка URL | 1 | `setup-downloads.ts` | [#556][556] |
| High | Reflected XSS | 1 | `site-browser-smoke.mjs` | [#555][555] |
| High | DOM XSS | 1 | `book-settings.tsx` | [#554][554] |
| Medium | Передавання вмісту файлів через HTTP | 6 | `runpod.mjs`, `repair-mcp-server.ts` | [#568][568] |
| Medium | Непряма ін’єкція команд | 3 | `runtime-probe.ts`, `backend.ts`, `runtime-install-smoke.mjs` | [#571][571] |
| Medium | Ін’єкція команд через змінні середовища | 3 | `runtime-probe.ts`, `backend.ts`, `runtime-install-smoke.mjs` | [#559][559] |
| Medium | Розкриття стеку помилок | 3 | `watermark.py`, `dub_translate.py`, `dub_core.py` | [#22][22] |
| Medium | Запис HTTP-даних у файли | 2 | `runpod.mjs`, `repair-agents.ts` | [#562][562] |
| Medium | Ін’єкція даних у журнали | 2 | `models.py`, `capture.py` | [#47][47] |
| Medium | Прослуховування всіх мережевих інтерфейсів | 1 | `network_share.py` | [#23][23] |
| | **Разом** | **49** | | |

## Попередження Bandit

| Правило | Проблема | Кількість | Приклад |
|---|---|---:|---|
| B310 | Потенційно небезпечне відкриття URL | 6 | [#14][14] |
| B615 | Завантаження моделей Hugging Face без фіксованої ревізії | 5 | [#15][15] |
| B608 | Потенційна SQL-ін’єкція | 4 | [#5][5] |
| B108 | Потенційно небезпечні тимчасові файли | 3 | [#19][19] |
| B104 | Прив’язка до всіх мережевих інтерфейсів | 1 | [#16][16] |
| | **Разом** | **19** | |

## Якість коду

| Проблема | Кількість |
|---|---:|
| Ігнорування винятків (`empty-except`) | 171 |
| Циклічні імпорти | 164 |
| Невикористані глобальні змінні | 55 |
| Невикористані імпорти | 37 |
| Невикористані локальні змінні Python та JS | 23 |
| Умови з наперед визначеним результатом | 14 |
| Змішані способи імпорту | 14 |
| Зайві аргументи функцій | 12 |
| Неузгоджені повернення значень | 7 |
| Недосяжний код | 6 |
| Вирази без ефекту | 6 |
| Невизначені експорти | 4 |
| Незакриті файли | 4 |
| Інші | 30 |
| **Разом** | **547** |

## Розподіл за компонентами

| Компонент | Сповіщень | Частка |
|---|---:|---:|
| `backend/` | 529 | 86,0% |
| `electron/` | 54 | 8,8% |
| `scripts/` | 18 | 2,9% |
| `omnivoice/` | 11 | 1,8% |
| `examples/` | 2 | 0,3% |
| `mobile/` | 1 | 0,2% |
| **Разом** | **615** | **100%** |

## Результат повторних перевірок

| Версія | Відкриті Path Injection | Усі відкриті | Security |
|---|---:|---:|---|
| Базовий знімок `main` | 22 | 615 | — |
| [6911462a5](https://github.com/redacid/VoiceStudioRed/actions/runs/50604628992) | 5 | 600 | Помилка Gitleaks |
| [a485eb3a4](https://github.com/redacid/VoiceStudioRed/actions/runs/50605892461) | 5 | 590 | Успішно |
| [07d98ad69](https://github.com/redacid/VoiceStudioRed/actions/runs/50606333853) | 0 | 585 | Успішно |

На `07d98ad69` у гілці `codex/video-retime-paths` CodeQL показав 504 сповіщення Python і 62 JavaScript/TypeScript, Bandit — 19. Сповіщень #617–625 серед відкритих немає. Показники `main` оновляться після злиття та сканування цієї гілки.

Імена файлів прев’ю тепер формуються з SHA-256 ключа кешу. Прев’ю зі старими іменами будуть згенеровані заново за першим запитом. Для `/tools/probe` потрібен абсолютний шлях без сегментів `..`. Посилання на файл за межами вибраного каталогу відхиляються.

[Запуск на f78b8aee4](https://github.com/redacid/VoiceStudioRed/actions/runs/50607740251) завершився успішно. Залишилося 579 сповіщень, з них одне High — [#626](https://github.com/redacid/VoiceStudioRed/security/code-scanning/626). Попередні #551–556 та #560 відсутні серед відкритих.

## Хід перевірки

[Перший запуск Security](https://github.com/redacid/VoiceStudioRed/actions/runs/50604628992) на `6911462a5` у гілці `codex/video-retime-paths` показав 600 відкритих сповіщень, зокрема 5 Path Injection проти 22 у базовому звіті. Обидва завдання CodeQL завершилися успішно. Gitleaks позначив SHA-256 у старому тесті.

Після перевірки результатів обмежено довжину частин ідентифікатора моделі (#617), видалено зайвий імпорт (#623), оновлено перевірку шляху прев’ю (#618–620), пошук каталогу моделі (#621) та обробку локального медіафайлу (#622). Для історичного тесту додано виняток за точним відбитком одного рядка коміту `f9cf67e47`. Глобальний виняток для ідентифікатора аналітики видалено.


### P1 — `video_retime.py` ([#38][38]–[#45][45])

Локально обидві точки входу відхиляють шлях до самого каталогу `DUB_DIR` і шляхи за його межами. Кожен рендер створює окремий тимчасовий каталог у робочому просторі. Раніше очищення могло видалити вже наявний каталог `.slices` разом із чужими файлами.

Усі 47 тестів `tests/test_smart_fit_export.py` пройшли без завантаження локального `.env` та без `OMNIVOICE_API_KEY`. Базові лічильники залишено без змін.

[38]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/38

### P1 — `models.py` ([#33][33]–[#36][36])

Резервна перевірка наявності моделі та пошук ревізій тепер використовують спільну перевірку шляхів. Некоректний ідентифікатор відхиляється до читання кешу. Каталог знімків має залишатися в межах кореня кешу, а каталог ревізії — у межах каталогу знімків після розкриття символічних посилань.

Три тести відтворили помилку до зміни. Після зміни пройшли 102 тести з `test_hf_cache_fallback.py`, `test_catalogue_packages.py`, `test_reference_asr_offline.py` та `test_hf_cache_repair.py`.

[33]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/33
[36]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/36

### P1 — `dub_export.py` ([#28][28]–[#30][30])

Для `HEAD` і `GET` прев’ю перевіряється каталог завдання та його власний каталог `exports`. Метадані кешу читаються через `lstat` без переходу за символічним посиланням. Приймаються лише звичайні файли. Тимчасові файли для FFmpeg отримують унікальні імена.

До зміни чотири тести відтворили доступ до прев’ю іншого завдання через посилання на файл або каталог експорту. Додатково перевірено посилання на каталог завдання, розмір кешованого прев’ю в `HEAD` та імпортовані проєкти. Після зміни пройшли 105 цільових тестів.

[28]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/28
[30]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/30

### P1 — решта семи сповіщень Path Injection

| Файл | Сповіщення | Локальні зміни |
|---|---|---|
| `audiobook.py` | [#24][24] | Пошук обкладинки за точним згенерованим іменем. Читання та завантаження відхиляють перенаправлений каталог. |
| `batch.py` | [#25][25], [#26][26], [#27][27] | Повторний запуск і видалення вибирають прямий дочірній каталог за іменем завдання. Перевірка передує видаленню вхідного відео. |
| `longform_render.py` | [#31][31], [#32][32] | Тип та розмір обкладинки перевіряються через `lstat` без переходу за символічним посиланням. |
| `tools.py` | [#37][37] | Маршрут `/tools/probe` зберігає `require_native_access`. Після розгортання `~` потрібен абсолютний шлях до звичайного файлу. Вибір файлів поза каталогом застосунку передбачений функцією. |

До змін шість нових перевірок не пройшли. Після змін пройшли 185 цільових тестів на Linux.

[24]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/24
[25]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/25
[26]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/26
[27]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/27
[31]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/31
[32]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/32
[37]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/37

### P1 — конфіденційні дані в логах RunPod ([#551][551], [#552][552], [#553][553])

Команди `create`, `start` і `status` друкували ключ доступу до бекенду. Тепер вони показують URL без облікових даних, параметрів запиту та фрагмента. Функція форматування статусу більше не отримує локальний об’єкт із ключем. Для помилок API збережено HTTP-код без сирого тіла відповіді.

Для підключення відкрийте локальний файл `.runpod.json` або файл, указаний у `RUNPOD_STATE_FILE`, у приватному редакторі. Скопіюйте поле `apiKey` у Settings → Remote backend. Якщо старий вивід потрапив у спільні логи, замініть ключ бекенду й оновіть підключення клієнтів.

До змін тести виявили ключ у виводі `create` та відображення даних із помилки API. Після змін пройшли 7 тестів `node --test scripts/runpod.test.mjs` з локальним імітатором RunPod.

[551]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/551
[552]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/552

### P1 — XSS ([#554][554], [#555][555])

- **Обкладинки аудіокниг.** Для прев’ю `BookSettings` декодує PNG або JPEG розміром до 8 МіБ і створює PNG-мініатюру з пікселів через Canvas. Довша сторона мініатюри — до 256 пікселів. На сервер надсилається оригінал. Тести охоплюють обидва формати, відхилення HTML, SVG, пошкоджених і завеликих файлів.
- **Тестовий сервер Electron.** Запит вибирає одну з трьох готових сторінок. Невідомі URL отримують фіксовану текстову відповідь із кодом 404. Раніше сервер вставляв URL в HTML і повертав 200.

Пройшли перевірка TypeScript, 260 тестів `longform` і локальний браузерний тест Electron на Linux. Повторне сканування CodeQL ще не виконувалося для цих змін.

### P1 — обробники WebSocket та джерела завантажень

- [#560][560] — `useRealtimeEvents.js` раніше використовував `Map`, але CodeQL повторно позначив вибір функції за значенням із мережі (#626). Тепер `switch` явно обробляє лише `projects`, `profiles`, `dub_history`, `export_history` та `generation_history`. Інші події ігноруються навіть за наявності однойменної функції. Для пошуку за типом події не читаються гетери й успадковані методи. Тест також перевіряє заміну й видалення обробників після повторного рендерингу.
- [#556][556] — `setup-downloads.ts` розбирає HTTPS-адреси з `uv.lock` через `URL` та порівнює нормалізований `host` цілком. Попередній `Array.includes` уже перевіряв точну рівність елементів. Зміна виправляє виділення хоста для звіту про завантаження. Фактичні адреси завантажень визначає `uv`.

Обидва нові регресійні тести падали до змін. Після змін пройшли 90 тестів у трьох файлах та перевірка TypeScript.

## Рекомендована черговість перевірки

- [x] **P1** — локально опрацьовано 22 з 22 сповіщень щодо файлових шляхів.
- [x] **P1** — повторний запуск CodeQL підтвердив відсутність відкритих Path Injection у робочій гілці.
- [x] **P1** — локально усунуто виведення ключа бекенду в RunPod CLI.
- [x] **P1** — перевірено #551–553 на `f78b8aee4`.
- [x] **P1** — локально опрацьовано обидва сповіщення XSS.
- [x] **P1** — перевірено #554–555 на `f78b8aee4`.
- [x] **P1** — локально опрацьовано динамічні виклики й перевірку URL.
- [x] **P1** — перевірено #556 і #560 на `f78b8aee4`.
- [ ] **P1** — виконання команд та SQL.
- [ ] **P2** — HTTP, завантаження моделей, тимчасові файли та мережевий доступ.
- [ ] **P2** — обробка помилок і журналювання.
- [ ] **P3** — невизначені експорти, помилки логіки та закриття файлів.
- [ ] **P4** — циклічні імпорти та ігнорування винятків (335 сповіщень).
- [ ] **P5** — невикористаний код та імпорти.

[45]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/45
[553]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/553
[560]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/560
[556]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/556
[555]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/555
[554]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/554
[568]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/568
[571]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/571
[559]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/559
[22]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/22
[562]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/562
[47]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/47
[23]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/23
[14]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/14
[15]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/15
[5]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/5
[19]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/19
[16]: https://github.com/redacid/VoiceStudioRed/security/code-scanning/16
