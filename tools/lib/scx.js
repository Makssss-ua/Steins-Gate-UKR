const PHONE_ASCII_FILES = new Set([
    '_ATCH.SCX',
    '_MAIL.SCX',
    'CLRFLG.SCX',
    'MACROSYS2.SCX',
]);

const UKR_UPPER = 'АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯ';
const UKR_LOWER = 'абвгґдеєжзиіїйклмнопрстуфхцчшщьюя';

// Build decode map (glyphId -> character)
const GLYPH_TO_CHAR = new Map();
GLYPH_TO_CHAR.set(0x000, '　');
GLYPH_TO_CHAR.set(0x03f, ' ');

for (let i = 0; i < 10; i++) {
    const ch = String.fromCharCode(48 + i);
    GLYPH_TO_CHAR.set(0x001 + i, ch);
    GLYPH_TO_CHAR.set(0x080 + i, ch);
}
for (let i = 0; i < 26; i++) {
    const u = String.fromCharCode(65 + i);
    const l = String.fromCharCode(97 + i);
    GLYPH_TO_CHAR.set(0x00b + i, u);
    GLYPH_TO_CHAR.set(0x08a + i, u);
    GLYPH_TO_CHAR.set(0x025 + i, l);
    GLYPH_TO_CHAR.set(0x0a4 + i, l);
}
for (let i = 0; i < 33; i++) {
    GLYPH_TO_CHAR.set(0x118 + i, UKR_UPPER[i]);
    GLYPH_TO_CHAR.set(0x139 + i, UKR_LOWER[i]);
}

const PUNCT_DECODE = {
    0x040: '/',
    0x041: ':',
    0x042: '-',
    0x043: ';',
    0x044: '!',
    0x045: '?',
    0x046: "'",
    0x047: '.',
    0x048: '@',
    0x049: '#',
    0x04a: '%',
    0x04b: '~',
    0x04c: '*',
    0x04d: '&',
    0x04e: '`',
    0x04f: '(',
    0x050: ')',
    0x051: '°',
    0x052: '^',
    0x053: '>',
    0x054: '+',
    0x055: '<',
    0x056: '/',
    0x057: '•',
    0x058: '=',
    0x059: '"',
    0x05a: '$',
    0x05b: '´',
    0x05c: ',',
    0x05d: '[',
    0x05e: '\\',
    0x05f: ']',
    0x060: '_',
    0x061: '{',
    0x062: '|',
    0x063: '}',
    // Proportional punctuation in CoZ / Steam script.mpk
    0x0c0: ',',
    0x0c1: '.',
    0x0c2: ':',
    0x0c3: ';',
    0x0c4: '?',
    0x0c5: '!',
    0x0c7: '°',
    0x0c8: "'",
    0x0c9: "'",
    0x0ca: '«',
    0x0cb: '»',
    0x0cc: '(',
    0x0cd: ')',
    0x0d0: '[',
    0x0d1: ']',
    0x0d2: '{',
    0x0d3: '}',
    0x0d6: '《',
    0x0d7: '》',
    0x0d8: '「',
    0x0d9: '」',
    0x0da: '『',
    0x0db: '』',
    0x0dc: '【',
    0x0dd: '】',
    0x0de: '<',
    0x0df: '>',
    0x0e3: '…',
    0x0e4: '~',
    0x0e6: '♪',
    0x0e7: '—',
    // Special symbols
    0x10b: 'ⁿ',
    0x10d: '²',
    0x112: '%',
    0x113: '─',
    0x114: '—',
    0x115: '_',
    0x116: '/',
    0x18a: '\\',
    0x18b: '+',
    0x18c: '-',
    0x18d: '±',
    0x18e: '×',
    0x18f: '÷',
    0x190: '=',
    0x191: '≠',
    0x192: '<',
    0x193: '>',
    0x19a: '℃',
    0x19c: '$',
    0x19f: '%',
    0x1a0: '#',
    0x1a1: '&',
    0x1a2: '*',
    0x1a3: '@',
    0x1a4: '§',
    0x1a5: '☆',
    0x1a6: '★',
    0x1aa: '◇',
    0x1ab: '◆',
    0x1ad: '■',
    0x1b2: '※',
    0x1b4: '→',
    0x1b5: '←',
    0x1b6: '↑',
    0x1b7: '↓',
    0x1d9: '♪',
    0xb29: 'é',
    0xb2b: 'à',
    0xb2c: 'ö',
    0xb4e: '^',
};

for (const [k, v] of Object.entries(PUNCT_DECODE)) {
    GLYPH_TO_CHAR.set(Number(k), v);
}

// Build encode maps for Ukrainian / localized strings
const CHAR_TO_GLYPH_DIALOGUE = new Map();
const CHAR_TO_GLYPH_PHONE = new Map();

for (let i = 0; i < 33; i++) {
    CHAR_TO_GLYPH_DIALOGUE.set(UKR_UPPER[i], 0x118 + i);
    CHAR_TO_GLYPH_DIALOGUE.set(UKR_LOWER[i], 0x139 + i);
    CHAR_TO_GLYPH_PHONE.set(UKR_UPPER[i], 0x118 + i);
    CHAR_TO_GLYPH_PHONE.set(UKR_LOWER[i], 0x139 + i);
}

for (let i = 0; i < 10; i++) {
    const ch = String.fromCharCode(48 + i);
    CHAR_TO_GLYPH_PHONE.set(ch, 0x001 + i);
    CHAR_TO_GLYPH_DIALOGUE.set(ch, 0x080 + i);
}
for (let i = 0; i < 26; i++) {
    const u = String.fromCharCode(65 + i);
    const l = String.fromCharCode(97 + i);
    CHAR_TO_GLYPH_PHONE.set(u, 0x00b + i);
    CHAR_TO_GLYPH_PHONE.set(l, 0x025 + i);
    CHAR_TO_GLYPH_DIALOGUE.set(u, 0x08a + i);
    CHAR_TO_GLYPH_DIALOGUE.set(l, 0x0a4 + i);
}

const COMMON_CHAR_TO_GLYPH = {
    ' ': 0x03f,
    '\u00A0': 0x03f,
    '　': 0x000,
    '/': 0x040,
    ':': 0x041,
    '-': 0x042,
    '–': 0x042,
    '‐': 0x042,
    ';': 0x043,
    '!': 0x044,
    '?': 0x045,
    "'": 0x046,
    '’': 0x046,
    'ʼ': 0x046,
    '`': 0x046,
    '.': 0x047,
    '@': 0x048,
    '#': 0x049,
    '%': 0x04a,
    '*': 0x04c,
    '゜': 0x051,
    '(': 0x04f,
    ')': 0x050,
    '´': 0x05b,
    '+': 0x18b,
    '>': 0x0df,
    '<': 0x0de,
    '=': 0x190,
    '"': 0x059,
    ',': 0x05c,
    '[': 0x05d,
    '\\': 0x18a,
    ']': 0x05f,
    '_': 0x060,
    '{': 0x061,
    '|': 0x062,
    '}': 0x063,
    '«': 0x0ca,
    '“': 0x0ca,
    '„': 0x0ca,
    '»': 0x0cb,
    '”': 0x0cb,
    '《': 0x0d6,
    '》': 0x0d7,
    '「': 0x0d8,
    '」': 0x0d9,
    '『': 0x0da,
    '』': 0x0db,
    '【': 0x0dc,
    '】': 0x0dd,
    'ⁿ': 0x10b,
    '²': 0x10d,
    '─': 0x113,
    '—': 0x114,
    '―': 0x114,
    '±': 0x18d,
    '×': 0x18e,
    '÷': 0x18f,
    '≠': 0x191,
    '℃': 0x19a,
    '$': 0x19c,
    '&': 0x1a1,
    '§': 0x1a4,
    '☆': 0x1a5,
    '★': 0x1a6,
    '◇': 0x1aa,
    '◆': 0x1ab,
    '■': 0x1ad,
    '※': 0x1b2,
    '→': 0x1b4,
    '←': 0x1b5,
    '↑': 0x1b6,
    '↓': 0x1b7,
    '♪': 0x1d9,
    'é': 0xb29,
    'à': 0xb2b,
    'ö': 0xb2c,
    '^': 0x052,
    '~': 0x0e4,
    '～': 0x0e4,
    '№': 0x049,
    '°': 0x051,
    '‘': 0x046,
    '‛': 0x046,
    '−': 0x042,
    '\u2011': 0x042,
};

for (const [ch, g] of Object.entries(COMMON_CHAR_TO_GLYPH)) {
    CHAR_TO_GLYPH_DIALOGUE.set(ch, g);
    CHAR_TO_GLYPH_PHONE.set(ch, g);
}

// Fixed phone ASCII font uses narrow glyph slots (0x040..0x063), while proportional dialogue font uses wide/proportional slots
CHAR_TO_GLYPH_PHONE.set('+', 0x054);
CHAR_TO_GLYPH_PHONE.set('>', 0x053);
CHAR_TO_GLYPH_PHONE.set('<', 0x055);
CHAR_TO_GLYPH_PHONE.set('=', 0x058);
CHAR_TO_GLYPH_PHONE.set('"', 0x059);
CHAR_TO_GLYPH_PHONE.set('\\', 0x05e);
CHAR_TO_GLYPH_PHONE.set('~', 0x04b);
CHAR_TO_GLYPH_PHONE.set('～', 0x04b);

/**
 * Advances past an SC3 expression starting at pos, returning the index after the terminating 0x00 byte.
 */
function skipSc3Expression(buf, pos) {
    let i = pos;
    while (i < buf.length) {
        const b = buf[i];
        if (b === 0x00) {
            i++;
            break;
        }
        if ((b & 0x80) !== 0) {
            const t = b & 0x60;
            i += t === 0x00 ? 1 : t === 0x20 ? 2 : t === 0x40 ? 3 : 5;
        } else {
            i += 1;
        }
    }
    return i;
}

function decodeGlyphSpan(bytes) {
    let out = '';
    for (let i = 0; i < bytes.length; i += 2) {
        const g = ((bytes[i] & 0x7f) << 8) | bytes[i + 1];
        if (GLYPH_TO_CHAR.has(g)) {
            const ch = GLYPH_TO_CHAR.get(g);
            // Escape literal '[' or '{' if they could collide with our tag syntax
            if (ch === '[') out += '[g:05d]';
            else if (ch === '{') out += '[g:061]';
            else out += ch;
        } else {
            out += `[g:${g.toString(16)}]`;
        }
    }
    return out;
}

/**
 * Decodes a single SC3 string starting at `start` in `buf`.
 */
function decodeSc3String(buf, start) {
    let i = start;
    // First pass: find the exact end (including 0xFF terminator)
    while (i < buf.length && buf[i] !== 0xff) {
        const b = buf[i];
        if (b >= 0x80) {
            i += 2;
        } else if (b === 0x04 || b === 0x15) {
            i = skipSc3Expression(buf, i + 1);
        } else if (b === 0x0c || b === 0x11 || b === 0x12 || b === 0x13) {
            i += 3;
        } else {
            i += 1;
        }
    }
    const endExcl = i; // index of 0xFF
    const endIncl = i < buf.length ? i + 1 : i;
    const rawHex = buf.subarray(start, endIncl).toString('hex');

    // Checkspeaker at start: 0x01 ... 0x02
    let speaker = '';
    let bodyStart = start;
    let hasUkr = false;
    let hasEng = false;

    if (bodyStart < endExcl && buf[bodyStart] === 0x01) {
        let p = bodyStart + 1;
        while (p < endExcl && buf[p] !== 0x02) {
            const b = buf[p];
            if (b >= 0x80) {
                const g = ((b & 0x7f) << 8) | buf[p + 1];
                if (g >= 0x118 && g <= 0x159) hasUkr = true;
                if ((g >= 0x00b && g <= 0x03e) || (g >= 0x08a && g <= 0x0bd)) hasEng = true;
                speaker += GLYPH_TO_CHAR.get(g) || `[g:${g.toString(16)}]`;
                p += 2;
            } else {
                speaker += `{tag:${b.toString(16).padStart(2, '0')}}`;
                p += 1;
            }
        }
        if (p < endExcl && buf[p] === 0x02) {
            bodyStart = p + 1;
        }
    }

    // Tokenize body to see if last token before 0xFF is 0x03 or 0x08
    const tokens = [];
    let p = bodyStart;
    while (p < endExcl) {
        const b = buf[p];
        if (b >= 0x80) {
            const g = ((b & 0x7f) << 8) | buf[p + 1];
            if (g >= 0x118 && g <= 0x159) hasUkr = true;
            if ((g >= 0x00b && g <= 0x03e) || (g >= 0x08a && g <= 0x0bd)) hasEng = true;
            tokens.push({ type: 'glyph', g, raw: buf.subarray(p, p + 2) });
            p += 2;
        } else if (b === 0x04 || b === 0x15) {
            const nextP = skipSc3Expression(buf, p + 1);
            const exprHex = buf.subarray(p + 1, nextP).toString('hex');
            tokens.push({ type: b === 0x04 ? 'color' : 'eval', hex: exprHex });
            p = nextP;
        } else if (b === 0x0c || b === 0x11 || b === 0x12 || b === 0x13) {
            const argHex = buf.subarray(p + 1, p + 3).toString('hex');
            const nameMap = { 0x0c: 'size', 0x11: 'margin-top', 0x12: 'margin-left', 0x13: 'hardcoded' };
            tokens.push({ type: 'arg16', name: nameMap[b], code: b, hex: argHex });
            p += 3;
        } else {
            tokens.push({ type: 'ctrl', code: b });
            p += 1;
        }
    }

    let endTag = '';
    if (tokens.length > 0 && tokens[tokens.length - 1].type === 'ctrl') {
        const lastCode = tokens[tokens.length - 1].code;
        if (lastCode === 0x03 || lastCode === 0x08) {
            endTag = lastCode.toString(16).padStart(2, '0');
            tokens.pop();
        }
    }

    let text = '';
    for (const t of tokens) {
        if (t.type === 'glyph') {
            const g = t.g;
            if (GLYPH_TO_CHAR.has(g)) {
                const ch = GLYPH_TO_CHAR.get(g);
                // Escape '[' or '{' only if it could be parsed as a tag
                text += ch;
            } else {
                text += `[g:${g.toString(16)}]`;
            }
        } else if (t.type === 'color') {
            text += `{color:${t.hex}}`;
        } else if (t.type === 'eval') {
            text += `{eval:${t.hex}}`;
        } else if (t.type === 'arg16') {
            text += `{${t.name}:${t.hex}}`;
        } else if (t.type === 'ctrl') {
            switch (t.code) {
                case 0x00:
                    text += '\n';
                    break;
                case 0x03:
                    text += '{wait}';
                    break;
                case 0x08:
                    text += '{p-reset}';
                    break;
                case 0x09:
                    text += '{link}';
                    break;
                case 0x0a:
                    text += '{ruby}';
                    break;
                case 0x0b:
                    text += '{/link}';
                    break;
                case 0x0f:
                    text += '{center}';
                    break;
                default:
                    text += `{tag:${t.code.toString(16).padStart(2, '0')}}`;
                    break;
            }
        }
    }

    return { speaker, text, endTag, hasUkr, hasEng, rawHex };
}

/**
 * Encodes plain text + inline tags into SC3 bytes (without speaker prefix or 0xFF suffix).
 */
function encodeTextBody(text, isPhoneAscii) {
    const charMap = isPhoneAscii ? CHAR_TO_GLYPH_PHONE : CHAR_TO_GLYPH_DIALOGUE;
    const chunks = [];
    // Normalize CRLF -> LF
    const norm = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

    let i = 0;
    while (i < norm.length) {
        // Check for [g:HEX]
        if (norm[i] === '[' && norm.slice(i, i + 3) === '[g:') {
            const closeIdx = norm.indexOf(']', i + 3);
            if (closeIdx !== -1) {
                const hexStr = norm.slice(i + 3, closeIdx);
                if (/^[0-9a-fA-F]{1,4}$/.test(hexStr)) {
                    const g = parseInt(hexStr, 16);
                    chunks.push(Buffer.from([0x80 | ((g >> 8) & 0x7f), g & 0xff]));
                    i = closeIdx + 1;
                    continue;
                }
            }
        }

        // Check for {tag...}
        if (norm[i] === '{') {
            const closeIdx = norm.indexOf('}', i + 1);
            if (closeIdx !== -1) {
                const tagContent = norm.slice(i + 1, closeIdx);
                if (tagContent === 'wait') {
                    chunks.push(Buffer.from([0x03]));
                    i = closeIdx + 1;
                    continue;
                } else if (tagContent === 'p-reset') {
                    chunks.push(Buffer.from([0x08]));
                    i = closeIdx + 1;
                    continue;
                } else if (tagContent === 'link') {
                    chunks.push(Buffer.from([0x09]));
                    i = closeIdx + 1;
                    continue;
                } else if (tagContent === 'ruby') {
                    chunks.push(Buffer.from([0x0a]));
                    i = closeIdx + 1;
                    continue;
                } else if (tagContent === '/link') {
                    chunks.push(Buffer.from([0x0b]));
                    i = closeIdx + 1;
                    continue;
                } else if (tagContent === 'center') {
                    chunks.push(Buffer.from([0x0f]));
                    i = closeIdx + 1;
                    continue;
                } else if (tagContent.startsWith('color:')) {
                    const hex = tagContent.slice(6);
                    chunks.push(Buffer.from([0x04]));
                    chunks.push(Buffer.from(hex, 'hex'));
                    i = closeIdx + 1;
                    continue;
                } else if (tagContent.startsWith('eval:')) {
                    const hex = tagContent.slice(5);
                    chunks.push(Buffer.from([0x15]));
                    chunks.push(Buffer.from(hex, 'hex'));
                    i = closeIdx + 1;
                    continue;
                } else if (tagContent.startsWith('size:')) {
                    const hex = tagContent.slice(5);
                    chunks.push(Buffer.from([0x0c]));
                    chunks.push(Buffer.from(hex, 'hex'));
                    i = closeIdx + 1;
                    continue;
                } else if (tagContent.startsWith('margin-top:')) {
                    const hex = tagContent.slice(11);
                    chunks.push(Buffer.from([0x11]));
                    chunks.push(Buffer.from(hex, 'hex'));
                    i = closeIdx + 1;
                    continue;
                } else if (tagContent.startsWith('margin-left:')) {
                    const hex = tagContent.slice(12);
                    chunks.push(Buffer.from([0x12]));
                    chunks.push(Buffer.from(hex, 'hex'));
                    i = closeIdx + 1;
                    continue;
                } else if (tagContent.startsWith('hardcoded:')) {
                    const hex = tagContent.slice(10);
                    chunks.push(Buffer.from([0x13]));
                    chunks.push(Buffer.from(hex, 'hex'));
                    i = closeIdx + 1;
                    continue;
                } else if (tagContent.startsWith('tag:')) {
                    const hex = tagContent.slice(4);
                    chunks.push(Buffer.from(hex, 'hex'));
                    i = closeIdx + 1;
                    continue;
                }
            }
        }

        const ch = norm[i];
        if (ch === '\n') {
            chunks.push(Buffer.from([0x00]));
            i++;
            continue;
        }
        if (ch === '…') {
            // Expand single-char ellipsis to 3 periods
            chunks.push(Buffer.from([0x80, 0x47, 0x80, 0x47, 0x80, 0x47]));
            i++;
            continue;
        }

        const g = charMap.get(ch);
        if (g !== undefined) {
            chunks.push(Buffer.from([0x80 | ((g >> 8) & 0x7f), g & 0xff]));
        } else {
            // Fallback to space if unknown character
            console.warn(`Warning: unmapped character '${ch}' (U+${ch.charCodeAt(0).toString(16).toUpperCase()}), replacing with '?'`);
            chunks.push(Buffer.from([0x80, 0x45]));
        }
        i++;
    }

    return Buffer.concat(chunks);
}

/**
 * Encodes a complete SC3 string (speaker + body + endTag + 0xFF) into a Buffer.
 */
function encodeSc3String({ speaker, text, endTag, fileName }) {
    const isPhoneAscii = PHONE_ASCII_FILES.has(fileName);
    const parts = [];
    if (speaker && speaker.length > 0) {
        parts.push(Buffer.from([0x01]));
        parts.push(encodeTextBody(speaker, isPhoneAscii));
        parts.push(Buffer.from([0x02]));
    }
    if (text && text.length > 0) {
        parts.push(encodeTextBody(text, isPhoneAscii));
    }
    if (endTag === '03') {
        parts.push(Buffer.from([0x03]));
    } else if (endTag === '08') {
        parts.push(Buffer.from([0x08]));
    }
    parts.push(Buffer.from([0xff]));
    return Buffer.concat(parts);
}

/**
 * Decompiles an entire .SCX buffer into its header/prefix template and array of decoded strings.
 */
function decompileScx(buf, fileName) {
    const magic = buf.toString('ascii', 0, 4);
    if (magic !== 'SC3\x00') {
        throw new Error(`Invalid SCX magic in ${fileName}: ${magic}`);
    }
    const strTableOffset = buf.readUInt32LE(4);
    const endOffset = buf.readUInt32LE(8);
    const numStrings = (endOffset - strTableOffset) / 4;

    const strings = [];
    for (let i = 0; i < numStrings; i++) {
        const sOff = buf.readUInt32LE(strTableOffset + i * 4);
        const decoded = decodeSc3String(buf, sOff);
        strings.push({ index: i, offset: sOff, ...decoded });
    }

    return {
        fileName,
        strTableOffset,
        endOffset,
        numStrings,
        strings,
    };
}

/**
 * Compiles an array of SC3 string buffers back into a complete .SCX binary using the original .SCX template buffer.
 * @param {Buffer} templateBuf Original .SCX file buffer (for bytecode and return address table)
 * @param {Array<Buffer>} encodedStrings Array of `numStrings` encoded SC3 string buffers (each ending with 0xFF)
 */
function compileScx(templateBuf, encodedStrings) {
    const strTableOffset = templateBuf.readUInt32LE(4);
    const endOffset = templateBuf.readUInt32LE(8);
    const numStrings = (endOffset - strTableOffset) / 4;

    if (encodedStrings.length !== numStrings) {
        throw new Error(`String count mismatch: expected ${numStrings}, got ${encodedStrings.length}`);
    }
    if (numStrings === 0) {
        return Buffer.from(templateBuf);
    }

    const firstStrOffset = templateBuf.readUInt32LE(strTableOffset);
    // Keep everything from 0 to firstStrOffset, then update the string offset table (strTableOffset..endOffset)
    const headerAndCode = Buffer.from(templateBuf.subarray(0, firstStrOffset));

    let curOffset = firstStrOffset;
    for (let i = 0; i < numStrings; i++) {
        headerAndCode.writeUInt32LE(curOffset, strTableOffset + i * 4);
        curOffset += encodedStrings[i].length;
    }

    return Buffer.concat([headerAndCode, ...encodedStrings]);
}

module.exports = {
    PHONE_ASCII_FILES,
    decodeSc3String,
    encodeSc3String,
    decompileScx,
    compileScx,
};
