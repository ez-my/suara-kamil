(()=>{
  const section=document.querySelector('.spotlight'),stage=get('stage'),scenes=[...section.querySelectorAll('.scene')],dots=[...section.querySelectorAll('[data-slide]')],copy=get('slide-copy'),play=get('slide-play'),open=get('feature-open');
  const picks=[['sukan','Sukan'],['debat','Pertandingan'],['robotik','STEM']];
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let activeSlide=0,autoplay=!motion.matches,timer=0,touchStart=null;
  function setPlay(on){autoplay=on;clearInterval(timer);play.setAttribute('aria-label',on?'Jeda putaran acara':'Mainkan putaran acara');play.firstElementChild.textContent=on?'Ⅱ':'▶';if(on)timer=setInterval(()=>{if(!document.hidden&&!dialog.open)showSlide(activeSlide+1,false)},6500)}
  function showSlide(n,manual){
    if(manual)setPlay(false);
    activeSlide=(n+picks.length)%picks.length;
    const [id,label]=picks[activeSlide], a=albums.find(x=>x.id===id);
    scenes.forEach((x,i)=>x.classList.toggle('active',i===activeSlide));
    dots.forEach((x,i)=>x.setAttribute('aria-current',String(i===activeSlide)));
    get('slide-kicker').textContent=label+' · '+(a.scope==='dalam'?'Dalam sekolah':'Luar sekolah');
    get('slide-title').textContent=a.title;
    get('slide-date').textContent=a.date+' · '+a.pics.length+' gambar';
    open.dataset.open=a.id;open.setAttribute('aria-label','Lihat album sorotan: '+a.title);
    copy.classList.remove('animate');void copy.offsetWidth;copy.classList.add('animate');
    if(manual)get('slide-status').textContent='Acara '+(activeSlide+1)+' daripada '+picks.length+': '+a.title;
  }
  get('slide-prev').onclick=()=>showSlide(activeSlide-1,true);
  get('slide-next').onclick=()=>showSlide(activeSlide+1,true);
  dots.forEach((x,i)=>x.onclick=()=>showSlide(i,true));
  play.onclick=()=>setPlay(!autoplay);
  open.onclick=()=>{setPlay(false);openAlbum(open.dataset.open,open)};
  section.addEventListener('focusin',e=>{if(e.target!==play)setPlay(false)});
  section.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();showSlide(activeSlide+(e.key==='ArrowRight'?1:-1),true)}});
  stage.addEventListener('touchstart',e=>{if(e.touches.length!==1)return;const t=e.changedTouches[0];touchStart=[t.clientX,t.clientY]},{passive:true});
  stage.addEventListener('touchcancel',()=>{touchStart=null},{passive:true});
  stage.addEventListener('touchend',e=>{if(!touchStart)return;const t=e.changedTouches[0],x=t.clientX-touchStart[0],y=t.clientY-touchStart[1];touchStart=null;if(Math.abs(x)>45&&Math.abs(x)>Math.abs(y)*1.5)showSlide(activeSlide+(x<0?1:-1),true)},{passive:true});
  motion.addEventListener('change',e=>{if(e.matches)setPlay(false)});
  showSlide(0,false);setPlay(autoplay);
})();
