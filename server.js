import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { createStore } from './postgres.js';
import { validateSessionEncryptionKey, createApiKey } from './crypto.js';
import { BaileysManager } from './baileys-manager.js';

export const app=express();app.disable('x-powered-by');app.use(express.json({limit:'256kb'}));
const here=path.dirname(fileURLToPath(import.meta.url));
export const httpServer=createServer(app);export const io=new SocketIOServer(httpServer,{cors:{origin:false}});
let store=null,manager=null;
if(process.env.DATABASE_URL){validateSessionEncryptionKey();store=createStore();await store.migrate();manager=new BaileysManager({store,io});await manager.restore();}

const publicAttempts=new Map();
function normalizePhone(raw){const phone=String(raw||'').replace(/[^\d+]/g,'');const digits=phone.replace(/\D/g,'');if(digits.length<8||digits.length>15)throw new Error('Weka namba ya kimataifa, mfano +255757518841');return phone.startsWith('+')?`+${digits}`:digits;}
function publicAttemptLimit(ip){const now=Date.now();const key=String(ip||'unknown');const item=publicAttempts.get(key)||{count:0,until:now};if(item.until>now&&item.count>=5)throw new Error('Majaribio mengi sana. Tafadhali subiri dakika chache.');if(item.until<=now){item.count=0;item.until=now+10*60*1000;}item.count++;publicAttempts.set(key,item);}
async function requireCustomer(req,res,next){try{if(!store)return res.status(503).json({error:'DATABASE_URL haijawekwa'});const token=req.get('authorization')?.replace(/^Bearer\s+/i,'');if(!token)return res.status(401).json({error:'Session token required'});const customer=await store.customerForApiKey(token);if(!customer)return res.status(401).json({error:'Session token invalid'});req.customer=customer;next();}catch(e){next(e)}}

app.get('/',(_req,res)=>res.redirect('/dashboard'));app.get('/dashboard',(_req,res)=>res.sendFile(path.join(here,'index.html')));app.get('/health',(_req,res)=>res.json({name:'MAKER BOT',status:'ok',engine:'baileys',storage:Boolean(store)}));

app.post('/api/public/start',async(req,res,next)=>{try{if(!store||!manager)return res.status(503).json({error:'DATABASE_URL au SESSION_ENCRYPTION_KEY haijawekwa kwenye hosting'});publicAttemptLimit(req.ip);const phone=normalizePhone(req.body?.phoneNumber);const existing=await store.customerForPhone(phone);let customer=existing,apiKey=null;if(customer){apiKey=createApiKey();await store.pool.query('UPDATE maker_customers SET api_key_hash=$1 WHERE id=$2',[crypto.createHash('sha256').update(apiKey).digest('hex'),customer.id]);}else{apiKey=createApiKey();customer=await store.createCustomer(phone,apiKey);}let bot=(await store.listBots(customer.id))[0];if(!bot)bot=await store.createBot(customer.id,`MAKER ${phone.slice(-6)}`);const result=await manager.connect(bot,{phoneNumber:phone});res.setHeader('Cache-Control','no-store');res.json({sessionId:bot.id,phoneNumber:phone,status:result.status,apiKey,pairingCode:result.pairingCode||null,expiresAt:await manager.getPairing(bot.id).then(p=>p?.expiresAt||null)});}catch(e){next(e)}});
app.get('/api/public/sessions/:id',async(req,res,next)=>{try{if(!store)return res.status(503).json({error:'Storage unavailable'});const bot=await store.getBotById(req.params.id);if(!bot)return res.sendStatus(404);const pairing=await manager?.getPairing(bot.id);res.json({sessionId:bot.id,status:bot.status,phoneNumber:bot.phone_number,pairing});}catch(e){next(e)}});

app.get('/api/bots',requireCustomer,async(req,res,next)=>{try{res.json({bots:await store.listBots(req.customer.id)});}catch(e){next(e)}});
app.post('/api/bots',requireCustomer,async(req,res,next)=>{try{const name=String(req.body?.name||'MAKER BOT').trim().slice(0,80);const bot=await store.createBot(req.customer.id,name);res.status(201).json({bot,sessionId:bot.id});}catch(e){next(e)}});
app.post('/api/bots/:id/pairing-code',requireCustomer,async(req,res,next)=>{try{const bot=await store.getBot(req.customer.id,req.params.id);if(!bot)return res.sendStatus(404);const phone=normalizePhone(req.body?.phoneNumber);res.status(202).json({botId:bot.id,sessionId:bot.id,...await manager.connect(bot,{phoneNumber:phone})});}catch(e){next(e)}});
app.get('/api/bots/:id',requireCustomer,async(req,res,next)=>{try{const bot=await store.getBot(req.customer.id,req.params.id);if(!bot)return res.sendStatus(404);res.json({bot,sessionId:bot.id,pairing:await manager?.getPairing(bot.id)});}catch(e){next(e)}});
app.post('/api/bots/:id/disconnect',requireCustomer,async(req,res,next)=>{try{const bot=await store.getBot(req.customer.id,req.params.id);if(!bot)return res.sendStatus(404);await manager.disconnect(bot.id,false);res.json({ok:true,status:'disconnected'});}catch(e){next(e)}});
app.delete('/api/bots/:id',requireCustomer,async(req,res,next)=>{try{const bot=await store.getBot(req.customer.id,req.params.id);if(!bot)return res.sendStatus(404);await manager.disconnect(bot.id,true);await store.deleteBot(req.customer.id,bot.id);res.sendStatus(204);}catch(e){next(e)}});

io.use(async(socket,next)=>{try{const token=socket.handshake.auth?.token;if(!store||!token)return next(new Error('Authentication required'));const customer=await store.customerForApiKey(token);if(!customer)return next(new Error('Invalid session'));socket.data.customerId=customer.id;next();}catch(e){next(e)}});io.on('connection',socket=>socket.join(`customer:${socket.data.customerId}`));
app.use((error,_req,res,_next)=>{console.error('MAKER BOT error:',error.message);res.status(error.message.includes('namba')||error.message.includes('Majaribio')?429:500).json({error:error.message||'Internal server error'});});

export async function startServer(){const port=Number(process.env.PORT||3000);await new Promise((resolve,reject)=>{httpServer.once('error',reject);httpServer.listen(port,'0.0.0.0',resolve)});console.log(`MAKER BOT listening on ${port}`);const shutdown=async()=>{await manager?.stop();await store?.close();httpServer.close(()=>process.exit(0));};process.once('SIGINT',shutdown);process.once('SIGTERM',shutdown);return httpServer;}
