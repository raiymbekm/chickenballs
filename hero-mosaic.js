(() => {
 let dispose=()=>{};
 function mount(){
  dispose();const hero=document.querySelector('.hero');if(!hero)return;
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)return;
  canvas.className='hero-mosaic';canvas.setAttribute('aria-hidden','true');hero.prepend(canvas);hero.classList.add('has-mosaic');
  // Phones have their own visualizer, the slime.
  const phone=matchMedia('(max-width:700px)');
  let slime=null,drawLiquid=null;
  import('./liquid-visualizer.js?v=966828072775').then(module=>{if(destroyed)return;drawLiquid=module.drawLiquidGrid;fit();}).catch(()=>{});
  import('./slime-visualizer.js?v=d3c2d26edbcd').then(module=>{if(destroyed)return;slime=module.createSlime(ctx);fit();}).catch(()=>{});
  const motion=matchMedia('(prefers-reduced-motion: reduce)'),events=new AbortController(),bands=new Float32Array(28);
  let width=0,height=0,frame=0,last=0,clock=0,visible=true,destroyed=false,bass=0,mids=0,treble=0,beat=0,previousBass=0,lastBeat=0,sequence=0,bassFloor=0,previousHigh=0,trebleHit=0,lastHigh=0,focusLeft=0,layoutKey='';
  const pointerTrail=[];
  let pointer={x:.5,y:.5,strength:0,time:0};const clamp=n=>Math.max(0,Math.min(1,n));
  function geometry(){
   const heroBox=hero.getBoundingClientRect(),title=hero.querySelector('#hero-title'),titleBox=title.getBoundingClientRect();
   let textRight=titleBox.left;
   const walker=document.createTreeWalker(title,NodeFilter.SHOW_TEXT);
   while(walker.nextNode()){if(!walker.currentNode.textContent.trim())continue;const range=document.createRange();range.selectNodeContents(walker.currentNode);textRight=Math.max(textRight,range.getBoundingClientRect().right);}
   const gutter=titleBox.left-heroBox.left;
   return {heroBox,gutter,textRight,key:[heroBox.width,heroBox.height,heroBox.left,titleBox.left,textRight,devicePixelRatio].join(':')};
  }
  // Visible width of the title: 2.409em, League Gothic's width for RECORDS (see hero-mosaic.css).
  function titleInk(){return parseFloat(getComputedStyle(hero.querySelector('#hero-title')).fontSize)*2.409;}
  function fit(render=true){
   const {heroBox,gutter,textRight,key}=geometry();layoutKey=key;
   focusLeft=Math.min(heroBox.width-80,textRight-heroBox.left+gutter);
   const box=canvas.getBoundingClientRect();width=box.width;height=box.height;
   const ratio=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);
   if(phone.matches)slime?.fit(width,height,width-parseFloat(getComputedStyle(hero).paddingLeft)*2-titleInk(),ratio);
   if(render){draw(performance.now(),0);start();}
  }
  // The transport button knows about every source, including YouTube, which has no readable spectrum.
  function isPlaying(){return !!document.querySelector('#listening-room .transport-play[aria-label^="Pause"]');}
  function draw(now,elapsed){
   if(geometry().key!==layoutKey)fit(false);
   if(!width||!height)return;
   if(phone.matches){slime?.draw(elapsed/1000,motion.matches?null:window.readMusicSpectrum?.(),isPlaying());return;}
   const reduced=motion.matches,spectrum=reduced?null:window.readMusicSpectrum?.();let low=0,mid=0,high=0,energy=0,rawLow=0,lowPeak=0,rawHigh=0;
   for(let i=0;i<28;i++){const raw=spectrum?.[i]||0,value=clamp(Math.pow(raw,.8)*1.3);bands[i]+=(value-bands[i])*(value>bands[i]?.72:.2);energy+=bands[i]*bands[i];if(i<6){low+=bands[i];rawLow+=raw;lowPeak=Math.max(lowPeak,raw);}else if(i<21)mid+=bands[i];else{high+=bands[i];rawHigh+=raw;}}
   bass=low/6;mids=mid/15;treble=high/7;energy=Math.sqrt(energy/28);
   const kickInput=rawLow/6*.65+lowPeak*.35,highInput=rawHigh/7;bassFloor+=(kickInput-bassFloor)*.04;
   beat*=Math.exp(-elapsed/300);
   if(!reduced&&kickInput>.14&&kickInput-previousBass>.035&&kickInput>bassFloor*1.04&&now-lastBeat>180){beat=1;sequence++;lastBeat=now;}
   previousBass=kickInput;
   trebleHit*=Math.exp(-elapsed/180);
   if(!reduced&&highInput>.1&&highInput-previousHigh>.025&&now-lastHigh>110){trebleHit=1;lastHigh=now;}
   previousHigh=highInput;
   const active=energy>.015;if(!reduced)clock+=elapsed*(active?.0002+energy*.00065:.000045);
   pointer.strength=reduced?0:clamp(1-(now-pointer.time)/1100);
   ctx.clearRect(0,0,width,height);ctx.save();

   while(pointerTrail.length&&now-pointerTrail[0].time>1400)pointerTrail.shift();
   drawLiquid?.(ctx,{width,height,clock,bass,mids,treble,beat,bands,pointer,trail:pointerTrail,reduced,now,elapsed,sequence,trebleHit,focusLeft});
   ctx.restore();canvas.dataset.energy=energy.toFixed(3);canvas.dataset.bass=bass.toFixed(3);canvas.dataset.mids=mids.toFixed(3);canvas.dataset.treble=treble.toFixed(3);canvas.dataset.beat=beat.toFixed(3);canvas.dataset.trebleHit=trebleHit.toFixed(3);canvas.dataset.mode=reduced?'still':active?'audio':'idle';canvas.dataset.shape='rectangle';
  }
  function tick(now){frame=0;if(destroyed||!visible||document.hidden||motion.matches)return;const elapsed=now-last;if(elapsed>=32){draw(now,Math.min(elapsed,80));last=now;}frame=requestAnimationFrame(tick);}
  function start(){if(!frame&&!destroyed&&visible&&!document.hidden&&!motion.matches){last=performance.now();frame=requestAnimationFrame(tick);}}
  function stop(){cancelAnimationFrame(frame);frame=0;}
  const observer=new ResizeObserver(()=>fit());observer.observe(canvas);observer.observe(hero);observer.observe(hero.querySelector('#hero-title'));
  const intersection=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)start();else stop();});intersection.observe(hero);
  hero.addEventListener('pointermove',e=>{
   const r=canvas.getBoundingClientRect(),inside=e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom,now=performance.now();
   if(motion.matches||e.pointerType==='touch')return;
   if(phone.matches){slime?.move(e.clientX,e.clientY,r);return;}
   pointer={x:clamp((e.clientX-r.left)/r.width),y:clamp((e.clientY-r.top)/r.height),strength:1,time:inside?now:0};
   if(inside){
    const previous=pointerTrail[pointerTrail.length-1],distance=previous?Math.hypot((pointer.x-previous.x)*r.width,(pointer.y-previous.y)*r.height):0;
    if(!previous||now-previous.time>90){pointerTrail.push({...pointer,time:now});}
    else if(distance>5){const steps=Math.min(12,Math.ceil(distance/10));for(let i=1;i<=steps;i++)pointerTrail.push({x:previous.x+(pointer.x-previous.x)*i/steps,y:previous.y+(pointer.y-previous.y)*i/steps,time:now});}
    if(pointerTrail.length>90)pointerTrail.splice(0,pointerTrail.length-90);
   }start();
  },{passive:true,signal:events.signal});
  // Touch events keep arriving while the page scrolls, so the trail follows the finger either way.
  for(const type of ['touchstart','touchmove'])hero.addEventListener(type,e=>{if(!phone.matches||motion.matches)return;const r=canvas.getBoundingClientRect();for(const touch of e.touches)slime?.move(touch.clientX,touch.clientY,r);},{passive:true,signal:events.signal});
  phone.addEventListener('change',()=>fit(),{signal:events.signal});
  window.addEventListener('resize',()=>fit(),{passive:true,signal:events.signal});
  window.visualViewport?.addEventListener('resize',()=>fit(),{passive:true,signal:events.signal});
  document.fonts?.ready.then(()=>{if(!destroyed)fit();});
  const themeObserver=new MutationObserver(()=>{if(motion.matches)draw(performance.now(),0);});themeObserver.observe(document.body,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else start();},{signal:events.signal});
  motion.addEventListener('change',()=>{stop();bands.fill(0);pointerTrail.length=0;beat=0;trebleHit=0;previousBass=0;previousHigh=0;bassFloor=0;draw(performance.now(),0);start();},{signal:events.signal});fit();
  dispose=()=>{destroyed=true;stop();observer.disconnect();themeObserver.disconnect();intersection.disconnect();events.abort();canvas.remove();hero.classList.remove('has-mosaic');};
 }
 window.addEventListener('pagenavigate',mount);mount();
})();
