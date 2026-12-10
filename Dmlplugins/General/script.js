import { generateWAMessageFromContent, proto } from '@whiskeysockets/baileys';
import { sendInteractive } from '../../lib/sendInteractive.js';

export default {
  name: 'script',
  aliases: ['repo', 'source', 'git', 'gh', 'src', 'code', 'sourcecode'],
  description: 'Show GitHub repository info for Maker Bot',
  run: async (context) => {
    const { client, m, botname, prefix = '' } = context;
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

    try {
      const repoUrl = 'https://api.github.com/repos/maker-8841/maker-bot';
      const response = await fetch(repoUrl);
      const repoData = await response.json();

      if (!response.ok) {
        throw new Error('Failed to fetch repository data');
      }

      const repoInfo = {
        stars: repoData.stargazers_count,
        forks: repoData.forks_count,
        lastUpdate: repoData.updated_at,
        owner: repoData.owner.login,
        createdAt: repoData.created_at,
        htmlUrl: repoData.html_url
      };

      const createdDate = new Date(repoInfo.createdAt).toLocaleDateString('en-GB');
      const lastUpdateDate = new Date(repoInfo.lastUpdate).toLocaleDateString('en-GB');

      const replyText = `╭─❏ 「 Repository」
│ 🔗 GitHub:
│ https://github.com/maker-8841/maker-bot
│ 
│ 🌐 MainBot Site:
│ 
│ 
│ ⭐ Stars : ${repoInfo.stars}
│ 🍴 Forks : ${repoInfo.forks}
│ 📅 Created : ${createdDate}
│ 🔄 Last Update : ${lastUpdateDate}
│ 👤 Owner : ${repoInfo.owner}
╰───────────────
> Tech`;

      await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });

      try {
        const msg = generateWAMessageFromContent(m.chat, proto.Message.fromObject({
          interactiveMessage: {
            body: { text: replyText },
            footer: { text: '©𝐏𝐨𝐰𝐞𝐫𝐞𝐝 𝐁𝐲 Maker Tech' },
            header: { hasMediaAttachment: false },
            contextInfo: {
              externalAdReply: {
                showAdAttribution: false,
                title: `${botname}`,
                body: `Maker Bot-Hosting🟩`,
                sourceUrl: `https://©𝐏𝐨𝐰𝐞𝐫𝐞𝐝 𝐁𝐲 Maker Tech`,
                mediaType: 1,
                renderLargerThumbnail: true
              }
            },
            nativeFlowMessage: {
              buttons: [
                {
                  name: 'cta_url',
                  buttonParamsJson: JSON.stringify({
                    display_text: 'GitHub Repo',
                    url: repoInfo.htmlUrl,
                    merchant_url: repoInfo.htmlUrl
                  })
                },
                {
                  name: 'cta_url',
                  buttonParamsJson: JSON.stringify({
                    display_text: 'Open-Maker Bot-Hosting',
                    url: 'https://©𝐏𝐨𝐰𝐞𝐫𝐞𝐝 𝐁𝐲 Maker Tech',
                    merchant_url: 'https://©𝐏𝐨𝐰𝐞𝐫𝐞𝐝 𝐁𝐲 Maker Tech'
                  })
                }
              ]
            }
          }
        }), { userJid: client.user.id });
        await client.relayMessage(m.chat, msg.message, { messageId: msg.key.id });
      } catch {
        await client.sendMessage(m.chat, {
          text: replyText,
          viewOnce: true,
          contextInfo: {
            externalAdReply: {
              showAdAttribution: false,
              title: `${botname}`,
              body: `Maker Bot-Hosting`,
              sourceUrl: `https://©𝐏𝐨𝐰𝐞𝐫𝐞𝐝 𝐁𝐲 Maker Tech`,
              mediaType: 1,
              renderLargerThumbnail: true
            }
          }
        });
      }

    } catch (error) {
      await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
      await sendInteractive(client, m, `╭─❏ 「 Eʀʀᴏʀ」
│ Couldn't fetch repo data\n│ ${error.message}\n╰───────────────\n> ©𝐏𝐨𝐰𝐞𝐫𝐞𝐝 𝐁𝐲 Tech`);
    }
  }
};