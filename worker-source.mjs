import {assets,defaults} from './embedded.mjs';
const media=/^\/media\/([a-f0-9-]{36})(-thumb)?\.(jpg|webp)$/;
const thumbUpload=/^\/api\/admin\/photo\/([a-f0-9-]{36})\/thumb$/;
const escape=s=>JSON.stringify(s).replaceAll('<','\\u003c');
const attr=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const csp="default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'";
/* The sign-in host may frame the admin page; nobody else may. */
const adminCsp=csp+"; frame-ancestors 'self' https://chatgpt.com https://*.chatgpt.com https://*.openai.com";
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
const type={'html':'text/html; charset=utf-8','js':'text/javascript; charset=utf-8','css':'text/css; charset=utf-8','png':'image/png','jpg':'image/jpeg','webp':'image/webp','svg':'image/svg+xml'};
const maxPhoto=8*1024*1024;
const hasAdmin=(request,env)=>{
 const email=request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
 return !!(request.headers.get('oai-authenticated-user-id')&&email&&String(env.SUARA_ADMIN_EMAILS??'').toLowerCase().split(',').map(v=>v.trim()).filter(Boolean).includes(email));
};
const validDate=s=>/^20\d{2}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const months={jan:1,feb:2,mac:3,mar:3,apr:4,mei:5,may:5,jun:6,jul:7,ogo:8,aug:8,sep:9,okt:10,oct:10,nov:11,dis:12,dec:12};
/* Album dates were once free text such as "12 Dis 2026". */
function isoDate(s){
 const m=/^(\d{1,2})\s+([a-z]+)\s+(20\d{2})$/i.exec(s.trim()),n=m&&months[m[2].slice(0,3).toLowerCase()];
 const iso=n?m[3]+'-'+String(n).padStart(2,'0')+'-'+m[1].padStart(2,'0'):'';
 return validDate(iso)?iso:s.trim();
}
const limited=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const within=(x,n)=>typeof x==='string'&&x.length<=n;
const demoKeys=new Set(defaults.albums.flatMap(a=>a.pics.map(p=>p[0])));
const validPhoto=x=>demoKeys.has(x)||/^\/media\/[a-f0-9-]{36}$/.test(x);
function cleanContent(v){
 if(!v||!Array.isArray(v.albums)||!Array.isArray(v.activities)||v.albums.length>150||v.activities.length>500)throw Error('Kandungan tidak sah atau terlalu banyak rekod.');
 const ids=new Set();
 /* Drafts may be saved incomplete; an album must be complete before it is published. */
 const albums=v.albums.map((a,i)=>{
  const name='Album '+(limited(a?.title,120)?'"'+a.title.trim()+'"':'tanpa tajuk (nombor '+(i+1)+')'), fail=why=>{throw Error(name+': '+why)};
  if(!a||!limited(a.id,60)||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(a.id)||ids.has(a.id)||!['dalam','luar'].includes(a.scope)||!within(a.title,120)||!within(a.date,32)||!within(a.desc,550)||!Array.isArray(a.pics))fail('maklumat album tidak sah.');
  if(/^\d{4}-/.test(a.date)&&!validDate(a.date))fail('tarikh tidak sah.');
  if(a.pics.length>16)fail('maksimum 16 gambar.');
  ids.add(a.id);
  const pics=a.pics.map((p,n)=>{if(!Array.isArray(p)||!validPhoto(p[0])||!within(p[1],160))fail('gambar '+(n+1)+' tidak sah.');return[p[0],p[1].trim()]});
  if(a.isDraft!==true){
   const missing=[!a.title.trim()&&'tajuk',!a.date.trim()&&'tarikh',!pics.length&&'sekurang-kurangnya satu gambar',...pics.map((p,n)=>!p[1]&&'penerangan gambar '+(n+1))].filter(Boolean);
   if(missing.length)fail('lengkapkan '+missing.join(', ')+', atau simpan sebagai draf.');
  }
  return {id:a.id,scope:a.scope,date:isoDate(a.date),title:a.title.trim(),desc:a.desc.trim(),pics,featured:a.featured===true,isDraft:a.isDraft===true};
 });
 /* An event without a date or title is saved, but publicView hides it. */
 const activities=v.activities.map((e,i)=>{
  const name='Acara '+(limited(e?.[1],120)?'"'+e[1].trim()+'"':'nombor '+(i+1));
  if(!Array.isArray(e)||!within(e[1],120)||!['Dalam sekolah','Luar sekolah'].includes(e[2])||(e[3]&&!ids.has(e[3])))throw Error(name+': semak tajuk, lokasi dan pautan album.');
  if(e[0]!==''&&!validDate(e[0]))throw Error(name+': tarikh tidak sah.');
  return [e[0],e[1].trim(),e[2],e[3]||''];
 }).sort((a,b)=>a[0].localeCompare(b[0]));
 return {albums,activities};
}
async function read(env){
 const row=await env.DB.prepare('SELECT revision, body FROM site_content WHERE id=1').first();
 if(!row)return {revision:0,...defaults};
 const body=JSON.parse(row.body);
 return {revision:row.revision,...body,albums:body.albums.map(a=>({...a,date:isoDate(a.date)}))};
}
const photoIds=albums=>new Set(albums.flatMap(a=>a.pics.map(p=>p[0])).filter(k=>k.startsWith('/media/')).map(k=>k.slice(7)));
/* Remove photos taken out by this save, plus uploads that were never saved within a week. */
async function cleanPhotos(env,before,after){
 const keep=photoIds(after),gone=[...photoIds(before)].filter(id=>!keep.has(id)).flatMap(id=>[id,id+'-thumb']);
 const limit=Date.now()-7*24*60*60*1000;let cursor;
 do{
  const page=await env.BUCKET.list({cursor});
  for(const o of page.objects){const m=/^([a-f0-9-]{36})(?:-thumb)?$/.exec(o.key);if(m&&!keep.has(m[1])&&o.uploaded.getTime()<limit)gone.push(o.key)}
  cursor=page.truncated?page.cursor:undefined;
 }while(cursor);
 const keys=[...new Set(gone)];
 for(let i=0;i<keys.length;i+=1000)await env.BUCKET.delete(keys.slice(i,i+1000));
}
function publicView(state){
 const day=a=>validDate(a.date)?a.date:'';
 const albums=state.albums.filter(a=>!a.isDraft).sort((a,b)=>day(b).localeCompare(day(a)));
 const ids=new Set(albums.map(a=>a.id));
 return {albums,activities:state.activities.filter(e=>e[0]&&e[1]).map(([date,title,where,id])=>[date,title,where,ids.has(id)?id:'']),isDemo:state.revision===0||albums.some(a=>a.pics.some(p=>demoKeys.has(p[0])))||state.activities.some(e=>defaults.activities.some(d=>d[0]===e[0]&&d[1]===e[1]))};
}
/* Only a school image is used here: previews are copied to outside servers. */
function preview(u,state){
 const id=/^([a-z0-9-]+)\/\d+$/.exec(u.searchParams.get('foto')??'')?.[1],album=state.albums.find(a=>a.id===id);
 const tags={'og:type':'website','og:locale':'ms_MY','og:site_name':'Suara Kamil','og:title':album?album.title+' · Suara Kamil':'Suara Kamil · Galeri Aktiviti Murid','og:description':'Momen murid, di dalam dan di luar sekolah.','og:url':u.origin+'/'+(album?u.search:''),'og:image':u.origin+'/og.jpg','og:image:width':'1200','og:image:height':'630'};
 return Object.entries(tags).map(([k,v])=>'<meta property="'+k+'" content="'+attr(v)+'">').join('\n')+'\n<meta name="twitter:card" content="summary_large_image">';
}
function home(u,state){
 return assets['/index.html'].replace('<!--SUARA_HEAD-->',()=>preview(u,state)).replace(/<script defer src="demo-data\.js[^>]*><\/script>/,()=>'<script type="application/json" id="suara-state">'+escape(state)+'</script>');
}
const asset=(path,html)=>{
 const data=assets[path];
 if(!data)return new Response('Not found',{status:404});
 const ext=path.split('.').at(-1), bytes=ext==='html'?html??data:ext==='js'||ext==='css'||ext==='svg'?data:Uint8Array.from(atob(data), c=>c.charCodeAt(0));
 return new Response(bytes,{headers:{'content-type':type[ext],'content-security-policy':path==='/admin.html'?adminCsp:csp,'x-robots-tag':'noindex','cache-control':ext==='html'?'no-store':'public, max-age=3600','x-content-type-options':'nosniff','referrer-policy':'same-origin'}});
};
export default {async fetch(request,env,ctx){
 const response=await handle(request,env,ctx);
 return request.method==='HEAD'?new Response(null,response):response;
}};
async function handle(request,env,ctx){
 const u=new URL(request.url), path=u.pathname, method=request.method==='HEAD'?'GET':request.method;
 const adminPath=path==='/admin'||path==='/admin/'||path.startsWith('/admin/')||path.startsWith('/api/admin/');
 try{
  if(adminPath){
   if(!request.headers.get('oai-authenticated-user-id')){
    if(path==='/admin'||path==='/admin/')return Response.redirect(new URL('/signin-with-chatgpt?return_to=%2Fadmin',u.origin),302);
    return json({error:'Sila log masuk semula.'},401);
   }
   if(!hasAdmin(request,env))return json({error:'Akses pentadbir sekolah diperlukan.'},403);
   if(method!=='GET'&&request.headers.get('origin')!==u.origin)return json({error:'Permintaan ditolak.'},403);
   if(method==='GET'&&(path==='/admin'||path==='/admin/'))return asset('/admin.html');
   if(method==='GET'&&path==='/api/admin/content')return json(await read(env));
   if(method==='PUT'&&path==='/api/admin/content'){
    const v=await request.json();if(!Number.isSafeInteger(v?.revision)||v.revision<0)return json({error:'Versi kandungan tidak sah. Muat semula halaman.'},400);
    let next,body;try{next=cleanContent(v);body=JSON.stringify(next)}catch(err){return json({error:err.message},400)}
    if(body.length>700000)return json({error:'Kandungan terlalu besar.'},413);
    const before=await read(env);
    const d=await env.DB.prepare('INSERT INTO site_content (id,revision,body) SELECT 1,1,? WHERE ?=0 OR EXISTS(SELECT 1 FROM site_content WHERE id=1) ON CONFLICT(id) DO UPDATE SET revision=site_content.revision+1,body=excluded.body WHERE site_content.revision=?').bind(body,v.revision,v.revision).run();
    if(d.meta.changes!==1)return json({error:'Pentadbir lain telah menyimpan perubahan. Muat semula halaman sebelum menyimpan.'},409);
    const cleaning=cleanPhotos(env,before.albums,next.albums).catch(error=>console.error('Photo clean-up failed',error));
    if(ctx?.waitUntil)ctx.waitUntil(cleaning);else await cleaning;
    return json({revision:v.revision+1});
   }
   const thumbOf=path.match(thumbUpload)?.[1];
   if(method==='POST'&&(path==='/api/admin/photo'||thumbOf)){
    if(request.headers.get('content-type')!=='image/jpeg'||!request.body)return json({error:'Pilih gambar JPEG.'},415);
    const reader=request.body.getReader(), chunks=[];let size=0;
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>maxPhoto){await reader.cancel();return json({error:'Maksimum 8 MB bagi setiap gambar.'},413)}chunks.push(value)}
    const photo=new Uint8Array(size);let n=0;for(const chunk of chunks){photo.set(chunk,n);n+=chunk.length}
    if(size<4||photo[0]!==255||photo[1]!==216||photo[2]!==255||photo[size-2]!==255||photo[size-1]!==217)return json({error:'Fail JPEG tidak sah.'},415);
    const id=thumbOf?thumbOf+'-thumb':crypto.randomUUID();await env.BUCKET.put(id,photo,{httpMetadata:{contentType:'image/jpeg'}});
    return json({key:'/media/'+(thumbOf||id)},201);
   }
   return json({error:'Not found.'},404);
  }
  if(method!=='GET')return json({error:'Method not allowed.'},405);
  const m=path.match(media);
  if(m){
   const state=await read(env), key='/media/'+m[1];
   const published=publicView(state).albums.some(a=>a.pics.some(p=>p[0]===key));
   if(!published&&!hasAdmin(request,env))return json({error:'Not found.'},404);
   /* Photos uploaded before thumbnails existed fall back to the full image. */
   const object=(m[2]&&await env.BUCKET.get(m[1]+m[2]))||await env.BUCKET.get(m[1]);if(!object)return json({error:'Not found.'},404);
   return new Response(object.body,{headers:{'content-type':'image/jpeg','x-robots-tag':'noindex','x-content-type-options':'nosniff','cache-control':published?'private, max-age=3600':'private, no-store'}});
  }
  if(path==='/admin.html')return json({error:'Not found.'},404);
  if(path==='/'||path==='/index.html')return asset('/index.html',home(u,publicView(await read(env))));
  return asset(path);
 }catch(error){console.error(error);return json({error:'Perkhidmatan tidak tersedia. Cuba lagi.'},503)}
}
