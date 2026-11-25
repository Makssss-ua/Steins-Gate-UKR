const fs = require('fs');
const zlib = require('zlib');

/**
 * Escapes text for XML content. Also strips illegal XML 1.0 control chars (except \t, \n, \r).
 */
function escapeXml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

/**
 * Unescapes XML entities and Excel _x000D_ escapes.
 */
function unescapeXml(str) {
    if (!str) return '';
    return str
        .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
        .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')
        .replace(/_x000D_\r?\n/g, '\n')
        .replace(/_x000D_/g, '')
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n');
}

/**
 * Converts 0-based column index to Excel column letters (0 -> A, 25 -> Z, 26 -> AA).
 */
function colIndexToLetter(colIdx) {
    let n = colIdx + 1;
    let s = '';
    while (n > 0) {
        const rem = (n - 1) % 26;
        s = String.fromCharCode(65 + rem) + s;
        n = Math.floor((n - 1) / 26);
    }
    return s;
}

/**
 * Converts Excel column letters to 0-based column index (A -> 0, Z -> 25, AA -> 26).
 */
function colLetterToIndex(letters) {
    let n = 0;
    for (let i = 0; i < letters.length; i++) {
        n = n * 26 + (letters.charCodeAt(i) - 64);
    }
    return n - 1;
}

/**
 * Creates a standard ZIP buffer from an array of { name: string, data: Buffer | string, store?: boolean }.
 */
function buildZipBuffer(files, compressionLevel = 6) {
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const file of files) {
        const nameBuf = Buffer.from(file.name.replace(/\\/g, '/'), 'utf8');
        const rawBuf = Buffer.isBuffer(file.data) ? file.data : Buffer.from(String(file.data), 'utf8');
        const crc = zlib.crc32(rawBuf);
        const useStore = Boolean(file.store) || rawBuf.length === 0;
        const compBuf = useStore ? rawBuf : zlib.deflateRawSync(rawBuf, { level: compressionLevel });
        const method = useStore ? 0 : 8;

        const localHeader = Buffer.alloc(30);
        localHeader.writeUInt32LE(0x04034b50, 0); // Local file header signature
        localHeader.writeUInt16LE(20, 4); // Version needed to extract (2.0)
        localHeader.writeUInt16LE(0x0800, 6); // UTF-8 flag
        localHeader.writeUInt16LE(method, 8);
        localHeader.writeUInt16LE(0, 10); // mod time
        localHeader.writeUInt16LE(0x5421, 12); // mod date
        localHeader.writeUInt32LE(crc, 14);
        localHeader.writeUInt32LE(compBuf.length, 18);
        localHeader.writeUInt32LE(rawBuf.length, 22);
        localHeader.writeUInt16LE(nameBuf.length, 26);
        localHeader.writeUInt16LE(0, 28); // extra field length

        localParts.push(localHeader, nameBuf, compBuf);

        const centralHeader = Buffer.alloc(46);
        centralHeader.writeUInt32LE(0x02014b50, 0); // Central directory signature
        centralHeader.writeUInt16LE(20, 4); // Version made by
        centralHeader.writeUInt16LE(20, 6); // Version needed
        centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
        centralHeader.writeUInt16LE(method, 10);
        centralHeader.writeUInt16LE(0, 12);
        centralHeader.writeUInt16LE(0x5421, 14);
        centralHeader.writeUInt32LE(crc, 16);
        centralHeader.writeUInt32LE(compBuf.length, 20);
        centralHeader.writeUInt32LE(rawBuf.length, 24);
        centralHeader.writeUInt16LE(nameBuf.length, 28);
        centralHeader.writeUInt16LE(0, 30); // extra length
        centralHeader.writeUInt16LE(0, 32); // comment length
        centralHeader.writeUInt16LE(0, 34); // disk number
        centralHeader.writeUInt16LE(0, 36); // internal attrs
        centralHeader.writeUInt32LE(0, 38); // external attrs
        centralHeader.writeUInt32LE(offset, 42); // relative offset of local header

        centralParts.push(centralHeader, nameBuf);
        offset += 30 + nameBuf.length + compBuf.length;
    }

    const centralDirBuf = Buffer.concat(centralParts);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(0, 4);
    eocd.writeUInt16LE(0, 6);
    eocd.writeUInt16LE(files.length, 8);
    eocd.writeUInt16LE(files.length, 10);
    eocd.writeUInt32LE(centralDirBuf.length, 12);
    eocd.writeUInt32LE(offset, 16);
    eocd.writeUInt16LE(0, 20);

    return Buffer.concat([...localParts, centralDirBuf, eocd]);
}

/**
 * Extracts all entries from a ZIP file into a Map<string, Buffer>.
 */
function readZipEntries(zipPath) {
    const buf = fs.readFileSync(zipPath);
    // Find End of Central Directory (0x06054b50) scanning backwards from the end
    let eocdOffset = -1;
    const minOffset = Math.max(0, buf.length - 65557);
    for (let i = buf.length - 22; i >= minOffset; i--) {
        if (buf.readUInt32LE(i) === 0x06054b50) {
            eocdOffset = i;
            break;
        }
    }
    if (eocdOffset === -1) {
        throw new Error(`Invalid ZIP/XLSX file (EOCD not found): ${zipPath}`);
    }

    const totalEntries = buf.readUInt16LE(eocdOffset + 10);
    let cdPos = buf.readUInt32LE(eocdOffset + 16);
    const entries = new Map();

    for (let i = 0; i < totalEntries; i++) {
        if (buf.readUInt32LE(cdPos) !== 0x02014b50) {
            throw new Error(`Invalid Central Directory entry in ${zipPath} at ${cdPos}`);
        }
        const method = buf.readUInt16LE(cdPos + 10);
        const csize = buf.readUInt32LE(cdPos + 20);
        const nameLen = buf.readUInt16LE(cdPos + 28);
        const extraLen = buf.readUInt16LE(cdPos + 30);
        const commentLen = buf.readUInt16LE(cdPos + 32);
        const localOffset = buf.readUInt32LE(cdPos + 42);

        const name = buf.toString('utf8', cdPos + 46, cdPos + 46 + nameLen);
        cdPos += 46 + nameLen + extraLen + commentLen;

        // Read local file header to skip local name & extra field
        const localNameLen = buf.readUInt16LE(localOffset + 26);
        const localExtraLen = buf.readUInt16LE(localOffset + 28);
        const dataStart = localOffset + 30 + localNameLen + localExtraLen;
        const compData = buf.subarray(dataStart, dataStart + csize);

        if (method === 0) {
            entries.set(name, compData);
        } else if (method === 8) {
            entries.set(name, zlib.inflateRawSync(compData));
        } else {
            throw new Error(`Unsupported ZIP compression method ${method} in ${zipPath}:${name}`);
        }
    }

    return entries;
}

/**
 * Style indices for writeXlsx:
 * 0: Default cell
 * 1: Table header (dark blue bg, bold white text, centered)
 * 2: ID / Technical cell (Consolas font, light slate bg)
 * 3: Read-only Speaker / Context cell (light slate bg, wrap)
 * 4: Editable Speaker UKR cell (warm ivory bg, bold, wrap)
 * 5: Original EN text cell (light slate bg, wrap)
 * 6: Editable UKR text cell (warm ivory bg, wrap)
 * 7: Status: Перекладено (green text, light green bg, centered)
 * 8: Status: Не перекладено (orange-brown text, light orange bg, centered)
 * 9: Status: Технічний (gray italic text, light gray bg, centered)
 * 10: Dashboard Title (14pt bold navy)
 * 11: Dashboard Table Header (soft blue bg, bold)
 * 12: Dashboard Normal Cell (bordered)
 * 13: Dashboard Percent Cell (0.0%, bold green)
 */
const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="8">
    <font><sz val="10"/><color rgb="FF111827"/><name val="Segoe UI"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Segoe UI"/></font>
    <font><b/><sz val="14"/><color rgb="FF1F4E78"/><name val="Segoe UI"/></font>
    <font><sz val="9.5"/><color rgb="FF374151"/><name val="Consolas"/></font>
    <font><b/><sz val="10"/><color rgb="FF1B5E20"/><name val="Segoe UI"/></font>
    <font><b/><sz val="10"/><color rgb="FF9A3412"/><name val="Segoe UI"/></font>
    <font><i/><sz val="9.5"/><color rgb="FF6B7280"/><name val="Segoe UI"/></font>
    <font><b/><sz val="10"/><color rgb="FF111827"/><name val="Segoe UI"/></font>
  </fonts>
  <fills count="9">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1F4E78"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF3F6F9"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFFDF7"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE2EFDA"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFCE4D6"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEDEDED"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFD9E1F2"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFD1D5DB"/></left>
      <right style="thin"><color rgb="FFD1D5DB"/></right>
      <top style="thin"><color rgb="FFD1D5DB"/></top>
      <bottom style="thin"><color rgb="FFD1D5DB"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="14">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top"/></xf>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="7" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="4" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf>
    <xf numFmtId="0" fontId="5" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf>
    <xf numFmtId="0" fontId="6" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="7" fillId="8" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="10" fontId="4" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
  </cellXfs>
  <cellStyles count="1">
    <cellStyle name="Normal" xfId="0" builtinId="0"/>
  </cellStyles>
</styleSheet>`;

/**
 * Automatically infers column definitions if not explicitly provided.
 */
function inferSheetColumns(sheet) {
    if (sheet.columns && sheet.columns.length > 0) return sheet.columns;
    const firstRow = sheet.rows && sheet.rows[0];
    if (!firstRow) return [{ width: 16 }];
    const header0 = String(firstRow[0] || '').trim();

    if (sheet.name === 'Зведення') {
        return [
            { width: 26 },
            { width: 16 },
            { width: 16 },
            { width: 18 },
            { width: 16 },
            { width: 16 },
        ];
    }
    if (header0.startsWith('ID рядка') || firstRow.length === 8) {
        return [
            { width: 16 }, // ID рядка
            { width: 13 }, // Тип
            { width: 20 }, // Персонаж (EN)
            { width: 20 }, // Персонаж (UKR)
            { width: 55 }, // Оригінал (EN)
            { width: 60 }, // Переклад (UKR)
            { width: 17 }, // Статус
            { width: 28 }, // Технічні теги / Примітки
        ];
    }
    if (header0.startsWith('ID титру') || firstRow.length === 7) {
        return [
            { width: 18 },
            { width: 14 },
            { width: 14 },
            { width: 38 },
            { width: 55 },
            { width: 60 },
            { width: 18 },
        ];
    }
    if (sheet.name.includes('Персонажі') || header0.startsWith('Персонаж (EN)')) {
        return [
            { width: 42 },
            { width: 38 },
            { width: 18 },
            { width: 22 },
            { width: 48 },
        ];
    }
    if (sheet.name.includes('Термінологія') || header0.startsWith('Термін')) {
        return [
            { width: 34 },
            { width: 38 },
            { width: 22 },
            { width: 60 },
        ];
    }
    return firstRow.map(() => ({ width: 18 }));
}

/**
 * Automatically infers cell style based on sheet type and column index if not set.
 */
function inferCellStyle(sheet, r, c, val, isHeader) {
    if (isHeader) return 1;

    const firstRow = sheet.rows && sheet.rows[0];
    const header0 = firstRow ? String(firstRow[0] || '').trim() : '';
    const strVal = String(val || '').trim();

    if (sheet.name === 'Зведення') {
        const row = sheet.rows[r] || [];
        const cell0 = String(row[0] || '').trim();
        if (r === 0) return 10; // title
        if (cell0 === 'Вкладка (Файл)') return 11; // subheader
        if (cell0.startsWith('РАЗОМ')) {
            if (c === 0 || c === 1) return 11;
            if (c === 2) return 7;
            if (c === 3) return 8;
            if (c === 4) return 9;
            if (c === 5) return 13;
            return 11;
        }
        if (c === 0 || c === 1) return 12;
        if (c === 2) return 7;
        if (c === 3) return 8;
        if (c === 4) return 9;
        if (c === 5) return 13;
        return 12;
    }

    if (header0.startsWith('ID рядка') || (firstRow && firstRow.length === 8)) {
        if (c === 0 || c === 1) return 2; // ID or Type
        if (c === 2) return 3; // Speaker EN
        if (c === 3) return 4; // Speaker UKR (bold, warm ivory)
        if (c === 4) return 5; // Text EN (wrapText, light slate)
        if (c === 5) return 6; // Text UKR (wrapText, warm ivory)
        if (c === 6) {
            if (strVal.includes('Не перекладено')) return 8;
            if (strVal.includes('Технічний')) return 9;
            if (strVal.includes('Перекладено')) return 7;
            return 7;
        }
        if (c === 7) return 2; // Tags / Notes
        return 0;
    }

    if (header0.startsWith('ID титру') || (firstRow && firstRow.length === 7)) {
        if (c <= 2) return 2;
        if (c === 3) return 3;
        if (c === 4) return 5;
        if (c === 5) return 6;
        if (c === 6) return strVal.includes('Не перекладено') ? 8 : 7;
        return 0;
    }

    if (sheet.name.includes('Персонажі') || header0.startsWith('Персонаж (EN)')) {
        if (c === 0) return 3;
        if (c === 1) return 4;
        if (c === 2) return 2;
        if (c === 3) return (strVal.includes('v3.0') || strVal.includes('Перекладено')) ? 7 : 8;
        if (c === 4) return 5;
        return 0;
    }

    if (sheet.name.includes('Термінологія') || header0.startsWith('Термін')) {
        if (c === 0) return 3;
        if (c === 1) return 4;
        if (c === 2) return 2;
        if (c === 3) return 5;
        return 0;
    }

    return 0;
}

/**
 * Writes an Excel .xlsx file with sharedStrings, styles, frozen headers, and AutoFilter.
 * @param {string} filePath
 * @param {Array<{
 *   name: string,
 *   columns?: Array<{ header?: string, width: number }>,
 *   rows: Array<Array<string | number | { v?: string|number, f?: string, s?: number, t?: string }>>,
 *   freezeTopRow?: boolean,
 *   autoFilter?: boolean
 * }>} sheets
 */
function writeXlsx(filePath, sheets) {
    const sharedStringMap = new Map();
    const sharedStrings = [];

    function getSharedStringIndex(str) {
        const s = String(str);
        let idx = sharedStringMap.get(s);
        if (idx === undefined) {
            idx = sharedStrings.length;
            sharedStringMap.set(s, idx);
            sharedStrings.push(s);
        }
        return idx;
    }

    const files = [];
    const sheetXmls = [];

    for (let sIdx = 0; sIdx < sheets.length; sIdx++) {
        const sheet = sheets[sIdx];
        const isDashboard = sheet.name === 'Зведення';
        const freezeTop = isDashboard ? (sheet.freezeTopRow === true) : (sheet.freezeTopRow !== false);
        const useFilter = isDashboard ? (sheet.autoFilter === true) : (sheet.autoFilter !== false);
        const columns = inferSheetColumns(sheet);
        const numCols = columns.length;
        const lastColLetter = colIndexToLetter(Math.max(0, numCols - 1));
        const totalRows = Math.max(1, sheet.rows.length);

        const parts = [];
        parts.push('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>');
        parts.push('<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">');
        parts.push(`<dimension ref="A1:${lastColLetter}${totalRows}"/>`);

        if (freezeTop) {
            parts.push('<sheetViews><sheetView workbookViewId="0">');
            parts.push('<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>');
            parts.push('<selection pane="bottomLeft" activeCell="A2" sqref="A2"/>');
            parts.push('</sheetView></sheetViews>');
        } else {
            parts.push('<sheetViews><sheetView workbookViewId="0"/></sheetViews>');
        }

        parts.push('<sheetFormatPr defaultRowHeight="18"/>');

        parts.push('<cols>');
        for (let c = 0; c < columns.length; c++) {
            const w = columns[c].width || 16;
            parts.push(`<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`);
        }
        parts.push('</cols>');

        parts.push('<sheetData>');
        for (let r = 0; r < sheet.rows.length; r++) {
            const row = sheet.rows[r];
            const rowNum = r + 1;
            const isHeader = r === 0 && freezeTop;
            const htAttr = isHeader ? ' ht="26" customHeight="1"' : '';
            parts.push(`<row r="${rowNum}"${htAttr}>`);

            for (let c = 0; c < row.length; c++) {
                const cell = row[c];
                if (cell === null || cell === undefined) continue;

                const ref = `${colIndexToLetter(c)}${rowNum}`;
                let val = cell;
                let style = null;
                let formula = null;
                let explicitType = null;

                if (typeof cell === 'object') {
                    val = cell.v !== undefined ? cell.v : '';
                    if (cell.s !== undefined) style = cell.s;
                    if (cell.f !== undefined) formula = cell.f;
                    if (cell.t !== undefined) explicitType = cell.t;
                }

                if (style === null || style === undefined) {
                    style = inferCellStyle(sheet, r, c, val, isHeader);
                }

                const styleAttr = style ? ` s="${style}"` : '';

                if (formula !== null) {
                    const fXml = escapeXml(formula);
                    if (typeof val === 'number' && explicitType !== 'str') {
                        parts.push(`<c r="${ref}"${styleAttr}><f>${fXml}</f><v>${val}</v></c>`);
                    } else {
                        parts.push(`<c r="${ref}"${styleAttr} t="str"><f>${fXml}</f><v>${escapeXml(val)}</v></c>`);
                    }
                } else if (typeof val === 'number' && explicitType !== 's') {
                    parts.push(`<c r="${ref}"${styleAttr}><v>${val}</v></c>`);
                } else {
                    const strVal = String(val);
                    const ssIdx = getSharedStringIndex(strVal);
                    parts.push(`<c r="${ref}"${styleAttr} t="s"><v>${ssIdx}</v></c>`);
                }
            }
            parts.push('</row>');
        }
        parts.push('</sheetData>');

        if (useFilter && sheet.rows.length > 1) {
            parts.push(`<autoFilter ref="A1:${lastColLetter}${totalRows}"/>`);
        }

        parts.push('</worksheet>');
        sheetXmls.push(parts.join(''));
    }

    // Build sharedStrings.xml
    const ssParts = [];
    ssParts.push('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>');
    ssParts.push(`<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${sharedStrings.length}" uniqueCount="${sharedStrings.length}">`);
    for (const s of sharedStrings) {
        const needPreserve = s.startsWith(' ') || s.endsWith(' ') || s.includes('\n') || s.includes('\t');
        const spaceAttr = needPreserve ? ' xml:space="preserve"' : '';
        ssParts.push(`<si><t${spaceAttr}>${escapeXml(s)}</t></si>`);
    }
    ssParts.push('</sst>');

    // Content_Types
    const ctParts = [
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
        '<Default Extension="xml" ContentType="application/xml"/>',
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>',
        '<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>',
    ];
    for (let i = 0; i < sheets.length; i++) {
        ctParts.push(`<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);
    }
    ctParts.push('</Types>');

    // _rels/.rels
    const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

    // xl/workbook.xml
    const wbParts = [
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">',
        '<sheets>',
    ];
    for (let i = 0; i < sheets.length; i++) {
        const safeName = escapeXml(sheets[i].name.slice(0, 31));
        wbParts.push(`<sheet name="${safeName}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`);
    }
    wbParts.push('</sheets></workbook>');

    // xl/_rels/workbook.xml.rels
    const wbRelsParts = [
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
    ];
    for (let i = 0; i < sheets.length; i++) {
        wbRelsParts.push(`<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`);
    }
    wbRelsParts.push(`<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`);
    wbRelsParts.push(`<Relationship Id="rId${sheets.length + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>`);
    wbRelsParts.push('</Relationships>');

    files.push({ name: '[Content_Types].xml', data: ctParts.join('') });
    files.push({ name: '_rels/.rels', data: rootRels });
    files.push({ name: 'xl/workbook.xml', data: wbParts.join('') });
    files.push({ name: 'xl/_rels/workbook.xml.rels', data: wbRelsParts.join('') });
    files.push({ name: 'xl/styles.xml', data: STYLES_XML });
    files.push({ name: 'xl/sharedStrings.xml', data: ssParts.join('') });
    for (let i = 0; i < sheetXmls.length; i++) {
        files.push({ name: `xl/worksheets/sheet${i + 1}.xml`, data: sheetXmls[i] });
    }

    const zipBuf = buildZipBuffer(files, 6);
    fs.writeFileSync(filePath, zipBuf);
}

/**
 * Reads an .xlsx file and returns an array of { name: string, rows: Array<Array<string>> }.
 */
function readXlsx(filePath) {
    const entries = readZipEntries(filePath);

    // 1. Parse sharedStrings.xml if present
    const sharedStrings = [];
    const ssBuf = entries.get('xl/sharedStrings.xml');
    if (ssBuf) {
        const ssXml = ssBuf.toString('utf8');
        const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
        let siMatch;
        while ((siMatch = siRegex.exec(ssXml)) !== null) {
            // Strip phonetic runs <rPh>...</rPh> if Excel added any
            const siBody = siMatch[1].replace(/<rPh\b[^>]*>[\s\S]*?<\/rPh>/g, '');
            const tRegex = /<t(?:\s+[^>]*)?>([\s\S]*?)<\/t>/g;
            let text = '';
            let tMatch;
            while ((tMatch = tRegex.exec(siBody)) !== null) {
                text += unescapeXml(tMatch[1]);
            }
            sharedStrings.push(text);
        }
    }

    // 2. Parse xl/_rels/workbook.xml.rels
    const relsMap = new Map();
    const relsBuf = entries.get('xl/_rels/workbook.xml.rels');
    if (relsBuf) {
        const relsXml = relsBuf.toString('utf8');
        const relRegex = /<Relationship\b([^>]+)\/?>/g;
        let m;
        while ((m = relRegex.exec(relsXml)) !== null) {
            const attrs = m[1];
            const idMatch = /\bId="([^"]+)"/.exec(attrs);
            const targetMatch = /\bTarget="([^"]+)"/.exec(attrs);
            if (idMatch && targetMatch) {
                let target = targetMatch[1].replace(/^\//, '');
                if (!target.startsWith('xl/')) {
                    target = 'xl/' + target;
                }
                relsMap.set(idMatch[1], target);
            }
        }
    }

    // 3. Parse xl/workbook.xml to get sheet names and r:id
    const wbBuf = entries.get('xl/workbook.xml');
    if (!wbBuf) {
        throw new Error(`Missing xl/workbook.xml in ${filePath}`);
    }
    const wbXml = wbBuf.toString('utf8');
    const sheetMeta = [];
    const sheetRegex = /<sheet\b([^>]+)\/?>/g;
    let sm;
    while ((sm = sheetRegex.exec(wbXml)) !== null) {
        const attrs = sm[1];
        const nameMatch = /\bname="([^"]+)"/.exec(attrs);
        const rIdMatch = /\br:id="([^"]+)"/.exec(attrs);
        const sheetIdMatch = /\bsheetId="(\d+)"/.exec(attrs);
        if (nameMatch) {
            const name = unescapeXml(nameMatch[1]);
            const rId = rIdMatch ? rIdMatch[1] : null;
            const path = (rId && relsMap.get(rId)) || `xl/worksheets/sheet${sheetIdMatch ? sheetIdMatch[1] : sheetMeta.length + 1}.xml`;
            sheetMeta.push({ name, path });
        }
    }

    // 4. Parse each worksheet
    const sheets = [];
    for (const meta of sheetMeta) {
        const wsBuf = entries.get(meta.path);
        if (!wsBuf) continue;
        const wsXml = wsBuf.toString('utf8');
        const rows = [];

        const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
        let rm;
        while ((rm = rowRegex.exec(wsXml)) !== null) {
            const rowBody = rm[1];
            const rowArr = [];
            const cellRegex = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
            let cm;
            let nextCol = 0;
            while ((cm = cellRegex.exec(rowBody)) !== null) {
                const cAttrs = cm[1];
                const cBody = cm[2] || '';

                const rMatch = /\br="([A-Z]+)\d+"/.exec(cAttrs);
                const colIdx = rMatch ? colLetterToIndex(rMatch[1]) : nextCol;
                while (rowArr.length < colIdx) rowArr.push('');

                const tMatch = /\bt="([^"]+)"/.exec(cAttrs);
                const cellType = tMatch ? tMatch[1] : 'n';

                let cellVal = '';
                if (cellType === 's') {
                    const vMatch = /<v>(\d+)<\/v>/.exec(cBody);
                    if (vMatch) {
                        const sIdx = parseInt(vMatch[1], 10);
                        cellVal = sharedStrings[sIdx] !== undefined ? sharedStrings[sIdx] : '';
                    }
                } else if (cellType === 'inlineStr') {
                    const tRegex = /<t(?:\s+[^>]*)?>([\s\S]*?)<\/t>/g;
                    let tm;
                    while ((tm = tRegex.exec(cBody)) !== null) {
                        cellVal += unescapeXml(tm[1]);
                    }
                } else {
                    const vMatch = /<v>([\s\S]*?)<\/v>/.exec(cBody);
                    if (vMatch) {
                        cellVal = unescapeXml(vMatch[1]);
                    }
                }

                rowArr[colIdx] = cellVal;
                nextCol = colIdx + 1;
            }
            rows.push(rowArr);
        }

        sheets.push({ name: meta.name, rows });
    }

    return sheets;
}

module.exports = {
    writeXlsx,
    readXlsx,
    buildZipBuffer,
    colIndexToLetter,
};
