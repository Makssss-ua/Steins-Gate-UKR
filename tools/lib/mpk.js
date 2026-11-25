const fs = require('fs');

/**
 * Reads a MAGES MPK v2.0 archive and returns all entries with their metadata and Buffer data.
 * @param {string} mpkPath
 */
function readMpk(mpkPath) {
    const fd = fs.openSync(mpkPath, 'r');
    const header = Buffer.alloc(64);
    fs.readSync(fd, header, 0, 64, 0);

    const magic = header.toString('ascii', 0, 4);
    if (magic !== 'MPK\x00') {
        fs.closeSync(fd);
        throw new Error(`Invalid MPK magic in ${mpkPath}: ${magic}`);
    }
    const verMinor = header.readUInt16LE(4);
    const verMajor = header.readUInt16LE(6);
    const count = Number(header.readBigUInt64LE(8));

    const entries = [];
    const tocBuf = Buffer.alloc(256);
    for (let i = 0; i < count; i++) {
        fs.readSync(fd, tocBuf, 0, 256, 64 + i * 256);
        const comp = tocBuf.readUInt32LE(0);
        const id = tocBuf.readUInt32LE(4);
        const offset = Number(tocBuf.readBigUInt64LE(8));
        const csize = Number(tocBuf.readBigUInt64LE(16));
        const usize = Number(tocBuf.readBigUInt64LE(24));
        let nameEnd = 32;
        while (nameEnd < 256 && tocBuf[nameEnd] !== 0) nameEnd++;
        const name = tocBuf.toString('utf8', 32, nameEnd);

        const data = Buffer.alloc(csize);
        fs.readSync(fd, data, 0, csize, offset);
        entries.push({ id, name, comp, offset, csize, usize, data });
    }
    fs.closeSync(fd);
    return { verMajor, verMinor, entries };
}

/**
 * Writes a MAGES MPK v2.0 archive with 2048-byte (0x800) alignment, matching enscript.mpk / script.mpk.
 * @param {string} outPath
 * @param {Array<{id: number, name: string, comp?: number, data: Buffer}>} entries
 */
function writeMpk(outPath, entries) {
    const count = entries.length;
    const headerSize = 64 + count * 256;
    const align = 2048; // 0x800 alignment used in enscript.mpk and script.mpk
    let currentOffset = Math.ceil(headerSize / align) * align;

    const header = Buffer.alloc(64, 0);
    header.write('MPK\x00', 0, 4, 'ascii');
    header.writeUInt16LE(0, 4); // verMinor = 0
    header.writeUInt16LE(2, 6); // verMajor = 2
    header.writeBigUInt64LE(BigInt(count), 8);

    const tocBuffers = [];
    const offsets = [];
    for (let i = 0; i < count; i++) {
        const e = entries[i];
        const size = e.data.length;
        offsets.push(currentOffset);

        const toc = Buffer.alloc(256, 0);
        toc.writeUInt32LE(e.comp || 0, 0);
        toc.writeUInt32LE(e.id, 4);
        toc.writeBigUInt64LE(BigInt(currentOffset), 8);
        toc.writeBigUInt64LE(BigInt(size), 16);
        toc.writeBigUInt64LE(BigInt(size), 24);
        toc.write(e.name, 32, Math.min(223, Buffer.byteLength(e.name, 'utf8')), 'utf8');
        tocBuffers.push(toc);

        currentOffset += size;
        if (i < count - 1) {
            currentOffset = Math.ceil(currentOffset / align) * align;
        }
    }

    const fd = fs.openSync(outPath, 'w');
    fs.writeSync(fd, header, 0, 64, 0);
    for (let i = 0; i < count; i++) {
        fs.writeSync(fd, tocBuffers[i], 0, 256, 64 + i * 256);
    }
    for (let i = 0; i < count; i++) {
        fs.writeSync(fd, entries[i].data, 0, entries[i].data.length, offsets[i]);
    }
    fs.closeSync(fd);
}

module.exports = { readMpk, writeMpk };
