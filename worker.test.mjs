/* Run after a build: node build-worker.mjs && node --test */
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './.output/index.mjs';

const origin='https://school.test',day=24*60*60*1000;
const admin={'oai-authenticated-user-id':'1','oai-authenticated-user-email':'admin@school.test',origin};
function setup(row=null){
 const files=new Map();
 const env={
  SUARA_ADMIN_EMAILS:'admin@school.test',
  DB:{prepare:()=>{let args;const q={bind:(...a)=>(args=a,q),first:async()=>row,run:async()=>{
   const [body,revision]=args;
   if((row?.revision??0)!==revision)return {meta:{changes:0}};
   row={revision:revision+1,body};return {meta:{changes:1}};
  }};return q}},
  BUCKET:{
   put:async(k,body)=>{files.set(k,{body,uploaded:new Date()})},get:async k=>files.get(k)??null,
   delete:async keys=>{keys.forEach(k=>files.delete(k))},
   /* Two items per page, so paging is exercised. */
   list:async({cursor}={})=>{const all=[...files].map(([key,f])=>({key,uploaded:f.uploaded})),from=Number(cursor??0);return {objects:all.slice(from,from+2),truncated:from+2<all.length,cursor:String(from+2)}}
  }
 };
 const call=(path,init={})=>worker.fetch(new Request(origin+path,init),env);
 const save=(revision,albums,activities=[])=>call('/api/admin/content',{method:'PUT',headers:admin,body:JSON.stringify({revision,albums,activities})});
 const upload=async()=>{
  const jpeg=new Uint8Array([255,216,255,0,255,217]),headers={...admin,'content-type':'image/jpeg'};
  const {key}=await (await call('/api/admin/photo',{method:'POST',headers,body:jpeg})).json();
  await call('/api/admin/photo/'+key.slice(7)+'/thumb',{method:'POST',headers,body:jpeg});return key;
 };
 return {files,call,save,upload};
}
const album=(more={})=>({id:'a',scope:'dalam',date:'2026-12-12',title:'Sukan',desc:'',pics:[['relay','Lari']],featured:false,isDraft:false,...more});
const pageState=async r=>JSON.parse(/id="suara-state">(.*?)<\/script>/s.exec(await r.text())[1]);

test('admin needs an approved account and the same origin',async()=>{
 const {call}=setup();
 assert.equal((await call('/api/admin/content')).status,401);
 assert.equal((await call('/api/admin/content',{headers:{...admin,'oai-authenticated-user-email':'x@school.test'}})).status,403);
 assert.equal((await call('/api/admin/content',{method:'PUT',headers:{...admin,origin:'https://other.test'},body:'{}'})).status,403);
});
test('drafts save incomplete, published albums do not',async()=>{
 const {call,save}=setup();
 assert.equal((await save(0,[album({title:'',date:'',pics:[],isDraft:true})],[['','','Dalam sekolah','']])).status,200);
 const state=await pageState(await call('/'));
 assert.deepEqual([state.albums,state.activities],[[],[]]);
 const r=await save(1,[album({pics:[]})]);
 assert.equal(r.status,400);assert.match((await r.json()).error,/^Album "Sukan": .*gambar/);
});
test('a stale save is refused',async()=>{
 const {save}=setup();await save(0,[album()]);
 assert.equal((await save(0,[album()])).status,409);
});
test('old text dates are read as dates and albums sort newest first',async()=>{
 const old=(id,date)=>album({id,date});
 const {call}=setup({revision:3,body:JSON.stringify({albums:[old('x','5 Ogos 2026'),old('y','Semester 1'),old('z','12 Dis 2026')],activities:[]})});
 assert.deepEqual((await pageState(await call('/'))).albums.map(a=>a.date),['2026-12-12','2026-08-05','Semester 1']);
});
test('removed and abandoned photos are deleted, others are kept',async()=>{
 const {files,save,upload}=setup();
 const [kept,removed,fresh,abandoned]=[await upload(),await upload(),await upload(),await upload()];
 for(const k of [abandoned.slice(7),abandoned.slice(7)+'-thumb',kept.slice(7)])files.get(k).uploaded=new Date(Date.now()-8*day);
 files.set('other-file',{uploaded:new Date(0)});
 await save(0,[album({pics:[[kept,'A'],[removed,'B']]})]);
 assert.ok(files.has(removed.slice(7)));
 await save(1,[album({pics:[[kept,'A']]})]);
 const ids=k=>[k.slice(7),k.slice(7)+'-thumb'];
 assert.deepEqual([...files.keys()].sort(),[...ids(kept),...ids(fresh),'other-file'].sort());
});
test('a refused save deletes nothing',async()=>{
 const {files,save,upload}=setup(),key=await upload();
 await save(0,[album({pics:[[key,'A']]})]);await save(0,[]);await save(1,[album({pics:[]})]);
 assert.equal(files.size,2);
});
test('draft photos stay private',async()=>{
 const {call,save,upload}=setup(),key=await upload();
 await save(0,[album({pics:[[key,'A']],isDraft:true})]);
 assert.equal((await call(key+'.jpg')).status,404);assert.equal((await call(key+'-thumb.jpg')).status,404);
 assert.equal((await call(key+'.jpg',{headers:admin})).headers.get('cache-control'),'private, no-store');
});
test('pages carry previews, security headers and no indexing',async()=>{
 const {call,save}=setup();await save(0,[album({title:'A "B" <C>'})]);
 const r=await call('/?foto=a/1'),html=await r.text();
 assert.match(html,/og:title" content="A &quot;B&quot; &lt;C&gt; · Suara Kamil"/);assert.match(html,/og:image" content="https:\/\/school\.test\/og\.jpg"/);
 assert.match(r.headers.get('content-security-policy'),/default-src 'self'/);assert.equal(r.headers.get('x-robots-tag'),'noindex');
 assert.match((await call('/admin',{headers:admin})).headers.get('content-security-policy'),/frame-ancestors/);
 assert.ok(!html.includes('demo-data.js'));
});
test('HEAD answers like GET without a body',async()=>{
 const {call}=setup(),r=await call('/',{method:'HEAD'});
 assert.equal(r.status,200);assert.equal(await r.text(),'');
 assert.equal((await call('/api/admin/content',{method:'HEAD'})).status,401);
});
