import axios from 'axios';
import { sendInteractive } from '../../lib/sendInteractive.js';

const MODEL_ENDPOINT = 'wan/v2.6/text-to-video';
const activeJobs = new Set();
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

function parseRequest(raw) {
    let prompt = String(raw || '').trim();
    const durationMatch = prompt.match(/(?:^|\\s)--duration=(5|10|15)(?=\\s|$)/i);
    const resolutionMatch = prompt.match(/(?:^|\\s)--resolution=(720p|1080p)(?=\\s|$)/i);
    const ratioMatch = prompt.match(/(?:^|\\s)--ratio=(16:9|9:16|1:1|4:3|3:4)(?=\\s|$)/i);
    const duration = durationMatch ? durationMatch[1] : '5';
    const resolution = resolutionMatch ? resolutionMatch[1] : '720p';
    const aspect_ratio = ratioMatch ? ratioMatch[1] : '16:9';
    prompt = prompt
        .replace(/(?:^|\\s)--duration=(?:5|10|15)(?=\\s|$)/i, ' ')
        .replace(/(?:^|\\s)--resolution=(?:720p|1080p)(?=\\s|$)/i, ' ')
        .replace(/(?:^|\\s)--ratio=(?:16:9|9:16|1:1|4:3|3:4)(?=\\s|$)/i, ' ')
        .trim();
    return { prompt, duration, resolution, aspect_ratio };
}

export default {
    name: 'aivideo',
    aliases: ['videoai', 'texttovideo', 'genvideoai'],
    description: 'Generate a real AI video from a text prompt using Wan 2.6',
    run: async ({ client, m, text, Owner, prefix }) => {
        const sender = String(m.sender || m.chat);
        if (!Owner) {
            return sendInteractive(client, m,
                '🔐 AI VIDEO bado iko kwenye majaribio ya owner pekee. Tutafungua kwa users baada ya kuweka mfumo wa tokens na malipo.');
        }

        const apiKey = process.env.FAL_KEY || process.env.FAL_API_KEY;
        if (!apiKey) {
            return sendInteractive(client, m,
                '⚙️ AI VIDEO haijaunganishwa bado. Weka FAL_KEY kwenye Heroku Config Vars. Usitume API key kwenye WhatsApp au hapa kwenye chat.');
        }

        const { prompt, duration, resolution, aspect_ratio } = parseRequest(text);
        if (!prompt) {
            return sendInteractive(client, m,
                '🎬 MAKER-BOT AI VIDEO (WAN 2.6)\n\n' +
                'Matumizi:\n' +
                prefix + 'aivideo maelezo ya video\n\n' +
                'Chaguo:\n' +
                '--duration=5 | 10 | 15\n' +
                '--resolution=720p | 1080p\n' +
                '--ratio=16:9 | 9:16 | 1:1 | 4:3 | 3:4\n\n' +
                'Mfano:\n' +
                prefix + 'aivideo A cinematic view of Mount Kilimanjaro at sunrise --duration=5 --resolution=720p --ratio=16:9\n\n' +
                'Jaribio la kwanza: sekunde 5, 720p. Gharama ya provider ni takriban $0.50 kwa video hiyo.');
        }
        if (prompt.length > 1500) {
            return client.sendMessage(m.chat, { text: 'Prompt ni ndefu sana. Punguza hadi herufi 1,500.' });
        }
        if (activeJobs.has(sender)) {
            return client.sendMessage(m.chat, { text: 'Tayari una video inayotengenezwa. Subiri imalizike kabla ya kuanzisha nyingine.' });
        }

        activeJobs.add(sender);
        try {
            const seconds = Number(duration);
            const estimatedUsd = (seconds * (resolution === '1080p' ? 0.15 : 0.10)).toFixed(2);
            await client.sendMessage(m.chat, {
                text: '🎬 *MAKER-BOT AI VIDEO imeanza*\n\n' +
                    'Model: Wan 2.6\nMuda: ' + duration + 's\nUbora: ' + resolution + '\nRatio: ' + aspect_ratio +
                    '\nMakadirio ya API: $' + estimatedUsd +
                    '\n\nNinatengeneza video. Inaweza kuchukua dakika chache...'
            });

            const submitted = await axios.post('https://queue.fal.run/' + MODEL_ENDPOINT, {
                prompt,
                duration,
                resolution,
                aspect_ratio
            }, {
                headers: { Authorization: 'Key ' + apiKey, 'Content-Type': 'application/json' },
                timeout: 30000
            });

            const { request_id, status_url, response_url, cancel_url } = submitted.data || {};
            if (!request_id || !status_url || !response_url) {
                throw new Error('Provider hakurudisha request ID/status/result URL inayotarajiwa.');
            }

            const startedAt = Date.now();
            let lastNotice = startedAt;
            let completed = false;
            while (Date.now() - startedAt < 12 * 60 * 1000) {
                await sleep(5000);
                const statusResponse = await axios.get(status_url, {
                    headers: { Authorization: 'Key ' + apiKey },
                    timeout: 20000
                });
                const status = statusResponse.data || {};

                if (status.status === 'COMPLETED') {
                    if (status.error) throw new Error(String(status.error));
                    completed = true;
                    break;
                }
                if (status.status === 'FAILED' || status.status === 'CANCELLED') {
                    throw new Error(status.error || ('Generation status: ' + status.status));
                }
                if (Date.now() - lastNotice >= 45000) {
                    await client.sendMessage(m.chat, {
                        text: status.status === 'IN_QUEUE'
                            ? '⏳ Video yako bado inasubiri nafasi kwenye foleni ya AI...'
                            : '🎞️ AI inaendelea kutengeneza video yako...'
                    });
                    lastNotice = Date.now();
                }
            }

            if (!completed) {
                if (cancel_url) await axios.put(cancel_url, {}, {
                    headers: { Authorization: 'Key ' + apiKey },
                    timeout: 10000
                }).catch(() => {});
                throw new Error('Video imechukua zaidi ya dakika 12. Jaribu tena baadaye; angalia matumizi ya provider kabla ya kurudia.');
            }

            const resultResponse = await axios.get(response_url, {
                headers: { Authorization: 'Key ' + apiKey },
                timeout: 30000
            });
            const videoUrl = resultResponse.data?.video?.url;
            if (!videoUrl) throw new Error('AI imekamilisha request lakini haikurudisha video URL.');

            const videoResponse = await axios.get(videoUrl, {
                responseType: 'arraybuffer',
                timeout: 120000,
                maxContentLength: 80 * 1024 * 1024
            });
            const videoBuffer = Buffer.from(videoResponse.data);
            if (!videoBuffer.length) throw new Error('Video iliyorejeshwa haina data.');

            await client.sendMessage(m.chat, {
                video: videoBuffer,
                mimetype: 'video/mp4',
                caption: '✅ *MAKER-BOT AI VIDEO IMEKAMILIKA*\n\n' +
                    'Model: Wan 2.6\nMuda: ' + duration + 's\nUbora: ' + resolution +
                    '\nPrompt: ' + prompt.slice(0, 500) + '\n\n🤖 MAKER-BOT | MAKER TECH'
            });
        } catch (error) {
            const detail = String(error?.response?.data?.detail || error?.response?.data?.error || error?.message || 'Unknown error').slice(0, 500);
            console.error('[MAKER AI VIDEO]', detail);
            await client.sendMessage(m.chat, {
                text: '❌ *AI VIDEO imeshindwa kutengenezwa.*\n\nSababu: ' + detail +
                    '\n\nHakuna haja ya kurudia mara nyingi kabla ya kukagua hali ya API na salio la provider.'
            });
        } finally {
            activeJobs.delete(sender);
        }
    }
};
