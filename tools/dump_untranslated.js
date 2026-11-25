const fs = require('fs');
const path = require('path');

const meta = JSON.parse(fs.readFileSync(path.join(__dirname, 'cache', 'baseline_meta.json'), 'utf8'));
const filter = process.argv[2] || '';
const startIdx = process.argv[3] ? parseInt(process.argv[3], 10) : 0;
const endIdx = process.argv[4] ? parseInt(process.argv[4], 10) : Infinity;

// Also load already translated strings in tools/translations/*.json so dump_untranslated skips them
const transDir = path.join(__dirname, 'translations');
const doneIds = new Set();
if (fs.existsSync(transDir)) {
    for (const f of fs.readdirSync(transDir)) {
        if (!f.endsWith('.json')) continue;
        try {
            const d = JSON.parse(fs.readFileSync(path.join(transDir, f), 'utf8'));
            for (const [k, v] of Object.entries(d)) {
                if (typeof v === 'string' && v.trim().length > 0) doneIds.add(k);
            }
        } catch (_) {}
    }
}

for (const [scxName, info] of Object.entries(meta.scxFiles)) {
    const baseName = scxName.replace(/\.SCX$/i, '');
    if (filter && scxName !== filter && baseName !== filter && !scxName.startsWith(filter)) continue;

    const un = [];
    for (let i = 0; i < info.strings.length; i++) {
        if (i < startIdx || i > endIdx) continue;
        const s = info.strings[i];
        const id = `${baseName}#${String(i).padStart(4, '0')}`;
        if (!s.isTech && (!s.ukrText || !s.ukrText.trim()) && !doneIds.has(id)) {
            un.push({ id, spk: s.enSpeaker, en: s.enText });
        }
    }
    if (un.length === 0) continue;
    console.log(`=== ${scxName} (${un.length} untranslated in range) ===`);
    for (const u of un) {
        const spkPart = u.spk ? `[${u.spk}] ` : '';
        console.log(`${u.id} | ${spkPart}${JSON.stringify(u.en)}`);
    }
}
