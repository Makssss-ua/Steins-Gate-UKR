/**
 * Generates Ukrainian + Latin + Digits + Punctuation font atlases for STEINS;GATE (Steam / Committee of Zero)
 * using a TrueType font (default: Rubik-Regular.ttf) on top of the clean CoZ English base atlases.
 *
 * Outputs:
 *   - resources/fonts/FONT.PNG          (3072x2208, 64x46 grid of 48x48 cells)
 *   - resources/fonts/font-outline_A.png (3648x2624, 64x46 grid of 57x57 cells)
 *   - resources/fonts/widths.bin        (2895 bytes, advance width in 720p logical px = round(adv48 / 1.5))
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const COZ_DIR = path.join(ROOT_DIR, 'resources', 'coz_original');
const FONTS_DIR = path.join(ROOT_DIR, 'resources', 'fonts');
const SCRATCH_DIR = path.join(ROOT_DIR, 'tools', 'cache', '_font_tmp');

const DEFAULT_TTF = path.join(FONTS_DIR, 'Rubik', 'static', 'Rubik-Regular.ttf');
const FONT_TTF = process.argv[2] ? path.resolve(process.argv[2]) : DEFAULT_TTF;
const POINT_SIZE = Number(process.argv[3] || 36); // 36px in 48px cell -> ~25.5px cap-height, fits Й/Ї & д/щ cleanly

const COLS = 64;
const ROWS = 46;
const CELL = 48;
const OCELL = 57;
const FW = COLS * CELL;     // 3072
const FH = ROWS * CELL;     // 2208
const OW = COLS * OCELL;    // 3648
const OH = 2624;            // 46 * 57 = 2622, padded to 2624 (exact CoZ size!)
const BASELINE_Y = 36;      // Exact CoZ baseline in 48px cell

const UKR_UPPER = 'АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯ';
const UKR_LOWER = 'абвгґдеєжзиіїйклмнопрстуфхцчшщьюя';

function buildGlyphList() {
    const list = [];
    // Ukrainian Cyrillic (0x118..0x159)
    for (let i = 0; i < UKR_UPPER.length; i++) {
        list.push({ g: 0x118 + i, ch: UKR_UPPER[i], group: 'ukr_upper' });
        list.push({ g: 0x139 + i, ch: UKR_LOWER[i], group: 'ukr_lower' });
    }
    // Digits & Latin — Phone (0x001..0x03e) and Dialogue (0x080..0x0bd)
    for (let i = 0; i < 10; i++) {
        const ch = String.fromCharCode(48 + i);
        list.push({ g: 0x001 + i, ch, group: 'digit' });
        list.push({ g: 0x080 + i, ch, group: 'digit' });
    }
    for (let i = 0; i < 26; i++) {
        const u = String.fromCharCode(65 + i);
        const l = String.fromCharCode(97 + i);
        list.push({ g: 0x00b + i, ch: u, group: 'lat_upper' });
        list.push({ g: 0x08a + i, ch: u, group: 'lat_upper' });
        list.push({ g: 0x025 + i, ch: l, group: 'lat_lower' });
        list.push({ g: 0x0a4 + i, ch: l, group: 'lat_lower' });
    }
    // Standard punctuation (ASCII row 0x040..0x063 + proportional quotes/punct)
    const punct = [
        [0x040, '/'], [0x041, ':'], [0x042, '-'], [0x043, ';'],
        [0x044, '!'], [0x045, '?'], [0x046, "'"], [0x047, '.'],
        [0x048, '@'], [0x049, '#'], [0x04a, '%'], [0x04b, '~'],
        [0x04c, '*'], [0x04d, '&'], [0x04e, '`'], [0x04f, '('],
        [0x050, ')'], [0x051, '°'], [0x052, '^'], [0x053, '>'],
        [0x054, '+'], [0x055, '<'], [0x058, '='], [0x059, '"'],
        [0x05a, '$'], [0x05b, '´'], [0x05c, ','], [0x05d, '['],
        [0x05e, '\\'], [0x05f, ']'], [0x060, '_'], [0x061, '{'],
        [0x062, '|'], [0x063, '}'],
        // Proportional punctuation
        [0x0c0, ','], [0x0c1, '.'], [0x0c2, ':'], [0x0c3, ';'],
        [0x0c4, '?'], [0x0c5, '!'], [0x0c8, '‘'], [0x0c9, '’'],
        [0x0ca, '“'], [0x0cb, '”'], [0x0cc, '('], [0x0cd, ')'],
        [0x0e3, '…'], [0x0e4, '~'], [0x0e7, '—'], [0x114, '—'],
        // Accented Latin
        [0xb29, 'é'], [0xb2b, 'à'], [0xb2c, 'ö'],
    ];
    for (const [g, ch] of punct) {
        list.push({ g, ch, group: 'punct' });
    }
    return list;
}

// Render all unique characters in one single ImageMagick batch strip (super fast: ~0.4s for all 180 glyphs!)
function renderGlyphStrip(uniqueChars, ttfPath, pt) {
    // Render each character into a 64x64 cell in a horizontal strip so baseline & tall/wide glyphs never clip!
    const SC = 64;
    const stripW = uniqueChars.length * SC;
    const stripH = SC;
    const baseY = 44; // baseline inside 64x64 temporary render cell (maps to BASELINE_Y=36 in 48x48 cell -> shift y by -8)

    // Write ImageMagick MVG draw commands to a UTF-8 file so special chars (", ', \, %, @, etc.) are 100% safe!
    const mvgLines = [
        'push graphic-context',
        `font "${ttfPath.replace(/\\/g, '/')}"`,
        `font-size ${pt}`,
        'fill white',
        'stroke none',
    ];
    for (let i = 0; i < uniqueChars.length; i++) {
        const ch = uniqueChars[i];
        // Escape backslash and single quote for MVG text '...'
        const escaped = ch.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        const x = i * SC + 8;
        mvgLines.push(`text ${x},${baseY} '${escaped}'`);
    }
    mvgLines.push('pop graphic-context');

    fs.mkdirSync(SCRATCH_DIR, { recursive: true });
    const mvgPath = path.join(SCRATCH_DIR, 'glyphs.mvg');
    fs.writeFileSync(mvgPath, mvgLines.join('\n'), 'utf8');

    const raw = execFileSync('magick', [
        '-size', `${stripW}x${stripH}`, 'xc:none',
        '-antialias',
        '-draw', `@${mvgPath}`,
        '-alpha', 'extract',
        '-depth', '8',
        'gray:-',
    ], { maxBuffer: 64 * 1024 * 1024 });

    // Extract each character's 48x48 alpha bitmap and exact advance width
    const result = new Map();
    for (let i = 0; i < uniqueChars.length; i++) {
        const ch = uniqueChars[i];
        const ox = i * SC;
        let x0 = SC, x1 = -1, y0 = SC, y1 = -1;
        for (let y = 0; y < SC; y++) {
            for (let x = 0; x < SC; x++) {
                const v = raw[y * stripW + ox + x];
                if (v > 12) {
                    if (x < x0) x0 = x;
                    if (x > x1) x1 = x;
                    if (y < y0) y0 = y;
                    if (y > y1) y1 = y;
                }
            }
        }
        const cellAlpha = new Uint8Array(CELL * CELL);
        if (x1 < x0) {
            result.set(ch, { alpha: cellAlpha, widthBin: 8, inkW: 0, y0: 0, y1: 0 });
            continue;
        }
        const inkW = x1 - x0 + 1;
        // Shift Y so temporary baseline (baseY=44) lands on BASELINE_Y=36 -> dy = -8
        let shiftY = BASELINE_Y - baseY; // -8
        // Safety clamp vertically if any glyph (like Й, Ї or Щ) barely exceeds [1..46]
        const destY0 = y0 + shiftY;
        const destY1 = y1 + shiftY;
        if (destY0 < 1) shiftY += (1 - destY0);
        if (destY1 > CELL - 2) shiftY -= (destY1 - (CELL - 2));

        // Left sidebearing inside 48x48 cell
        let leftPad = 2;
        if (inkW <= 8) leftPad = 3;
        if (inkW >= 36) leftPad = 1;
        if (leftPad + inkW > CELL - 1) leftPad = Math.max(0, CELL - 1 - inkW);

        for (let sy = y0; sy <= y1; sy++) {
            const dy = sy + shiftY;
            if (dy < 0 || dy >= CELL) continue;
            for (let sx = x0; sx <= x1; sx++) {
                const dx = (sx - x0) + leftPad;
                if (dx < 0 || dx >= CELL) continue;
                cellAlpha[dy * CELL + dx] = raw[sy * stripW + ox + sx];
            }
        }

        // Compute natural proportional advance width in 48px space -> widths.bin (div by 1.5)
        let rightPad = 3.0;
        if (/^[“‘(\[{]$/.test(ch)) rightPad = 2.0;
        else if (/^[.,:;!?'`’”"|\\)\]}]$/.test(ch)) rightPad = 3.5;
        else if (/^[iIlІіЇї]$/.test(ch)) rightPad = 3.5;
        else if (inkW >= 34) rightPad = 2.0;

        const adv48 = leftPad + inkW + rightPad;
        const widthBin = Math.max(5, Math.min(32, Math.round(adv48 / 1.5)));
        result.set(ch, { alpha: cellAlpha, widthBin, inkW, y0: y0 + shiftY, y1: y1 + shiftY });
    }
    return result;
}

// Precompute circular outline kernel matching exact CoZ font-outline_A.png profile (r=4.6px)
function buildOutlineKernel() {
    const R = 5;
    const kernel = [];
    for (let dy = -R; dy <= R; dy++) {
        for (let dx = -R; dx <= R; dx++) {
            const dist = Math.hypot(dx, dy);
            if (dist <= 4.7) {
                // Smooth plateau out to 2.5px, smooth cosine falloff 2.5..4.7px (matches CoZ 255->249->209->135->45->0!)
                let w = 1.0;
                if (dist > 2.5) {
                    const t = (dist - 2.5) / (4.7 - 2.5);
                    w = 0.5 * (1 + Math.cos(Math.PI * t));
                }
                kernel.push([dx, dy, w]);
            }
        }
    }
    return kernel;
}
const OUTLINE_KERNEL = buildOutlineKernel();

// Generate 57x57 outline alpha from 48x48 glyph alpha (exact +4,+4 shift matching CoZ patchdef outlinePadding=4)
function buildOutlineCell(glyphAlpha) {
    const out = new Uint8Array(OCELL * OCELL);
    const SHIFT = 4;
    for (let gy = 0; gy < CELL; gy++) {
        for (let gx = 0; gx < CELL; gx++) {
            const a = glyphAlpha[gy * CELL + gx];
            if (a === 0) continue;
            const cx = gx + SHIFT;
            const cy = gy + SHIFT;
            for (let k = 0; k < OUTLINE_KERNEL.length; k++) {
                const ox = cx + OUTLINE_KERNEL[k][0];
                const oy = cy + OUTLINE_KERNEL[k][1];
                if (ox < 0 || ox >= OCELL || oy < 0 || oy >= OCELL) continue;
                const val = Math.round(a * OUTLINE_KERNEL[k][2]);
                const idx = oy * OCELL + ox;
                if (val > out[idx]) out[idx] = val;
            }
        }
    }
    return out;
}

function main() {
    console.log(`[FontGen] Шрифт: ${path.basename(FONT_TTF)} (${POINT_SIZE}px)`);
    if (!fs.existsSync(FONT_TTF)) throw new Error(`Font not found: ${FONT_TTF}`);

    const cleanFontMpk = path.join(COZ_DIR, 'languagebarrier', 'c0data.mpk');
    const cleanOutlinePath = path.join(COZ_DIR, 'languagebarrier', 'font-outline_A.png');
    const cleanWidthsPath = path.join(COZ_DIR, 'languagebarrier', 'widths.bin');

    // Extract clean CoZ FONT.PNG from clean c0data.mpk
    const { readMpk } = require('./lib/mpk');
    const c0 = readMpk(cleanFontMpk);
    const cleanFontEntry = c0.entries.find((e) => e.name.toUpperCase() === 'FONT.PNG');
    fs.mkdirSync(SCRATCH_DIR, { recursive: true });
    const cleanFontTmp = path.join(SCRATCH_DIR, 'clean_coz_FONT.png');
    fs.writeFileSync(cleanFontTmp, cleanFontEntry.data);

    console.log('[1/4] Читання чистих базових атласів Committee of Zero...');
    const fontAlpha = Buffer.from(execFileSync('magick', [cleanFontTmp, '-alpha', 'extract', '-depth', '8', 'gray:-'], { maxBuffer: 64 * 1024 * 1024 }));
    const outlineAlpha = Buffer.from(execFileSync('magick', [cleanOutlinePath, '-alpha', 'extract', '-depth', '8', 'gray:-'], { maxBuffer: 64 * 1024 * 1024 }));
    const widths = Buffer.from(fs.readFileSync(cleanWidthsPath));

    console.log('[2/4] Рендеринг гліфів Rubik (Кирилиця + Латиниця + Цифри + Пунктуація)...');
    const glyphList = buildGlyphList();
    const uniqueChars = [...new Set(glyphList.map((x) => x.ch))];
    const rendered = renderGlyphStrip(uniqueChars, FONT_TTF, POINT_SIZE);

    // Check clipping / width stats
    let maxInkW = 0, widestCh = '', minY = 99, maxY = -1;
    for (const [ch, info] of rendered.entries()) {
        if (info.inkW > maxInkW) { maxInkW = info.inkW; widestCh = ch; }
        if (info.inkW > 0) {
            if (info.y0 < minY) minY = info.y0;
            if (info.y1 > maxY) maxY = info.y1;
        }
    }
    console.log(`  -> Відрендерено ${uniqueChars.length} унікальних символів (${glyphList.length} слотів). Max width: '${widestCh}'=${maxInkW}px, Y range: ${minY}..${maxY} (cell 0..47)`);

    console.log('[3/4] Вшивання гліфів та генерація контурів (font-outline_A.png + widths.bin)...');
    const outlineCache = new Map();
    for (const { g, ch } of glyphList) {
        const info = rendered.get(ch);
        // Write 48x48 cell into fontAlpha
        const fx0 = (g % COLS) * CELL;
        const fy0 = Math.floor(g / COLS) * CELL;
        for (let y = 0; y < CELL; y++) {
            const dstRow = (fy0 + y) * FW + fx0;
            const srcRow = y * CELL;
            for (let x = 0; x < CELL; x++) {
                fontAlpha[dstRow + x] = info.alpha[srcRow + x];
            }
        }
        // Write 57x57 outline cell into outlineAlpha
        let oCell = outlineCache.get(ch);
        if (!oCell) {
            oCell = buildOutlineCell(info.alpha);
            outlineCache.set(ch, oCell);
        }
        const ox0 = (g % COLS) * OCELL;
        const oy0 = Math.floor(g / COLS) * OCELL;
        for (let y = 0; y < OCELL; y++) {
            const dstRow = (oy0 + y) * OW + ox0;
            const srcRow = y * OCELL;
            for (let x = 0; x < OCELL; x++) {
                outlineAlpha[dstRow + x] = oCell[srcRow + x];
            }
        }
        // Update widths.bin
        widths[g] = info.widthBin;
    }
    // Clean space width
    widths[0x03f] = 8;

    console.log('[4/4] Збереження FONT.PNG, font-outline_A.png та widths.bin...');
    const fontAlphaPath = path.join(SCRATCH_DIR, 'out_font_alpha.gray');
    const outlineAlphaPath = path.join(SCRATCH_DIR, 'out_outline_alpha.gray');
    fs.writeFileSync(fontAlphaPath, fontAlpha);
    fs.writeFileSync(outlineAlphaPath, outlineAlpha);

    const outFontPng = path.join(FONTS_DIR, 'FONT.PNG');
    const outOutlinePng = path.join(FONTS_DIR, 'font-outline_A.png');
    const outWidthsBin = path.join(FONTS_DIR, 'widths.bin');

    // Construct pure white RGB (#FFFFFF) with our exact alpha channel (matching CoZ GrayscaleAlpha PNG format!)
    execFileSync('magick', [
        '-size', `${FW}x${FH}`, 'xc:white',
        '(', '-size', `${FW}x${FH}`, '-depth', '8', `gray:${fontAlphaPath}`, ')',
        '-alpha', 'off', '-compose', 'CopyOpacity', '-composite',
        '-define', 'png:color-type=4',
        outFontPng,
    ]);
    execFileSync('magick', [
        '-size', `${OW}x${OH}`, 'xc:white',
        '(', '-size', `${OW}x${OH}`, '-depth', '8', `gray:${outlineAlphaPath}`, ')',
        '-alpha', 'off', '-compose', 'CopyOpacity', '-composite',
        '-define', 'png:color-type=4',
        outOutlinePng,
    ]);
    fs.writeFileSync(outWidthsBin, widths);

    // Clean temporary scratch dir inside tools/cache
    fs.rmSync(SCRATCH_DIR, { recursive: true, force: true });

    console.log(`  -> ${outFontPng} (${(fs.statSync(outFontPng).size / 1024).toFixed(0)} КБ)`);
    console.log(`  -> ${outOutlinePng} (${(fs.statSync(outOutlinePng).size / 1024).toFixed(0)} КБ)`);
    console.log(`  -> ${outWidthsBin} (${widths.length} байт)`);
    console.log('Готово!');
}

main();
