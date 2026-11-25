const fs = require('fs');
const path = require('path');
const { readMpk } = require('./lib/mpk');
const { decompileScx } = require('./lib/scx');
const { writeXlsx } = require('./lib/xlsx');
const { extractAssSubtitles } = require('./lib/ass');

const ROOT_DIR = path.resolve(__dirname, '..');
const SCR_DIR = path.join(ROOT_DIR, 'scr');
const CACHE_DIR = path.join(__dirname, 'cache');
const CACHE_SUBS_DIR = path.join(CACHE_DIR, 'baseline_subs');
const TRANSLATIONS_DIR = path.join(__dirname, 'translations');

function loadCustomTranslations() {
    const map = new Map();
    if (!fs.existsSync(TRANSLATIONS_DIR)) return map;
    for (const file of fs.readdirSync(TRANSLATIONS_DIR)) {
        if (!file.endsWith('.json')) continue;
        const full = path.join(TRANSLATIONS_DIR, file);
        const data = JSON.parse(fs.readFileSync(full, 'utf8'));
        for (const [k, v] of Object.entries(data)) {
            if (typeof v === 'string' && v.trim().length > 0) {
                map.set(k, v);
            }
        }
    }
    return map;
}

const UKR_LOC_DIR = path.join(ROOT_DIR, 'Ukrainian.Localization.3.0');
const DEFAULT_GAME_DIR = 'D:\\Steam\\steamapps\\common\\STEINS;GATE';

// Complete dictionary of all 68 speaker names in STEINS;GATE
const SPEAKER_GLOSSARY = [
    { en: 'Rintaro', ukr: 'Рінтаро', status: 'Перекладено (v3.0)', note: 'Головний герой (Окабе Рінтаро / Хооїн Кьома)' },
    { en: 'Kurisu', ukr: 'Курісу', status: 'Перекладено (v3.0)', note: 'Макісе Курісу (Лаборант 004)' },
    { en: 'Mayuri', ukr: 'Маюрі', status: 'Перекладено (v3.0)', note: 'Шіїна Маюрі (Лаборант 002)' },
    { en: 'Itaru', ukr: 'Ітару', status: 'Перекладено (v3.0)', note: 'Хашіда Ітару / Дару (Лаборант 003)' },
    { en: 'Suzuha', ukr: 'Судзуха', status: 'Перекладено (v3.0)', note: 'Амане Судзуха (Лаборант 008)' },
    { en: 'Luka', ukr: 'Рюка', status: 'Перекладено (v3.0)', note: 'Урушібара Рюка / Лукако (Лаборант 006)' },
    { en: 'Faris', ukr: 'Фейріс', status: 'Перекладено (v3.0)', note: 'Фейріс НянНян / Акіха Руміхо (Лаборант 007)' },
    { en: 'Moeka', ukr: 'Моека', status: 'Перекладено (v3.0)', note: 'Кірію Моека (Лаборант 005)' },
    { en: 'Tennouji', ukr: 'Тенноджі', status: 'Перекладено (v3.0)', note: 'Тенноджі Юго (Містер Браун)' },
    { en: 'Nae', ukr: 'Нае', status: 'Перекладено (v3.0)', note: 'Тенноджі Нае (донька Містера Брауна)' },
    { en: 'Nakabachi', ukr: 'Накабачі', status: 'Перекладено (v3.0)', note: 'Доктор Накабачі' },
    { en: '4℃', ukr: '4℃', status: 'Авто-глосарій', note: 'Лідер групи «Вірусні нападники» (Розділ 6)' },
    { en: 'Okabe', ukr: 'Окабе', status: 'Авто-глосарій', note: 'Ім’я Рінтаро у сценах від імені Курісу/Судзухи' },
    { en: "Luka's Father", ukr: 'Батько Рюки', status: 'Перекладено (v3.0)', note: 'Батько Рюки Урушібари' },
    { en: '???', ukr: '???', status: 'Технічний', note: 'Невідомий персонаж' },
    { en: 'Female Reporter', ukr: 'Жінка репортер', status: 'Перекладено (v3.0)', note: 'Телерепортерка' },
    { en: 'Attacker A', ukr: 'Нападник А', status: 'Авто-глосарій', note: 'Бойовик Раундерів' },
    { en: 'Master', ukr: 'Господар', status: 'Авто-глосарій', note: 'Власник кафе / майстер' },
    { en: "Faris's Dad", ukr: 'Батько Фейріс', status: 'Авто-глосарій', note: 'Акіха Юкітака (батько Фейріс)' },
    { en: "Faris' Dad", ukr: 'Батько Фейріс', status: 'Авто-глосарій', note: 'Акіха Юкітака (альтернативний запис у скрипті)' },
    { en: 'Announcer', ukr: 'Диктор', status: 'Авто-глосарій', note: 'Диктор телебачення / новин' },
    { en: 'Low-Angler A', ukr: 'Фотограф А', status: 'Авто-глосарій', note: 'Фанат-фотограф на КоміМа (Розділ 7)' },
    { en: 'Low-Angler B', ukr: 'Фотограф Б', status: 'Авто-глосарій', note: 'Фанат-фотограф на КоміМа (Розділ 7)' },
    { en: 'Guidance', ukr: 'Керування', status: 'Перекладено (v3.0)', note: 'Голосове сповіщення' },
    { en: 'Butler', ukr: 'Дворецький', status: 'Авто-глосарій', note: 'Дворецький родини Акіха' },
    { en: 'Viral Attacker A', ukr: 'Вірусний нападник А', status: 'Авто-глосарій', note: 'Поплічник 4℃' },
    { en: 'Amane', ukr: 'Амане', status: 'Перекладено (v3.0)', note: 'Судзуха до знайомства' },
    { en: 'Viral Attacker B', ukr: 'Вірусний нападник Б', status: 'Авто-глосарій', note: 'Поплічник 4℃' },
    { en: 'Viral Attacker C', ukr: 'Вірусний нападник В', status: 'Авто-глосарій', note: 'Поплічник 4℃' },
    { en: 'Officer', ukr: 'Офіцер', status: 'Авто-глосарій', note: 'Поліцейський офіцер' },
    { en: 'Presenter', ukr: 'Ведучий', status: 'Перекладено (v3.0)', note: 'Ведучий' },
    { en: 'Man with a Bald Spot Who Seems to Whisper to Gaia to Shine More', ukr: 'Лисуватий чоловік, який шепоче Геї сяяти яскравіше', status: 'Авто-глосарій', note: 'Епізодичний перехожий' },
    { en: 'Professor', ukr: 'Професор', status: 'Перекладено (v3.0)', note: 'Професор' },
    { en: 'Nishida', ukr: 'Нішіда', status: 'Авто-глосарій', note: 'Епізодичний персонаж' },
    { en: 'Policeman', ukr: 'Поліцейський', status: 'Перекладено (v3.0)', note: 'Поліцейський' },
    { en: 'Officer A', ukr: 'Офіцер А', status: 'Перекладено (v3.0)', note: 'Поліцейський офіцер А' },
    { en: 'Student', ukr: 'Студент', status: 'Перекладено (v3.0)', note: 'Студент на лекції' },
    { en: 'Lady Ignoring Me', ukr: 'Пані, що ігнорує мене', status: 'Перекладено (v3.0)', note: 'Судзуха в пролозі' },
    { en: 'Girl', ukr: 'Дівчина', status: 'Перекладено (v3.0)', note: 'Дівчина' },
    { en: 'Kurisu & Suzuha', ukr: 'Курісу та Судзуха', status: 'Авто-глосарій', note: 'Подвійна репліка' },
    { en: 'Viral Attacker D', ukr: 'Вірусний нападник Г', status: 'Авто-глосарій', note: 'Поплічник 4℃' },
    { en: 'Male Staff-Member', ukr: 'Працівник', status: 'Авто-глосарій', note: 'Персонал Радіо Кайкан' },
    { en: 'Woman', ukr: 'Жінка', status: 'Перекладено (v3.0)', note: 'Жінка' },
    { en: 'Lady', ukr: 'Пані', status: 'Перекладено (v3.0)', note: 'Пані' },
    { en: 'Attacker B', ukr: 'Нападник Б', status: 'Авто-глосарій', note: 'Бойовик Раундерів' },
    { en: 'Premise Announcer', ukr: 'Диктор будівлі', status: 'Авто-глосарій', note: 'Оголошення у будівлі' },
    { en: 'Man Who Stabbed Mayuri', ukr: 'Чоловік, який поранив Маюрі', status: 'Авто-глосарій', note: 'Нападник' },
    { en: 'Rintaro & Kurisu', ukr: 'Рінтаро та Курісу', status: 'Авто-глосарій', note: 'Подвійна репліка' },
    { en: 'Boy', ukr: 'Хлопчик', status: 'Перекладено (v3.0)', note: 'Хлопчик' },
    { en: 'Voyeur Lady', ukr: 'Пані, що дивиться', status: 'Перекладено (v3.0)', note: 'Пролог' },
    { en: 'Possible Organization Spy', ukr: 'Можливий Шпигун Організації', status: 'Перекладено (v3.0)', note: 'Пролог' },
    { en: 'Probably Not Organization Spy', ukr: 'Можливо Не Шпигун Організації', status: 'Перекладено (v3.0)', note: 'Пролог' },
    { en: 'Lady Who Apologized out of Nowhere', ukr: 'Пані, Яка Чомусь Вибачилася', status: 'Перекладено (v3.0)', note: 'Пролог' },
    { en: 'Lady Ignoring Me and Apparently Sightseeing in Akihabara', ukr: 'Пані, що ігнорує мене, вочевидь, оглядає Акіхабару', status: 'Перекладено (v3.0)', note: 'Пролог' },
    { en: 'Strange Lady Apparently Sightseeing in Akihabara', ukr: 'Дивна пані, що оглядає Акіхабару', status: 'Перекладено (v3.0)', note: 'Пролог' },
    { en: 'Maids', ukr: 'Покоївки', status: 'Перекладено (v3.0)', note: 'Покоївки MayQueen+Nyan²' },
    { en: 'Woman Named Makise', ukr: "Жінка На Ім'я Макісе", status: 'Перекладено (v3.0)', note: 'Пролог' },
    { en: 'Teenage Girl', ukr: 'Дівчина Підліток', status: 'Перекладено (v3.0)', note: 'Епізодичний персонаж' },
    { en: 'Middle-aged Man', ukr: 'Чоловік Середнього Віку', status: 'Перекладено (v3.0)', note: 'Епізодичний персонаж' },
    { en: 'Teenage Girl 2', ukr: 'Дівчина Підліток 2', status: 'Перекладено (v3.0)', note: 'Епізодичний персонаж' },
    { en: 'Man Who Seems to Whisper to Gaia to Shine More', ukr: 'Чоловік, який шепоче Геї сяяти яскравіше', status: 'Авто-глосарій', note: 'Епізодичний перехожий' },
    { en: 'Spectator A', ukr: 'Глядач А', status: 'Авто-глосарій', note: 'Глядач' },
    { en: 'Spectator B', ukr: 'Глядач Б', status: 'Авто-глосарій', note: 'Глядач' },
    { en: 'Spectator C', ukr: 'Глядач В', status: 'Авто-глосарій', note: 'Глядач' },
    { en: 'Viral Attacker E', ukr: 'Вірусний нападник Д', status: 'Авто-глосарій', note: 'Поплічник 4℃' },
    { en: 'Viral Attacker F', ukr: 'Вірусний нападник Е', status: 'Авто-глосарій', note: 'Поплічник 4℃' },
    { en: 'Mayuri&Faris', ukr: 'Маюрі та Фейріс', status: 'Авто-глосарій', note: 'Подвійна репліка' },
    { en: 'Station Announcer', ukr: 'Диктор станції', status: 'Авто-глосарій', note: 'Оголошення на вокзалі' },
];

const TERMINOLOGY_GLOSSARY = [
    ['Steins Gate', 'Брама Штейна', 'Ключовий термін', 'Не відмінюється слово «Штейна» (вибір Брами Штейна)'],
    ['Future Gadget Lab', 'Лабораторія Гаджетів Майбутнього', 'Організація', 'Скорочено: Лабораторія / Лаба'],
    ['Lab Member (Labmem)', 'Лаборант', 'Термін', 'Напр. Лаборант №001 (Лаборант, Лаборанта, Лаборанти)'],
    ['PhoneWave (name subject to change)', 'Телефонна Хвиля (назва може змінюватися)', 'Гаджет №8', 'Мікрохвильовка для відправки Ді-Мейлів'],
    ['D-Mail', 'Ді-Мейл', 'Термін', 'DeLorean Mail — повідомлення в минуле (Ді-Мейл, Ді-Мейлу, Ді-Мейли, Ді-Мейлів, Ді-Мейлом, Ді-Мейлі)'],
    ['LOTO SIX', 'LOTO SIX', 'Лотерея', 'Не перекладається як ЛОТО-6/ЛОТО ШІСТЬ, залишається латиницею: LOTO SIX'],
    ['lol', 'lol', 'Сленг', 'Не перекладається як лол у листуванні/інтернеті, залишається lol'],
    ['Time Leap Machine', 'Машина Стрибків у Часі', 'Гаджет', 'Пристрій для перенесення спогадів у минуле'],
    ['Reading Steiner', 'Зчитуючий Штайнер', 'Здібність', 'Здатність Рінтаро пам’ятати попередні світові лінії'],
    ['Worldline', 'Світова лінія', 'Науковий термін', 'Лінія світобудови (Альфа, Бета, Брама Штейна)'],
    ['Attractor Field', 'Поле атрактора', 'Науковий термін', 'Збіжність світових ліній'],
    ['Divergence Meter', 'Вимірювач дивергенції', 'Пристрій', 'Газорозрядний індикатор зміни світової лінії'],
    ['Organization', 'Організація', 'Термін Кьоми', 'Уявний ворог Хооїна Кьоми'],
    ['El Psy Kongroo', 'Ель Псай Конґру', 'Коронна фраза', 'Пароль Хооїна Кьоми'],
    ['Hououin Kyouma', 'Хооїн Кьома', 'Псевдонім', 'Божевільний вчений (альтер-его Рінтаро)'],
    ['Okarin', 'Окарін', 'Прізвисько', 'Як Маюрі та Фейріс називають Рінтаро'],
    ['Daru', 'Дару', 'Прізвисько', 'Як називають Ітару Хашіду'],
    ['Christina', 'Крістіна', 'Прізвисько', 'Прізвисько Курісу від Рінтаро'],
    ['Celeb Seventeen', 'Селеб Севентін', 'Прізвисько', 'Прізвисько Курісу від Рінтаро'],
    ['Shining Finger', 'Сяючий Палець', 'Прізвисько', 'Прізвисько Моеки від Рінтаро'],
    ['Part-Time Warrior', 'Воїн на пів ставки', 'Прізвисько', 'Прізвисько Судзухи від Рінтаро (Воїн на пів ставки, Воїне на пів ставки)'],
    ['John Titor', 'Джон Тайтор', 'Персонаж', 'Мандрівник у часі (Тайтор, Тайтора)'],
    ['Mr. Braun', 'Містер Браун', 'Прізвисько', 'Власник майстерні ЕПТ-телевізорів Юго Тенноджі'],
    ['MayQueen+Nyan²', 'МейКвін+Нян²', 'Локація', 'Мейд-кафе, де працюють Маюрі та Фейріс'],
    ['Tutturu♪', 'Туттуру♪', 'Фраза Маюрі', 'Фірмове вітання Маюрі'],
    ['{link}текст{ruby}0000{/link}', '{link}текст{ruby}0000{/link}', 'Технічний тег SC3', 'Посилання на статтю Енциклопедії (TIPS). Код після {ruby} не змінювати!'],
    ['{color:HEX}', '{color:HEX}', 'Технічний тег SC3', 'Зміна кольору тексту (напр. у повідомленнях телефону та @channel). Зберігати як в оригіналі!'],
    ['{center}', '{center}', 'Технічний тег SC3', 'Центрування тексту на екрані.'],
    ['{wait} / {p-reset}', '{wait} / {p-reset}', 'Технічний тег SC3', 'Пауза очікування кліку всередині репліки.'],
];

// Files that are 100% translated in Ukrainian.Localization.3.0
const FULLY_TRANSLATED_SCX = new Set([
    'SG00_01.SCX',
    'SG01_01.SCX', 'SG01_02.SCX', 'SG01_03.SCX', 'SG01_04.SCX', 'SG01_05.SCX', 'SG01_06.SCX', 'SG01_07.SCX',
    'SG01_08.SCX', 'SG01_09.SCX', 'SG01_10.SCX', 'SG01_11.SCX', 'SG01_12.SCX', 'SG01_13.SCX',
    'SG02_01.SCX', 'SG02_02.SCX', 'SG02_03.SCX', 'SG02_04.SCX', 'SG02_05.SCX', 'SG02_06.SCX', 'SG02_07.SCX',
    'SG02_08.SCX', 'SG02_09.SCX', 'SG02_10.SCX', 'SG02_11.SCX', 'SG02_12.SCX', 'SG02_13.SCX', 'SG02_14.SCX',
    'SG02_15.SCX', 'SG02_16.SCX', 'SG02_17.SCX', 'SG02_18.SCX', 'SG02_19.SCX',
    'SG03_01.SCX', 'SG03_02.SCX', 'SG03_03.SCX', 'SG03_04.SCX', 'SG03_05.SCX', 'SG03_06.SCX', 'SG03_07.SCX',
    'SG03_08.SCX', 'SG03_09.SCX', 'SG03_10.SCX', 'SG03_11.SCX', 'SG03_12.SCX', 'SG03_13.SCX', 'SG03_14.SCX',
    'SG04_01.SCX', 'SG04_02.SCX', 'SG04_03.SCX',
    '_STARTUP_WIN.SCX', 'MACROSYS.SCX', 'MACROSYS2.SCX',
]);

/**
 * Determines whether a decoded SC3 string is a technical/non-translatable string.
 */
function isTechnicalString(fileName, strIdx, enText, ukrText) {
    if (fileName === '_SYSTEM.SCX' && (strIdx === 0 || strIdx === 1 || strIdx === 256)) {
        return true; // Kinsoku Shori line-break glyph tables and debug Japanese string
    }
    const stripped = (enText || ukrText || '')
        .replace(/\{[^}]+\}/g, '')
        .replace(/\[g:[0-9a-fA-F]+\]/g, '')
        .trim();
    if (stripped.length === 0) {
        return true; // Empty or only control/glyph tags
    }
    // Check if there is at least one Latin or Cyrillic letter
    if (!/[A-Za-zА-ЯҐЄІЇа-яґєії]/.test(stripped)) {
        return true; // Pure numbers/punctuation like "???", "«...»", "3:54", "/"
    }
    // Phone numbers, email addresses, encrypted base64 blocks, @channel post IDs
    if (/^0[1789]0X\d+X\d+$/.test(stripped) || stripped === '0123456789#*X') {
        return true;
    }
    if (/^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(stripped)) {
        return true;
    }
    if (stripped.startsWith('-----------------------///')) {
        return true;
    }
    if (/^(?:\d{2}:\d{2}:\d{2}[\s　]+)?ID:[A-Za-z0-9+/]+$/.test(stripped)) {
        return true;
    }
    return false;
}

/**
 * Extracts inline tags from a text string to show as a helpful hint in the Notes column.
 */
function summarizeInlineTags(text, endTag) {
    const notes = [];
    if (endTag === '03') notes.push('Кінець: 03 (wait)');
    else if (endTag === '08') notes.push('Кінець: 08 (page)');

    const tags = new Set();
    const regex = /\{([a-z-]+)(?::[^}]*)?\}|\[g:[0-9a-fA-F]+\]/g;
    let m;
    while ((m = regex.exec(text)) !== null) {
        if (m[0].startsWith('[g:')) tags.add(m[0]);
        else tags.add(`{${m[1]}}`);
    }
    if (tags.size > 0) {
        notes.push(`Теги: ${Array.from(tags).join(', ')}`);
    }
    return notes.join(' | ');
}

/**
 * Groups the 190 .SCX files into logical workbooks in scr/.
 */
function getWorkbookGroups(scxNames) {
    const groups = [
        { file: 'Chapter_00_Prologue.xlsx', title: 'Пролог (Розділ 0)', match: (n) => n.startsWith('SG00_') },
        { file: 'Chapter_01.xlsx', title: 'Розділ 1', match: (n) => n.startsWith('SG01_') },
        { file: 'Chapter_02.xlsx', title: 'Розділ 2', match: (n) => n.startsWith('SG02_') },
        { file: 'Chapter_03.xlsx', title: 'Розділ 3', match: (n) => n.startsWith('SG03_') },
        { file: 'Chapter_04.xlsx', title: 'Розділ 4', match: (n) => n.startsWith('SG04_') },
        { file: 'Chapter_05.xlsx', title: 'Розділ 5', match: (n) => n.startsWith('SG05_') },
        { file: 'Chapter_06.xlsx', title: 'Розділ 6', match: (n) => n.startsWith('SG06_') },
        { file: 'Chapter_07.xlsx', title: 'Розділ 7', match: (n) => n.startsWith('SG07_') },
        { file: 'Chapter_08.xlsx', title: 'Розділ 8', match: (n) => n.startsWith('SG08_') },
        { file: 'Chapter_09.xlsx', title: 'Розділ 9', match: (n) => n.startsWith('SG09_') },
        { file: 'Chapter_10.xlsx', title: 'Розділ 10', match: (n) => n.startsWith('SG10_') },
        { file: 'Chapter_11.xlsx', title: 'Розділ 11 (Фінал)', match: (n) => n.startsWith('SG11_') },
        { file: 'Phone_Mails.xlsx', title: 'Телефон: Повідомлення (Ді-Мейли та листи)', match: (n) => n === '_MAIL.SCX' },
        { file: 'Phone_Channel_Atch.xlsx', title: 'Телефон: Форум @channel', match: (n) => n === '_ATCH.SCX' },
        { file: 'Tips_Encyclopedia.xlsx', title: 'Енциклопедія (TIPS)', match: (n) => n === '_TIPS.SCX' },
        {
            file: 'System_UI.xlsx',
            title: 'Системні тексти та інтерфейс',
            match: (n) => ['_SYSTEM.SCX', '_STARTUP_WIN.SCX', 'CLRFLG.SCX', 'MACROSYS.SCX', 'MACROSYS2.SCX'].includes(n),
        },
    ];

    return groups.map((g) => ({
        ...g,
        scxFiles: scxNames.filter(g.match),
    }));
}

/**
 * Builds the first sheet ("Зведення") for a workbook with live Excel formulas.
 */
function buildDashboardSheet(title, sheetSummaries) {
    const rows = [];
    rows.push([
        { v: `STEINS;GATE — Українська локалізація: ${title}`, s: 10 },
        null, null, null, null, null,
    ]);
    rows.push([
        { v: 'Інструкція: Редагуйте стовпець F ("Переклад (UKR)") на вкладках нижче. Не видаляйте технічні теги у фігурних дужках {color:...}, {link}, {ruby}, {/link}.', s: 12 },
        null, null, null, null, null,
    ]);
    rows.push([]);
    rows.push([
        { v: 'Вкладка (Файл)', s: 1 },
        { v: 'Всього рядків', s: 1 },
        { v: 'Перекладено', s: 1 },
        { v: 'Не перекладено', s: 1 },
        { v: 'Технічні', s: 1 },
        { v: 'Прогрес (%)', s: 1 },
    ]);

    const firstSheetRow = 5;
    for (let i = 0; i < sheetSummaries.length; i++) {
        const st = sheetSummaries[i];
        const rNum = firstSheetRow + i;
        const lastDataRow = st.total + 1;
        const safeSheetRef = `'${st.sheetName.replace(/'/g, "''")}'`;
        const translatable = st.translated + st.untranslated;
        const pct = translatable > 0 ? st.translated / translatable : 1;

        rows.push([
            { v: st.sheetName, s: 12 },
            { v: st.total, f: `COUNTA(${safeSheetRef}!A2:A${lastDataRow})`, s: 12 },
            { v: st.translated, f: `COUNTIF(${safeSheetRef}!G2:G${lastDataRow},"Перекладено")`, s: 7 },
            { v: st.untranslated, f: `COUNTIF(${safeSheetRef}!G2:G${lastDataRow},"Не перекладено")`, s: 8 },
            { v: st.technical, f: `COUNTIF(${safeSheetRef}!G2:G${lastDataRow},"Технічний")`, s: 9 },
            { v: Number(pct.toFixed(4)), f: `IF((C${rNum}+D${rNum})=0,1,C${rNum}/(C${rNum}+D${rNum}))`, s: 13 },
        ]);
    }

    if (sheetSummaries.length > 1) {
        const lastSheetRow = firstSheetRow + sheetSummaries.length - 1;
        const totalR = lastSheetRow + 1;
        const totRows = sheetSummaries.reduce((a, b) => a + b.total, 0);
        const totTr = sheetSummaries.reduce((a, b) => a + b.translated, 0);
        const totUn = sheetSummaries.reduce((a, b) => a + b.untranslated, 0);
        const totTech = sheetSummaries.reduce((a, b) => a + b.technical, 0);
        const totPct = (totTr + totUn) > 0 ? totTr / (totTr + totUn) : 1;

        rows.push([
            { v: 'РАЗОМ ПО ФАЙЛУ', s: 11 },
            { v: totRows, f: `SUM(B${firstSheetRow}:B${lastSheetRow})`, s: 11 },
            { v: totTr, f: `SUM(C${firstSheetRow}:C${lastSheetRow})`, s: 7 },
            { v: totUn, f: `SUM(D${firstSheetRow}:D${lastSheetRow})`, s: 8 },
            { v: totTech, f: `SUM(E${firstSheetRow}:E${lastSheetRow})`, s: 9 },
            { v: Number(totPct.toFixed(4)), f: `IF((C${totalR}+D${totalR})=0,1,C${totalR}/(C${totalR}+D${totalR}))`, s: 13 },
        ]);
    }

    return {
        name: 'Зведення',
        freezeTopRow: false,
        autoFilter: false,
        columns: [
            { width: 26 },
            { width: 16 },
            { width: 16 },
            { width: 18 },
            { width: 16 },
            { width: 16 },
        ],
        rows,
    };
}

function main() {
    const gameDir = process.argv[2] || DEFAULT_GAME_DIR;
    const cachedMpk = path.join(CACHE_DIR, 'baseline_enscript.mpk');
    const legacyMpk = path.join(UKR_LOC_DIR, 'languagebarrier', 'enscript.mpk');
    const ukrMpkPath = fs.existsSync(cachedMpk) ? cachedMpk : legacyMpk;
    const engMpkPath = path.join(gameDir, 'USRDIR', 'script.mpk');
    const gameSubsDir = path.join(gameDir, 'languagebarrier', 'subs');
    const ukrSubsDir = fs.existsSync(path.join(UKR_LOC_DIR, 'languagebarrier', 'subs'))
        ? path.join(UKR_LOC_DIR, 'languagebarrier', 'subs')
        : CACHE_SUBS_DIR;

    if (!fs.existsSync(ukrMpkPath)) {
        throw new Error(`Не знайдено enscript.mpk: ${ukrMpkPath}`);
    }
    if (!fs.existsSync(engMpkPath)) {
        throw new Error(`Не знайдено оригінальний script.mpk у папці гри: ${engMpkPath}`);
    }

    fs.mkdirSync(SCR_DIR, { recursive: true });
    fs.mkdirSync(CACHE_SUBS_DIR, { recursive: true });

    console.log('[1/4] Читання архівів enscript.mpk та оригінального script.mpk...');
    const ukrMpk = readMpk(ukrMpkPath);
    const engMpk = readMpk(engMpkPath);
    const customTranslations = loadCustomTranslations();
    if (customTranslations.size > 0) {
        console.log(`  -> Завантажено ${customTranslations.size} додаткових перекладів із tools/translations/*.json`);
    }

    const engByName = new Map(engMpk.entries.map((e) => [e.name, e]));
    const speakerMap = new Map(SPEAKER_GLOSSARY.map((item) => [item.en, item.ukr]));
    const speakerCounts = new Map();

    // Decompile all 190 SCX files
    const decompiledFiles = new Map();
    const baselineMeta = {
        scxFiles: {},
        assFiles: {},
    };

    for (const uEntry of ukrMpk.entries) {
        const eEntry = engByName.get(uEntry.name);
        if (!eEntry) {
            throw new Error(`Missing ${uEntry.name} in script.mpk`);
        }
        const uScx = decompileScx(uEntry.data, uEntry.name);
        const eScx = decompileScx(eEntry.data, eEntry.name);

        const isFullyTranslatedFile = FULLY_TRANSLATED_SCX.has(uEntry.name);
        const rowsData = [];

        for (let i = 0; i < uScx.numStrings; i++) {
            const us = uScx.strings[i];
            const es = eScx.strings[i];

            // Only treat a line as having a speaker if enscript.mpk (CoZ) has a speaker tag on it
            const enSpeaker = us.speaker ? (es.speaker || us.speaker) : '';
            if (enSpeaker) {
                speakerCounts.set(enSpeaker, (speakerCounts.get(enSpeaker) || 0) + 1);
            }

            // Determine Ukrainian speaker name
            let ukrSpeaker = '';
            if (enSpeaker) {
                if (us.speaker && us.speaker !== enSpeaker) {
                    ukrSpeaker = us.speaker;
                } else if (speakerMap.has(enSpeaker)) {
                    ukrSpeaker = speakerMap.get(enSpeaker);
                } else {
                    ukrSpeaker = enSpeaker;
                }
            }

            const rowId = `${uEntry.name.replace(/\.SCX$/i, '')}#${String(i).padStart(4, '0')}`;
            const customUkr = customTranslations.get(rowId);

            // Determine English reference text and Ukrainian translation
            const isTech = isTechnicalString(uEntry.name, i, es.text, us.text);
            const isTranslatedInBase = !isTech && (us.hasUkr || isFullyTranslatedFile || (us.text !== es.text && uEntry.name === '_TIPS.SCX'));
            const isTranslated = isTranslatedInBase || Boolean(customUkr);

            // For untranslated lines, use us.text as English original (since CoZ enscript.mpk has English typo fixes)
            const enText = isTranslatedInBase ? es.text : us.text;
            const ukrText = isTech ? us.text : (customUkr || (isTranslatedInBase ? us.text : ''));

            rowsData.push({
                index: i,
                id: rowId,
                enSpeaker,
                ukrSpeaker,
                enText,
                ukrText,
                endTag: us.endTag,
                isTech,
                isTranslated,
                rawHex: us.rawHex,
                baselineSpeakerInFile: us.speaker,
                baselineTextInFile: us.text,
            });
        }

        decompiledFiles.set(uEntry.name, rowsData);
        baselineMeta.scxFiles[uEntry.name] = {
            id: uEntry.id,
            numStrings: uScx.numStrings,
            strings: rowsData.map((r) => ({
                enSpeaker: r.enSpeaker,
                ukrSpeaker: r.ukrSpeaker,
                enText: r.enText,
                ukrText: r.ukrText,
                endTag: r.endTag,
                isTech: r.isTech,
                rawHex: r.rawHex,
                baselineSpeakerInFile: r.baselineSpeakerInFile,
                baselineTextInFile: r.baselineTextInFile,
            })),
        };
    }

    // 2. Write 00_Glossary.xlsx
    console.log('[2/4] Створення scr/00_Glossary.xlsx...');
    const speakerRows = [
        ['Персонаж (EN)', 'Персонаж (UKR)', 'Кількість реплік', 'Джерело перекладу', 'Примітки'],
    ];
    for (const item of SPEAKER_GLOSSARY) {
        const cnt = speakerCounts.get(item.en) || 0;
        speakerRows.push([
            { v: item.en, s: 3 },
            { v: item.ukr, s: 4 },
            { v: cnt, s: 2 },
            { v: item.status, s: item.status.includes('v3.0') ? 7 : 8 },
            { v: item.note, s: 5 },
        ]);
    }

    const termRows = [
        ['Термін / Тег (EN)', 'Переклад / Формат (UKR)', 'Категорія', 'Пояснення та правила редагування'],
        ...TERMINOLOGY_GLOSSARY.map((t) => [
            { v: t[0], s: 3 },
            { v: t[1], s: 4 },
            { v: t[2], s: 2 },
            { v: t[3], s: 5 },
        ]),
    ];

    writeXlsx(path.join(SCR_DIR, '00_Glossary.xlsx'), [
        {
            name: 'Персонажі (Імена)',
            columns: [{ width: 42 }, { width: 38 }, { width: 18 }, { width: 22 }, { width: 48 }],
            rows: speakerRows,
        },
        {
            name: 'Термінологія та Теги',
            columns: [{ width: 34 }, { width: 38 }, { width: 22 }, { width: 60 }],
            rows: termRows,
        },
    ]);

    // 3. Write all SCX chapter & module workbooks
    console.log('[3/4] Генерація Excel-таблиць розділів та модулів у scr/...');
    const groups = getWorkbookGroups(ukrMpk.entries.map((e) => e.name));

    for (const group of groups) {
        const contentSheets = [];
        const sheetSummaries = [];

        for (const scxName of group.scxFiles) {
            const sheetName = scxName.replace(/\.SCX$/i, '');
            const rowsData = decompiledFiles.get(scxName);

            let translatedCount = 0;
            let untranslatedCount = 0;
            let techCount = 0;

            const sheetRows = [
                [
                    'ID рядка',
                    'Тип',
                    'Персонаж (EN)',
                    'Персонаж (UKR)',
                    'Оригінал (EN)',
                    'Переклад (UKR)',
                    'Статус',
                    'Технічні теги / Примітки',
                ],
            ];

            for (let i = 0; i < rowsData.length; i++) {
                const r = rowsData[i];
                const excelRowNum = i + 2;
                const rowType = r.isTech ? 'Технічний' : (r.enSpeaker ? 'Репліка' : 'Текст');
                const tagNotes = summarizeInlineTags(r.enText || r.ukrText, r.endTag);

                let statusCell;
                if (r.isTech) {
                    techCount++;
                    statusCell = { v: 'Технічний', s: 9 };
                } else if (r.isTranslated) {
                    translatedCount++;
                    statusCell = {
                        v: 'Перекладено',
                        f: `IF(LEN(TRIM(F${excelRowNum}))=0,"Не перекладено","Перекладено")`,
                        s: 7,
                        t: 'str',
                    };
                } else {
                    untranslatedCount++;
                    statusCell = {
                        v: 'Не перекладено',
                        f: `IF(LEN(TRIM(F${excelRowNum}))=0,"Не перекладено","Перекладено")`,
                        s: 8,
                        t: 'str',
                    };
                }

                sheetRows.push([
                    { v: r.id, s: 2 },
                    { v: rowType, s: 2 },
                    { v: r.enSpeaker, s: 3 },
                    { v: r.ukrSpeaker, s: 4 },
                    { v: r.enText, s: 5 },
                    { v: r.ukrText, s: 6 },
                    statusCell,
                    { v: tagNotes, s: 2 },
                ]);
            }

            sheetSummaries.push({
                sheetName,
                total: rowsData.length,
                translated: translatedCount,
                untranslated: untranslatedCount,
                technical: techCount,
            });

            contentSheets.push({
                name: sheetName,
                columns: [
                    { width: 16 }, // ID
                    { width: 13 }, // Тип
                    { width: 20 }, // Персонаж (EN)
                    { width: 20 }, // Персонаж (UKR)
                    { width: 54 }, // Оригінал (EN)
                    { width: 54 }, // Переклад (UKR)
                    { width: 17 }, // Статус
                    { width: 28 }, // Теги
                ],
                rows: sheetRows,
            });
        }

        const dashboardSheet = buildDashboardSheet(group.title, sheetSummaries);
        const outPath = path.join(SCR_DIR, group.file);
        writeXlsx(outPath, [dashboardSheet, ...contentSheets]);
        console.log(`  -> Створено ${group.file} (${sheetSummaries.length} вкладок)`);
    }

    // 4. Extract and write Video_Subtitles.xlsx
    console.log('[4/4] Генерація scr/Video_Subtitles.xlsx (12 відеороликів .ass)...');
    const assOrder = [
        'prologue01.bk2.ass',
        'prologue02.bk2.ass',
        'imv041.bk2.ass',
        'op.bk2.ass',
        'op2.bk2.ass',
        'ar.bk2.ass',
        'imv042.bk2.ass',
        'ending_c.bk2.ass',
        'ending_f.bk2.ass',
        'ending_m.bk2.ass',
        'ending_r.bk2.ass',
        'ending_s.bk2.ass',
    ];

    const assSheets = [];
    const assSummaries = [];

    for (const assFile of assOrder) {
        const ukrCandidate = path.join(ukrSubsDir, assFile);
        const gameCandidate = path.join(gameSubsDir, assFile);
        const srcPath = fs.existsSync(ukrCandidate) ? ukrCandidate : gameCandidate;

        if (!fs.existsSync(srcPath)) {
            console.warn(`  [!] Пропущено ${assFile} (не знайдено)`);
            continue;
        }

        // Cache baseline .ass file
        const assContent = fs.readFileSync(srcPath, 'utf8');
        fs.writeFileSync(path.join(CACHE_SUBS_DIR, assFile), assContent, 'utf8');

        const extracted = extractAssSubtitles(assContent, assFile);
        for (const e of extracted.entries) {
            if (customTranslations.has(e.id)) {
                e.ukrText = customTranslations.get(e.id);
            }
        }
        baselineMeta.assFiles[assFile] = {
            mode: extracted.mode,
            entries: extracted.entries.map((e) => ({
                id: e.id,
                lineIdx: e.lineIdx,
                enText: e.enText,
                ukrText: e.ukrText,
                leadTag: e.leadTag || '',
            })),
        };

        const sheetName = assFile.replace(/\.bk2\.ass$/i, '');
        let trCount = 0;
        let unCount = 0;

        const rows = [
            [
                'ID титру',
                'Початок',
                'Кінець',
                'Стиль / Контекст (Японський оригінал)',
                'Оригінал (EN)',
                'Переклад (UKR)',
                'Статус',
            ],
        ];

        for (let i = 0; i < extracted.entries.length; i++) {
            const e = extracted.entries[i];
            const excelRowNum = i + 2;
            const isTr = Boolean(e.ukrText && e.ukrText.trim().length > 0);
            if (isTr) trCount++;
            else unCount++;

            rows.push([
                { v: e.id, s: 2 },
                { v: e.start, s: 2 },
                { v: e.end, s: 2 },
                { v: e.context, s: 3 },
                { v: e.enText, s: 5 },
                { v: e.ukrText, s: 6 },
                {
                    v: isTr ? 'Перекладено' : 'Не перекладено',
                    f: `IF(LEN(TRIM(F${excelRowNum}))=0,"Не перекладено","Перекладено")`,
                    s: isTr ? 7 : 8,
                    t: 'str',
                },
            ]);
        }

        assSummaries.push({
            sheetName,
            total: extracted.entries.length,
            translated: trCount,
            untranslated: unCount,
            technical: 0,
        });

        assSheets.push({
            name: sheetName,
            columns: [
                { width: 22 }, // ID
                { width: 13 }, // Start
                { width: 13 }, // End
                { width: 42 }, // Context
                { width: 50 }, // EN
                { width: 50 }, // UKR
                { width: 17 }, // Status
            ],
            rows,
        });
    }

    const assDashboard = buildDashboardSheet('Субтитри відеороликів та пісень (.ass)', assSummaries);
    writeXlsx(path.join(SCR_DIR, 'Video_Subtitles.xlsx'), [assDashboard, ...assSheets]);
    console.log(`  -> Створено Video_Subtitles.xlsx (${assSheets.length} вкладок)`);

    // Save baseline metadata cache
    fs.writeFileSync(path.join(CACHE_DIR, 'baseline_meta.json'), JSON.stringify(baselineMeta), 'utf8');
    console.log('\nГотово! Усі вихідні таблиці перекладу створено у папці scr/.');
}

main();
