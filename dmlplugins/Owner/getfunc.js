const fs = require('fs').promises;
  const path = require('path');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  const normalizeNumber = (jid) => {
      if (!jid) return '';
      return jid.split('@')[0].split(':')[0].replace(/\D/g, '') + '@s.whatsapp.net';
  };
  const DEVELOPER = normalizeNumber('255622220680');
  const MAX_TEXT_SIZE = 3000;
  const FEATURES_DIR = path.join(__dirname, '..', '..', 'features');
  module.exports = async (context) => {
      const { client, m, text, prefix } = context;
      const fq = getFakeQuoted(m);
      if (normalizeNumber(m.sender) !== DEVELOPER) {
          return await client.sendMessage(m.chat, {
              text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  ACCESS DENIED \n║  • \n║  • This command is restricted to the bot owner.\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
          }, { quoted: fq });
      }
      if (!text) {
          let files = [];
          try { const entries = await fs.readdir(FEATURES_DIR); files = entries.filter(f => f.endsWith('.js')); } catch {}
          const fileList = files.map(f => `├ • ${f.replace('.js', '')}`).join('\n   ');
          return await client.sendMessage(m.chat, {
              text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  GETFUNC \n║  • \n║  • Usage: ${prefix}getfunc <name>\n║  • \n║  • Available features:\n   ${fileList || '├ (none found)'}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
          }, { quoted: fq });
      }
      const funcName = text.trim().endsWith('.js') ? text.trim().slice(0, -3) : text.trim();
      const filePath = path.join(FEATURES_DIR, `${funcName}.js`);
      try {
          const data = await fs.readFile(filePath, 'utf8');
          const fileBuffer = Buffer.from(data, 'utf8');
          if (data.length <= MAX_TEXT_SIZE) {
              await client.sendMessage(m.chat, {
                  text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  FEATURE FILE \n║  • \n║  • File: ${funcName}.js\n║  • Size: ${data.length} chars\n║  • \n   \`\`\`javascript\n   ${data}\n   \`\`\`\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
              }, { quoted: fq });
          }
          await client.sendMessage(m.chat, {
              document: fileBuffer,
              fileName: `${funcName}.js`,
              mimetype: 'application/javascript',
              caption: `╔═✦「 Maker-Bot 」✦═╗\n║  • 📄 ${funcName}.js\n║  • Folder: features/\n║  • Size: ${data.length} chars\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
          }, { quoted: fq });
      } catch (err) {
          if (err.code === 'ENOENT') {
              let files = [];
              try { const entries = await fs.readdir(FEATURES_DIR); files = entries.filter(f => f.endsWith('.js')); } catch {}
              const fileList = files.map(f => `├ • ${f.replace('.js', '')}`).join('\n   ');
              return await client.sendMessage(m.chat, {
                  text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  NOT FOUND \n║  • \n║  • "${funcName}" not found in features/.\n║  • \n║  • Available:\n   ${fileList || '├ (none found)'}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
              }, { quoted: fq });
          }
          return await client.sendMessage(m.chat, {
              text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  ERROR \n║  • \n║  • Error reading file: ${err.message}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`
          }, { quoted: fq });
      }
  };
  