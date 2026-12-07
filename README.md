<div align="center">

<img src="assets/banner.jpg" alt="STEINS;GATE — Українська локалізація" width="100%" />

# STEINS;GATE — Українська локалізація

**Повний 100% український переклад візуальної новели STEINS;GATE для Steam**

[![Статус перекладу](https://img.shields.io/badge/Переклад-100%25-2ea44f?style=for-the-badge)](https://github.com/Makssss-ua/Steins-Gate-UKR)
[![Перекладено рядків](https://img.shields.io/badge/Рядків-34_933-f59e0b?style=for-the-badge)](scr/)
[![Платформа](https://img.shields.io/badge/Steam-CoZ_Patch-1f6feb?style=for-the-badge)](https://sonome.dareno.me/projects/sghd.html)
[![Релізи](https://img.shields.io/github/v/release/Makssss-ua/Steins-Gate-UKR?style=for-the-badge&label=Реліз&color=8957e5)](https://github.com/Makssss-ua/Steins-Gate-UKR/releases)

[📥 Завантажити реліз](https://github.com/Makssss-ua/Steins-Gate-UKR/releases) • [📖 Як встановити](#-встановлення) • [🛠️ Редагування та збірка](#-для-редакторів-і-контрибюторів) • [🐞 Повідомити про помилку](https://github.com/Makssss-ua/Steins-Gate-UKR/issues)

</div>

---

## ✨ Про проєкт

Цей репозиторій містить **повний український переклад** культової візуальної новели **STEINS;GATE** (Steam-версія на базі патчу покращень від *Committee of Zero*), а також зручні вихідні таблиці Excel (`scr/`) та автоматичні скрипти для редагування й миттєвої збірки локалізатора.

> [!NOTE]
> Переклад створено на основі [незавершеної української локалізації у Steam Community](https://steamcommunity.com/sharedfiles/filedetails/?id=3459198667) — проєкт доповнює та завершує її до 100% із єдиною термінологією, виправленнями тексту й інструментами для подальшого редагування.

---

## 📊 Що перекладено

| Компонент гри | Охоплення | Статус |
| :--- | :--- | :---: |
| **Сюжетні розділи** | Пролог + Розділи 1–11 (усі 6 фіналів: Судзухи, Фейріс, Рюкако, Маюрі, Курісу та Справжній фінал) | ✅ 100% |
| **Мобільний телефон** | Усі вхідні/вихідні листи та Ді-Мейли (`_MAIL`) | ✅ 100% |
| **Форум `@channel`** | Усі треди, дописи, інтернет-сленг і жарти (`_ATCH`) | ✅ 100% |
| **Енциклопедія `TIPS`** | Усі 200+ наукових, культурних і отаку-термінів (`_TIPS`) | ✅ 100% |
| **Системний інтерфейс** | Меню, підказки, тригери телефону та системні повідомлення | ✅ 100% |
| **Відеосубтитри** | Усі 12 відеороликів, опенінги та ендінги (`.ass`) | ✅ 100% |

---

## 📥 Встановлення

> [!IMPORTANT]
> Локалізатор працює **поверх встановленого [Committee of Zero STEINS;GATE Steam Patch](https://sonome.dareno.me/projects/sghd.html)** (він додає підтримку кириличних шрифтів, покращену типографіку та субтитри).

1. Встановіть гру **STEINS;GATE** у Steam та поставте патч від **Committee of Zero**.
2. Завантажте останній архів локалізації зі сторінки [**Releases**](https://github.com/Makssss-ua/Steins-Gate-UKR/releases) *(або зберіть самостійно через `2_build_localizer.bat`)*.
3. Розпакуйте вміст архіву (`languagebarrier/` та `USRDIR/`) у кореневу теку гри з підтвердженням заміни файлів:
   ```text
   ...\Steam\steamapps\common\STEINS;GATE\
   ```
4. Запускайте гру та насолоджуйтесь українським перекладом!

---

## 🛠️ Для редакторів і контриб'юторів

Усі тексти гри винесено у відформатовані таблиці Excel у папці [`scr/`](scr/) — їх зручно переглядати та правити в **Microsoft Excel**, **LibreOffice Calc** або **Google Sheets**.

### Як внести правку та зібрати патч:
1. Встановіть [Node.js](https://nodejs.org/) (v18+, зовнішні `npm`-пакети не потрібні — усі інструменти працюють на вбудованих модулях).
2. Відкрийте потрібний файл `.xlsx` у папці [`scr/`](scr/) і відредагуйте стовпець **`F` (`Переклад (UKR)`)** (поруч у стовпці **`E`** завжди видно англійський оригінал, а у [`00_Glossary.xlsx`](scr/00_Glossary.xlsx) — єдиний словник імен і термінів).
3. Збережіть та закрийте файл Excel, після чого запустіть:
   - **`2_build_localizer.bat`** — збірка готових файлів у `dist/STEINS_GATE_UKR/` *(при першому запуску автоматично завантажить базові графічні файли з релізу `assets-base` у `resources/graphics/`, наступні збірки займають ~1 сек)*.
   - **`3_build_zip.bat`** — збірка + пакування готового `.zip` архіву в `dist/STEINS_GATE_UKR.zip`.

<details>
<summary>📂 <b>Структура репозиторію</b> (натисніть, щоб розгорнути)</summary>

```text
Steins-Gate-UKR/
├── .github/workflows/          # Автоматична збірка та публікація релізів (GitHub Actions)
├── assets/                     # Графічні матеріали репозиторію
├── resources/                  # Локалізовані шрифти та графічні ресурси гри
│   ├── fonts/                  # Український шрифт (font-outline_A.png, widths.bin)
│   └── graphics/               # Графічні архіви (автозавантажуються з релізу assets-base)
├── scr/                        # Вихідні таблиці перекладу (.xlsx)
│   ├── 00_Glossary.xlsx        # Глосарій 68 персонажів і ключових термінів
│   ├── Chapter_00_Prologue.xlsx
│   ├── Chapter_01.xlsx ... Chapter_11.xlsx
│   ├── Phone_Mails.xlsx        # Листи та Ді-Мейли (_MAIL)
│   ├── Phone_Channel_Atch.xlsx # Форум @channel (_ATCH)
│   ├── Tips_Encyclopedia.xlsx  # Енциклопедія TIPS (_TIPS)
│   ├── System_UI.xlsx          # Інтерфейс і системні рядки
│   └── Video_Subtitles.xlsx    # Субтитри 12 відеороликів (.ass)
├── tools/                      # Скрипти декомпіляції/компіляції SC3, MPK, ASS, XLSX
│   ├── lib/                    # Бібліотеки форматів (scx.js, mpk.js, ass.js, xlsx.js)
│   ├── build_localizer.js      # Збірка локалізатора з Excel у enscript.mpk і subs/
│   ├── download_assets.js      # Автозавантаження графічних ресурсів із assets-base
│   ├── export_to_scr.js        # Експорт базових скриптів гри у таблиці scr/
│   └── restore_scr_formatting.js # Відновлення форматування таблиць Excel
├── 1_unpack_to_excel.bat       # Реекспорт таблиць у scr/ з файлів гри
├── 2_build_localizer.bat       # Швидка збірка локалізатора у dist/
└── 3_build_zip.bat             # Збірка локалізатора + ZIP-архів
```

</details>

<details>
<summary>🏷️ <b>Пам'ятка щодо технічних тегів SC3 у таблицях</b> (натисніть, щоб розгорнути)</summary>

Під час редагування тексту зберігайте службові теги рушія в незмінному вигляді:

| Тег / Символ | Призначення |
| :--- | :--- |
| `«...»` | Лапки прямої мови персонажа |
| `{link}текст{ruby}0000{/link}` | Посилання на статтю `TIPS` *(перекладайте лише `текст`, числовий код не змінюйте)* |
| `{color:HEX}` | Зміна кольору тексту (листи, виділення, `@channel`) |
| `{center}` | Центрування тексту на екрані |
| `{wait}` / `{p-reset}` | Пауза очікування кліку всередині репліки |

</details>

---

## 🐞 Знайшли помилку?

Якщо під час проходження ви помітили одруківку, неточність або баг відображення — створіть [**Issue**](https://github.com/Makssss-ua/Steins-Gate-UKR/issues) зі скріншотом або надішліть **Pull Request** із правкою у відповідній таблиці `scr/`.

<div align="center">

---

*«Усе це — вибір Брами Штейна. El Psy Kongroo.»*

</div>
