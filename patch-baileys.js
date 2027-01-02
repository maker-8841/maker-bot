import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log('[MAKER-BOT] Starting Baileys patch...');

const baileysPath = path.join(
    __dirname,
    'node_modules',
    '@whiskeysockets',
    'baileys',
    'lib'
);

// Hakikisha Baileys ipo
if (!fs.existsSync(baileysPath)) {
    console.log('[MAKER-BOT] Baileys folder not found. Skipping patch.');
    process.exit(0);
}

// ========================================
// PATCH 1: EVENT BUFFER
// ========================================

const eventBufferPath = path.join(
    baileysPath,
    'Utils',
    'event-buffer.js'
);

if (fs.existsSync(eventBufferPath)) {
    try {
        let eventBuffer = fs.readFileSync(eventBufferPath, 'utf8');

        const oldFunction =
            "const stringifyMessageKey = (key) => `${key.remoteJid},${key.id},${key.fromMe ? '1' : '0'}`;";

        const newFunction =
            "const stringifyMessageKey = (key) => key ? `${key.remoteJid},${key.id},${key.fromMe ? '1' : '0'}` : `null,${Date.now()}-${Math.random().toString(36).slice(2)},0`;";

        if (eventBuffer.includes(oldFunction)) {
            eventBuffer = eventBuffer.replace(
                oldFunction,
                newFunction
            );

            fs.writeFileSync(
                eventBufferPath,
                eventBuffer,
                'utf8'
            );

            console.log('[MAKER-BOT] Event buffer patch applied.');
        } else if (
            eventBuffer.includes(
                'const stringifyMessageKey = (key) => key ?'
            )
        ) {
            console.log('[MAKER-BOT] Event buffer already patched.');
        } else {
            console.log('[MAKER-BOT] Event buffer pattern not found. Skipping.');
        }
    } catch (error) {
        console.error(
            '[MAKER-BOT] Event buffer patch error:',
            error.stack || error
        );
        process.exitCode = 1;
    }
} else {
    console.log('[MAKER-BOT] event-buffer.js not found. Skipping.');
}

// ========================================
// PATCH 2: MESSAGES RECV
// ========================================

// Hatufuti declaration ya placeholderResendCache
// bila kuthibitisha muundo wa Baileys iliyosakinishwa.

const messagesRecvPath = path.join(
    baileysPath,
    'Socket',
    'messages-recv.js'
);

if (fs.existsSync(messagesRecvPath)) {
    console.log(
        '[MAKER-BOT] messages-recv.js found. Original code preserved.'
    );
} else {
    console.log(
        '[MAKER-BOT] messages-recv.js not found. Skipping.'
    );
}


/* ========================================
 * PATCH 3: FULL MAKER-HOSTING SESSION BUNDLE
 * creds.json alone cannot restore a Baileys multi-file auth session.
 * ======================================== */
const pairingPath = path.join(baileysPath, 'Utils', 'pairing.js');
if (fs.existsSync(pairingPath)) {
    try {
        let pairing = fs.readFileSync(pairingPath, 'utf8');
        if (!pairing.includes('MAX_SESSION_BUNDLE_BYTES')) {
            pairing = pairing.replace("import { existsSync, mkdirSync, readFileSync, rmSync } from 'fs';", "import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'fs';");
            if (!pairing.includes("from 'zlib'")) pairing = pairing.replace("import { join } from 'path';", "import { join } from 'path';\nimport { gzipSync } from 'zlib';");
            const fullBundleFunction = [
                'export const buildSessionId = (authDir) => {',
                '    try {',
                '        if (!existsSync(authDir)) return null;',
                '        const files = {};',
                '        let totalBytes = 0;',
                '        let validCreds = false;',
                '        for (const name of readdirSync(authDir).sort()) {',
                "            if (!name.endsWith('.json') || name.includes('/') || name.includes('\\\\') || name.includes('..')) continue;",
                '            const filePath = join(authDir, name);',
                '            const info = statSync(filePath);',
                '            if (!info.isFile() || info.size <= 0 || info.size > 64 * 1024 * 1024) continue;',
                "            const data = readFileSync(filePath); totalBytes += data.length; if (totalBytes > 64 * 1024 * 1024) return null;",
                "            if (name === 'creds.json') { const parsed = JSON.parse(data.toString('utf8')); if (!parsed || !(parsed.me || parsed.signedIdentityKey || parsed.noiseKey || parsed.signedPreKey)) return null; validCreds = true; }",
                "            files[name] = data.toString('base64');",
                '        }',
                '        if (!validCreds || Object.keys(files).length < 2) return null;',
                "        const bundle = { format: 'maker-hosting-multifile-session', version: 1, files };",
                "        const packed = gzipSync(Buffer.from(JSON.stringify(bundle), 'utf8'));",
                '        if (!packed.length || packed.length > 64 * 1024 * 1024) return null;',
                "        return packed.toString('base64');",
                '    } catch { return null; }',
                '};'
            ].join('\n');
            const functionPattern = /export const buildSessionId = \(authDir\) => \{[\s\S]*?\n\};/;
            if (!functionPattern.test(pairing)) throw new Error('buildSessionId source pattern not found; installed Baileys was not modified.');
            pairing = pairing.replace(functionPattern, fullBundleFunction);
            fs.writeFileSync(pairingPath, pairing, 'utf8');
            console.log('[MAKER-BOT] Full multi-file MAKER-HOSTING session bundle patch applied.');
        } else {
            console.log('[MAKER-BOT] Full multi-file MAKER-HOSTING session bundle patch already present.');
        }
    } catch (error) {
        console.error('[MAKER-BOT] Pairing session patch error:', error.stack || error);
        process.exitCode = 1;
    }
} else {
    console.log('[MAKER-BOT] pairing.js not found. Full session bundle patch skipped.');
}


// ========================================
// PATCH 4: SAFE SQLITE LEGACY SESSION RECOVERY
// If auth.db contains only fresh/unregistered creds but the existing
// Session/creds.json is registered, migrate the complete legacy JSON
// key set into SQLite. Never overwrite a registered SQLite session.
// ========================================
const sqliteAuthPath = path.join(
    baileysPath,
    'Utils',
    'use-sqlite-auth-state.js'
);

if (fs.existsSync(sqliteAuthPath)) {
    try {
        let sqliteAuth = fs.readFileSync(sqliteAuthPath, 'utf8');
        const oldHasCreds = "const hasCreds = () => !!qGet.get('creds');";
        const safeHasCreds = `const hasCreds = async () => {
        const row = qGet.get('creds');
        if (!row) return false;
        let currentCreds;
        try {
            currentCreds = decode(row.v);
        } catch {
            // An unreadable database must never trigger automatic replacement.
            return true;
        }
        if (currentCreds?.registered === true) return true;
        if (!migrateFromFolder) return true;
        try {
            const legacyText = await readFile(join(migrateFromFolder, 'creds.json'), 'utf8');
            const legacyCreds = JSON.parse(legacyText, bufReviver);
            // Recover only from a complete legacy credentials file explicitly
            // marked registered. Other files and the existing database remain untouched.
            return legacyCreds?.registered !== true;
        } catch {
            return true;
        }
    };`;
        const oldMigrationCheck = "if (migrateFromFolder && !hasCreds()) {";
        const newMigrationCheck = "if (migrateFromFolder && !(await hasCreds())) {";
        if (sqliteAuth.includes(oldHasCreds) && sqliteAuth.includes(oldMigrationCheck)) {
            sqliteAuth = sqliteAuth.replace(oldHasCreds, safeHasCreds);
            sqliteAuth = sqliteAuth.replace(oldMigrationCheck, newMigrationCheck);
            fs.writeFileSync(sqliteAuthPath, sqliteAuth, 'utf8');
            console.log('[MAKER-BOT] Safe SQLite recovery patch applied: registered legacy auth can migrate without deleting existing files.');
        } else if (sqliteAuth.includes('const hasCreds = async () =>') && sqliteAuth.includes('!(await hasCreds())')) {
            console.log('[MAKER-BOT] Safe SQLite recovery patch already present.');
        } else {
            throw new Error('SQLite auth migration pattern not found; no SQLite auth code was changed.');
        }
    } catch (error) {
        console.error('[MAKER-BOT] SQLite recovery patch error:', error.stack || error);
        process.exitCode = 1;
    }
} else {
    console.log('[MAKER-BOT] SQLite auth module not found. Recovery patch skipped.');
}

console.log('[MAKER-BOT] Baileys patch process completed.');
