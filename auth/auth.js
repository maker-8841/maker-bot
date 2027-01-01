
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { loadHostingSessionBundle } from '../lib/hostingSessionVault.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function isSafeAuthFileName(name) {
    return (
        typeof name === 'string' &&
        name.length > 0 &&
        name.length <= 128 &&
        !name.includes('/') &&
        !name.includes('\\') &&
        !name.includes('..') &&
        name !== '.' 
    );
}

function looksLikeCreds(obj) {
    return Boolean(
        obj &&
        typeof obj === 'object' &&
        (
            obj.me ||
            obj.signedIdentityKey ||
            obj.noiseKey ||
            obj.signedPreKey
        )
    );
}

function decodeSessionData(input) {
    let trimmed = String(input || '').trim();

    // Support MAKER-PAIRING and older DML session formats.
    const PREFIXES = [
        'MAKER-HOSTING~',
        'LAMAKE-KIJIKA~',
        'DML-HOSTING~',
        'DML–HOSTING~',
        'DML-HOSTING',
        'DML–HOSTING'
    ];

    let prefixRemoved = true;
    while (prefixRemoved) {
        prefixRemoved = false;
        for (const prefix of [...PREFIXES, 'DMUL-HOSTING~', 'DMUL–HOSTING~', 'DMUL HOSTING~', 'DMUL-HOSTING', 'DMUL–HOSTING']) {
            if (trimmed.toUpperCase().startsWith(prefix.toUpperCase())) {
                trimmed = trimmed.slice(prefix.length).trim();
                console.log(`✅ Session prefix recognized: ${prefix}`);
                prefixRemoved = true;
                break;
            }
        }
    }

    // Some session providers return plain JSON.
    if (trimmed.startsWith('{')) {
        return trimmed;
    }

    // Remove whitespace and decode Base64.
    const base64Data = trimmed.replace(/\s+/g, '');

    if (!base64Data) {
        throw new Error('Empty session data');
    }

    const raw = Buffer.from(base64Data, 'base64');

    if (!raw.length) {
        throw new Error('Invalid Base64 session data');
    }

    // Try gzip first, then plain Base64 JSON.
    try {
        return zlib.gunzipSync(raw).toString('utf8');
    } catch {
        return raw.toString('utf8');
    }
}

async function fetchSessionLink(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);

    try {
        const response = await fetch(url, {
            signal: controller.signal,
            headers: {
                'Cache-Control': 'no-store'
            }
        });

        if (!response.ok) {
            throw new Error(
                `Session link returned HTTP ${response.status}`
            );
        }

        return (await response.text()).trim();
    } finally {
        clearTimeout(timer);
    }
}

function getSessionDataFromFile(sessionFilePath) {
    if (!fs.existsSync(sessionFilePath)) {
        return '';
    }

    const fileContent = fs
        .readFileSync(sessionFilePath, 'utf8')
        .trim();

    if (!fileContent || fileContent === 'zokk') {
        return '';
    }

    try {
        const parsed = JSON.parse(fileContent);

        const sid =
            parsed.SESSION_ID ||
            parsed.session ||
            parsed.SESSION ||
            '';

        if (
            sid &&
            sid !== 'PASTE_YOUR_SESSION_ID_HERE'
        ) {
            return sid;
        }

        if (
            looksLikeCreds(parsed) ||
            (parsed && parsed.files)
        ) {
            return fileContent;
        }

        return '';
    } catch {
        return fileContent;
    }
}

function importSessionFiles(parsed, sessionDir, credsPath) {
    if (
        !parsed ||
        !parsed.files ||
        typeof parsed.files !== 'object' ||
        Array.isArray(parsed.files)
    ) {
        throw new Error('Invalid session bundle');
    }

    const filesToWrite = [];

    for (const [name, encodedData] of Object.entries(parsed.files)) {
        if (!isSafeAuthFileName(name)) {
            console.log(`⚠️ Skipping unsafe auth filename: ${name}`);
            continue;
        }

        if (typeof encodedData !== 'string') {
            continue;
        }

        try {
            const buffer = Buffer.from(encodedData, 'base64');

            if (buffer.length > 0) {
                filesToWrite.push([name, buffer]);
            }
        } catch {
            console.log(`⚠️ Could not decode auth file: ${name}`);
        }
    }

    let credsBuffer = filesToWrite.find(
        ([name]) => name === 'creds.json'
    )?.[1];

    // Support bundles that provide creds separately.
    if (!credsBuffer && parsed.creds) {
        credsBuffer = Buffer.from(
            JSON.stringify(parsed.creds),
            'utf8'
        );

        filesToWrite.push(['creds.json', credsBuffer]);
    }

    if (!credsBuffer) {
        throw new Error('Session bundle does not contain creds.json');
    }

    let credsObject;

    try {
        credsObject = JSON.parse(credsBuffer.toString('utf8'));
    } catch {
        throw new Error('creds.json is not valid JSON');
    }

    if (!looksLikeCreds(credsObject)) {
        throw new Error('Session credentials are invalid');
    }

    // Prepare files before replacing existing auth files.
    const tempDir = path.join(
        sessionDir,
        `.session-import-${process.pid}-${Date.now()}`
    );

    fs.mkdirSync(tempDir, { recursive: true });

    try {
        for (const [name, buffer] of filesToWrite) {
            fs.writeFileSync(path.join(tempDir, name), buffer);
        }

        // Only replace files after the complete bundle is validated.
        for (const [name] of filesToWrite) {
            const source = path.join(tempDir, name);
            const destination = path.join(sessionDir, name);

            fs.renameSync(source, destination);
        }
    } finally {
        fs.rmSync(tempDir, {
            recursive: true,
            force: true
        });
    }

    if (!fs.existsSync(credsPath)) {
        throw new Error('creds.json was not saved');
    }

    return filesToWrite.length;
}

async function authenticationn() {
    try {
        const sessionDir = path.join(__dirname, '..', 'Session');
        const credsPath = path.join(sessionDir, 'creds.json');
        const sessionFilePath = path.join(__dirname, '..', 'session.json');

        fs.mkdirSync(sessionDir, { recursive: true });

        // Preserve an already initialized WhatsApp account. A hosted SESSION value
        // must never replace auth.db or an existing multi-file Baileys credential set.
        const activeAuthPaths = ['auth.db', 'auth.db-wal', 'auth.db-shm', 'auth.db-journal']
            .map(name => path.join(sessionDir, name));
        const hasActiveSqlite = activeAuthPaths.some(filePath =>
            fs.existsSync(filePath) && fs.statSync(filePath).size > 0
        );
        const hasExistingCreds = fs.existsSync(credsPath) &&
            fs.statSync(credsPath).size > 0;
        if (hasActiveSqlite || hasExistingCreds) {
            console.log('[SESSION] Existing WhatsApp auth detected; external SESSION import skipped. Existing files left untouched.');
            return;
        }

        // SESSION environment variable takes priority.
        let sessionData = process.env.SESSION || '';

        // Fall back to session.json when SESSION is not configured.
        if (!sessionData || sessionData === 'zokk') {
            sessionData = getSessionDataFromFile(sessionFilePath);
        }

        if (!sessionData || sessionData === 'zokk') {
            console.log(
                '⚠️ No session detected! Set SESSION or provide session.json.'
            );
            return;
        }

        if (sessionData === 'PASTE_YOUR_SESSION_ID_HERE') {
            console.log(
                '❌ Wrong session! Replace the placeholder with a real session.'
            );
            return;
        }

        // Resolve current and legacy branded opaque IDs through the same encrypted vault.
        // Prefix normalization changes only the label; the 24-character vault key is unchanged.
        const hostingSessionMatch = String(sessionData).trim().match(/^(?:MAKER-HOSTING|DML-HOSTING|DML–HOSTING|DMUL-HOSTING|DMUL–HOSTING)~([0-9a-f]{24})$/i);
        if (hostingSessionMatch) {
            try {
                sessionData = await loadHostingSessionBundle(hostingSessionMatch[1]);
                console.log('✅ MAKER-HOSTING Session ID (including legacy DML alias) retrieved from the encrypted vault.');
            } catch (error) {
                console.log('❌ MAKER-HOSTING Session retrieval failed: ' + error.message);
                return;
            }
        }

        // Support hosted session retrieval links.
        const retrievalMatch = String(sessionData)
            .trim()
            .match(/^https?:\/\/[^\/\s]+\/session\/([0-9a-f]{24})$/i);

        if (retrievalMatch) {
            try {
                sessionData = await fetchSessionLink(
                    String(sessionData).trim()
                );
            } catch (error) {
                console.log(
                    '❌ Could not retrieve session link: ' + error.message
                );
                return;
            }
        }

        let decodedText;
        let parsed;

        try {
            decodedText = decodeSessionData(sessionData);
            parsed = JSON.parse(decodedText);
        } catch (error) {
            console.log(
                '❌ Wrong session! Session data is not valid JSON/Base64: ' +
                error.message
            );
            return;
        }

        // Import a complete multi-file Baileys session bundle.
        if (
            parsed &&
            parsed.files &&
            typeof parsed.files === 'object'
        ) {
            try {
                const imported = importSessionFiles(
                    parsed,
                    sessionDir,
                    credsPath
                );

                console.log(
                    `✅ MAKER BOT session loaded successfully. Files imported: ${imported}`
                );
                return;
            } catch (error) {
                console.log(
                    '❌ Session bundle was not imported: ' + error.message
                );
                return;
            }
        }

        // Backward compatibility: single creds.json session.
        if (!looksLikeCreds(parsed)) {
            console.log(
                '❌ Wrong session! Session data does not contain valid credentials. Existing auth files were not overwritten.'
            );
            return;
        }

        // Validate before writing.
        const credsText = JSON.stringify(parsed, null, 2);
        const tempCredsPath = path.join(
            sessionDir,
            `.creds-${process.pid}-${Date.now()}.tmp`
        );

        try {
            fs.writeFileSync(tempCredsPath, credsText, 'utf8');
            fs.renameSync(tempCredsPath, credsPath);
        } catch (error) {
            if (fs.existsSync(tempCredsPath)) {
                fs.unlinkSync(tempCredsPath);
            }
            throw error;
        }

        console.log('✅ Single-file session loaded successfully.');

    } catch (error) {
        console.log('❌ Session loading error: ' + error.message);
    }
}

export default authenticationn;
