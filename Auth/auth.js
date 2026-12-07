const fs = require('fs');
const path = require('path');

async function authenticationn() {
    try {
        // Must match Dml/index.js sessionName = path.join(__dirname, 'Session') => /app/Dml/Session
        const sessionDir = path.join(__dirname, '..', 'Dml', 'Session');
        const credsPath = path.join(sessionDir, 'creds.json');
        const sessionFilePath = path.join(__dirname, '..', 'session.json');

        // FORCE_NEW_SESSION=true → wipe everything so a fresh QR is generated
        if (process.env.FORCE_NEW_SESSION === 'true' || process.env.FORCE_NEW_SESSION === '1') {
            console.log('🧹 FORCE_NEW_SESSION is set — wiping Session folder and ignoring SESSION env');
            try {
                if (fs.existsSync(sessionDir)) {
                    fs.rmSync(sessionDir, { recursive: true, force: true });
                }
            } catch (e) {
                console.log('⚠️ Failed to wipe Session folder:', e.message);
            }
            fs.mkdirSync(sessionDir, { recursive: true });
            return; // do not load any old session
        }

        if (!fs.existsSync(sessionDir)) {
            fs.mkdirSync(sessionDir, { recursive: true });
        }

        let sessionData = process.env.SESSION || '';

        // Treat empty / placeholder values as "no session"
        if (!sessionData || sessionData === 'zokk' || sessionData === 'PASTE_YOUR_SESSION_ID_HERE' || sessionData.trim() === '') {
            if (fs.existsSync(sessionFilePath)) {
                const fileContent = fs.readFileSync(sessionFilePath, 'utf8').trim();
                if (fileContent && fileContent !== 'zokk') {
                    try {
                        const parsed = JSON.parse(fileContent);
                        const sid = parsed.SESSION_ID || parsed.session || parsed.SESSION || '';
                        if (sid && sid !== 'PASTE_YOUR_SESSION_ID_HERE' && sid.trim() !== '') {
                            sessionData = sid;
                        }
                    } catch {
                        // raw base64 in the file
                        if (fileContent.length > 50) {
                            sessionData = fileContent;
                        }
                    }
                    if (sessionData && sessionData !== 'zokk' && sessionData.trim() !== '') {
                        console.log('📁 Session loaded from session.json');
                    }
                }
            }
        }

        if (!sessionData || sessionData === 'zokk' || sessionData === 'PASTE_YOUR_SESSION_ID_HERE' || sessionData.trim() === '') {
            console.log('⚠️ No valid session found in SESSION env or session.json — will use existing Session/ files or show QR');
            return;
        }

        // Validate it looks like base64 before writing
        try {
            const decoded = Buffer.from(sessionData, 'base64').toString('utf8');
            // Basic sanity check: creds.json should contain "noiseKey" or "me" or similar
            if (!decoded.includes('{') || decoded.length < 100) {
                console.log('⚠️ SESSION value does not look like valid Baileys credentials — ignoring it');
                return;
            }
            fs.writeFileSync(credsPath, decoded, 'utf8');
            console.log('✅ Session saved to', credsPath);
        } catch (e) {
            console.log('Session is invalid (base64 decode failed): ' + e.message);
            return;
        }
    } catch (e) {
        console.log('Session is invalid: ' + e);
        return;
    }
}

module.exports = authenticationn;
