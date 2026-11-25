const fs = require('fs');
const path = require('path');
const { encodeSc3String } = require('./lib/scx');

const meta = JSON.parse(fs.readFileSync(path.join(__dirname, 'cache', 'baseline_meta.json'), 'utf8'));
const transDir = path.join(__dirname, 'translations');
fs.mkdirSync(transDir, { recursive: true });

// Build lookup map of all SCX and ASS entries by ID
const entryById = new Map();
for (const [scxName, info] of Object.entries(meta.scxFiles)) {
    const prefix = scxName.replace(/\.SCX$/i, '');
    for (let i = 0; i < info.strings.length; i++) {
        const s = info.strings[i];
        const id = `${prefix}#${String(i).padStart(4, '0')}`;
        entryById.set(id, { type: 'scx', scxName, index: i, ...s });
    }
}
for (const [assFile, info] of Object.entries(meta.assFiles)) {
    for (const e of info.entries) {
        entryById.set(e.id, { type: 'ass', assFile, ...e });
    }
}

function extractTags(str) {
    const matches = str.match(/\{[^}]+\}|\[g:[0-9a-fA-F]+\]/g) || [];
    return matches;
}

// Validate all JSON files in tools/translations/
let totalCustom = 0;
let totalErrors = 0;
const filterFile = process.argv[2] || '';

for (const file of fs.readdirSync(transDir)) {
    if (!file.endsWith('.json')) continue;
    if (filterFile && file !== filterFile) continue;

    const fullPath = path.join(transDir, file);
    let data;
    try {
        data = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    } catch (err) {
        console.error(`[ERROR] Invalid JSON in ${file}: ${err.message}`);
        totalErrors++;
        continue;
    }

    let fileCount = 0;
    let fileErrors = 0;
    let autoFixed = 0;

    for (const [id, rawVal] of Object.entries(data)) {
        if (typeof rawVal !== 'string' || rawVal.trim().length === 0) continue;
        const orig = entryById.get(id);
        if (!orig) {
            console.error(`[ERROR] ${file}: Unknown ID ${id}`);
            fileErrors++;
            continue;
        }

        let val = rawVal;
        if (orig.type === 'scx') {
            // Check guillemets «...»
            const enTrim = orig.enText.trim();
            const openCount = (val.match(/«/g) || []).length;
            const closeCount = (val.match(/»/g) || []).length;
            if (enTrim.startsWith('«') && !val.trim().startsWith('«') && openCount < closeCount) {
                val = '«' + val.trim().replace(/^["“„]/, '');
                autoFixed++;
            }
            if (enTrim.endsWith('»') && !val.trim().endsWith('»') && closeCount < openCount) {
                val = val.trim().replace(/["”]$/, '') + '»';
                autoFixed++;
            }

            // Check inline tags
            const origTags = extractTags(orig.enText);
            const newTags = extractTags(val);
            if (origTags.join('|') !== newTags.join('|')) {
                // Check if only tag count/order differs or if critical tags are missing
                const origRuby = (orig.enText.match(/\{ruby\}[0-9A-Za-z]+/g) || []).join(',');
                const newRuby = (val.match(/\{ruby\}[0-9A-Za-z]+/g) || []).join(',');
                if (origRuby !== newRuby || origTags.length !== newTags.length) {
                    console.error(`[TAG MISMATCH] ${file} -> ${id}:\n  EN tags : ${origTags.join(' ')}\n  UKR tags: ${newTags.join(' ')}\n  EN : ${JSON.stringify(orig.enText)}\n  UKR: ${JSON.stringify(val)}`);
                    fileErrors++;
                }
            }

            // Test encoding
            encodeSc3String({
                speaker: orig.ukrSpeaker,
                text: val,
                endTag: orig.endTag,
                fileName: orig.scxName,
            });
        }

        if (val !== rawVal) {
            data[id] = val;
        }
        fileCount++;
        totalCustom++;
    }

    if (autoFixed > 0) {
        fs.writeFileSync(fullPath, JSON.stringify(data, null, 2), 'utf8');
    }
    console.log(`[OK] ${file}: ${fileCount} strings validated (${autoFixed} auto-fixed quotes, ${fileErrors} errors)`);
    totalErrors += fileErrors;
}

if (totalErrors > 0) {
    console.error(`\nValidation failed with ${totalErrors} error(s).`);
    process.exit(1);
} else {
    console.log(`\nAll ${totalCustom} custom translations validated with 0 errors!`);
}
