const fs = require('fs');
const path = require('path');
const importPairSession = require('./importPairSession');

async function authenticationn() {
    try {
        const sessionDir = path.join(__dirname, '..', 'Dml', 'Session');
        const credsPath = path.join(sessionDir, 'creds.json');
        const sessionFilePath = path.join(__dirname, '..', 'session.json');

        // Deliberate operator override retained for backwards compatibility. Never run this with valid sessions to preserve.
        if (process.env.FORCE_NEW_SESSION === 'true' || process.env.FORCE_NEW_SESSION === '1') {
            console.log('🧹 FORCE_NEW_SESSION is set — wiping Session folder and ignoring SESSION env');
            try {
                if (fs.existsSync(sessionDir)) fs.rmSync(sessionDir, { recursive: true, force: true });
            } catch (e) {
                console.log('⚠️ Failed to wipe Session folder:', e.message);
            }
            fs.mkdirSync(sessionDir, { recursive: true });
            return;
        }

        if (!fs.existsSync(sessionDir)) fs.mkdirSync(sessionDir, { recursive: true });

        // An API session UUID is not itself Baileys auth. Fetch the protected complete multi-file state explicitly.
        if (process.env.PAIR_API_URL && process.env.PAIR_API_TOKEN && process.env.SESSION) {
            const imported = await importPairSession();
            if (imported) return;
        }

        let sessionData = process.env.SESSION || '';
        if (!sessionData || sessionData === 'zokk' || sessionData === 'PASTE_YOUR_SESSION_ID_HERE' || sessionData.trim() === '') {
            if (fs.existsSync(sessionFilePath)) {
                const fileContent = fs.readFileSync(sessionFilePath, 'utf8').trim();
                if (fileContent && fileContent !== 'zokk') {
                    try {
                        const parsed = JSON.parse(fileContent);
                        const sid = parsed.SESSION_ID || parsed.session || parsed.SESSION || '';
                        if (sid && sid !== 'PASTE_YOUR_SESSION_ID_HERE' && sid.trim() !== '') sessionData = sid;
                    } catch {
                        if (fileContent.length > 50) sessionData = fileContent;
                    }
                    if (sessionData && sessionData !== 'zokk' && sessionData.trim() !== '') console.log('📁 Session loaded from session.json');
                }
            }
        }
        if (!sessionData || sessionData === 'zokk' || sessionData === 'PASTE_YOUR_SESSION_ID_HERE' || sessionData.trim() === '') {
            console.log('⚠️ No valid session found in SESSION env or session.json — will use existing Session/ files or show QR');
            return;
        }

        try {
            const decoded = Buffer.from(sessionData, 'base64').toString('utf8');
            if (!decoded.includes('{') || decoded.length < 100) {
                console.log('⚠️ SESSION value does not look like valid Baileys credentials — ignoring it');
                return;
            }
            JSON.parse(decoded);
            fs.writeFileSync(credsPath, decoded, { encoding: 'utf8', mode: 0o600 });
            console.log('✅ Legacy Base64 credentials saved to', credsPath);
        } catch (e) {
            console.log('Session is invalid (Base64/JSON decode failed): ' + e.message);
            return;
        }
    } catch (e) {
        console.log('Session is invalid: ' + e.message);
        return;
    }
}

module.exports = authenticationn;
