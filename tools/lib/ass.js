const fs = require('fs');

// Official English lines for prologue01 and prologue02 (since the game's subs folder already has UKR for these two)
const PROLOGUE01_EN = [
    'Everything is merely a coincidence.',
    'However, even a coincidence is part of fate\'s design.',
    'I am not insane. I am of sound mind.',
    'What I am saying is the absolute truth, not some childish delusion.',
    '...No matter how trivial something may seem,',
    'it holds the potential to change the future.',
    'Have you heard of the Butterfly Effect?',
    'If not, look it up.',
    'Then you will understand just how careful you must be.',
    'Unfortunately, I didn\'t understand that.',
    'If only I had known how dangerous my actions were, I wouldn\'t have lost her.',
    'The future would have been completely different.',
    'But how could I have known?',
    'How could I have known that by pressing that button,',
    'I would change the fate of all mankind?',
    'Just think about it.',
    'The average person perceives only one percent of their surroundings.',
    'We are not as smart as we like to think.',
    'We live under the influence of a million different things happening around us every day.',
    'Even when something catches our eye, our brain forgets about it in an instant.',
    'I want to tell my past self:',
    'Don\'t do anything foolish!',
    'Don\'t do anything reckless!',
    'Don\'t pretend you didn\'t see it!',
    'Pay closer attention!',
    'The hand of conspiracy was always closer than you thought,',
    'it was just waiting for the right moment to strike!',
];

const PROLOGUE02_EN = [
    'The universe has a beginning, but no end.',
    '--Infinite',
    'Stars, too, have their own beginnings, but their own power results in their destruction.',
    '--Finite',
    'History shows that the wisest are often the blindest among men.',
    'The fish in the sea know nothing of the land.',
    'If they too held wisdom, they too would be destroyed.',
    'It is more absurd for humans to exceed the speed of light',
    'than for fish to start living on the land.',
    'This can also be called',
    'God\'s final warning to those who rebel against Him.',
    // Shadow / Copia duplicates in prologue02.bk2.ass
    'The universe has a beginning, but no end.',
    'Stars, too, have their own beginnings, but their own power results in their destruction.',
    'History shows that the wisest are often the blindest among men.',
    'The fish in the sea know nothing of the land.',
    'If they too held wisdom, they too would be destroyed.',
    'It is more absurd for humans to exceed the speed of light',
    'than for fish to start living on the land.',
    'This can also be called',
    'God\'s final warning to those who rebel against Him.',
];

/**
 * Parses an ASS timestamp "H:MM:SS.CC" into centiseconds.
 */
function parseAssTimeToCs(t) {
    const m = /^(\d+):(\d{2}):(\d{2})\.(\d{2})$/.exec(t.trim());
    if (!m) return 0;
    return (
        parseInt(m[1], 10) * 360000 +
        parseInt(m[2], 10) * 6000 +
        parseInt(m[3], 10) * 100 +
        parseInt(m[4], 10)
    );
}

/**
 * Strips ASS override tags {...} and BOM from a text field, converting \N to newline.
 */
function cleanAssText(raw) {
    return raw
        .replace(/\uFEFF/g, '')
        .replace(/\{[^}]*\}/g, '')
        .replace(/\\N/g, '\n')
        .trim();
}

/**
 * Splits an ASS Event line (Comment: or Dialogue:) into its 10 comma-separated fields.
 */
function parseAssEventLine(line) {
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) return null;
    const kind = line.slice(0, colonIdx).trim();
    if (kind !== 'Comment' && kind !== 'Dialogue') return null;

    const rest = line.slice(colonIdx + 1).trimStart();
    const parts = [];
    let pos = 0;
    for (let i = 0; i < 9; i++) {
        const comma = rest.indexOf(',', pos);
        if (comma === -1) return null;
        parts.push(rest.slice(pos, comma));
        pos = comma + 1;
    }
    const text = rest.slice(pos);
    return {
        kind,
        layer: parts[0],
        start: parts[1],
        end: parts[2],
        style: parts[3],
        name: parts[4],
        marginL: parts[5],
        marginR: parts[6],
        marginV: parts[7],
        effect: parts[8],
        text,
    };
}

/**
 * Formats a parsed ASS event back into a single line.
 */
function formatAssEventLine(ev) {
    return `${ev.kind}: ${ev.layer},${ev.start},${ev.end},${ev.style},${ev.name},${ev.marginL},${ev.marginR},${ev.marginV},${ev.effect},${ev.text}`;
}

/**
 * Extracts translatable subtitle entries from an ASS file.
 * Returns { fileName, mode: 'dialogue_ko' | 'karaoke_prologue02' | 'karaoke_song', entries: [...] }
 */
function extractAssSubtitles(assContent, fileName) {
    const lines = assContent.split(/\r?\n/);
    const entries = [];

    if (fileName === 'prologue01.bk2.ass' || fileName === 'imv041.bk2.ass') {
        const isPrologue01 = fileName === 'prologue01.bk2.ass';
        let dIdx = 0;
        for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
            const ev = parseAssEventLine(lines[lineIdx]);
            if (!ev || ev.kind !== 'Dialogue') continue;
            const plain = cleanAssText(ev.text);
            if (!plain) continue;

            // Extract leading position/style tags before first character (excluding \ko tags)
            const leadTags = [];
            const tagRegex = /\{[^}]*\}/g;
            let tm;
            const firstCharRemoved = ev.text.replace(/^(\{[^}]*\})+/, (m) => {
                while ((tm = tagRegex.exec(m)) !== null) {
                    const cleanedTag = tm[0].replace(/\\ko\d+/g, '');
                    if (cleanedTag !== '{}') leadTags.push(cleanedTag);
                }
                return '';
            });
            void firstCharRemoved;

            const enText = isPrologue01 ? (PROLOGUE01_EN[dIdx] || plain) : plain;
            const ukrText = isPrologue01 ? plain : '';

            entries.push({
                id: `${fileName}#${lineIdx}`,
                lineIdx,
                start: ev.start,
                end: ev.end,
                style: ev.style,
                context: isPrologue01 ? 'Монолог Окабе (Пролог 1)' : 'Дзвінок Сузухи (Розділ 4)',
                enText,
                ukrText,
                leadTag: leadTags.join(''),
                rawLine: lines[lineIdx],
            });
            dIdx++;
        }
        return { fileName, mode: 'dialogue_ko', entries };
    }

    if (fileName === 'prologue02.bk2.ass') {
        let kIdx = 0;
        for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
            const ev = parseAssEventLine(lines[lineIdx]);
            if (!ev || ev.kind !== 'Comment' || ev.effect !== 'karaoke') continue;
            const plain = cleanAssText(ev.text);
            if (!plain) continue;

            const isCopia = ev.style.includes('Copia');
            const enText = PROLOGUE02_EN[kIdx] || plain;
            const ukrText = plain;

            entries.push({
                id: `${fileName}#${lineIdx}`,
                lineIdx,
                start: ev.start,
                end: ev.end,
                style: ev.style,
                context: isCopia ? `${ev.style} (Дубль тіні)` : `${ev.style} (Основний титр)`,
                enText,
                ukrText,
                rawLine: lines[lineIdx],
            });
            kIdx++;
        }
        return { fileName, mode: 'karaoke_prologue02', entries };
    }

    // Song ASS files: op, op2, ar, imv042, ending_c/f/m/r/s
    // Collect Romaji & Kanji lines by timestamp for translator context
    const lyricContextByTime = new Map();
    for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
        const ev = parseAssEventLine(lines[lineIdx]);
        if (!ev || ev.kind !== 'Comment' || !ev.effect.startsWith('karaoke')) continue;
        if (/romaji|kanji/i.test(ev.style)) {
            const plain = cleanAssText(ev.text);
            if (!plain) continue;
            const key = `${ev.start}-${ev.end}`;
            const prev = lyricContextByTime.get(key) || [];
            if (!prev.includes(plain)) prev.push(plain);
            lyricContextByTime.set(key, prev);
        }
    }

    for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
        const ev = parseAssEventLine(lines[lineIdx]);
        if (!ev || ev.kind !== 'Comment' || !ev.effect.startsWith('karaoke')) continue;
        if (!/translation/i.test(ev.style)) continue;

        const plain = cleanAssText(ev.text);
        if (!plain) continue;

        const hasUkr = /[А-ЯҐЄІЇа-яґєії]/.test(plain);
        const key = `${ev.start}-${ev.end}`;
        const ctxLyrics = lyricContextByTime.get(key);
        const contextStr = ctxLyrics ? `${ev.style} | ${ctxLyrics.join(' / ')}` : ev.style;

        entries.push({
            id: `${fileName}#${lineIdx}`,
            lineIdx,
            start: ev.start,
            end: ev.end,
            style: ev.style,
            context: contextStr,
            enText: plain,
            ukrText: hasUkr ? plain : '',
            rawLine: lines[lineIdx],
        });
    }

    return { fileName, mode: 'karaoke_song', entries };
}

/**
 * Builds typewriter {\ko...} text from plain text and duration in centiseconds.
 */
function buildKoText(plainText, leadTag, durationCs) {
    const assText = plainText.replace(/\r?\n/g, '\\N');
    const chars = Array.from(assText);
    const totalChars = Math.max(1, chars.length);
    const avgKo = Math.max(2, Math.min(12, Math.floor((durationCs * 0.75) / totalChars)));

    let out = leadTag || '';
    for (let i = 0; i < chars.length; i++) {
        // Keep \N intact without splitting \ and N
        if (chars[i] === '\\' && chars[i + 1] === 'N') {
            out += '\\N';
            i++;
            continue;
        }
        out += `{\\ko${avgKo}}${chars[i]}`;
    }
    return out;
}

/**
 * Builds Aegisub {\k...} karaoke comment text.
 */
function buildKaraokeCommentText(plainText, durationCs) {
    const assText = plainText.replace(/\r?\n/g, ' ');
    const chars = Array.from(assText);
    const totalChars = Math.max(1, chars.length);
    const avgK = Math.max(1, Math.floor(durationCs / totalChars));
    return chars.map((ch) => `{\\k${avgK}}${ch}`).join('');
}

/**
 * Compiles edited subtitle rows back into an .ass file string.
 * If no lines were edited/translated compared to the baseline, returns the exact original assContent.
 * @param {string} assContent Original .ass file content
 * @param {string} fileName .ass file name
 * @param {Map<number, { enText: string, ukrText: string, leadTag?: string }>} editsByLineIdx
 */
function compileAssSubtitles(assContent, fileName, editsByLineIdx) {
    const lineBreak = assContent.includes('\r\n') ? '\r\n' : '\n';
    const lines = assContent.split(/\r?\n/);

    let anyModified = false;
    let hasCyrillic = false;

    for (const [lineIdx, edit] of editsByLineIdx.entries()) {
        const targetText = (edit.ukrText && edit.ukrText.trim().length > 0) ? edit.ukrText.trim() : edit.enText;
        if (/[А-ЯҐЄІЇа-яґєії]/.test(targetText)) {
            hasCyrillic = true;
        }
        const ev = parseAssEventLine(lines[lineIdx] || '');
        if (!ev) continue;
        const currentPlain = cleanAssText(ev.text);
        if (targetText !== currentPlain) {
            anyModified = true;
        }
    }

    if (!anyModified) {
        return assContent;
    }

    // Ensure Cyrillic-compatible font (Roboto) on styles if Cyrillic is introduced
    if (hasCyrillic) {
        for (let i = 0; i < lines.length; i++) {
            if (lines[i].startsWith('Style:')) {
                if (fileName === 'imv041.bk2.ass' && lines[i].includes(',Aller,')) {
                    lines[i] = lines[i].replace(',Aller,', ',Roboto,');
                } else if (/Style:\s*translation/i.test(lines[i])) {
                    lines[i] = lines[i].replace(/^(Style:\s*[^,]+,)[^,]+,/, '$1Roboto,');
                }
            }
        }
    }

    if (fileName === 'prologue01.bk2.ass' || fileName === 'imv041.bk2.ass') {
        for (const [lineIdx, edit] of editsByLineIdx.entries()) {
            const ev = parseAssEventLine(lines[lineIdx]);
            if (!ev) continue;
            const currentPlain = cleanAssText(ev.text);
            const targetText = (edit.ukrText && edit.ukrText.trim().length > 0) ? edit.ukrText.trim() : edit.enText;
            if (targetText === currentPlain) continue;

            const durCs = Math.max(20, parseAssTimeToCs(ev.end) - parseAssTimeToCs(ev.start));
            ev.text = buildKoText(targetText, edit.leadTag || '', durCs);
            lines[lineIdx] = formatAssEventLine(ev);
        }
        return lines.join(lineBreak);
    }

    // For karaoke_prologue02 and karaoke_song:
    // 1. Update the Comment: ...,karaoke,... lines
    // 2. Replace the generated per-character fx Dialogue lines for the translated styles with clean Dialogue lines
    const newTranslationDialogues = [];
    for (const [lineIdx, edit] of editsByLineIdx.entries()) {
        const ev = parseAssEventLine(lines[lineIdx]);
        if (!ev) continue;
        const targetText = (edit.ukrText && edit.ukrText.trim().length > 0) ? edit.ukrText.trim() : edit.enText;
        const durCs = Math.max(20, parseAssTimeToCs(ev.end) - parseAssTimeToCs(ev.start));
        ev.text = buildKaraokeCommentText(targetText, durCs);
        lines[lineIdx] = formatAssEventLine(ev);

        // Skip duplicate shadow/outline styles (Copia / linetta) in op and ar when generating clean Dialogue lines
        if ((fileName === 'op.bk2.ass' || fileName === 'ar.bk2.ass') && /copia|linetta/i.test(ev.style)) {
            continue;
        }
        if (fileName === 'prologue02.bk2.ass' && /copia/i.test(ev.style)) {
            continue;
        }

        const cleanAssLine = targetText.replace(/\r?\n/g, '\\N');
        let overrideTags = '{\\fad(200,200)\\blur3}';
        if (fileName === 'op.bk2.ass') {
            overrideTags = '{\\fad(200,200)\\c&HA6CBF2&\\3c&H085DB3&\\blur3\\shad0\\pos(55,655)}';
        } else if (fileName === 'op2.bk2.ass') {
            overrideTags = '{\\fad(200,200)\\c&HE2E2E2&\\3c&H545454&\\blur3\\shad0\\pos(55,655)}';
        } else if (fileName === 'ar.bk2.ass') {
            overrideTags = '{\\fad(200,200)\\c&H98DEFF&\\3c&H1B4AA8&\\blur2\\shad0\\pos(55,679)}';
        } else if (fileName.startsWith('ending_')) {
            overrideTags = '{\\fad(250,250)\\fscy85\\shad0\\blur3\\3c&H14196C&\\c&HD6E0F4&\\pos(50,670)}';
        } else if (fileName === 'imv042.bk2.ass') {
            overrideTags = '{\\fad(250,250)\\blur3\\pos(960,1015)}';
        }

        newTranslationDialogues.push(
            `Dialogue: 0,${ev.start},${ev.end},${ev.style},${ev.name},${ev.marginL},${ev.marginR},${ev.marginV},fx,${overrideTags}${cleanAssLine}`
        );
    }

    // Filter out old per-character fx Dialogue lines for the replaced styles
    const filteredLines = lines.filter((line) => {
        const ev = parseAssEventLine(line);
        if (!ev || ev.kind !== 'Dialogue' || ev.effect !== 'fx') return true;
        if (fileName === 'prologue02.bk2.ass') {
            return false; // Replace all old per-char fx lines in prologue02 when edited
        }
        return !/translation/i.test(ev.style);
    });

    filteredLines.push(...newTranslationDialogues);
    return filteredLines.join(lineBreak);
}

module.exports = {
    extractAssSubtitles,
    compileAssSubtitles,
};
