(()=>{
  const section=document.querySelector('.spotlight'),stage=get('stage'),stack=get('deck-stack'),dots=get('slide-dots'),play=get('slide-play'),open=get('feature-open');
  const hasLive=!!window.SUARA_DATA, featured=hasLive?albums.filter(a=>a.featured):albums.slice(0,3);
  const picks=featured.length?featured:albums.slice(0,4);
  if(!picks.length){section.hidden=true;return}
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let index=0, autostart=false,timer,drag=null,skipClick=false;
  function playState(on){
    clearInterval(timer);autostart=on&&!motion.matches&&picks.length>1;
    play.setAttribute('aria-label',autostart?'Jeda putaran acara':'Mainkan putaran acara');
    play.firstElementChild.textContent=autostart?'Ⅱ':'▶';
    if(autostart)timer=setInterval(()=>{if(!document.hidden&&!dialog.open&&!drag)move(1,false)},6500);
  }
  const cards=picks.map((a,i)=>{
    const b=document.createElement('button');b.className='deck-card';b.type='button';b.title=a.title;b.setAttribute('aria-label',a.title);
    const img=document.createElement('img');img.alt='';img.draggable=false;img.src=a.pics[0][0]+'.webp';if(i===0)img.fetchPriority='high';
    b.append(img);b.onclick=()=>{if(skipClick)return;playState(false);if(i===index)openAlbum(a.id,b);else display(i,true)};
    stack.append(b);
    const dot=document.createElement('button');dot.type='button';dot.className='dot';dot.setAttribute('aria-label',a.title);
    dot.onclick=()=>display(i,true);dots.append(dot);
    return b;
  });
  function display(i,manual){
    if(manual)playState(false);
    index=(i+picks.length)%picks.length;const a=picks[index];
    cards.forEach((b,k)=>{
      let off=(k-index+picks.length)%picks.length;
      if(off>Math.floor(picks.length/2))off-=picks.length;
      b.style.setProperty('--offset',off);b.style.zIndex=String(6-Math.abs(off));b.hidden=Math.abs(off)>2;
      b.tabIndex=off===0?0:-1;b.classList.toggle('front',off===0);
      dots.children[k].setAttribute('aria-current',String(k===index));
    });
    get('slide-kicker').textContent=a.scope==='dalam'?'Dalam sekolah':'Luar sekolah';
    get('slide-title').textContent=a.title;
    get('slide-date').textContent=a.date+' · '+a.pics.length+' gambar';
    get('slide-count').textContent=String(index+1).padStart(2,'0')+' / '+String(picks.length).padStart(2,'0');
    open.dataset.open=a.id;
    if(manual)get('slide-status').textContent='Acara '+(index+1)+' daripada '+picks.length+': '+a.title;
  }
  function move(n,manual){display(index+n,manual)}
  const resetDrag=()=>{stack.classList.remove('dragging');stack.style.removeProperty('--drag');stack.style.removeProperty('--tilt')};
  stage.addEventListener('pointerdown',e=>{if(picks.length<2||!e.isPrimary||e.button!==0)return;const b=e.target.closest('.front');if(!b)return;skipClick=false;drag={x:e.clientX,y:e.clientY,id:e.pointerId,grab:false}});
  stage.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.grab&&Math.abs(dx)>8&&Math.abs(dx)>Math.abs(dy)){
      drag.grab=true;stage.setPointerCapture(e.pointerId);stack.classList.add('dragging');playState(false);
    }
    if(drag.grab){stack.style.setProperty('--drag',Math.round(dx)+'px');stack.style.setProperty('--tilt',Math.max(-20,Math.min(20,dx/9))+'deg')}
  });
  stage.addEventListener('pointerup',e=>{
    if(!drag)return;const {x,grab}=drag;drag=null;resetDrag();if(!grab)return;
    skipClick=true;setTimeout(()=>skipClick=false,230);
    const dx=e.clientX-x;if(Math.abs(dx)>42)move(dx<0?1:-1,true);
  });
  stage.addEventListener('pointercancel',()=>{drag=null;resetDrag()});
  stage.addEventListener('pointerleave',()=>{if(!drag?.grab)drag=null});
  get('slide-prev').onclick=()=>move(-1,true);get('slide-next').onclick=()=>move(1,true);
  play.onclick=()=>playState(!autostart);
  open.onclick=()=>{playState(false);openAlbum(picks[index].id,open)};
  section.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowRight'?1:-1,true);if(e.target.classList.contains('deck-card'))cards[index].focus()}});
  motion.addEventListener('change',e=>{if(e.matches)playState(false)});
  if(picks.length<2||motion.matches)play.hidden=true;if(picks.length<2)section.querySelector('.rail').hidden=true;
  display(0,false);playState(false);
})();
