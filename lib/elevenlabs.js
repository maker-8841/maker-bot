const API_BASE = 'https://api.elevenlabs.io';

function readApiError(payload, fallback) {
    const detail = payload?.detail;
    if (typeof detail === 'string') return detail;
    if (detail && typeof detail === 'object') {
        return detail.message || detail.code || detail.type || fallback;
    }
    return payload?.message || fallback;
}

async function verifyVoiceAccess(apiKey, voiceId) {
    const params = new URLSearchParams({
        voice_ids: voiceId,
        page_size: '100'
    });

    const response = await fetch(`${API_BASE}/v2/voices?${params.toString()}`, {
        method: 'GET',
        signal: AbortSignal.timeout(20000),
        headers: {
            'xi-api-key': apiKey,
            'Accept': 'application/json'
        }
    });

    const raw = await response.text();
    let payload;

    try {
        payload = raw ? JSON.parse(raw) : {};
    } catch {
        throw new Error(`ElevenLabs voice lookup returned non-JSON data (HTTP ${response.status}).`);
    }

    if (!response.ok) {
        const message = readApiError(payload, raw.slice(0, 250));
        throw new Error(`ElevenLabs voice lookup failed (HTTP ${response.status}): ${message}`);
    }

    // HTTP 200 is not enough: the documented v2 response must contain a voices array.
    if (!payload || !Array.isArray(payload.voices)) {
        const keys = payload && typeof payload === 'object'
            ? Object.keys(payload).join(', ') || '(none)'
            : typeof payload;
        throw new Error(`Unexpected ElevenLabs v2 response: expected "voices" array; received keys/type: ${keys}.`);
    }

    const voice = payload.voices.find(item =>
        item && String(item.voice_id || '').trim() === voiceId
    );

    if (!voice) {
        throw new Error(
            `Voice ID "${voiceId}" was NOT returned by ElevenLabs for this API key. HTTP 200 only means the lookup request succeeded; it does not prove the voice exists or is accessible. Check that this exact ID was copied from My Voices > More actions > Copy Voice ID, and that ELEVENLABS_API_KEY belongs to the same ElevenLabs account/workspace where the voice was created.`
        );
    }

    return voice;
}

export async function generateSpeech(text) {
    const apiKey = process.env.ELEVENLABS_API_KEY || process.env.ELEVENLABS_KEY || process.env.XI_API_KEY;
    const voiceId = (
        process.env.ELEVENLABS_VOICE_ID ||
        process.env.ELEVENLABS_VOICE ||
        process.env.VOICE_ID ||
        ''
    ).trim();

    if (!apiKey || !voiceId) {
        throw new Error('ElevenLabs configuration missing. Set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID in Heroku Config Vars.');
    }
    if (!text || !String(text).trim()) throw new Error('Please provide text.');

    // Confirm that this API key can see this exact voice before requesting audio.
    const voice = await verifyVoiceAccess(apiKey, voiceId);

    const response = await fetch(
        `${API_BASE}/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
        {
            method: 'POST',
            signal: AbortSignal.timeout(60000),
            headers: {
                'xi-api-key': apiKey,
                'Content-Type': 'application/json',
                'Accept': 'audio/mpeg'
            },
            body: JSON.stringify({
                text: String(text).trim(),
                model_id: 'eleven_multilingual_v2',
                voice_settings: {
                    stability: 0.55,
                    similarity_boost: 0.80,
                    style: 0.30,
                    use_speaker_boost: true
                }
            })
        }
    );

    if (!response.ok) {
        const raw = await response.text();
        let payload;
        try { payload = JSON.parse(raw); } catch { payload = null; }

        const message = readApiError(payload, raw.slice(0, 300));
        if (response.status === 402) {
            throw new Error(`ElevenLabs payment/plan restriction for voice "${voice.name || voiceId}": ${message}`);
        }
        if (response.status === 403) {
            throw new Error(`ElevenLabs denied access to voice "${voice.name || voiceId}". Check plan/workspace permissions: ${message}`);
        }
        if (response.status === 404) {
            throw new Error(`ElevenLabs could not use voice "${voice.name || voiceId}" for text-to-speech: ${message}`);
        }
        throw new Error(`ElevenLabs TTS error (HTTP ${response.status}): ${message}`);
    }

    const audio = Buffer.from(await response.arrayBuffer());
    if (!audio.length) throw new Error('ElevenLabs returned an empty audio file.');
    return audio;
}
