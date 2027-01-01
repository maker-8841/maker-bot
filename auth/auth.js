
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { createDecipheriv, scryptSync } from 'crypto';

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


async function fetchHostedSessionFromDatabase(code) {
    if (!/^[0-9a-f]{24}$/i.test(String(code || ''))) {
        throw new Error('Invalid MAKER-HOSTING Session ID.');
    }
    const databaseUrl = process.env.DATABASE_URL;
    const secret = String(process.env.SESSION_BACKUP_KEY || '').trim();
    if (!databaseUrl || !secret) {
        throw new Error('MAKER-HOSTING Session ID needs DATABASE_URL and SESSION_BACKUP_KEY in the bot environment.');
    }

    const key = /^[0-9a-f]{64}$/i.test(secret)
        ? Buffer.from(secret, 'hex')
        : scryptSync(secret, 'maker-hosting-session-v1', 32);

    const { Pool } = await import('pg');
    const pool = new Pool({
        connectionString: databaseUrl,
        ssl: { rejectUnauthorized: true },
        max: 1,
        connectionTimeoutMillis: 10000
    });

    try {
        const result = await pool.query(
            'SELECT payload FROM maker_private.hosting_sessions WHERE id = $1',
            [String(code).toLowerCase()]
        );
        if (!result.rows.length) {
            throw new Error('MAKER-HOSTING Session ID haijapatikana kwenye Supabase.');
        }

        const encrypted = Buffer.from(result.rows[0].payload);
        if (encrypted.length < 30 || encrypted[0] !== 1) {
            throw new Error('Stored MAKER-HOSTING Session ID has an unsupported format.');
        }

        const decipher = createDecipheriv('aes-256-gcm', key, encrypted.subarray(1, 13));
        decipher.setAuthTag(encrypted.subarray(13, 29));
        const plain = Buffer.concat([
            decipher.update(encrypted.subarray(29)),
            decipher.final()
        ]);
        return plain.toString('utf8');
    } finally {
        await pool.end().catch(() => {});
    }
}

async function authenticationn() {
    try {
        const sessionDir = path.join(__dirname, '..', 'Session');
        const credsPath = path.join(sessionDir, 'creds.json');
        const sessionFilePath = path.join(__dirname, '..', 'session.json');

        fs.mkdirSync(sessionDir, { recursive: true });

        // Preserve an already initialized SQLite login. Never replace the active WhatsApp account.
        const activeSqlitePath = path.join(sessionDir, 'auth.db');
        const existingCredsPath = path.join(sessionDir, 'creds.json');
        const hasExistingSqlite = fs.existsSync(activeSqlitePath) && fs.statSync(activeSqlitePath).size > 0;
        const hasExistingCreds = fs.existsSync(existingCredsPath) && fs.statSync(existingCredsPath).size > 0;
        if (hasExistingSqlite || hasExistingCreds) {
            console.log('🛡️ [SESSION] Existing WhatsApp auth files preserved; external SESSION import skipped.');
            return;
        }

        // SESSION environment variable takes priority.
        let sessionData = process.env.MAKER_HOSTING_SESSION_ID || process.env.SESSION_ID || process.env.SESSION || '';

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

        const hostedIdMatch = String(sessionData).trim().match(/^MAKER-HOSTING~([0-9a-f]{24})$/i);
        if (hostedIdMatch) {
            try {
                sessionData = await fetchHostedSessionFromDatabase(hostedIdMatch[1]);
                console.log('✅ [SESSION] MAKER-HOSTING Session ID retrieved from Supabase vault.');
            } catch (error) {
                console.log('❌ [SESSION] MAKER-HOSTING retrieval failed: ' + error.message);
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
