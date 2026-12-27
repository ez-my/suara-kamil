/* The Worker embeds published content as JSON; the static preview loads demo-data.js instead. */
const {albums,activities,isDemo}=window.SUARA_DATA??JSON.parse(document.getElementById('suara-state').textContent);
const shareMark='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.4 6.6-3.8m-6.6 7 6.6 3.8"/></svg>';
const heart='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m12 20-8-8a4.6 4.6 0 0 1 6.5-6.5L12 7l1.5-1.5A4.6 4.6 0 0 1 20 12z"/></svg>';
const get=x=>document.getElementById(x), feed=get('feed'), dialog=get('album');let filter='semua', active=null,index=0,touch=null,opener=null;let likes=new Set();
try{likes=new Set(JSON.parse(localStorage.getItem('sk-likes')||'[]'))}catch{}
function htmlText(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
const thumb=key=>key.startsWith('/media/')?key+'-thumb.jpg':key+'.webp';
const dayFmt=new Intl.DateTimeFormat('ms-MY',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const dateText=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)?dayFmt.format(new Date(d+'T00:00:00Z')):d;
function render(){const rows=albums.filter(a=>filter==='semua'||a.scope===filter);get('count').textContent=rows.length+' album';if(!rows.length){feed.innerHTML='<p class="empty">'+(albums.length?'Belum ada album untuk pilihan ini.':'Belum ada album. Nantikan momen terbaharu Suara Kamil.')+'</p>';return}feed.innerHTML=rows.map(raw=>{const a={...raw,title:htmlText(raw.title),date:htmlText(dateText(raw.date)),desc:htmlText(raw.desc),pics:raw.pics.map(([key,alt])=>[key,htmlText(alt)])};return '<article class="card"><button type="button" class="pic" data-open="'+a.id+'" aria-label="Buka album '+a.title+', '+a.pics.length+' gambar"><img src="'+thumb(a.pics[0][0])+'" alt="'+a.pics[0][1]+'" loading="lazy"><span class="num">'+a.pics.length+' gambar</span></button><div class="cardBody"><p class="meta"><span class="category '+a.scope+'">'+(a.scope==='dalam'?'Dalam sekolah':'Luar sekolah')+'</span> <span>'+a.date+'</span></p><h3>'+a.title+'</h3><p class="desc">'+a.desc+'</p><div class="actions"><button class="action" type="button" data-like="'+a.id+'" aria-label="Suka: '+a.title+'" aria-pressed="'+likes.has(a.id)+'">'+heart+' Suka</button><button class="action" type="button" data-share="'+a.id+'" aria-label="Kongsi gambar muka depan: '+a.title+'">'+shareMark+' Kongsi</button><button class="action" type="button" data-open="'+a.id+'" aria-label="Lihat album '+a.title+'">Lihat album</button></div></div></article>'}).join('')}
const calm=matchMedia('(prefers-reduced-motion:reduce)'),nudge=(el,frames,ms)=>{if(!calm.matches)el.animate(frames,{duration:ms,easing:'cubic-bezier(.2,.75,.25,1)'})};
function show(){const pic=active.pics[index];get('photo').src=pic[0]+'.webp';get('photo').alt=pic[1];get('page').textContent='Gambar '+(index+1)+' / '+active.pics.length;get('prev').hidden=get('next').hidden=active.pics.length===1;}
/* The next photo arrives from the side it was called from, once it is ready to be seen. */
function slidePhoto(n){const photo=get('photo'),src=photo.src;photo.decode().catch(()=>{}).then(()=>{if(photo.src===src)nudge(photo,[{opacity:0,transform:'translateX('+n*28+'px)'},{opacity:1,transform:'none'}],220)})}
function turn(n){if(!active||active.pics.length===1)return;index=(index+n+active.pics.length)%active.pics.length;show();slidePhoto(n);history.replaceState({album:active.id,i:index},'',photoPath(active.id,index))}
document.querySelector('.filters').addEventListener('click',e=>{const b=e.target.closest('[data-filter]');if(!b)return;filter=b.dataset.filter;document.querySelectorAll('[data-filter]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));render()});
feed.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.like){const id=b.dataset.like;likes.has(id)?likes.delete(id):likes.add(id);b.setAttribute('aria-pressed',String(likes.has(id)));if(likes.has(id))nudge(b.querySelector('svg'),[{transform:'scale(.7)'},{transform:'scale(1.18)',offset:.55},{transform:'none'}],280);try{localStorage.setItem('sk-likes',JSON.stringify([...likes]))}catch{};return}if(b.dataset.open)openAlbum(b.dataset.open,b)});
/* An open album or share sheet is a history entry, so the Back button closes it. */
const sheet=get('share-sheet'),photoPath=(id,i)=>location.pathname+'?foto='+id+'/'+(i+1);
function showAlbum(id,start){const a=albums.find(x=>x.id===id);if(!a)return false;active=a;index=Math.max(0,Math.min(start,a.pics.length-1));get('album-title').textContent=a.title;show();if(!dialog.open)dialog.showModal();return true}
function openAlbum(id,trigger,start=0){opener=trigger;if(showAlbum(id,start))history.pushState({album:id,i:index},'',photoPath(id,index))}
function syncHistory(){
 const s=history.state;
 if(s?.sheet&&!sheet.open){history.back();return}
 if(!s?.sheet&&sheet.open)sheet.close();
 if(s?.album)showAlbum(s.album,s.i);else if(dialog.open)dialog.close();
}
function openLink(){
 if(history.state?.album||history.state?.sheet){syncHistory();return}
 /* Links shared before ?foto= was introduced use #foto=. */
 const m=(location.hash.startsWith('#foto=')?location.hash.slice(6):new URLSearchParams(location.search).get('foto')??'').match(/^([a-z0-9-]+)\/(\d+)$/);
 if(!m||!albums.some(a=>a.id===m[1]))return;
 history.replaceState(null,'',location.pathname);openAlbum(m[1],document.querySelector('.brand'),Number(m[2])-1);
}
window.addEventListener('popstate',syncHistory);window.addEventListener('hashchange',openLink);
get('close').onclick=()=>dialog.close();get('prev').onclick=()=>turn(-1);get('next').onclick=()=>turn(1);
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
dialog.addEventListener('close',()=>{if(dialog.open)return;opener?.focus();if(history.state?.album)history.back()});
dialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();turn(e.key==='ArrowLeft'?-1:1)}});
get('albumView').addEventListener('touchstart',e=>{touch=[e.changedTouches[0].clientX,e.changedTouches[0].clientY]},{passive:true});
get('albumView').addEventListener('touchend',e=>{if(!touch)return;const dx=e.changedTouches[0].clientX-touch[0],dy=e.changedTouches[0].clientY-touch[1];if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5)turn(dx<0?1:-1);touch=null},{passive:true});
if(!isDemo){get("demo-note").hidden=true;get("demo-footer").hidden=true}
render();openLink();
