const fs = require('fs');
const path = require('path');
const { readXlsx, writeXlsx } = require('./lib/xlsx');

const ROOT_DIR = path.resolve(__dirname, '..');
const SCR_DIR = path.join(ROOT_DIR, 'scr');

const WORKBOOK_TITLES = {
    'Chapter_00_Prologue.xlsx': 'Пролог: Початок і Кінець (SG00)',
    'Chapter_01.xlsx': 'Розділ 1: Параноя у Світі Часу (SG01)',
    'Chapter_02.xlsx': 'Розділ 2: Парадигма Викривлення Простору (SG02)',
    'Chapter_03.xlsx': 'Розділ 3: Ефект Метелика у Сітці (SG03)',
    'Chapter_04.xlsx': 'Розділ 4: Фантомна Теорія Світу (SG04)',
    'Chapter_05.xlsx': 'Розділ 5: Незворотна Межа Загибелі (SG05)',
    'Chapter_06.xlsx': 'Розділ 6: Метафізичний Некроз (SG06 - Рука)',
    'Chapter_07.xlsx': 'Розділ 7: Зворотний Зв’язок Реальності (SG07 - Фейріс)',
    'Chapter_08.xlsx': 'Розділ 8: Сакракрифіс Жертовності (SG08 - Судзуха)',
    'Chapter_09.xlsx': 'Розділ 9: Нескінченне Чистилище (SG09 - Моека)',
    'Chapter_10.xlsx': 'Розділ 10: Точка Конвергенції Атрактора (SG10 - Курісу)',
    'Chapter_11.xlsx': 'Розділ 11: Брама Штейна (SG11 - Справжній фінал)',
    'Phone_Mails.xlsx': 'Мобільний телефон: Текстові Ді-Мейли та СМС',
    'Phone_Channel_Atch.xlsx': 'Мобільний телефон: Форум @channel та вкладення',
    'Tips_Encyclopedia.xlsx': 'Енциклопедія термінів (TIPS) гри STEINS;GATE',
    'System_UI.xlsx': 'Системний інтерфейс, меню та графічні підписи',
    'Video_Subtitles.xlsx': 'Субтитри вступних та фінальних відеороликів',
};

const SCX_COLUMNS = [
    { width: 16 }, // ID рядка
    { width: 13 }, // Тип
    { width: 20 }, // Персонаж (EN)
    { width: 20 }, // Персонаж (UKR)
    { width: 55 }, // Оригінал (EN)
    { width: 60 }, // Переклад (UKR)
    { width: 17 }, // Статус
    { width: 28 }, // Технічні теги / Примітки
];

const VIDEO_COLUMNS = [
    { width: 18 }, // ID титру
    { width: 14 }, // Початок
    { width: 14 }, // Кінець
    { width: 38 }, // Стиль / Контекст
    { width: 55 }, // Оригінал (EN)
    { width: 60 }, // Переклад (UKR)
    { width: 18 }, // Статус
];

const DASHBOARD_COLUMNS = [
    { width: 26 },
    { width: 16 },
    { width: 16 },
    { width: 18 },
    { width: 16 },
    { width: 16 },
];

function buildDashboardSheet(titleText, sheetSummaries) {
    const rows = [];
    rows.push([
        { v: `Зведення статусу перекладу: ${titleText}`, s: 10 },
        null, null, null, null, null,
    ]);
    rows.push([]);
    rows.push([
        { v: 'Вкладка (Файл)', s: 11 },
        { v: 'Всього рядків', s: 11 },
        { v: 'Перекладено', s: 11 },
        { v: 'Не перекладено', s: 11 },
        { v: 'Технічні', s: 11 },
        { v: 'Прогрес (%)', s: 11 },
    ]);

    const firstSheetRow = 4;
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
        columns: DASHBOARD_COLUMNS,
        rows,
    };
}

function formatGlossaryWorkbook(filePath) {
    const rawSheets = readXlsx(filePath);
    const formattedSheets = [];

    for (const sheet of rawSheets) {
        if (sheet.name.includes('Персонажі')) {
            const rows = [];
            // Header row
            rows.push(sheet.rows[0].map(h => ({ v: h, s: 1 })));
            for (let r = 1; r < sheet.rows.length; r++) {
                const row = sheet.rows[r];
                const en = row[0] || '';
                const ukr = row[1] || '';
                const count = row[2] !== undefined ? (Number(row[2]) || row[2]) : '';
                const src = row[3] || '';
                const note = row[4] || '';
                const isTr = src.includes('v3.0') || src.includes('Перекладено');
                rows.push([
                    { v: en, s: 3 },
                    { v: ukr, s: 4 },
                    { v: count, s: 2 },
                    { v: src, s: isTr ? 7 : 8 },
                    { v: note, s: 5 },
                ]);
            }
            formattedSheets.push({
                name: sheet.name,
                columns: [
                    { width: 42 },
                    { width: 38 },
                    { width: 18 },
                    { width: 22 },
                    { width: 48 },
                ],
                freezeTopRow: true,
                autoFilter: true,
                rows,
            });
        } else if (sheet.name.includes('Термінологія')) {
            const rows = [];
            rows.push(sheet.rows[0].map(h => ({ v: h, s: 1 })));
            for (let r = 1; r < sheet.rows.length; r++) {
                const row = sheet.rows[r];
                rows.push([
                    { v: row[0] || '', s: 3 },
                    { v: row[1] || '', s: 4 },
                    { v: row[2] || '', s: 2 },
                    { v: row[3] || '', s: 5 },
                ]);
            }
            formattedSheets.push({
                name: sheet.name,
                columns: [
                    { width: 34 },
                    { width: 38 },
                    { width: 22 },
                    { width: 60 },
                ],
                freezeTopRow: true,
                autoFilter: true,
                rows,
            });
        }
    }

    writeXlsx(filePath, formattedSheets);
}

function formatVideoSubtitlesWorkbook(filePath) {
    const rawSheets = readXlsx(filePath);
    const contentSheets = [];
    const sheetSummaries = [];

    for (const sheet of rawSheets) {
        if (sheet.name === 'Зведення') continue;

        let trCount = 0;
        let unCount = 0;
        const rows = [];
        // Header
        rows.push([
            { v: 'ID титру', s: 1 },
            { v: 'Початок', s: 1 },
            { v: 'Кінець', s: 1 },
            { v: 'Стиль / Контекст (Японський оригінал)', s: 1 },
            { v: 'Оригінал (EN)', s: 1 },
            { v: 'Переклад (UKR)', s: 1 },
            { v: 'Статус', s: 1 },
        ]);

        for (let r = 1; r < sheet.rows.length; r++) {
            const row = sheet.rows[r];
            const excelRowNum = r + 1;
            const ukrText = row[5] !== undefined ? String(row[5]) : '';
            const isTr = ukrText.trim().length > 0;
            if (isTr) trCount++;
            else unCount++;

            rows.push([
                { v: row[0] || '', s: 2 },
                { v: row[1] || '', s: 2 },
                { v: row[2] || '', s: 2 },
                { v: row[3] || '', s: 3 },
                { v: row[4] || '', s: 5 },
                { v: ukrText, s: 6 },
                {
                    v: isTr ? 'Перекладено' : 'Не перекладено',
                    f: `IF(LEN(TRIM(F${excelRowNum}))=0,"Не перекладено","Перекладено")`,
                    s: isTr ? 7 : 8,
                    t: 'str',
                },
            ]);
        }

        sheetSummaries.push({
            sheetName: sheet.name,
            total: sheet.rows.length - 1,
            translated: trCount,
            untranslated: unCount,
            technical: 0,
        });

        contentSheets.push({
            name: sheet.name,
            columns: VIDEO_COLUMNS,
            freezeTopRow: true,
            autoFilter: true,
            rows,
        });
    }

    const dashboard = buildDashboardSheet(WORKBOOK_TITLES['Video_Subtitles.xlsx'], sheetSummaries);
    writeXlsx(filePath, [dashboard, ...contentSheets]);
}

function formatScxWorkbook(fileName) {
    const filePath = path.join(SCR_DIR, fileName);
    const rawSheets = readXlsx(filePath);
    const contentSheets = [];
    const sheetSummaries = [];

    for (const sheet of rawSheets) {
        if (sheet.name === 'Зведення') continue;

        let trCount = 0;
        let unCount = 0;
        let techCount = 0;
        const rows = [];

        // Header
        rows.push([
            { v: 'ID рядка', s: 1 },
            { v: 'Тип', s: 1 },
            { v: 'Персонаж (EN)', s: 1 },
            { v: 'Персонаж (UKR)', s: 1 },
            { v: 'Оригінал (EN)', s: 1 },
            { v: 'Переклад (UKR)', s: 1 },
            { v: 'Статус', s: 1 },
            { v: 'Технічні теги / Примітки', s: 1 },
        ]);

        for (let r = 1; r < sheet.rows.length; r++) {
            const row = sheet.rows[r];
            const excelRowNum = r + 1;
            const id = row[0] || '';
            const rowType = row[1] || 'Текст';
            const enSpeaker = row[2] || '';
            const ukrSpeaker = row[3] || '';
            const enText = row[4] !== undefined ? String(row[4]) : '';
            const ukrText = row[5] !== undefined ? String(row[5]) : '';
            const rawStatus = row[6] !== undefined ? String(row[6]) : '';
            const tags = row[7] || '';

            const isTech = rowType === 'Технічний' || rawStatus === 'Технічний';
            let statusCell;

            if (isTech) {
                techCount++;
                statusCell = { v: 'Технічний', s: 9 };
            } else if (ukrText.trim().length > 0) {
                trCount++;
                statusCell = {
                    v: 'Перекладено',
                    f: `IF(LEN(TRIM(F${excelRowNum}))=0,"Не перекладено","Перекладено")`,
                    s: 7,
                    t: 'str',
                };
            } else {
                unCount++;
                statusCell = {
                    v: 'Не перекладено',
                    f: `IF(LEN(TRIM(F${excelRowNum}))=0,"Не перекладено","Перекладено")`,
                    s: 8,
                    t: 'str',
                };
            }

            rows.push([
                { v: id, s: 2 },
                { v: rowType, s: 2 },
                { v: enSpeaker, s: 3 },
                { v: ukrSpeaker, s: 4 },
                { v: enText, s: 5 },
                { v: ukrText, s: 6 },
                statusCell,
                { v: tags, s: 2 },
            ]);
        }

        sheetSummaries.push({
            sheetName: sheet.name,
            total: sheet.rows.length - 1,
            translated: trCount,
            untranslated: unCount,
            technical: techCount,
        });

        contentSheets.push({
            name: sheet.name,
            columns: SCX_COLUMNS,
            freezeTopRow: true,
            autoFilter: true,
            rows,
        });
    }

    const titleText = WORKBOOK_TITLES[fileName] || fileName;
    const dashboard = buildDashboardSheet(titleText, sheetSummaries);
    writeXlsx(filePath, [dashboard, ...contentSheets]);
}

function main() {
    console.log('Початок відновлення форматування та стилів усіх таблиць scr/*.xlsx...');
    const startTime = Date.now();

    const allFiles = fs.readdirSync(SCR_DIR).filter(f => f.endsWith('.xlsx'));
    for (const f of allFiles) {
        process.stdout.write(`Форматування ${f}... `);
        if (f === '00_Glossary.xlsx') {
            formatGlossaryWorkbook(path.join(SCR_DIR, f));
        } else if (f === 'Video_Subtitles.xlsx') {
            formatVideoSubtitlesWorkbook(path.join(SCR_DIR, f));
        } else {
            formatScxWorkbook(f);
        }
        console.log('ГОТОВО');
    }

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`\nВсі ${allFiles.length} файлів успішно відформатовано за ${elapsed}s!`);
}

main();
