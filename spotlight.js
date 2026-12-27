(()=>{
  const section=document.querySelector('.spotlight'),stage=get('stage'),stack=get('deck-stack'),dots=get('slide-dots');
  const featured=albums.filter(a=>a.featured);
  const picks=featured.length?featured:albums.slice(0,4);
  if(!picks.length){section.hidden=true;return}
  let index=0, drag=null,skipClick=false;
  const cards=picks.map((a,i)=>{
    const b=document.createElement('button');b.className='deck-card';b.type='button';b.title=a.title;b.setAttribute('aria-label',a.title);
    const img=document.createElement('img');img.alt='';img.draggable=false;if(i===0)img.fetchPriority='high';
    /* Shape each card like its photo so faces near the edges are not cropped. */
    img.onload=()=>b.style.setProperty('--ratio',Math.max(.7,Math.min(2.4,img.naturalWidth/img.naturalHeight)));
    const src=a.pics[0][0];
    if(src.startsWith('/media/')){img.sizes='(max-width:620px) 88vw, 640px';img.srcset=thumb(src)+' 960w, '+src+'.webp 1800w'}
    img.src=src+'.webp';
    b.append(img);b.onclick=()=>{if(skipClick)return;if(i===index)openAlbum(a.id,b);else display(i,true)};
    stack.append(b);
    const dot=document.createElement('button');dot.type='button';dot.className='dot';dot.setAttribute('aria-label',a.title);
    dot.onclick=()=>display(i,true);dots.append(dot);
    return b;
  });
  function display(i,manual){
    index=(i+picks.length)%picks.length;const a=picks[index];
    cards.forEach((b,k)=>{
      let off=(k-index+picks.length)%picks.length;
      if(off>Math.floor(picks.length/2))off-=picks.length;
      b.style.setProperty('--offset',off);b.style.zIndex=String(6-Math.abs(off));b.hidden=Math.abs(off)>2;
      b.tabIndex=off===0?0:-1;b.classList.toggle('front',off===0);
      dots.children[k].setAttribute('aria-current',String(k===index));
    });
    if(manual)get('slide-status').textContent='Acara '+(index+1)+' daripada '+picks.length+': '+a.title;
  }
  function move(n,manual){display(index+n,manual)}
  const resetDrag=()=>{stack.classList.remove('dragging');stack.style.removeProperty('--drag');stack.style.removeProperty('--tilt')};
  stage.addEventListener('pointerdown',e=>{if(picks.length<2||!e.isPrimary||e.button!==0)return;const b=e.target.closest('.front');if(!b)return;skipClick=false;drag={x:e.clientX,y:e.clientY,id:e.pointerId,grab:false,trail:[]}});
  stage.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.grab&&Math.abs(dx)>8&&Math.abs(dx)>Math.abs(dy)){
      drag.grab=true;stage.setPointerCapture(e.pointerId);stack.classList.add('dragging');
    }
    /* Remember the last moments of the drag, so a quick flick counts even when it is short. */
    drag.trail=[...drag.trail.filter(p=>e.timeStamp-p.t<80),{x:e.clientX,t:e.timeStamp}];
    if(drag.grab){stack.style.setProperty('--drag',Math.round(dx)+'px');stack.style.setProperty('--tilt',Math.max(-20,Math.min(20,dx/9))+'deg')}
  });
  stage.addEventListener('pointerup',e=>{
    if(!drag)return;const {x,grab,trail}=drag;drag=null;resetDrag();if(!grab)return;
    skipClick=true;setTimeout(()=>skipClick=false,230);
    const dx=e.clientX-x,from=trail.find(p=>e.timeStamp-p.t<80),speed=from?(e.clientX-from.x)/Math.max(1,e.timeStamp-from.t):0;
    /* A flick decides the direction. Without one, the card has to be pulled far enough. */
    const flick=Math.abs(speed)>.35;
    if(flick||Math.abs(dx)>42)move((flick?speed:dx)<0?1:-1,true);
  });
  stage.addEventListener('pointercancel',()=>{drag=null;resetDrag()});
  stage.addEventListener('pointerleave',()=>{if(!drag?.grab)drag=null});
  section.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowRight'?1:-1,true);if(e.target.classList.contains('deck-card'))cards[index].focus()}});
  if(picks.length<2)section.querySelector('.rail').hidden=true;
  display(0,false);
})();
