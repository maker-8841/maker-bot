const { getSettings, updateSetting } = require('../../Database/config');
  const { getFakeQuoted } = require('../../lib/fakeQuoted');
  const DEV_NUMBER = '255622220680';
  module.exports = {
      name: 'dmlai',
      aliases: ['devai', 'dmlagent'],
      description: 'Toggle DmlAgent GitHub AI (dev only)',
      run: async (context) => {
          const { client, m, args, prefix } = context;
          const fq = getFakeQuoted(m);
          const senderNum = (m.sender || '').split('@')[0].split(':')[0];
          const fmt = (title, lines) => {
              const body = (Array.isArray(lines) ? lines : [lines]).map(l => `├ ${l}`).join('\n   ');
              return `╔═✦「 Maker-Bot 」✦═╗\n   ║  ${title} \n║  • \n   ${body}\n   ╚═✦══════════════✦═╝\n   > ©Powered by Maker-Bot`;
          };
          if (senderNum !== DEV_NUMBER) {
              return client.sendMessage(m.chat, {
                  text: fmt('DMLAGENT', ['Access denied.', 'Dev-only feature. Not your toy.'])
              }, { quoted: fq });
          }
          try {
              const settings = await getSettings();
              const value = (args[0] || '').toLowerCase();
              if (value === 'on' || value === 'off') {
                  const newState = value === 'on';
                  await updateSetting('dmlagent', newState);
                  await client.sendMessage(m.chat, { react: { text: '⚙️', key: m.key } });
                  return client.sendMessage(m.chat, {
                      text: fmt('DMLAGENT', newState
                          ? ['Status: ✅ ON', 'GitHub AI agent active. Just text me GitHub tasks.']
                          : ['Status: ❌ OFF', 'GitHub AI disabled.'])
                  }, { quoted: fq });
              }
              const isOn = settings.dmlagent === true || settings.dmlagent === 'true';
              return client.sendMessage(m.chat, {
                  text: fmt('DMLAGENT', [
                      `Status: ${isOn ? '✅ ON' : '❌ OFF'}`,
                      'Handles: create/delete/rename repos, upload files,',
                      '         list branches, create issues, star repos',
                      '',
                      `Toggle: ${prefix}dmlai on  /  ${prefix}dmlai off`,
                      'Say "clear conversation" to reset memory'
                  ])
              }, { quoted: fq });
          } catch {
              client.sendMessage(m.chat, { text: fmt('DMLAGENT', 'something broke. try again.') }, { quoted: fq });
          }
      }
  };
  