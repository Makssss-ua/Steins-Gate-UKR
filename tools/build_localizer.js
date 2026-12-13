const fs = require('fs');
const path = require('path');
const { readMpk, writeMpk } = require('./lib/mpk');
const { encodeSc3String, compileScx } = require('./lib/scx');
const { readXlsx, buildZipBuffer } = require('./lib/xlsx');
const { compileAssSubtitles } = require('./lib/ass');
const { ensureGraphicsAssets } = require('./download_assets');

const ROOT_DIR = path.resolve(__dirname, '..');
const SCR_DIR = path.join(ROOT_DIR, 'scr');
const CACHE_DIR = path.join(__dirname, 'cache');
const CACHE_SUBS_DIR = path.join(CACHE_DIR, 'baseline_subs');
const RESOURCES_DIR = path.join(ROOT_DIR, 'resources');
const DIST_DIR = path.join(ROOT_DIR, 'dist', 'STEINS_GATE_UKR');
const DIST_ZIP_PATH = path.join(ROOT_DIR, 'dist', 'STEINS_GATE_UKR.zip');

const WORKBOOK_FILES = [
    'Chapter_00_Prologue.xlsx',
    'Chapter_01.xlsx',
    'Chapter_02.xlsx',
    'Chapter_03.xlsx',
    'Chapter_04.xlsx',
    'Chapter_05.xlsx',
    'Chapter_06.xlsx',
    'Chapter_07.xlsx',
    'Chapter_08.xlsx',
    'Chapter_09.xlsx',
    'Chapter_10.xlsx',
    'Chapter_11.xlsx',
    'Phone_Mails.xlsx',
    'Phone_Channel_Atch.xlsx',
    'Tips_Encyclopedia.xlsx',
    'System_UI.xlsx',
];

const STATIC_ASSETS = [
    { src: ['fonts', 'font-outline_A.png'], dest: ['languagebarrier', 'font-outline_A.png'] },
    { src: ['fonts', 'widths.bin'], dest: ['languagebarrier', 'widths.bin'] },
    { src: ['graphics', 'c0data.mpk'], dest: ['languagebarrier', 'c0data.mpk'] },
    { src: ['graphics', 'system.mpk'], dest: ['USRDIR', 'system.mpk'] },
    { src: ['graphics', 'manual.mpk'], dest: ['USRDIR', 'manual.mpk'] },
];

function copyIfNeeded(src, dest) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (fs.existsSync(dest)) {
        const sStat = fs.statSync(src);
        const dStat = fs.statSync(dest);
        if (sStat.size === dStat.size && Math.abs(sStat.mtimeMs - dStat.mtimeMs) < 1000) {
            return false;
        }
    }
    fs.copyFileSync(src, dest);
    return true;
}

async function main() {
    const startTime = Date.now();
    const buildZip = process.argv.includes('--zip');
    const skipDownload = process.argv.includes('--skip-download');

    const metaPath = path.join(CACHE_DIR, 'baseline_meta.json');
    if (!fs.existsSync(metaPath)) {
        throw new Error('Не знайдено кеш baseline_meta.json. Спочатку запустіть 1_unpack_to_excel.bat (або node tools/export_to_scr.js).');
    }
    const baselineMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    const ukrMpkPath = path.join(CACHE_DIR, 'baseline_enscript.mpk');
    const ukrMpk = readMpk(ukrMpkPath);

    // 1. Read 00_Glossary.xlsx
    console.log('[1/5] Читання глосарію імен персонажів (scr/00_Glossary.xlsx)...');
    const glossaryMap = new Map();
    const glossaryPath = path.join(SCR_DIR, '00_Glossary.xlsx');
    if (fs.existsSync(glossaryPath)) {
        const gSheets = readXlsx(glossaryPath);
        const spkSheet = gSheets[0];
        if (spkSheet) {
            for (let r = 1; r < spkSheet.rows.length; r++) {
                const row = spkSheet.rows[r];
                const en = (row[0] || '').trim();
                const ukr = (row[1] || '').trim();
                if (en && ukr) {
                    glossaryMap.set(en, ukr);
                }
            }
        }
    }

    // 2. Read all SCX workbooks from scr/
    console.log('[2/5] Читання таблиць перекладу з папки scr/...');
    const excelScxData = new Map();

    for (const wbFile of WORKBOOK_FILES) {
        const wbPath = path.join(SCR_DIR, wbFile);
        if (!fs.existsSync(wbPath)) {
            throw new Error(`Відсутній файл таблиці: ${wbPath}`);
        }
        const sheets = readXlsx(wbPath);
        for (const sheet of sheets) {
            if (sheet.name === 'Зведення') continue;
            const scxName = `${sheet.name}.SCX`;
            excelScxData.set(scxName, sheet.rows);
        }
    }

    // 3. Compile all 190 .SCX files into enscript.mpk
    console.log('[3/5] Компіляція 190 скриптів .SCX у enscript.mpk...');
    const compiledEntries = [];
    let totalStrings = 0;
    let totalTranslatedStrings = 0;
    let newlyCompiledStrings = 0;

    for (const uEntry of ukrMpk.entries) {
        const scxName = uEntry.name;
        const meta = baselineMeta.scxFiles[scxName];
        const sheetRows = excelScxData.get(scxName);

        if (!meta || meta.numStrings === 0 || !sheetRows) {
            compiledEntries.push({
                id: uEntry.id,
                name: scxName,
                comp: 0,
                data: Buffer.from(uEntry.data),
            });
            continue;
        }

        // Index rows by their ID or position (row 1..numStrings)
        const encodedStrings = [];
        for (let i = 0; i < meta.numStrings; i++) {
            totalStrings++;
            const base = meta.strings[i];
            const row = sheetRows[i + 1] || [];

            const enSpeaker = base.enSpeaker;
            const rowUkrSpeaker = (row[3] !== undefined ? String(row[3]) : '').trim();
            const rowUkrText = row[5] !== undefined ? String(row[5]) : '';

            // Resolve speaker name:
            // If rowUkrSpeaker was customized differently from baseline ukrSpeaker, use rowUkrSpeaker;
            // otherwise if glossaryMap was updated, use glossaryMap.get(enSpeaker).
            let resolvedUkrSpeaker = rowUkrSpeaker;
            if (enSpeaker) {
                const glosUkr = glossaryMap.get(enSpeaker);
                if (rowUkrSpeaker === base.ukrSpeaker && glosUkr) {
                    resolvedUkrSpeaker = glosUkr;
                } else if (!resolvedUkrSpeaker && glosUkr) {
                    resolvedUkrSpeaker = glosUkr;
                }
            }

            const targetSpeaker = enSpeaker ? (resolvedUkrSpeaker || enSpeaker) : '';

            // Pure technical string with NO speaker (e.g. system tables, internal script codes):
            if (base.isTech && !enSpeaker) {
                const techText = rowUkrText.length > 0 ? rowUkrText : base.baselineTextInFile;
                if (techText === base.baselineTextInFile) {
                    encodedStrings.push(Buffer.from(base.rawHex, 'hex'));
                } else {
                    newlyCompiledStrings++;
                    encodedStrings.push(
                        encodeSc3String({
                            speaker: '',
                            text: techText,
                            endTag: base.endTag,
                            fileName: scxName,
                        })
                    );
                }
                continue;
            }

            const targetText = rowUkrText.length > 0 ? rowUkrText : (enSpeaker ? base.baselineTextInFile : '');
            const hasUkrTranslation = rowUkrText.trim().length > 0 || Boolean(enSpeaker);

            if (hasUkrTranslation) {
                totalTranslatedStrings++;

                // If identical to baseline file content AND speaker is identical to baseline speaker, keep exact original bytes
                if (targetText === base.baselineTextInFile && targetSpeaker === base.baselineSpeakerInFile) {
                    encodedStrings.push(Buffer.from(base.rawHex, 'hex'));
                } else {
                    newlyCompiledStrings++;
                    encodedStrings.push(
                        encodeSc3String({
                            speaker: targetSpeaker,
                            text: targetText,
                            endTag: base.endTag,
                            fileName: scxName,
                        })
                    );
                }
            } else {
                // Untranslated string: fallback to original baseline bytes
                encodedStrings.push(Buffer.from(base.rawHex, 'hex'));
            }
        }

        const compiledScxBuf = compileScx(uEntry.data, encodedStrings);
        compiledEntries.push({
            id: uEntry.id,
            name: scxName,
            comp: 0,
            data: compiledScxBuf,
        });
    }

    const outMpkPath = path.join(DIST_DIR, 'languagebarrier', 'enscript.mpk');
    fs.mkdirSync(path.dirname(outMpkPath), { recursive: true });
    writeMpk(outMpkPath, compiledEntries);
    console.log(`  -> Зібрано enscript.mpk (перекладено рядків: ${totalTranslatedStrings}, оновлено/скомпільовано: ${newlyCompiledStrings})`);

    // 4. Compile Video Subtitles (.ass)
    console.log('[4/5] Компіляція субтитрів відеороликів (.ass)...');
    const subsOutDir = path.join(DIST_DIR, 'languagebarrier', 'subs');
    fs.mkdirSync(subsOutDir, { recursive: true });

    const videoXlsxPath = path.join(SCR_DIR, 'Video_Subtitles.xlsx');
    if (fs.existsSync(videoXlsxPath)) {
        const vSheets = readXlsx(videoXlsxPath);
        for (const sheet of vSheets) {
            if (sheet.name === 'Зведення') continue;
            const assFile = `${sheet.name}.bk2.ass`;
            const baseAssPath = path.join(CACHE_SUBS_DIR, assFile);
            if (!fs.existsSync(baseAssPath)) continue;

            const assContent = fs.readFileSync(baseAssPath, 'utf8');
            const assMeta = baselineMeta.assFiles[assFile];
            const assEntries = assMeta ? assMeta.entries : [];
            const leadTagByLine = new Map(
                assEntries.map((e) => [e.lineIdx, e.leadTag || ''])
            );

            const editsByLineIdx = new Map();
            for (let r = 1; r < sheet.rows.length; r++) {
                const row = sheet.rows[r];
                const metaEntry = assEntries[r - 1];
                let lineIdx = metaEntry ? metaEntry.lineIdx : NaN;
                if (Number.isNaN(lineIdx)) {
                    const idStr = String(row[0] || '');
                    const hashIdx = idStr.lastIndexOf('#');
                    if (hashIdx === -1) continue;
                    lineIdx = parseInt(idStr.slice(hashIdx + 1), 10);
                    if (Number.isNaN(lineIdx)) continue;
                }

                const enText = String(row[4] || '');
                const ukrText = String(row[5] || '');
                editsByLineIdx.set(lineIdx, {
                    enText,
                    ukrText,
                    leadTag: leadTagByLine.get(lineIdx) || '',
                });
            }

            const compiledAss = compileAssSubtitles(assContent, assFile, editsByLineIdx);
            fs.writeFileSync(path.join(subsOutDir, assFile), compiledAss, 'utf8');
        }
    }

    // 5. Ensure graphics assets exist (auto-download if missing) & copy static files
    await ensureGraphicsAssets({ skipDownload });

    console.log('[5/5] Копіювання ресурсів локалізатора у dist/STEINS_GATE_UKR/...');
    for (const asset of STATIC_ASSETS) {
        const src = path.join(RESOURCES_DIR, ...asset.src);
        const dest = path.join(DIST_DIR, ...asset.dest);
        if (fs.existsSync(src)) {
            copyIfNeeded(src, dest);
        }
    }

    const installGuide = [
        '========================================================================',
        '              УКРАЇНІЗАТОР STEINS;GATE (Steam / CoZ Patch)',
        '========================================================================',
        '',
        'ІНСТРУКЦІЯ З ВСТАНОВЛЕННЯ:',
        '1. Переконайтеся, що у вас встановлено патч Committee of Zero (STEINS;GATE Steam Patch).',
        '2. Скопіюйте (перетягніть) папки "languagebarrier" та "USRDIR" з цієї папки',
        '   у кореневу папку гри (наприклад: D:\\Steam\\steamapps\\common\\STEINS;GATE)',
        '   із заміною файлів.',
        '3. Запустіть гру та насолоджуйтесь грою українською мовою!',
        '',
        'Ель Псай Конґру!',
        '',
    ].join('\r\n');
    fs.writeFileSync(path.join(DIST_DIR, 'ІНСТРУКЦІЯ_ВСТАНОВЛЕННЯ.txt'), installGuide, 'utf8');

    if (buildZip) {
        console.log('[ZIP] Пакування архіву dist/STEINS_GATE_UKR.zip...');
        const zipFiles = [];
        function collectFiles(dir, relPrefix) {
            for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
                const full = path.join(dir, entry.name);
                const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
                if (entry.isDirectory()) {
                    collectFiles(full, rel);
                } else {
                    const ext = path.extname(entry.name).toLowerCase();
                    // Store large binary archives (.mpk, .png) without heavy re-deflating for fast packaging
                    const store = ext === '.mpk' || ext === '.png';
                    zipFiles.push({
                        name: rel,
                        data: fs.readFileSync(full),
                        store,
                    });
                }
            }
        }
        collectFiles(DIST_DIR, '');
        const zipBuf = buildZipBuffer(zipFiles, 6);
        fs.writeFileSync(DIST_ZIP_PATH, zipBuf);
        console.log(`  -> Створено архів: ${DIST_ZIP_PATH} (${(zipBuf.length / (1024 * 1024)).toFixed(1)} МБ)`);
    }

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`\nГотово за ${elapsed} с! Пакет локалізатора зібрано у папці:\n  ${DIST_DIR}`);
}

main().catch((err) => {
    console.error('[ПОМИЛКА]', err.message || err);
    process.exit(1);
});
