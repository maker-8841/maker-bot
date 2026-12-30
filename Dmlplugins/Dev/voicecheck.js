import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { diagnoseVoice } from '../../lib/elevenlabs.js';
import { bilingual } from '../../lib/language.js';

export default {
    name: 'voicecheck',
    aliases: ['checkvoice', 'elevencheck'],
    description: 'Diagnose ElevenLabs voice access. Owner only.',
    run: async (context) => {
        await ownerMiddleware(context, async () => {
            const { client, m } = context;
            await client.sendMessage(m.chat, { react: { text: '🔎', key: m.reactKey } }).catch(() => {});
            try {
                const result = await diagnoseVoice();
                const v1 = result.direct_get_voice;
                const v2 = result.v2_lookup_by_id;
                const named = result.v2_search_by_name.voices || [];
                const account = result.account;
                const members = result.workspace_members;
                const lines = [
                    'Voice ID: ' + result.requested_voice_id,
                    'Account HTTP: ' + account.http_status + ' | User ID: ' + (account.user_id || 'not returned') + ' | Workspace ID: ' + (account.workspace_id || 'not returned'),
                    'Direct GET /v1/voices/{id}: HTTP ' + v1.http_status + ' | found=' + v1.found,
                    'V2 lookup: HTTP ' + v2.http_status + ' | found=' + v2.found + ' | keys=' + v2.response_keys.join(','),
                    'Name search: HTTP ' + result.v2_search_by_name.http_status + ' | ' + named.length + ' result(s): ' + (named.map(x => (x.name || '?') + ' [' + (x.voice_id || '?') + ']').join('; ') || 'none'),
                    'Workspace members: HTTP ' + members.http_status + ' | accessible=' + members.accessible + ' | count=' + members.member_count + ' | current user member=' + members.current_user_is_member,
                    'Direct raw response: ' + JSON.stringify(v1.raw_response).slice(0, 900),
                    'V2 raw response: ' + result.raw_lookup_excerpt.v2_lookup_by_id
                ];
                await client.sendMessage(m.chat, { text: bilingual('UCHUNGUZI WA SAUTI', 'VOICE DIAGNOSTICS') + '\n\n' + lines.join('\n') }, { quoted: m });
                await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
            } catch (error) {
                await m.reply(bilingual('Ukaguzi umeshindwa', 'Diagnostic failed') + ': ' + String(error?.message || error).slice(0, 1000));
            }
        });
    }
};
