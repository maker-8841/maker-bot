import makeWASocket, { DisconnectReason, initAuthCreds, BufferJSON } from '@whiskeysockets/baileys';
import QRCode from 'qrcode';
import { Boom } from '@hapi/boom';

export class BaileysManager {
  constructor({store,io,plugins={}}){this.store=store;this.io=io;this.plugins=plugins;this.sockets=new Map();this.pending=new Map();this.generations=new Map();this.stopping=false;}
  emit(bot,event,payload={}){this.io?.to(`customer:${bot.customer_id}`).emit('bot:update',{botId:bot.id,sessionId:bot.id,event,...payload});}
  async authState(botId){
    const serialized=await this.store.getAuthCreds(botId);
    const creds=serialized?JSON.parse(serialized,BufferJSON.reviver):initAuthCreds();
    return {state:{creds,keys:{get:(type,ids)=>this.store.getAuthKeys(botId,type,ids),set:data=>this.store.setAuthKeys(botId,data)}},saveCreds:()=>this.store.updateBotInternal(botId,{auth_creds:JSON.stringify(creds,BufferJSON.replacer)})};
  }
  async connect(bot,{phoneNumber}={}){
    const normalized=phoneNumber?phoneNumber.replace(/\D/g,''):null;
    if(normalized&&(normalized.length<8||normalized.length>15))throw new Error('Weka namba ya kimataifa, mfano +255...');
    const old=this.sockets.get(bot.id);if(old){this.sockets.delete(bot.id);old.end(undefined);}
    const generation=(this.generations.get(bot.id)||0)+1;this.generations.set(bot.id,generation);this.stopping=false;
    const {state,saveCreds}=await this.authState(bot.id);
    await this.store.updateBotInternal(bot.id,{status:'connecting',phone_number:normalized||bot.phone_number||null});
    await this.store.log(bot.id,'info','Account owner initiated WhatsApp connection');
    const socket=makeWASocket({auth:state,printQRInTerminal:false,browser:['MAKER BOT','Chrome','1.0.0']});
    this.sockets.set(bot.id,socket);
    socket.ev.on('creds.update',()=>saveCreds().catch(console.error));
    socket.ev.on('connection.update',async update=>{
      if(this.generations.get(bot.id)!==generation)return;
      try{
        const {connection,qr,lastDisconnect}=update;
        if(qr){const qrDataUrl=await QRCode.toDataURL(qr),expiresAt=Date.now()+60000;this.pending.set(bot.id,{qrDataUrl,expiresAt});await this.store.updateBotInternal(bot.id,{status:'pairing'});this.emit(bot,'qr',{qrDataUrl,expiresAt:new Date(expiresAt).toISOString()});}
        if(connection==='open'){this.pending.delete(bot.id);const account=socket.user?.id?.split(':')[0]?.split('@')[0]||normalized||null;await this.store.updateBotInternal(bot.id,{status:'connected',phone_number:account});await this.store.log(bot.id,'info','WhatsApp connection established');this.emit(bot,'connected',{phoneNumber:account});}
        if(connection==='close'){const code=new Boom(lastDisconnect?.error)?.output?.statusCode;const loggedOut=code===DisconnectReason.loggedOut;if(this.sockets.get(bot.id)===socket)this.sockets.delete(bot.id);await this.store.updateBotInternal(bot.id,{status:loggedOut?'logged_out':'disconnected'});this.pending.delete(bot.id);this.emit(bot,'disconnected',{reconnecting:false});}
      }catch(e){console.error('Connection update failed',e);}
    });
    socket.ev.on('messages.upsert',async({messages,type})=>{if(type!=='notify')return;for(const message of messages||[])await this.reply(bot,socket,message).catch(console.error);});
    if(normalized){try{const code=await socket.requestPairingCode(normalized);const expiresAt=Date.now()+60000;this.pending.set(bot.id,{pairingCode:code,expiresAt});await this.store.updateBotInternal(bot.id,{status:'pairing'});this.emit(bot,'pairing_code',{code,expiresAt:new Date(expiresAt).toISOString()});return{status:'pairing',pairingCode:code,sessionId:bot.id};}catch(e){if(this.sockets.get(bot.id)===socket)this.sockets.delete(bot.id);this.generations.set(bot.id,generation+1);socket.end(undefined);this.pending.delete(bot.id);await this.store.updateBotInternal(bot.id,{status:'disconnected'});throw e;}}
    return{status:'connecting',sessionId:bot.id};
  }
  async reply(bot,socket,message){const text=message?.message?.conversation||message?.message?.extendedTextMessage?.text||'';const jid=message?.key?.remoteJid;if(!jid||!text||message.key?.fromMe)return;const reply=text.toLowerCase()==='menu'||text.toLowerCase()==='start'?`Karibu ${bot.name} 👋\nTuma !menu kuona amri.`:`Karibu ${bot.name} 👋 Ujumbe wako umepokelewa.`;await socket.sendMessage(jid,{text:reply},{quoted:message});}
  async getPairing(botId){const data=this.pending.get(botId);if(!data||data.expiresAt<=Date.now()){this.pending.delete(botId);return null;}return{qrDataUrl:data.qrDataUrl||null,pairingCode:data.pairingCode||null,expiresAt:new Date(data.expiresAt).toISOString()};}
  async disconnect(botId,logout=false){this.generations.set(botId,(this.generations.get(botId)||0)+1);const socket=this.sockets.get(botId);this.sockets.delete(botId);this.pending.delete(botId);if(socket){if(logout)await socket.logout().catch(()=>{});else socket.end(undefined);}await this.store.updateBotInternal(botId,{status:logout?'logged_out':'disconnected'});}
  async reconnect(bot){return this.connect(bot,{phoneNumber:bot.phone_number||undefined});}
  async restore(){for(const bot of await this.store.listActiveBots())this.connect(bot,{phoneNumber:bot.phone_number||undefined}).catch(console.error);}
  async stop(){this.stopping=true;for(const [id,socket]of this.sockets){this.generations.set(id,(this.generations.get(id)||0)+1);socket.end(undefined);}this.sockets.clear();}
}
