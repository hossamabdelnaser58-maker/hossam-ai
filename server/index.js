const express=require('express');
const helmet=require('helmet');
const path=require('path');
const app=express();
app.use(helmet({contentSecurityPolicy:false}));
app.use((req,res,next)=>{
  res.setHeader('Access-Control-Allow-Origin','*');
  res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');
  if(req.method==='OPTIONS') return res.sendStatus(204);
  next();
});
app.use(express.json({limit:'12mb'}));
app.use(express.static(path.join(__dirname,'..','www')));
const PORT=process.env.PORT||8787;
const BASE=(process.env.AI_BASE_URL||'').replace(/\/+$/,'');
const KEY=process.env.AI_API_KEY||'';
const MODEL=(process.env.AI_MODEL||'').trim();
app.get('/api/health',(_req,res)=>res.json({ok:true,configured:Boolean(BASE&&KEY&&MODEL)}));
app.post('/api/chat',async(req,res)=>{
 try{
  if(!BASE||!KEY||!MODEL)return res.status(503).json({error:'إعدادات مزود الذكاء الاصطناعي غير مكتملة على الخادم.'});
  const {messages,model,temperature=0.7}=req.body||{};
  if(!Array.isArray(messages)||!messages.length)return res.status(400).json({error:'الرسائل غير صالحة.'});
  const safe=messages.slice(-30).map(m=>({role:['system','user','assistant'].includes(m.role)?m.role:'user',content:m.content}));
  const upstream=await fetch(BASE+'/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+KEY,'Content-Type':'application/json'},body:JSON.stringify({model:model||MODEL,messages:safe,temperature})});
  const data=await upstream.json().catch(()=>({}));
  if(!upstream.ok)return res.status(upstream.status).json({error:data.error?.message||data.message||'فشل مزود الذكاء الاصطناعي.'});
  res.json({text:data.choices?.[0]?.message?.content||'',usage:data.usage||null,model:model||MODEL});
 }catch(e){res.status(500).json({error:e.message||'خطأ داخلي.'});}
});
app.get('*',(_req,res)=>res.sendFile(path.join(__dirname,'..','www','index.html')));
app.listen(PORT,()=>console.log('AL MOALLEM server on '+PORT));
