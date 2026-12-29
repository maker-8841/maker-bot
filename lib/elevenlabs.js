const API_URL = 'https://api.elevenlabs.io/v1/text-to-speech';

export async function generateSpeech(text) {
    const apiKey = process.env.ELEVENLABS_API_KEY || process.env.ELEVENLABS_KEY || process.env.XI_API_KEY;
    const voiceId = process.env.ELEVENLABS_VOICE_ID || process.env.ELEVENLABS_VOICE || process.env.VOICE_ID;

    if (!apiKey || !voiceId) {
        throw new Error('ElevenLabs API configuration missing.');
    }

    if (!text || !text.trim()) {
        throw new Error('Please provide text.');
    }

    const response = await fetch(
        `${API_URL}/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
        { signal: AbortSignal.timeout(60000),
        {
            method: 'POST',
            headers: {
                'xi-api-key': apiKey,
                'Content-Type': 'application/json',
                'Accept': 'audio/mpeg'
            },
            body: JSON.stringify({
                text: text.trim(),
                model_id: 'eleven_multilingual_v2',
                voice_settings: {
                    stability: 0.55,
                    similarity_boost: 0.80,
                    style: 0.30,
                    use_speaker_boost: true
                }
            })
        }
        }
    );

    if (!response.ok) {
        const error = await response.text();
        throw new Error(`ElevenLabs Error: ${error.slice(0, 300)}`);
    }

    return Buffer.from(await response.arrayBuffer());
}
