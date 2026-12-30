import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LANG_FILE = path.join(__dirname, '..', 'database', 'language.json');
const DEFAULT_LANG = 'en';
const SUPPORTED_LANGS = {
    en: 'English', sw: 'Swahili', es: 'Spanish', fr: 'French', de: 'German',
    pt: 'Portuguese', ar: 'Arabic', hi: 'Hindi', zh: 'Chinese', ja: 'Japanese',
    ko: 'Korean', ru: 'Russian', tr: 'Turkish', id: 'Indonesian',
    ha: 'Hausa', yo: 'Yoruba', am: 'Amharic'
};
let _currentLang = DEFAULT_LANG;
try {
    if (fs.existsSync(LANG_FILE)) {
        const data = JSON.parse(fs.readFileSync(LANG_FILE, 'utf8'));
        if (data.lang && SUPPORTED_LANGS[data.lang]) _currentLang = data.lang;
    }
} catch { _currentLang = DEFAULT_LANG; }
function _save() {
    try {
        fs.mkdirSync(path.dirname(LANG_FILE), { recursive: true });
        fs.writeFileSync(LANG_FILE, JSON.stringify({ lang: _currentLang }, null, 2));
    } catch {}
}
export function setLanguage(lang) {
    if (!lang || !SUPPORTED_LANGS[lang]) return false;
    _currentLang = lang;
    _save();
    return true;
}
export function getLanguage() { return _currentLang; }
export function getSupportedLanguages() { return { ...SUPPORTED_LANGS }; }
export function bilingual(sw, en) { return '🇹🇿 ' + sw + '\n🇬🇧 ' + en; }
const TRANSLATIONS = {
    en: {
        greetings: { morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening', night: 'Good night' },
        errors: { ownerOnly: 'Owner only command.', adminOnly: 'Admin privileges are required.', botAdmin: 'I need admin rights to obey.', groupOnly: 'This command only works in groups.', failed: 'The operation failed.' },
        common: { enabled: 'ENABLED', disabled: 'DISABLED', success: 'Done', failed: 'Failed', loading: 'Loading...', wait: 'Please wait...' },
        welcome: { welcome: 'Welcome', goodbye: 'Goodbye' }
    },
    sw: {
        greetings: { morning: 'Habari za asubuhi', afternoon: 'Habari za mchana', evening: 'Habari za jioni', night: 'Usiku mwema' },
        errors: { ownerOnly: 'Amri hii inaruhusiwa kwa mmiliki pekee.', adminOnly: 'Unahitaji ruhusa za msimamizi.', botAdmin: 'Bot inahitaji ruhusa za msimamizi.', groupOnly: 'Amri hii inafanya kazi kwenye makundi pekee.', failed: 'Operesheni imeshindwa.' },
        common: { enabled: 'IMEWASHWA', disabled: 'IMEZIMWA', success: 'Imefanikiwa', failed: 'Imeshindwa', loading: 'Inapakia...', wait: 'Tafadhali subiri...' },
        welcome: { welcome: 'Karibu', goodbye: 'Kwa heri' }
    }
};
export function t(key, section = 'common') {
    const langData = TRANSLATIONS[_currentLang] || TRANSLATIONS[DEFAULT_LANG];
    return langData?.[section]?.[key] || TRANSLATIONS[DEFAULT_LANG]?.[section]?.[key] || key;
}
export function getGreeting() {
    const hour = new Date().getHours();
    const translations = TRANSLATIONS[_currentLang] || TRANSLATIONS[DEFAULT_LANG];
    const greetings = translations?.greetings || TRANSLATIONS[DEFAULT_LANG].greetings;
    if (hour >= 5 && hour < 12) return greetings.morning;
    if (hour >= 12 && hour < 17) return greetings.afternoon;
    if (hour >= 17 && hour < 21) return greetings.evening;
    return greetings.night;
}
