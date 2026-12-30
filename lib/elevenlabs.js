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

function splitTextIntoChunks(value, maxChars = 4500) {
    const text = String(value || '').trim();
    if (!text) return [];
    const chunks = [];
    let remaining = text;
    while (remaining.length > maxChars) {
        let cut = remaining.lastIndexOf(' ', maxChars);
        const sentenceCut = Math.max(
            remaining.lastIndexOf('. ', maxChars),
            remaining.lastIndexOf('! ', maxChars),
            remaining.lastIndexOf('? ', maxChars),
            remaining.lastIndexOf('。', maxChars)
        );
        if (sentenceCut > maxChars * 0.55) cut = sentenceCut + 1;
        if (cut < maxChars * 0.5) cut = maxChars;
        chunks.push(remaining.slice(0, cut).trim());
        remaining = remaining.slice(cut).trim();
    }
    if (remaining) chunks.push(remaining);
    return chunks;
}

export async function generateSpeech(text, options = {}) {
    const apiKey = process.env.ELEVENLABS_API_KEY || process.env.ELEVENLABS_KEY || process.env.XI_API_KEY;
    const voiceId = (process.env.ELEVENLABS_VOICE_ID || process.env.ELEVENLABS_VOICE || process.env.VOICE_ID || '').trim();
    if (!apiKey || !voiceId) throw new Error('ElevenLabs configuration missing. Set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID in Heroku Config Vars.');
    if (!text || !String(text).trim()) throw new Error('Please provide text.');
    const textChunks = splitTextIntoChunks(text);
    if (!textChunks.length) throw new Error('Please provide text.');

    const voice = await verifyVoiceAccess(apiKey, voiceId);
    const languageCode = String(options.languageCode || 'en').trim().toLowerCase();

    // Multilingual v2 does not accept language_code and does not support Swahili.
    // Use Eleven v3 for Swahili, which supports the "sw" language code.
    const modelId = languageCode ? 'eleven_v3' : 'eleven_multilingual_v2';
    const requestBody = {
        text: '',
        model_id: modelId
    };

    // Only pass language_code to models that support it. For multilingual v2,
    // allow the model to detect the language from the text automatically.
    if (modelId === 'eleven_v3' && languageCode) {
        requestBody.language_code = languageCode;
    }

    // Keep the existing voice ID. Avoid sending v2-specific voice settings to v3.
    if (modelId === 'eleven_multilingual_v2') {
        requestBody.voice_settings = { stability: 0.55, similarity_boost: 0.80, style: 0.30, use_speaker_boost: true };
    }

    const audioParts = [];
    for (let index = 0; index < textChunks.length; index++) {
        requestBody.text = textChunks[index];
        const response = await fetch(API_BASE + '/v1/text-to-speech/' + encodeURIComponent(voiceId) + '?output_format=mp3_44100_128', {
            method: 'POST',
            signal: AbortSignal.timeout(60000),
            headers: { 'xi-api-key': apiKey, 'Content-Type': 'application/json', 'Accept': 'audio/mpeg' },
            body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
            const raw = await response.text();
            const payload = parseJson(raw);
            const message = detailMessage(payload, raw.slice(0, 300));
            const part = ' (part ' + (index + 1) + ' of ' + textChunks.length + ')';
            if (response.status === 402) throw new Error('ElevenLabs payment/plan restriction for voice "' + (voice.name || voiceId) + '"' + part + ': ' + message);
            if (response.status === 403) throw new Error('ElevenLabs denied access to voice "' + (voice.name || voiceId) + '"' + part + ': ' + message);
            if (response.status === 404) throw new Error('ElevenLabs could not use voice "' + (voice.name || voiceId) + '"' + part + ': ' + message);
            throw new Error('ElevenLabs TTS error (HTTP ' + response.status + ')' + part + ': ' + message);
        }
        const audio = Buffer.from(await response.arrayBuffer());
        if (!audio.length) throw new Error('ElevenLabs returned an empty audio file for part ' + (index + 1) + '.');
        audioParts.push(audio);
    }
    return Buffer.concat(audioParts);
}
