'use strict';
const $=id=>document.getElementById(id), save=$('save');
let data, selected=null, dirty=false, busy=false, uploads=0, generation=0;
const nodes=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e};
function status(text,failed=false){$('status').textContent=text;$('status').dataset.error=String(failed)}
function changed(){dirty=true;generation++;save.disabled=busy||uploads>0;status('Ada perubahan yang belum disimpan.')}
function toggleBusy(on){busy=on;save.disabled=!dirty||busy||uploads>0}
function makeBtn(label,fn,cls=''){const b=nodes('button',label);b.type='button';b.className=cls;b.onclick=fn;return b}
async function api(path,opts){const r=await fetch(path,{cache:'no-store',...opts});const v=await r.json();if(!r.ok)throw Error(v.error||'Permintaan gagal.');return v}
const album=()=>data.albums.find(a=>a.id===selected);
function albumList(){
 const out=$('album-list');out.replaceChildren();
 data.albums.forEach(a=>{
  const b=makeBtn(a.title||'Album baharu',()=>{selected=a.id;renderAlbums()});
  b.setAttribute('aria-current',String(selected===a.id));b.append(nodes('small',a.isDraft?'Draf':a.featured?'Sorotan':'Album'));out.append(b)
 });
}
function renderAlbums(){
 albumList();
 const a=album();$('album-empty').hidden=!!a;$('album-editor').hidden=!a;if(!a)return;
 for(const key of ['title','date','scope','desc']){$(key).value=a[key];$(key).oninput=e=>{a[key]=e.target.value;changed();if(key==='title')albumList()}}
 for(const key of ['featured','isDraft']){$(key).checked=a[key]===true;$(key).onchange=e=>{a[key]=e.target.checked;changed();albumList()}}
 /* Older albums may hold free text that cannot be read as a date. */
 const old=a.date&&!$('date').value;$('date-old').hidden=!old;$('date-old').textContent=old?'Tarikh asal: '+a.date+'. Pilih tarikh untuk menggantikannya.':'';
 renderPhotos(a);
}
function renderPhotos(a){
 const out=$('photo-list');out.replaceChildren();
 a.pics.forEach((p,i)=>{
  const row=nodes('div');row.className='photo-row';const img=nodes('img');img.src=p[0].startsWith('/')?p[0]+'-thumb.jpg':'/'+p[0]+'.jpg';img.alt='';
  const alt=nodes('input');alt.maxLength=160;alt.value=p[1];alt.setAttribute('aria-label','Penerangan gambar '+(i+1));alt.oninput=()=>{p[1]=alt.value;changed()};
  const actions=nodes('div');
  if(i>0)actions.append(makeBtn('Jadikan kulit',()=>{a.pics.unshift(...a.pics.splice(i,1));changed();renderPhotos(a)}));
  actions.append(makeBtn('Buang',()=>{a.pics.splice(i,1);changed();renderPhotos(a)},'danger'));
  row.append(img,alt,actions);out.append(row)
 });
}
function labeled(label,control){const el=nodes('label',label);el.append(control);return el}
function option(value,text){const el=nodes('option',text);el.value=value;return el}
function renderEvents(){
 const out=$('event-list');out.replaceChildren();
 data.activities.forEach((e,i)=>{
  const row=nodes('div');row.className='event-row';
  const date=nodes('input');date.type='date';date.value=e[0];
  const title=nodes('input');title.value=e[1];title.maxLength=120;
  const scope=nodes('select');scope.append(option('Dalam sekolah','Dalam sekolah'),option('Luar sekolah','Luar sekolah'));scope.value=e[2];
  const linked=nodes('select');linked.append(option('','Tiada album'));data.albums.forEach(a=>linked.append(option(a.id,a.title||'(Album baharu)')));linked.value=e[3]||'';
  [date,title,scope,linked].forEach((input,n)=>input.oninput=()=>{e[n]=input.value;changed()});
  row.append(labeled('Tarikh',date),labeled('Acara',title),labeled('Lokasi',scope),labeled('Album berkaitan',linked),makeBtn('Buang',()=>{data.activities.splice(i,1);changed();renderEvents()},'danger'));out.append(row);
 });
}
function tab(events){
 if(!data)return;
 $('albums-pane').hidden=events;$('events-pane').hidden=!events;
 $('show-albums').setAttribute('aria-pressed',String(!events));$('show-events').setAttribute('aria-pressed',String(events));
 if(events)renderEvents();else renderAlbums();
}
$('show-albums').onclick=()=>tab(false);$('show-events').onclick=()=>tab(true);
$('add-album').onclick=()=>{
 const id='album-'+crypto.randomUUID().slice(0,12);
 data.albums.unshift({id,title:'',date:'',scope:'dalam',desc:'',pics:[],featured:false,isDraft:true});selected=id;changed();renderAlbums();$('title').focus();
};
$('del-album').onclick=()=>{const a=album();if(!a||!confirm('Buang album ini daripada galeri apabila perubahan disimpan?'))return;
 data.albums=data.albums.filter(x=>x.id!==a.id);data.activities.forEach(e=>{if(e[3]===a.id)e[3]=''});selected=data.albums[0]?.id;changed();renderAlbums()};
$('add-event').onclick=()=>{data.activities.unshift(['','','Dalam sekolah','']);changed();renderEvents();$('event-list').querySelector('input')?.focus()};
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}});
function jpeg(bmp,longest,quality){
 const scale=Math.min(1,longest/Math.max(bmp.width,bmp.height)),c=document.createElement('canvas');
 c.width=Math.max(1,Math.round(bmp.width*scale));c.height=Math.max(1,Math.round(bmp.height*scale));c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
 return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('Gambar tidak dapat diproses.')),'image/jpeg',quality));
}
const send=(path,body)=>api(path,{method:'POST',headers:{'Content-Type':'image/jpeg'},body});
$('add-photo').onclick=()=>$('photo').click();
async function uploadPhoto(a,file){
 if(file.type!=='image/jpeg'||file.size>8*1024*1024)throw Error('perlu JPEG tidak melebihi 8 MB.');
 if(a.pics.length>=16)throw Error('album sudah ada 16 gambar.');
 const bmp=await createImageBitmap(file).catch(()=>{throw Error('gambar tidak dapat dibaca.')});
 try{
  const result=await send('/api/admin/photo',await jpeg(bmp,1800,.88));
  /* The gallery falls back to the full image if the thumbnail is missing. */
  try{await send('/api/admin/photo/'+result.key.split('/').at(-1)+'/thumb',await jpeg(bmp,960,.8))}catch(e){console.warn(e)}
  if(data.albums.includes(a)){a.pics.push([result.key,'']);changed();if(a===album())renderPhotos(a)}
 }finally{bmp.close()}
}
$('photo').onchange=async e=>{
 const input=e.target,files=[...input.files],a=album(),failed=[];input.value='';
 if(!files.length||!a)return;
 uploads++;toggleBusy(busy);
 for(const [i,file] of files.entries()){
  status('Memuat naik gambar '+(i+1)+' / '+files.length+'…');
  try{await uploadPhoto(a,file)}catch(e){failed.push(file.name+': '+e.message)}
 }
 uploads--;toggleBusy(busy);
 const added=files.length-failed.length;
 status((added?added+' gambar ditambah. Isi penerangan dan simpan perubahan. ':'')+(failed.length?'Gagal: '+failed.join(' · '):''),failed.length>0);
};
save.onclick=async()=>{
 if(!dirty||busy||uploads)return;
 const g=generation;toggleBusy(true);status('Menyimpan perubahan…');
 try{
  const r=await api('/api/admin/content',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  data.revision=r.revision;if(g===generation){dirty=false;const n=data.activities.filter(e=>!e[0]||!e[1].trim()).length;status('Perubahan disimpan. '+(n?n+' acara belum lengkap, jadi belum dipaparkan di kalendar.':'Lihat galeri untuk semak.'))}else status('Perubahan terdahulu disimpan. Ada suntingan baharu yang belum disimpan.');
 }catch(e){status(e.message,true)}finally{toggleBusy(false)}
};
(async()=>{try{data=await api('/api/admin/content');selected=data.albums[0]?.id;tab(false);status(data.revision?'Sedia untuk disunting.':'Kandungan contoh. Semak sebelum menggantikannya.')}catch(e){status(e.message,true)}})();
