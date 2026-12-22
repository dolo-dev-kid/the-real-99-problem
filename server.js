const express=require('express'),path=require('path'),crypto=require('crypto');
const app=express();app.use(express.json({limit:'1mb'}));app.use(express.static(path.join(__dirname,'public')));
let db=null;const mem={bookings:[],orders:[],shows:[]};
async function init(){if(!process.env.MONGODB_URI)return;try{const {MongoClient}=require('mongodb');const c=new MongoClient(process.env.MONGODB_URI);await c.connect();db=c.db(process.env.MONGODB_DB||'thereal99problemz_legacy');console.log('mongo connected')}catch(e){console.error('mongo failed',e.message)}}
const col=n=>db?db.collection(n):null;
async function add(n,d){d.createdAt=new Date();if(db)await col(n).insertOne(d);else mem[n].push(d);return d}
async function list(n){if(db)return col(n).find({}).sort({createdAt:-1}).limit(200).toArray();return [...mem[n]].reverse()}
const products=[{id:'tee',name:'99 Problemz Legacy Tee',price:39},{id:'hoodie',name:'99 Problemz Legacy Hoodie',price:59},{id:'hat',name:'99 Problemz Cap',price:29}];
app.get('/health',(req,res)=>res.json({ok:true,app:'thereal99problemz-legacy',db:db?'connected':'memory',adminConfigured:!!process.env.ADMIN_PIN}));
app.get('/api/products',(req,res)=>res.json(products));
app.get('/api/shows',async(req,res)=>res.json(await list('shows')));
app.post('/api/bookings',async(req,res)=>{const{name,email,phone,city,date,venue,budget,message}=req.body||{};if(!name||!email||!city||!date)return res.status(400).json({error:'Name, email, city and date required'});res.json({ok:true,booking:await add('bookings',{name,email,phone,city,date,venue,budget,message,status:'new'})})});
app.post('/api/orders',async(req,res)=>{const{name,email,productId,size}=req.body||{};const p=products.find(x=>x.id===productId);if(!name||!email||!p)return res.status(400).json({error:'Name, email and product required'});res.json({ok:true,order:await add('orders',{name,email,product:p.name,price:p.price,size,status:'awaiting-payment-confirmation'})})});
function admin(req,res,next){if(!process.env.ADMIN_PIN)return res.status(503).json({error:'Admin PIN not set in Render Environment'});const a=Buffer.from(req.headers['x-admin-pin']||''),b=Buffer.from(process.env.ADMIN_PIN);if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return res.status(401).json({error:'Wrong PIN — check ADMIN_PIN in Render Environment'});next()}
app.get('/api/admin/stats',admin,async(req,res)=>res.json({bookings:(await list('bookings')).length,orders:(await list('orders')).length,shows:(await list('shows')).length,db:db?'connected':'memory'}));
app.get('/api/admin/:kind',admin,async(req,res)=>{if(!['bookings','orders','shows'].includes(req.params.kind))return res.status(404).json({error:'Not found'});res.json(await list(req.params.kind))});
app.post('/api/admin/shows',admin,async(req,res)=>res.json(await add('shows',req.body||{})));
app.get('/og-thumbnail.jpg',(req,res)=>{res.type('jpg');res.set('Cache-Control','public,max-age=86400');res.send(Buffer.from(require('./ogImage'),'base64'))});
app.get('/admin',(req,res)=>res.sendFile(path.join(__dirname,'public','admin.html')));
app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'public','index.html')));
init().finally(()=>app.listen(process.env.PORT||3000,()=>console.log('listening')));
