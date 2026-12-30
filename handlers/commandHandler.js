import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const EXTRA_ALIASES = {
  fbdl: ['fb', 'facebook', 'fbvideo', 'fbdownload', 'facedown'],
  igdl: ['ig', 'instagram', 'insta', 'igvideo', 'igdownload'],
  tomp3: ['vid2audio', 'audio', 'videotoaudio', '2audio', 'toaudio'],
  tikdl: ['tiktok', 'tik', 'tt', 'ttdl', 'tiktokvid'],
  tikaudio: ['tikmp3', 'tiktokmp3', 'tikmusic'],
  twtdl: ['twitter', 'tw', 'xdl', 'tweet', 'twdl', 'x'],
  ytmp3: ['ytaudio', 'ytmusic', 'youtubemp3', 'ytm3', 'yta'],
  ytmp4: ['ytvideo', 'youtubevideo', 'ytv', 'ytmp4dl'],
  yt: ['youtube', 'ytdl', 'ytdown'],
  yts: ['ytsearch', 'ytsrch', 'yttitle', 'search', 'youtubesearch'],
  play: ['ply', 'playy', 'pl', 'music'],
  video: ['vid', 'videodl'],
  alldl: ['anylink', 'universaldl'],
  igstory: ['instastory'],
  spotify: ['spotifydl', 'spoti', 'spt', 'spotifysong'],
  soundcloud: ['scdl', 'sc', 'soundclouddl'],
  pinterest: ['pinterestimg', 'pindl', 'pint'],
  mediafire: ['mf', 'mfiredl', 'medfire'],
  gitclone: ['gclone', 'gitdown', 'clonegit'],
  capcut: ['cap', 'capcutdl'],
  threads: ['threadsdl', 'tdl'],
  bilibili: ['bili', 'bilibilitv', 'bvideo', 'bvdl'],
  snackvideo: ['snack', 'snackvid', 'sck'],
  apk: ['apkdown', 'apkdl', 'app'],
  shazam: ['identify', 'songid', 'detectsong', 'whatmusic', 'findmusic', 'fmusic', 'getmusic', 'gmusic'],
  blocklist: ['listblock', 'lb', 'blockedlist', 'myblocked'],
  sticker: ['s', 'stk', 'stkr', 'make', 'stik', 'stikpack'],
  toimg: ['toimage', 'stickertoimg', 'stkimg'],
  attp: ['textsticker'],
  promote: ['makeadmin', 'addadmin', 'promoteuser'],
  demote: ['unadmin', 'removeadmin', 'deadmin', 'demoteuser'],
  remove: ['kick', 'removemember', 'removefrom', 'yeet', 'boot', 'k'],
  add: ['addmember', 'adduser'],
  link: ['invitelink', 'grouplink', 'gclink', 'invite', 'linkgc', 'linkgroup'],
  revoke: ['resetlink', 'revokelink', 'newlink', 'reset'],
  tagall: ['all', 'everyone', 'mention', 'mentionall'],
  tagadmins: ['admins', 'calladmins', 'mentionadmins', 'tagadminto'],
  warn: ['warns', 'warnlist'],
  close: ['mute', 'mutegroup'],
  open: ['unmute', 'unmutegroup', 'opengroup'],
  fetch: ['get', 'web', 'curl', 'url', 'http', 'https'],
  ping: ['p', 'speed', 'latency', 'response', 'pong', 'px'],
  menu: ['commands', 'list', 'cmds', 'm'],
  start: ['maker-bot'],
  help: ['h', 'info', 'usage'],
  eval: ['ev', 'evl'],
  shell: ['sh', 'bash', 'terminal', 'exec'],
  restart: ['reboot', 'rs', 'redeploy'],
  resetwarn: ['dwarn', 'dewarn', 'warnreset', 'removewarn', 'rw', 'clearwarn'],
  stickerwm: ['wm', 'watermark', 'stickermark', 'stickerpack', 'stickername', 'packname'],
  tr: ['translate', 'tl', 'trans', 'trt'],
  togif: ['giftomp4'],
  gpt: ['chatgpt', 'openai', 'ai'],
  gemini: ['google-ai'],
  groq: ['groqai'],
  image: ['img', 'pic', 'searchimage', 'imgsearch'],
  google: ['gsearch', 'googlesearch'],
  wiki: ['wikipedia', 'wikisearch', 'wp'],
  lyrics: ['lyric', 'songlyrics', 'lrc'],
  movie: ['film', 'imdb', 'movieinfo'],
  github: ['gh', 'git', 'gitinfo'],
  npm: ['nodepackage'],
  wallpaper: ['wallpaperimg', 'bgimage'],
  uptime: ['up', 'ut', 'servertime', 'runtime', 'botuptime', 'howlong'],
  profile: ['me', 'myprofile', 'getpp', 'whois'],
  settings: ['config', 'botconfig', 'botsettings', 'mysettings', 'setting', 'setup', 'bset'],
  ban: ['blacklist', 'banuser'],
  unban: ['whitelist', 'unbanuser'],
  broadcast: ['bc', 'announce', 'notifyall', 'notify'],
  block: ['blockuser', 'blk', 'die'],
  unblock: ['unblockuser', 'ublk'],
  joingc: ['join', 'joingroup'],
  leavegc: ['leave', 'leavegroup', 'left'],
  del: ['delete', 'd'],
  screenshot: ['ss', 'ssweb'],
  retrieve: ['vv', 'xd', 'rvo'],
  checkid: ['id', 'cekid', 'idch'],
  fullpp: ['pp', 'setpp', 'setprofile', 'fpp'],
  kill: ['kickall'],
  botgc: ['groups', 'listgroup', 'listgroups', 'totalgroup', 'tg', 'lg'],
  darkgpt: ['wormgpt', 'worm'],
  toghibli: ['ghibli'],
  clear: ['wipe'],
  pin: ['pinmsg', 'unpin'],
  oadmin: ['admin'],
  prefix: ['setprefix'],
  getcmd: ['cmd'],
  telesticker: ['ts'],
  autoview: ['autoviewstatus', 'view', 'autostatus', 'statusview'],
  anticall: ['callpriv', 'nocall', 'callblock'],
  antidelete: ['antidel', 'nodel', 'savedel', 'recoverdelete'],
  antiedit: ['antied', 'noedit', 'trackedit', 'edittrack'],
  antiviewonce: ['viewonce', 'vo', 'antionce', 'avoice', 'viewonceprotect'],
  autoreact: ['ar'],
  autolike: ['autolik', 'statuslike', 'likeall', 'statusreact', 'autoreactstatus'],
  autoread: ['autotick', 'automark', 'autoblue', 'readall'],
  autobio: ['bio', 'setbio', 'updatebio'],
  stealth: ['ghost', 'invisible', 'stealthmode', 'hideme'],
  multiprefix: ['multipfx', 'multipref', 'allprefix', 'anyprefix'],
  antitag: ['notag', 'tagprot', 'tagprotect', 'blocktag'],
  antiforeign: ['foreign', 'antifor', 'foreignblock', 'kickforeign'],
  gcpresence: ['gcpres', 'groupstatus', 'grouppresence', 'gcp'],
  chatbotpm: ['chatbot', 'aipm', 'pmbot', 'dmai'],
  autoai: ['aireply', 'smartai', 'aimode', 'airespond'],
  presence: ['setpres', 'onlinestatus', 'setstatus', 'setonline'],
  reaction: ['setemoji', 'likeemoji', 'statusemoji', 'reactemoji'],
  stats: ['stat', 'botstats', 'botstat', 'statistics', 'botinfo'],
  messageprivacy: ['msgprivacy'],
  addsudo: ['addowner'],
  delsudo: ['delowner'],
  promoteall: ['pall'],
  demoteall: ['dall'],
  xreact: ['rch'],
  listonline: ['whoonline', 'onlinemembers', 'activemembers'],
  listactive: ['activelist', 'aet', 'activeusers', 'topactive', 'active'],
  liststicker: ['sl', 'totalsticker', 'stickert', 'stickerlist', 'stickercount'],
  antilinkgc: ['antlinkgc', 'nolinkgc', 'blocklinkgc', 'antigclink'],
  approve: ['approveall'],
  warncount: ['wc'],
  setwarncount: ['swc', 'setwarn', 'warnlimit'],
  mode: ['botmode', 'setmode'],
  device: ['setdevice', 'devicemode', 'platform', 'deviceset', 'setplatform'],
  upx: ['ghupload', 'uploadmedia'],
  upload: ['tourl', 'mediaurl', 'geturl', 'fileurl'],
  remini: ['hd', 'tohd', 'aienhance', 'hdimage', 'enhance', 'upscale'],
  base64: ['tobase64', 'b64', 'encode64', 'unbase64', 'debase64', 'frombase64', 'decode64', 'b64decode'],
  ngc: ['newgc', 'groupcreate', 'creategc', 'newgroup', 'creategroup'],
  ginfo: ['groupinfo', 'gcinfo', 'groupmeta', 'gmetadata', 'gcmeta'],
  wabot: ['addaibot', 'addwabot', 'gcaibot', 'addwhatsappbot'],
  disappearing: ['disappear', 'disap', 'dsp', 'gvanish', 'timer', 'ephemeral', 'vanish', 'gcvanish'],
  setwelcome: ['welcomemsg', 'customwelcome', 'setwelcomemsg'],
  setgoodbye: ['goodbyemsg', 'customgoodbye', 'setgoodbyemsg'],
  blockgc: ['bangc', 'silencegc', 'mutegc'],
  unblockgc: ['ungc', 'unbangc', 'unsilencegc'],
  blockedgcs: ['listblockedgc', 'bannedgcs', 'blockedgroups'],
  trustlink: ['addtrustedlink', 'allowlink', 'whitelistlink'],
  untrustlink: ['removetrustedlink', 'disallowlink', 'unwhitelistlink'],
  trustlist: ['listtrusted', 'trustedlinks', 'allowedlinks'],
  crm: ['compile', 'tojs', 'getjson'],
  run: ['resend', 'rerun', 'insp', 'inspect'],
  vupdate: ['vup', 'selfupdate', 'gitupdate'],
  cloneweb: ['clone', 'webclone', 'getsource'],
  'crm-snip': ['crmsnip', 'snip', 'csnip'],
  'crm-cmd': ['crmcmd', 'tocmd', 'ccmd'],
  addcmd: ['newcmd', 'savecmd', 'createcmd'],
  delcmd: ['delcommand', 'rmcmd', 'removecmd'],
  setmention: ['sm', 'setm'],
  gpp: ['setgpp', 'setgrouppp', 'setgcprofile', 'gcprofile', 'changegpp', 'grouppp', 'gcpp', 'groupphoto', 'setgroupphoto', 'gcpic', 'setgcpic', 'grouppic', 'setgrouppic'],
  xreport: ['xrp', 'interopspam'],
  updatebails: ['ub', 'updatebaileys', 'reinstall', 'npmi'],
  gcname: ['changename', 'changegcname', 'groupname', 'editgcname', 'renamegc', 'setgcname', 'gcnm', 'renamegroup', 'gname'],

  // MAKER AI PRO aliases
  aiassistantpro: ['aipro', 'askpro', 'makerai']
};

export const commands = {};
export const aliases = {};

export let totalCommands = 0;
export const pluginLoadReport = { discovered: 0, loaded: 0, failed: [], duplicates: [] };
export function getRegisteredCommandCategories() {
  const groups = new Map();
  for (const [name, source] of commandSources) {
    const parts = String(source || '').split('/');
    const category = parts.length > 1 ? parts[0] : 'Other';
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push(name);
  }
  const preferred = ['General', 'Settings', 'Owner', 'Dev', 'Heroku', 'Privacy', 'Group', 'AI', 'Downloader', 'Editing', 'Logos', 'Anime', 'NSFW', 'Tools', 'Reactions', 'Coding', 'Search', 'Games', 'Sports', 'Other'];
  return [...groups.entries()].sort((a, b) => {
    const ai = preferred.indexOf(a[0]); const bi = preferred.indexOf(b[0]);
    return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi) || a[0].localeCompare(b[0]);
  }).map(([name, list]) => ({ name: name.toUpperCase(), commands: [...new Set(list)].sort((a, b) => a.localeCompare(b)) }));
}

export const commandSources = new Map();

export const commandsReady = (async () => {
  const pluginsPath = path.join(__dirname, '..', 'Dmlplugins');

  if (!fs.existsSync(pluginsPath)) {
    console.log('Plugins folder not found');
    return;
  }

  async function loadPlugins(dir) {
    const files = fs.readdirSync(dir);

    for (const file of files) {
      const filePath = path.join(dir, file);
      const stat = fs.statSync(filePath);

      if (stat.isDirectory()) {
        await loadPlugins(filePath);
      } else if (file.endsWith('.js')) {
        pluginLoadReport.discovered++;
        try {
          const plugin = await import(pathToFileURL(filePath).href);
          pluginLoadReport.loaded++;
          const relativePath = path.relative(pluginsPath, filePath).split(path.sep).join('/');
          const registerCommand = (name, run, commandAliases = []) => {
            if (commands[name]) {
              pluginLoadReport.duplicates.push({ name, previous: commandSources.get(name), replacement: relativePath });
            } else {
              totalCommands++;
            }
            commands[name] = run;
            commandSources.set(name, relativePath);
            for (const alias of commandAliases) {
              if (!aliases[alias]) aliases[alias] = name;
              else if (aliases[alias] !== name) {
                pluginLoadReport.duplicates.push({ name: `alias:${alias}`, previous: aliases[alias], replacement: name, file: relativePath });
              }
            }
          };
          const cmd = plugin.default;

          if (Array.isArray(cmd)) {
            for (const singleCmd of cmd) {
              if (singleCmd && singleCmd.name && typeof singleCmd.run === 'function') {
                const allAliases = [
                  ...(singleCmd.aliases || []),
                  ...(singleCmd.alias || []),
                  ...(EXTRA_ALIASES[singleCmd.name] || [])
                ];
                registerCommand(singleCmd.name, singleCmd.run, allAliases);
              }
            }
          } else if (typeof cmd === 'function') {
            const commandName = path.basename(file, '.js');
            const allAliases = [
              ...(EXTRA_ALIASES[commandName] || [])
            ];
            registerCommand(commandName, cmd, allAliases);
          } else if (cmd && cmd.name && typeof cmd.run === 'function') {
            const allAliases = [
              ...(cmd.aliases || []),
              ...(cmd.alias || []),
              ...(EXTRA_ALIASES[cmd.name] || [])
            ];
            registerCommand(cmd.name, cmd.run, allAliases);
          }
        } catch (e) {
          const relativePath = path.relative(pluginsPath, filePath).split(path.sep).join('/');
          pluginLoadReport.failed.push({ file: relativePath, error: e?.message || String(e) });
          console.error(`❌ [PLUGIN LOAD] ${relativePath}:`, e?.stack || e);
        }
      }
    }
  }

  await loadPlugins(pluginsPath);

  const deployApp = process.env.HEROKU_APP_NAME || 'local';
  const deployCommit = process.env.HEROKU_SLUG_COMMIT || process.env.SOURCE_VERSION || process.env.GIT_COMMIT || 'unknown';
  console.log(`[BUILD] app=${deployApp} commit=${deployCommit} node=${process.version}`);
  console.log(`✅ MAKER BOT: ${totalCommands} unique commands loaded from ${pluginLoadReport.loaded}/${pluginLoadReport.discovered} plugin files.`);
  if (pluginLoadReport.failed.length) console.error(`❌ [PLUGIN LOAD] ${pluginLoadReport.failed.length} plugin file(s) failed.`, pluginLoadReport.failed);
  if (pluginLoadReport.duplicates.length) console.warn(`⚠️ [PLUGIN LOAD] ${pluginLoadReport.duplicates.length} duplicate command/alias registration(s).`, pluginLoadReport.duplicates);
})();
