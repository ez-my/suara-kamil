/* Each photo has a stable, access-controlled link. */
(()=>{
 let shareFile=null, shareURL='', turnId=0, focusBack=null;
 function sharePhoto(a,i,trigger){
   if(!a?.pics[i])return;
   const issue=++turnId,[src,alt]=a.pics[i],url=new URL(photoPath(a.id,i),location.href);
   shareURL=url.href;
   shareFile=null;focusBack=trigger;get('share-feedback').textContent='';get('share-thumb').src=thumb(src);get('share-thumb').alt=alt;
   get('share-caption').textContent=a.title+' · Gambar '+(i+1)+' / '+a.pics.length;
   get('share-whatsapp').href='https://wa.me/?text='+encodeURIComponent(a.title+' · Gambar '+(i+1)+'\n'+shareURL);
   get('share-facebook').href='https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(shareURL);
   const dl=get('share-download');dl.href=src+'.jpg';dl.download='suara-kamil-'+a.id+'-'+(i+1)+'.jpg';
   get('share-native').hidden=true;sheet.showModal();history.pushState({...history.state,sheet:true},'');
   if(navigator.share&&navigator.canShare)fetch(dl.href).then(r=>{if(!r.ok)throw Error();return r.blob()}).then(b=>{
     if(issue!==turnId||!sheet.open)return;
     const f=new File([b],dl.download,{type:'image/jpeg'});
     if(navigator.canShare({files:[f]})){shareFile=f;get('share-native').hidden=false}
   }).catch(()=>{});
 }
 get('share-close').onclick=()=>sheet.close();sheet.addEventListener('click',e=>{if(e.target===sheet)sheet.close()});sheet.addEventListener('close',()=>{if(sheet.open)return;focusBack?.focus();if(history.state?.sheet)history.back()});
 get('share-current').onclick=e=>sharePhoto(active,index,e.currentTarget);
 feed.addEventListener('click',e=>{const b=e.target.closest('[data-share]');if(b)sharePhoto(albums.find(a=>a.id===b.dataset.share),0,b)});
 get('share-copy').onclick=async()=>{try{await navigator.clipboard.writeText(shareURL);get('share-feedback').textContent='Pautan gambar disalin.'}catch{get('share-feedback').textContent='Salin pautan ini: '+shareURL}};
 get('share-native').onclick=async()=>{if(!shareFile)return;try{await navigator.share({files:[shareFile]})}catch(e){if(e.name!=='AbortError')get('share-feedback').textContent='Tidak dapat kongsi terus. Cuba muat turun gambar.'}};
})();

(()=>{
const loc='ms-MY',monthFmt=new Intl.DateTimeFormat(loc,{month:'long',year:'numeric',timeZone:'UTC'}),
 dateFmt=new Intl.DateTimeFormat(loc,{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}),
 shortFmt=new Intl.DateTimeFormat(loc,{month:'short',timeZone:'UTC'});
const date=(y,m,d=1)=>new Date(Date.UTC(y,m,d)),key=(y,m,d)=>date(y,m,d).toISOString().slice(0,10);
const getToday=()=>{const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kuala_Lumpur',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const v=t=>Number(p.find(x=>x.type===t).value);return [v('year'),v('month')-1,v('day')]};
let [year,month]=getToday(), selected=null;
const eventRow=([k,t,l,id])=>{const past=k<key(...getToday());return '<article class="event-row'+(past?' past':'')+'"><div class="event-date">'+Number(k.slice(-2))+'<small>'+shortFmt.format(new Date(k+'T00:00:00Z'))+'</small></div><div><p><strong>'+htmlText(t)+'</strong></p><p class="event-detail">'+htmlText(l)+(past?' · Selesai':'')+'</p>'+(id?'<button class="event-link" data-event="'+id+'" type="button">Lihat album</button>':'')+'</div></article>'};
const upcoming=activities.filter(e=>e[0]>=key(...getToday())).sort((a,b)=>a[0].localeCompare(b[0])).slice(0,3);
get('next-events').innerHTML=upcoming.map(eventRow).join('')||'<p class="cal-empty">Tiada acara akan datang buat masa ini.</p>';
function renderCal(focus){
 const today=key(...getToday()),start=key(year,month,1).slice(0,7),monthEvents=activities.filter(e=>e[0].startsWith(start));
 const grid=get('cal-days'), cap=monthFmt.format(date(year,month));
 get('cal-month').textContent=cap;grid.replaceChildren();get('cal-all').setAttribute('aria-pressed',String(!selected));
 for(let n=0;n<(date(year,month).getUTCDay()+6)%7;n++)grid.append(document.createElement('span'));
 for(let n=1;n<=date(year,month+1,0).getUTCDate();n++){
   const k=key(year,month,n), events=monthEvents.filter(e=>e[0]===k), b=document.createElement('button');
   b.type='button';b.className='day'+(events.length?' has':'');b.dataset.date=k;b.textContent=n;b.setAttribute('aria-pressed',String(k===selected));b.setAttribute('aria-label',dateFmt.format(date(year,month,n))+(events.length?' · '+events.length+' acara':''));
   if(k===today)b.setAttribute('aria-current','date');
   b.onclick=()=>{selected=k;renderCal(k)};grid.append(b);if(k===focus)b.focus();
 }
 get('agenda-title').textContent=selected?'Acara · '+dateFmt.format(new Date(selected+'T00:00:00Z')):'Acara bulan ini';
 const events=selected?monthEvents.filter(e=>e[0]===selected):monthEvents;
 const agenda=get('cal-events');
 if(!events.length){agenda.innerHTML='<p class="cal-empty">'+(selected?'Tiada acara pada tarikh ini.':'Tiada acara untuk bulan ini.')+'</p>';return}
 agenda.innerHTML=events.map(eventRow).join('');
}
function shift(n){const d=date(year,month+n);year=d.getUTCFullYear();month=d.getUTCMonth();selected=null;renderCal()}
get('cal-prev').onclick=()=>shift(-1);get('cal-next').onclick=()=>shift(1);
get('cal-today').onclick=()=>{const now=getToday();[year,month]=now;selected=key(...now);renderCal()};
get('cal-all').onclick=()=>{selected=null;renderCal()};
document.querySelector('.calendar').addEventListener('click',e=>{const b=e.target.closest('[data-event]');if(b)openAlbum(b.dataset.event,b)});
renderCal();
})();
