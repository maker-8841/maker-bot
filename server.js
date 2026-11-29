import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const app=express();
app.use(express.json());
const PORT=process.env.PORT||3000;
const ADMIN_PASSWORD=process.env.ADMIN_PASSWORD;
if(!ADMIN_PASSWORD){console.warn("Set ADMIN_PASSWORD in hosting environment before deploying.");}
const sessions=new Map();
const tokens=new Set();
function auth(req,res,next){
 const token=req.headers.authorization?.replace(/^Bearer /,'');
 if(!token || !tokens.has(token)) return res.status(401).json({error:'Admin login required'});
 next();
}
app.post('/api/login',(req,res)=>{
 if(req.body?.password!==ADMIN_PASSWORD || !ADMIN_PASSWORD) return res.status(401).json({error:'Password incorrect'});
 const token=crypto.randomBytes(32).toString('hex'); tokens.add(token);
 res.json({token});
});
app.get('/api/status',auth,(req,res)=>res.json({service:'MAKER BOT',status:'online',sessions:[...sessions.values()]}));
app.post('/api/sessions',auth,(req,res)=>{
 const name=String(req.body?.name||'').trim();
 if(!name)return res.status(400).json({error:'Session name required'});
 const id=crypto.randomUUID();
 sessions.set(id,{id,name,status:'pending',createdAt:new Date().toISOString(),note:'WhatsApp connector not yet configured'});
 res.json({session:sessions.get(id)});
});
app.delete('/api/sessions/:id',auth,(req,res)=>{
 if(!sessions.has(req.params.id))return res.status(404).json({error:'Not found'});
 sessions.delete(req.params.id);res.json({ok:true});
});
app.use(express.static('public'));
app.get('*',(req,res)=>res.sendFile(path.resolve('public/index.html')));
app.listen(PORT,()=>console.log('MAKER BOT listening on '+PORT));
