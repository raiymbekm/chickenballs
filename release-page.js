// "Play here" on the song pages: a full-screen player with the slime visualizer and a scrubber.
// The song pages themselves are written by scripts/release-pages.mjs.
const $=id=>document.getElementById(id);
const {id,title,artist,src,cover}=document.body.dataset;
const dialog=$('player'),open=$('play'),toggle=$('toggle'),seek=$('seek'),message=$('message'),site=$('continue'),canvas=$('visualizer'),ctx=canvas.getContext('2d');
const still=matchMedia('(prefers-reduced-motion:reduce)');
const PLAY='M6 3v18l15-9z',PAUSE='M5 3h5v18H5zM14 3h5v18h-5z';
const audio=new Audio();audio.preload='none';audio.src=src;
let context=null,analyser=null,data=null,slime=null,frame=0,last=0,scrubbing=false;

// Without this, an iPhone on silent mutes audio that runs through the visualizer.
try{if(navigator.audioSession)navigator.audioSession.type='playback';}catch{}
function connect(){
 if(context)return;
 const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return;
 context=new Context();analyser=context.createAnalyser();analyser.fftSize=2048;analyser.minDecibels=-90;analyser.maxDecibels=-18;analyser.smoothingTimeConstant=.65;
 context.createMediaElementSource(audio).connect(analyser);analyser.connect(context.destination);data=new Uint8Array(analyser.frequencyBinCount);
}
// The same 28 logarithmic bands as the website's player (release-player.js).
function bands(){
 if(!analyser||audio.paused)return null;
 analyser.getByteFrequencyData(data);
 const hz=context.sampleRate/analyser.fftSize,low=45,high=Math.min(8000,context.sampleRate*.4),result=new Float32Array(28);
 for(let i=0;i<28;i++){
  const from=Math.max(1,Math.floor(low*Math.pow(high/low,i/28)/hz)),to=Math.min(data.length,Math.max(from+1,Math.ceil(low*Math.pow(high/low,(i+1)/28)/hz)));
  let peak=0,sum=0;for(let j=from;j<to;j++){peak=Math.max(peak,data[j]);sum+=data[j];}
  result[i]=Math.min(1,(peak*.7+sum/Math.max(1,to-from)*.3)/255);
 }
 return result;
}

function fit(){
 const box=canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio||1,2);if(!box.width||!slime)return;
 canvas.width=Math.round(box.width*ratio);canvas.height=Math.round(box.height*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);
 slime.fit(box.width,box.height,box.width,ratio);slime.draw(0,null,false);
}
function tick(now){
 frame=0;if(!dialog.open||document.hidden||still.matches)return;
 if(now-last>=32){slime?.draw(Math.min(now-last,80)/1000,bands(),!audio.paused);last=now;}
 frame=requestAnimationFrame(tick);
}
function animate(){if(!frame){last=performance.now();frame=requestAnimationFrame(tick);}}
new ResizeObserver(fit).observe(canvas);
import(document.body.dataset.slime).then(module=>{slime=module.createSlime(ctx,{cellSize:11});fit();}).catch(()=>{});
canvas.addEventListener('pointermove',event=>{if(!still.matches)slime?.move(event.clientX,event.clientY,canvas.getBoundingClientRect());});
canvas.addEventListener('touchmove',event=>{if(!still.matches)for(const touch of event.touches)slime?.move(touch.clientX,touch.clientY,canvas.getBoundingClientRect());},{passive:true});
document.addEventListener('visibilitychange',animate);

const clock=seconds=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');
const length=()=>Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:Number(seek.max);
function update(){
 seek.max=length();if(!scrubbing)seek.value=audio.currentTime;
 $('elapsed').textContent=clock(Number(seek.value));$('duration').textContent=clock(length());
 seek.style.setProperty('--progress',Number(seek.value)/length()*100+'%');seek.setAttribute('aria-valuetext',clock(Number(seek.value))+' of '+clock(length()));
 site.href='../?play='+encodeURIComponent(id)+(audio.currentTime>1?'&t='+Math.floor(audio.currentTime):'');
}
function show(){
 const playing=!audio.paused;
 toggle.setAttribute('aria-label',playing?'Pause':'Play');toggle.querySelector('path').setAttribute('d',playing?PAUSE:PLAY);
 open.querySelector('span').textContent=playing?'Now playing':'Play here';
}
function play(){
 message.textContent='';connect();context?.resume().catch(()=>{});
 audio.play().catch(error=>{if(error.name!=='AbortError')message.textContent='The song could not start. Try again, or pick a service.';});
}
open.addEventListener('click',()=>{dialog.showModal();fit();animate();if(audio.paused)play();});
toggle.addEventListener('click',()=>audio.paused?play():audio.pause());
$('close').addEventListener('click',()=>dialog.close());
const jump=by=>{audio.currentTime=Math.max(0,Math.min(length()-.1,audio.currentTime+by));update();};
$('back').addEventListener('click',()=>jump(-10));$('forward').addEventListener('click',()=>jump(10));
seek.addEventListener('pointerdown',()=>{scrubbing=true;});
seek.addEventListener('input',()=>{audio.currentTime=Number(seek.value);update();});
for(const type of ['change','pointerup','pointercancel','blur'])seek.addEventListener(type,()=>{scrubbing=false;});
for(const type of ['loadedmetadata','durationchange','timeupdate','seeked'])audio.addEventListener(type,update);
for(const type of ['play','pause','ended'])audio.addEventListener(type,show);
site.addEventListener('click',()=>audio.pause());
// Coming back with the browser's back button restores the page as it was left.
window.addEventListener('pageshow',()=>{show();update();animate();});
if('mediaSession' in navigator&&window.MediaMetadata){
 navigator.mediaSession.metadata=new MediaMetadata({title,artist,artwork:[{src:new URL(cover,location.href).href,sizes:'640x640',type:'image/jpeg'}]});
 for(const [action,run] of [['play',play],['pause',()=>audio.pause()],['seekbackward',()=>jump(-10)],['seekforward',()=>jump(10)],['seekto',event=>{audio.currentTime=event.seekTime;update();}]])try{navigator.mediaSession.setActionHandler(action,run);}catch{}
}
