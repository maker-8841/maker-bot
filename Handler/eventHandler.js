const { getGroupSettings, getSudoUsers, resetWarn } = require("../Database/config");
  const DEVELOPER_NUMBER = "255622220680";
  const normalizeJid = (jid) => {
      if (!jid) return '';
      return jid.split('@')[0].split(':')[0].replace(/\D/g, '') + '@s.whatsapp.net';
  };
  const isDeveloper = (jid) => {
      if (!jid) return false;
      return jid.split('@')[0].split(':')[0].replace(/\D/g, '') === DEVELOPER_NUMBER;
  };
  const Events = async (client, event, pict) => {
      const botJid = normalizeJid(await client.decodeJid(client.user.id));
      try {
          const metadata = await client.groupMetadata(event.id);
          const participants = event.participants;
          const desc = metadata.desc || "Some boring group, I guess.";
          const groupSettings = await getGroupSettings(event.id);
          const welcomeEnabled = groupSettings?.welcome === true || groupSettings?.welcome === 1;
          const goodbyeEnabled = groupSettings?.goodbye === true || groupSettings?.goodbye === 1;
          const antidemote = groupSettings?.antidemote === true || groupSettings?.antidemote === 1;
          const antipromote = groupSettings?.antipromote === true || groupSettings?.antipromote === 1;
          const sudoUsers = await getSudoUsers();
          const currentDevs = Array.isArray(sudoUsers)
              ? sudoUsers.map(v => normalizeJid(v))
              : [];
          currentDevs.push(normalizeJid(DEVELOPER_NUMBER));
          const isProtected = (jid) => {
              const n = normalizeJid(jid);
              return isDeveloper(jid) || currentDevs.includes(n) || n === botJid || n === normalizeJid(metadata.owner);
          };
          const dpUrls = await Promise.all(
              participants.map(async (participant) => {
                  try { return await client.profilePictureUrl(participant, "image"); } catch { return pict; }
              })
          );
          if (event.action === "add") {
              for (const participant of participants) {
                  if (isDeveloper(participant)) {
                      try {
                          const freshMeta = await client.groupMetadata(event.id);
                          const botIsAdmin = freshMeta.participants.some(
                              p => normalizeJid(p.id || p.jid || '') === botJid && p.admin !== null
                          );
                          if (botIsAdmin) {
                              const devJid = normalizeJid(participant);
                              await client.groupParticipantsUpdate(event.id, [devJid], "promote");
                              await client.sendMessage(event.id, {
                                  text: `╔═✦「 Maker-Bot 」✦═╗\n   ║  AUTO-PROMOTED \n║  • \n║  • 👑 The developer has joined.\n║  • Auto-promoted to admin.\n   ╚═✦══════════════✦═╝\n   > ©𝐱𝐡_𝐜𝐥𝐢𝐧𝐭𝐨𝐧`,
                                  mentions: [devJid]
                              });
                          }
                      } catch {}
                  }
              }
          }
          if (welcomeEnabled && event.action === "add") {
              try {
                  for (let i = 0; i < participants.length; i++) {
                      const participant = participants[i];
                      const userName = participant.split("@")[0].split(":")[0];
                      await client.sendMessage(event.id, {
                          image: { url: dpUrls[i] },
                          caption:
  `╔═✦「 Maker-Bot 」✦═╗
  ║  WELCOME 
║  •   ├ 😈 *Yo, @${userName}, welcome to the chaos!*
║  •   ├ 🤖 *Bot*: Maker-Bot
║  • 🦁 *Group*: ${metadata.subject}
║  • 📜 *Desc*: ${desc}
║  •   ├ 😼 *Try not to get roasted too hard, newbie!*
  ╚═✦══════════════✦═╝
  > ©Powered by Maker-Bot`,
                          mentions: [participant]
                      });
                  }
              } catch {}
          }
          if (event.action === "remove") {
              for (const participant of participants) {
                  try {
                      await resetWarn(event.id, normalizeJid(participant));
                  } catch {}
              }
          }
          if (goodbyeEnabled && event.action === "remove") {
              try {
                  for (let i = 0; i < participants.length; i++) {
                      const participant = participants[i];
                      const userName = participant.split("@")[0].split(":")[0];
                      await client.sendMessage(event.id, {
                          image: { url: dpUrls[i] },
                          caption:
  `╔═✦「 Maker-Bot 」✦═╗
  ║  GOODBYE 
║  •   ├ 😎 *Later, @${userName}! Couldn't handle the heat?*
║  •   ├ 🤖 *Bot*: Maker-Bot
║  • 🦁 *Group*: ${metadata.subject}
║  •   ├ 😜 *Don't cry, we'll survive without ya!*
  ╚═✦══════════════✦═╝
  > ©Powered by Maker-Bot`,
                          mentions: [participant]
                      });
                  }
              } catch {}
          }
          if (event.action === "demote" && antidemote) {
              try {
                  const participant = participants[0];
                  const nAuthor = normalizeJid(event.author);
                  const nParticipant = normalizeJid(participant);
                  if (isProtected(participant)) {
                      try { await client.groupParticipantsUpdate(event.id, [nParticipant], "promote"); } catch {}
                      await client.sendMessage(event.id, {
                          text:
  `╔═✦「 Maker-Bot 」✦═╗
  ║  ANTIDEMOTE 
║  •   ├ 🛡️ *@${participant.split("@")[0].split(":")[0]} cannot be demoted.*
║  • Protected user — re-promoted automatically.
║  •   ├ 🤖 *Bot*: Maker-Bot
║  • 🦁 *Group*: ${metadata.subject}
  ╚═✦══════════════✦═╝
  > ©Powered by Maker-Bot`,
                          mentions: [participant]
                      });
                      return;
                  }
                  if (isProtected(event.author)) return;
                  await client.groupParticipantsUpdate(event.id, [nAuthor], "demote");
                  await client.groupParticipantsUpdate(event.id, [nParticipant], "promote");
                  await client.sendMessage(event.id, {
                      text:
  `╔═✦「 Maker-Bot 」✦═╗
  ║  ANTIDEMOTE 
║  •   ├ 😏 *Nice try, @${event.author.split("@")[0].split(":")[0]}! Demoted for messing with @${participant.split("@")[0].split(":")[0]}!*
║  •   ├ 🤖 *Bot*: Maker-Bot
║  • 🦁 *Group*: ${metadata.subject}
║  • 📜 *Rule*: Antidemote is on. Only the big dogs can demote!
  ╚═✦══════════════✦═╝
  > ©Powered by Maker-Bot`,
                      mentions: [event.author, participant]
                  });
              } catch {}
          } else if (event.action === "promote" && antipromote) {
              try {
                  const participant = participants[0];
                  const nAuthor = normalizeJid(event.author);
                  const nParticipant = normalizeJid(participant);
                  if (isProtected(participant) || isProtected(event.author)) {
                      await client.sendMessage(event.id, {
                          text:
  `╔═✦「 Maker-Bot 」✦═╗
  ║  PROMOTION 
║  •   ├ 😎 *Big dog @${participant.split("@")[0].split(":")[0]} just leveled up!*
║  •   ├ 🤖 *Bot*: Maker-Bot
║  • 🦁 *Group*: ${metadata.subject}
  ╚═✦══════════════✦═╝
  > ©Powered by Maker-Bot`,
                          mentions: [participant]
                      });
                      return;
                  }
                  await client.groupParticipantsUpdate(event.id, [nAuthor, nParticipant], "demote");
                  await client.sendMessage(event.id, {
                      text:
  `╔═✦「 Maker-Bot 」✦═╗
  ║  ANTIPROMOTE 
║  •   ├ 😆 *Oof, @${event.author.split("@")[0].split(":")[0]}! Demoted for trying to boost @${participant.split("@")[0].split(":")[0]}!*
║  •   ├ 🤖 *Bot*: Maker-Bot
║  • 🦁 *Group*: ${metadata.subject}
║  • 📜 *Rule*: Antipromote is on. Only the elite can promote!
  ╚═✦══════════════✦═╝
  > ©Powered by Maker-Bot`,
                      mentions: [event.author, participant]
                  });
              } catch {}
          }
      } catch {}
  };
  module.exports = Events;
  