const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const ROOT_DIR = path.resolve(__dirname, '..');
const GRAPHICS_DIR = path.join(ROOT_DIR, 'resources', 'graphics');

const REPO_SLUG = process.env.SG_UKR_REPO || 'Makssss-ua/Steins-Gate-UKR';
const ASSETS_TAG = process.env.SG_UKR_ASSETS_TAG || 'assets-base';

const GRAPHICS_FILES = [
    'c0data.mpk',
    'system.mpk',
    'manual.mpk',
];

function downloadFile(url, destPath, label, redirectCount = 0) {
    return new Promise((resolve, reject) => {
        if (redirectCount > 10) {
            return reject(new Error(`Забагато перенаправлень при завантаженні ${label}`));
        }

        const client = url.startsWith('https://') ? https : http;
        const headers = {
            'User-Agent': 'Steins-Gate-UKR-Builder/1.0',
            'Accept': 'application/octet-stream',
        };
        if (process.env.GITHUB_TOKEN && url.includes('github.com')) {
            headers['Authorization'] = `Bearer ${process.env.GITHUB_TOKEN}`;
        }

        const req = client.get(url, { headers }, (res) => {
            if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
                res.resume();
                return downloadFile(res.headers.location, destPath, label, redirectCount + 1)
                    .then(resolve)
                    .catch(reject);
            }

            if (res.statusCode !== 200) {
                res.resume();
                return reject(
                    new Error(`HTTP ${res.statusCode} при завантаженні ${label} (${url})`)
                );
            }

            const totalBytes = parseInt(res.headers['content-length'] || '0', 10);
            const tmpPath = `${destPath}.tmp`;
            fs.mkdirSync(path.dirname(destPath), { recursive: true });
            const out = fs.createWriteStream(tmpPath);

            let downloaded = 0;
            let lastPrint = 0;

            res.on('data', (chunk) => {
                downloaded += chunk.length;
                const now = Date.now();
                if (now - lastPrint > 400 || (totalBytes > 0 && downloaded === totalBytes)) {
                    lastPrint = now;
                    const mb = (downloaded / (1024 * 1024)).toFixed(1);
                    if (totalBytes > 0) {
                        const totalMb = (totalBytes / (1024 * 1024)).toFixed(1);
                        const pct = ((downloaded / totalBytes) * 100).toFixed(1);
                        process.stdout.write(`\r  -> Завантаження ${label}: ${mb} / ${totalMb} МБ (${pct}%)   `);
                    } else {
                        process.stdout.write(`\r  -> Завантаження ${label}: ${mb} МБ   `);
                    }
                }
            });

            res.pipe(out);

            out.on('finish', () => {
                out.close(() => {
                    if (totalBytes > 0 && downloaded < totalBytes) {
                        try { fs.unlinkSync(tmpPath); } catch (_) {}
                        return reject(new Error(`Неповне завантаження ${label} (${downloaded}/${totalBytes} байт)`));
                    }
                    fs.renameSync(tmpPath, destPath);
                    process.stdout.write('\n');
                    resolve();
                });
            });

            const onErr = (err) => {
                try { out.close(); } catch (_) {}
                try { fs.unlinkSync(tmpPath); } catch (_) {}
                reject(err);
            };

            res.on('error', onErr);
            out.on('error', onErr);
        });

        req.on('error', reject);
    });
}

async function ensureGraphicsAssets({ skipDownload = false } = {}) {
    const missing = GRAPHICS_FILES.filter(
        (file) => !fs.existsSync(path.join(GRAPHICS_DIR, file))
    );

    if (missing.length === 0) {
        return { downloaded: 0, missing: [] };
    }

    if (skipDownload) {
        console.log(`  [!] Пропущено завантаження графіки (--skip-download): ${missing.join(', ')}`);
        return { downloaded: 0, missing };
    }

    console.log(`[Ресурси] Відсутні файли графіки (${missing.join(', ')}). Автозавантаження з GitHub Release "${ASSETS_TAG}"...`);
    let downloadedCount = 0;

    for (const file of missing) {
        const url = `https://github.com/${REPO_SLUG}/releases/download/${ASSETS_TAG}/${encodeURIComponent(file)}`;
        const dest = path.join(GRAPHICS_DIR, file);
        try {
            await downloadFile(url, dest, file);
            downloadedCount++;
        } catch (err) {
            console.warn(`\n  [!] Не вдалося завантажити ${file}: ${err.message}`);
            console.warn(`      Переконайтеся, що реліз "${ASSETS_TAG}" опубліковано на https://github.com/${REPO_SLUG}/releases/tag/${ASSETS_TAG}`);
        }
    }

    const stillMissing = GRAPHICS_FILES.filter(
        (file) => !fs.existsSync(path.join(GRAPHICS_DIR, file))
    );
    return { downloaded: downloadedCount, missing: stillMissing };
}

if (require.main === module) {
    ensureGraphicsAssets().then((res) => {
        if (res.missing.length > 0) {
            console.error(`Не вдалося отримати файли: ${res.missing.join(', ')}`);
            process.exit(1);
        }
        console.log('Усі графічні ресурси готові в resources/graphics/!');
    }).catch((err) => {
        console.error(err);
        process.exit(1);
    });
}

module.exports = {
    ensureGraphicsAssets,
    GRAPHICS_FILES,
};
