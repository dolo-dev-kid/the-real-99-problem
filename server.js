const express=require('express'),path=require('path'),crypto=require('crypto');
const app=express();app.use(express.json({limit:'1mb'}));app.use(express.static(path.join(__dirname,'public')));
let db=null;const mem={bookings:[],orders:[],shows:[],settings:{},trackEvents:[]};let adminPinStored=false;
async function init(){if(!process.env.MONGODB_URI)return;try{const {MongoClient}=require('mongodb');const c=new MongoClient(process.env.MONGODB_URI);await c.connect();db=c.db(process.env.MONGODB_DB||'thereal99problemz_legacy');adminPinStored=!!await db.collection('settings').findOne({_id:'adminPin'});console.log('mongo connected')}catch(e){console.error('mongo failed',e.message)}}
const col=n=>db?db.collection(n):null;
async function add(n,d){d.createdAt=new Date();if(db)await col(n).insertOne(d);else mem[n].push(d);return d}
async function list(n){if(db)return col(n).find({}).sort({createdAt:-1}).limit(200).toArray();return [...mem[n]].reverse()}
// --- Proprietary analytics (Legendary Legacy pattern, 25 Dec 2026) ---
const DEFAULT_REF='DOLO45';const TRACK_TYPES=['visit','click','signup','booking','order'];
function cleanTrackRef(v){const r=String(v||'').trim().toUpperCase().replace(/[^A-Z0-9_-]/g,'').slice(0,24);return r||DEFAULT_REF}
async function recordTrack(type,ref,item,visitor){const e={type:TRACK_TYPES.includes(type)?type:'visit',ref:cleanTrackRef(ref),item:String(item||'').slice(0,120),visitorId:visitor?crypto.createHash('sha256').update(String(visitor)).digest('hex').slice(0,24):''};return add('trackEvents',e)}
async function listTrack(){if(db)return col('trackEvents').find({}).sort({createdAt:-1}).limit(5000).toArray();return [...mem.trackEvents].reverse()}
app.post('/api/track',async(req,res)=>{const b=req.body||{};const e=await recordTrack(b.type,b.ref,b.item,b.visitor);res.json({ok:true,ref:e.ref,type:e.type})});
const products=[{id:'tee',name:'99 Problemz Legacy Tee',price:39},{id:'hoodie',name:'99 Problemz Legacy Hoodie',price:59},{id:'hat',name:'99 Problemz Cap',price:29}];
const GBABY_SYNC_URL=(process.env.GBABY_SYNC_URL||'https://gbaby.onrender.com').replace(/\/$/,'');
async function notifyGbaby(booking){if(!process.env.SERVICE_TOKEN)return{notified:false,reason:'SERVICE_TOKEN not set in Render Environment'};try{const r=await fetch(GBABY_SYNC_URL+'/api/sync/push',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+process.env.SERVICE_TOKEN},body:JSON.stringify({source:'the-real-99-problem',type:'task',heading:'New 99 Problemz booking request',text:`Booking: ${booking.name} ${booking.city} ${booking.date} venue=${booking.venue||''} budget=${booking.budget||''} contact=${booking.email} ${booking.phone||''} message=${booking.message||''}`,tags:['booking','99problemz','gbaby-host']})});return{notified:r.ok,status:r.status}}catch(e){return{notified:false,error:e.message}}}
app.get('/health',(req,res)=>res.json({ok:true,app:'thereal99problemz-legacy',db:db?'connected':'memory',adminConfigured:!!process.env.ADMIN_PIN||adminPinStored,adminPinStored,adminSessionIndefinite:true,gbaby:{host:'Gbaby — booking/contact host',url:GBABY_SYNC_URL,configured:!!process.env.GBABY_SYNC_URL,syncTokenConfigured:!!process.env.SERVICE_TOKEN}}));
app.get('/api/gbaby',(req,res)=>res.json({name:'Gbaby',role:'Booking & contacts host for The Real 99 Problemz',url:GBABY_SYNC_URL,syncUrl:GBABY_SYNC_URL}));
app.get('/api/products',(req,res)=>res.json(products));
app.get('/api/shows',async(req,res)=>res.json(await list('shows')));
app.post('/api/bookings',async(req,res)=>{const{name,email,phone,city,date,venue,budget,message,ref}=req.body||{};if(!name||!email||!city||!date)return res.status(400).json({error:'Name, email, city and date required'});const booking=await add('bookings',{name,email,phone,city,date,venue,budget,message,ref:cleanTrackRef(ref),status:'new',host:'Gbaby'});booking.gbaby=await notifyGbaby(booking);res.json({ok:true,booking,host:{name:'Gbaby',url:GBABY_SYNC_URL}})});
app.post('/api/orders',async(req,res)=>{const{name,email,productId,size,ref}=req.body||{};const p=products.find(x=>x.id===productId);if(!name||!email||!p)return res.status(400).json({error:'Name, email and product required'});res.json({ok:true,order:await add('orders',{name,email,product:p.name,price:p.price,size,ref:cleanTrackRef(ref),status:'awaiting-payment-confirmation'})})});

// Admin session is indefinite: no expiry until logout (client) or PIN change (secret rotation).
async function getSetting(id){if(db)return col('settings').findOne({_id:id});return mem.settings[id]||null}
async function setSetting(id,doc){doc._id=id;doc.updatedAt=new Date();if(db)await col('settings').replaceOne({_id:id},doc,{upsert:true});else mem.settings[id]=doc;return doc}
function hashPin(pin,salt){return crypto.scryptSync(String(pin),salt,64).toString('hex')}
async function verifyPin(pin){
 if(!pin)return false;
 const stored=await getSetting('adminPin');
 if(stored&&stored.hash&&stored.salt){adminPinStored=true;const a=Buffer.from(hashPin(pin,stored.salt)),b=Buffer.from(stored.hash);return a.length===b.length&&crypto.timingSafeEqual(a,b)}
 if(!process.env.ADMIN_PIN)return false;
 const a=Buffer.from(String(pin)),b=Buffer.from(process.env.ADMIN_PIN);return a.length===b.length&&crypto.timingSafeEqual(a,b);
}
async function sessionSecret(rotate){
 let sec=await getSetting('adminSession');
 if(rotate||!sec||!sec.secret){sec=await setSetting('adminSession',{secret:crypto.randomBytes(32).toString('hex')})}
 return sec.secret;
}
async function makeToken(){
 const payload=Buffer.from(JSON.stringify({iat:Date.now(),indefinite:true})).toString('base64url');
 const sig=crypto.createHmac('sha256',await sessionSecret(false)).update(payload).digest('base64url');
 return{token:payload+'.'+sig,expiresAt:null,indefinite:true};
}
async function verifyToken(token){
 try{
  const[payload,sig]=String(token||'').split('.');if(!payload||!sig)return false;
  const expected=crypto.createHmac('sha256',await sessionSecret(false)).update(payload).digest('base64url');
  const a=Buffer.from(sig),b=Buffer.from(expected);
  if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return false;
  const data=JSON.parse(Buffer.from(payload,'base64url').toString());
  return data.indefinite===true||data.exp==null||data.exp>Date.now();
 }catch{return false}
}
const attempts=new Map();
function rateLimit(req,res,next){
 const key=req.ip||'unknown',now=Date.now();
 const rec=(attempts.get(key)||[]).filter(t=>now-t<15*60*1000);
 if(rec.length>=10)return res.status(429).json({error:'Too many tries — wait 15 minutes'});
 rec.push(now);attempts.set(key,rec);next();
}
async function admin(req,res,next){
 try{
  const auth=req.headers.authorization||'';
  if(auth.startsWith('Bearer ')&&await verifyToken(auth.slice(7)))return next();
  if(req.headers['x-admin-pin']&&await verifyPin(req.headers['x-admin-pin']))return next();
  if(!process.env.ADMIN_PIN&&!adminPinStored&&!(await getSetting('adminPin')))return res.status(503).json({error:'Admin PIN not set'});
  return res.status(401).json({error:'Wrong PIN'});
 }catch(e){return res.status(500).json({error:'Admin check failed'})}
}
app.post('/api/admin/login',rateLimit,async(req,res)=>{
 const pin=(req.body||{}).pin;
 if(!(await verifyPin(pin)))return res.status(401).json({error:'Wrong PIN'});
 res.json({ok:true,...await makeToken()});
});
app.post('/api/admin/change-pin',rateLimit,admin,async(req,res)=>{
 const{currentPin,newPin,confirmPin}=req.body||{};
 if(!(await verifyPin(currentPin)))return res.status(401).json({error:'Current PIN is wrong'});
 if(!/^\d{4,12}$/.test(String(newPin||'')))return res.status(400).json({error:'New PIN must be 4 to 12 numbers'});
 if(newPin!==confirmPin)return res.status(400).json({error:'New PIN and confirm PIN do not match'});
 const salt=crypto.randomBytes(16).toString('hex');
 await setSetting('adminPin',{hash:hashPin(newPin,salt),salt,algo:'scrypt'});
 adminPinStored=true;
 await sessionSecret(true);
 res.json({ok:true,message:'PIN changed and saved',...await makeToken()});
});

app.get('/api/admin/stats',admin,async(req,res)=>res.json({bookings:(await list('bookings')).length,orders:(await list('orders')).length,shows:(await list('shows')).length,db:db?'connected':'memory'}));
app.get('/api/admin/analytics',admin,async(req,res)=>{
 const [ev,bookings,orders]=await Promise.all([listTrack(),list('bookings'),list('orders')]);
 const rows={};const row=r=>rows[r]||(rows[r]={ref:r,visits:0,visitors:new Set(),clicks:0,signups:0,bookings:0,orders:0,revenue:0});
 let visits=0,clicks=0;const visitors=new Set();const clickItems={};
 for(const e of ev){const r=row(cleanTrackRef(e.ref));if(e.type==='visit'){visits++;r.visits++;if(e.visitorId){visitors.add(e.ref+':'+e.visitorId);r.visitors.add(e.visitorId)}}else if(e.type==='click'){clicks++;r.clicks++;if(e.item)clickItems[e.item]=(clickItems[e.item]||0)+1}else if(e.type==='signup')r.signups++;else if(e.type==='booking')r.bookings++;else if(e.type==='order')r.orders++}
 const byItem={};
 for(const b of bookings)row(cleanTrackRef(b.ref)).bookings++;
 for(const o of orders){const r=row(cleanTrackRef(o.ref));r.orders++;r.revenue+=Number(o.price)||0;const k=o.product||'—';byItem[k]=(byItem[k]||0)+1}
 res.json({ok:true,app:'thereal99problemz-legacy',storage:db?'mongo':'memory',trackedLink:req.protocol+'://'+req.get('host')+'/?ref='+DEFAULT_REF,totals:{visits,uniqueVisitors:visitors.size,clicks,bookings:bookings.length,orders:orders.length,revenue:orders.reduce((t,o)=>t+(Number(o.price)||0),0)},byRef:Object.values(rows).map(r=>({ref:r.ref,visits:r.visits,visitors:r.visitors.size,clicks:r.clicks,signups:r.signups,bookings:r.bookings,orders:r.orders,revenue:r.revenue})).sort((a,z)=>z.revenue-a.revenue||z.bookings-a.bookings||z.visits-a.visits),byItem:Object.entries(byItem).map(([item,count])=>({item,count})).sort((a,z)=>z.count-a.count),byClickItem:Object.entries(clickItems).map(([item,count])=>({item,count})).sort((a,z)=>z.count-a.count),generatedAt:new Date().toISOString()});
});
app.get('/api/admin/:kind',admin,async(req,res)=>{if(!['bookings','orders','shows'].includes(req.params.kind))return res.status(404).json({error:'Not found'});res.json(await list(req.params.kind))});
app.post('/api/admin/shows',admin,async(req,res)=>res.json(await add('shows',req.body||{})));
app.get('/og-thumbnail.jpg',(req,res)=>{res.type('jpg');res.set('Cache-Control','public,max-age=86400');res.send(Buffer.from(require('./ogImage'),'base64'))});
app.get('/admin',(req,res)=>res.sendFile(path.join(__dirname,'public','admin.html')));
app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'public','index.html')));
init().finally(()=>app.listen(process.env.PORT||3000,()=>console.log('listening')));
