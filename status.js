export default { name: 'Status', commands: [
 { name:'alive', aliases:['online'], category:'main', description:'Angalia kama bot iko hai', usage:'.alive', execute:({botName='MAKER BOT',runtime='unknown',version='1.1.0'}) => `╭━━〔 MAKER BOT 〕━━╮\n┃ ✅ I AM ALIVE\n┃ Bot: ${botName}\n┃ Version: ${version}\n┃ Runtime: ${runtime}\n╰━━━━━━━━━━━━━━━━━━╯` },
 { name:'ping', aliases:['speed'], category:'main', description:'Pima majibu ya bot', usage:'.ping', execute:() => '🏓 MAKER BOT iko tayari!' },
 { name:'owner', category:'main', description:'Taarifa za mmiliki', usage:'.owner', execute:() => `👑 Owner: MAKER BOY BLACK\n🤖 Bot: MAKER BOT` }
]};
