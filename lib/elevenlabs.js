import googleTTS from 'google-tts-api';
const API_BASE = 'https://api.elevenlabs.io';

function parseJson(raw) {
    try { return raw ? JSON.parse(raw) : {}; } catch { return { raw_text: raw.slice(0, 1200) }; }
}
function detailMessage(payload, fallback) {
    const detail = payload && payload.detail;
    if (typeof detail === 'string') return detail;
    if (detail && typeof detail === 'object') return detail.message || detail.code || detail.type || fallback;
    return payload && payload.message || fallback;
}
async function requestJson(path, apiKey) {
    const response = await fetch(API_BASE + path, {
        method: 'GET',
        signal: AbortSignal.timeout(20000),
        headers: { 'xi-api-key': apiKey, 'Accept': 'application/json' }
    });
    const raw = await response.text();
    return { status: response.status, ok: response.ok, raw, body: parseJson(raw) };
}
function safeVoiceSummary(v) {
    return v ? {
        voice_id: v.voice_id || null,
        name: v.name || null,
        category: v.category || null,
        is_owner: typeof v.is_owner === 'boolean' ? v.is_owner : null,
        permission_on_resource: v.permission_on_resource || null,
        available_for_tiers: Array.isArray(v.available_for_tiers) ? v.available_for_tiers : []
    } : null;
}

export async function diagnoseVoice() {
    const apiKey = process.env.ELEVENLABS_API_KEY || process.env.ELEVENLABS_KEY || process.env.XI_API_KEY;
    const voiceId = (process.env.ELEVENLABS_VOICE_ID || process.env.ELEVENLABS_VOICE || process.env.VOICE_ID || '').trim();
    if (!apiKey || !voiceId) throw new Error('ElevenLabs configuration missing: API key or Voice ID is not set.');

    const encodedId = encodeURIComponent(voiceId);
    const results = await Promise.all([
        requestJson('/v1/user', apiKey),
        requestJson('/v1/voices/' + encodedId, apiKey),
        requestJson('/v2/voices?voice_ids=' + encodedId + '&page_size=100', apiKey),
        requestJson('/v2/voices?search=MAKERBOY%20BLACK&page_size=100', apiKey),
        requestJson('/v1/workspace/members', apiKey)
    ]);
    const account = results[0], direct = results[1], byId = results[2], byName = results[3], members = results[4];
    const directVoice = direct.ok && direct.body && direct.body.voice_id === voiceId ? direct.body : null;
    const listVoices = Array.isArray(byId.body && byId.body.voices) ? byId.body.voices : [];
    const byIdVoice = listVoices.find(v => String(v && v.voice_id || '').trim() === voiceId) || null;
    const namedVoices = Array.isArray(byName.body && byName.body.voices) ? byName.body.voices : [];
    const memberList = Array.isArray(members.body) ? members.body : [];
    const email = account.body && account.body.email ? String(account.body.email) : null;

    return {
        requested_voice_id: voiceId,
        account: {
            http_status: account.status,
            user_id: account.body && account.body.user_id || null,
            email_hint: email ? email.replace(/^(.).+(@.*)$/, '$1***$2') : null,
            workspace_id: account.body && (account.body.workspace_id || account.body.current_workspace_id) || null
        },
        direct_get_voice: {
            endpoint: '/v1/voices/{voice_id}',
            http_status: direct.status,
            found: !!directVoice,
            voice: safeVoiceSummary(directVoice),
            raw_response: direct.body
        },
        v2_lookup_by_id: {
            endpoint: '/v2/voices?voice_ids=...&page_size=100',
            http_status: byId.status,
            response_keys: Object.keys(byId.body || {}),
            total_count: byId.body && byId.body.total_count != null ? byId.body.total_count : null,
            has_more: byId.body && byId.body.has_more != null ? byId.body.has_more : null,
            found: !!byIdVoice,
            voice: safeVoiceSummary(byIdVoice),
            returned_voice_ids: listVoices.map(v => ({ voice_id: v && v.voice_id || null, name: v && v.name || null }))
        },
        v2_search_by_name: {
            http_status: byName.status,
            total_count: byName.body && byName.body.total_count != null ? byName.body.total_count : null,
            voices: namedVoices.map(safeVoiceSummary)
        },
        workspace_members: {
            http_status: members.status,
            accessible: members.ok,
            member_count: memberList.length,
            current_user_is_member: !!(account.body && account.body.user_id) && memberList.some(m => m && m.user_id === account.body.user_id),
            error: members.ok ? null : detailMessage(members.body, 'Workspace members endpoint unavailable')
        },
        raw_lookup_excerpt: {
            direct_get_voice: direct.raw.slice(0, 1200),
            v2_lookup_by_id: byId.raw.slice(0, 1600)
        }
    };
}

async function verifyVoiceAccess(apiKey, voiceId) {
    // Exact-ID Get Voice is the authoritative endpoint. The v2 list is only a cross-check.
    const direct = await requestJson('/v1/voices/' + encodeURIComponent(voiceId), apiKey);
    if (direct.ok && direct.body && direct.body.voice_id === voiceId) return direct.body;

    if (!direct.ok && direct.status !== 404) {
        throw new Error('ElevenLabs Get Voice failed (HTTP ' + direct.status + '): ' + detailMessage(direct.body, direct.raw.slice(0, 250)));
    }

    const params = new URLSearchParams();
    params.append('voice_ids', voiceId);
    params.set('page_size', '100');
    const list = await requestJson('/v2/voices?' + params.toString(), apiKey);
    if (list.ok && Array.isArray(list.body && list.body.voices)) {
        const match = list.body.voices.find(v => String(v && v.voice_id || '').trim() === voiceId);
        if (match) return match;
    }

    const exactDetail = direct.body && direct.body.detail || list.body && list.body.detail || null;
    const listCount = Array.isArray(list.body && list.body.voices) ? list.body.voices.length : null;
    throw new Error(
        'Voice "' + voiceId + '" is not accessible to this API key. Direct Get Voice: HTTP ' + direct.status +
        '; v2 lookup: HTTP ' + list.status +
        '; v2 response keys: ' + (Object.keys(list.body || {}).join(', ') || '(none)') +
        '; returned voices: ' + (listCount == null ? 'unknown' : listCount) +
        '; API detail: ' + (exactDetail ? JSON.stringify(exactDetail) : 'no detail returned') +
        '. This key can only inspect its active workspace. Run .voicecheck to compare direct lookup, v2 lookup, name search and workspace membership.'
    );
}

async function generateGoogleFallback(text, languageCode) {
    const langMap = { zh: 'zh-CN', ha: 'ha', yo: 'yo', am: 'am' };
    const lang = langMap[languageCode] || languageCode || 'en';
    const urls = googleTTS.getAllAudioUrls(String(text).trim(), { lang, slow: false, host: 'https://translate.google.com' });
    const chunks = [];
    for (const item of urls) {
        const response = await fetch(item.url, {
            signal: AbortSignal.timeout(30000),
            headers: { 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://translate.google.com/', 'Accept': '*/*' }
        });
        if (!response.ok) throw new Error('Google TTS HTTP ' + response.status);
        const chunk = Buffer.from(await response.arrayBuffer());
        if (chunk.length) chunks.push(chunk);
    }
    const audio = Buffer.concat(chunks);
    if (audio.length < 100) throw new Error('Google TTS returned empty audio.');
    return audio;
}

function splitTextIntoChunks(value, maxChars = 4500) {
    const input = String(value || '').trim();
    if (!input) return [];
    const chunks = [];
    let remaining = input;
    while (remaining.length > maxChars) {
        const spaceCut = remaining.lastIndexOf(' ', maxChars);
        const sentenceCut = Math.max(
            remaining.lastIndexOf('. ', maxChars),
            remaining.lastIndexOf('! ', maxChars),
            remaining.lastIndexOf('? ', maxChars),
            remaining.lastIndexOf('。', maxChars)
        );
        let cut = sentenceCut > maxChars * 0.55 ? sentenceCut + 1 : spaceCut;
        if (cut < maxChars * 0.5) cut = maxChars;
        chunks.push(remaining.slice(0, cut).trim());
        remaining = remaining.slice(cut).trim();
    }
    if (remaining) chunks.push(remaining);
    return chunks;
}

export async function generateSpeech(text, options = {}) {
    const cleanText = String(text || '').trim();
    if (!cleanText) throw new Error('Please provide text.');
    const languageCode = String(options.languageCode || 'en').trim().toLowerCase();
    const apiKey = process.env.ELEVENLABS_API_KEY || process.env.ELEVENLABS_KEY || process.env.XI_API_KEY;
    const voiceId = (process.env.ELEVENLABS_VOICE_ID || process.env.ELEVENLABS_VOICE || process.env.VOICE_ID || '').trim();

    try {
        if (!apiKey || !voiceId) throw new Error('ElevenLabs API key or Voice ID is not configured.');
        const voice = await verifyVoiceAccess(apiKey, voiceId);
        // Eleven v3 is required for Swahili; use multilingual v2 for other languages.
        const modelId = languageCode === 'sw' ? 'eleven_v3' : 'eleven_multilingual_v2';
        const textChunks = splitTextIntoChunks(cleanText);
        if (!textChunks.length) throw new Error('Please provide text.');

        const requestBody = { text: '', model_id: modelId };
        if (modelId === 'eleven_v3') requestBody.language_code = languageCode;
        else requestBody.voice_settings = { stability: 0.55, similarity_boost: 0.80, style: 0.30, use_speaker_boost: true };

        const audioParts = [];
        for (let index = 0; index < textChunks.length; index++) {
            requestBody.text = textChunks[index];
            const response = await fetch(API_BASE + '/v1/text-to-speech/' + encodeURIComponent(voiceId) + '?output_format=mp3_44100_128', {
                method: 'POST', signal: AbortSignal.timeout(60000),
                headers: { 'xi-api-key': apiKey, 'Content-Type': 'application/json', 'Accept': 'audio/mpeg' },
                body: JSON.stringify(requestBody)
            });
            if (!response.ok) {
                const raw = await response.text();
                const payload = parseJson(raw);
                throw new Error('ElevenLabs HTTP ' + response.status + ' (part ' + (index + 1) + ' of ' + textChunks.length + '): ' + detailMessage(payload, raw.slice(0, 250)));
            }
            const audioPart = Buffer.from(await response.arrayBuffer());
            if (!audioPart.length) throw new Error('ElevenLabs returned empty audio for part ' + (index + 1) + '.');
            audioParts.push(audioPart);
        }
        return Buffer.concat(audioParts);
    } catch (elevenError) {
        console.warn('[TTS] ElevenLabs failed; switching to Google TTS fallback:', elevenError?.message || elevenError);
        try {
            const audio = await generateGoogleFallback(cleanText, languageCode);
            console.log('[TTS] Google fallback generated audio successfully.');
            return audio;
        } catch (googleError) {
            throw new Error('ElevenLabs failed (' + (elevenError?.message || elevenError) + '). Google TTS fallback also failed (' + (googleError?.message || googleError) + ').');
        }
    }
}
