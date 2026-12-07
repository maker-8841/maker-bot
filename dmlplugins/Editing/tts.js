const { getFakeQuoted } = require('../../lib/fakeQuoted');
  module.exports = async (context) => {
    const { client, m, text } = context;
    const fq = getFakeQuoted(m);
    const googleTTS = require('google-tts-api');
    if (!text) return m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  TTS \n║  • \n║  • Where is the text for conversion?\n║  • Can\'t you read instructions?\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.key } });
    try {
      const url = googleTTS.getAudioUrl(text, {
        lang: 'hi-IN',
        slow: false,
        host: 'https://translate.google.com',
      });
      await client.sendMessage(m.chat, { audio: { url:url},mimetype:'audio/mp4', ptt: true }, { quoted: fq });
      await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } });
    } catch (e) {
      await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
      m.reply('╔═✦「 Maker-Bot 」✦═╗\n   ║  TTS ERROR \n║  • \n║  • TTS failed. Try again.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot');
    }
    }