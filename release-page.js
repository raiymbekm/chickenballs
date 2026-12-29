// Song pages (written by scripts/release-pages.mjs): "Play here" also opens the website's own
// player at the bottom; the button beside it brings the player back after it was closed.
(()=>{
 const id=window.initialTrack,play=document.getElementById('play'),enlarge=document.getElementById('enlarge'),site=document.getElementById('continue'),message=document.getElementById('message');
 const PLAY='M6 3v18l15-9z',PAUSE='M5 3h5v18H5zM14 3h5v18h-5z';
 const audio=()=>playerScreen.querySelector('audio');
 // Plain icons here instead of the website's pixel ones.
 Object.assign(playerIcons,{play:`<path d="${PLAY}"/>`,pause:`<path d="${PAUSE}"/>`,minimize:'<path d="M5 8.5l7 7 7-7" fill="none" stroke="currentColor" stroke-width="2.5"/>'});
 setPlayLabel(false);minimizeButton.innerHTML=playerIcon('minimize');
 // Without this, an iPhone on silent mutes audio that runs through the visualizer.
 try{if(navigator.audioSession)navigator.audioSession.type='playback';}catch{}
 function update(){
  const own=currentTrack.id===id,sound=audio(),playing=own&&!!sound&&!sound.paused;
  play.querySelector('span').textContent=playing?'Pause':'Play here';play.querySelector('path').setAttribute('d',playing?PAUSE:PLAY);
  const time=Math.floor(sound?.currentTime||0),started=!own||time>0;
  site.textContent=started?'Continue on our website':'Visit our website';
  site.href=started?'./?play='+encodeURIComponent(currentTrack.id)+(time?'&t='+time:''):'./';
 }
 play.addEventListener('click',()=>{
  message.textContent='';
  if(currentTrack.id!==id){playTrack(id);setPlayerMinimized(false);return;}
  const sound=audio();if(!sound.paused){sound.pause();return;}
  setPlayerMinimized(false);
  sound.play().catch(error=>{if(error.name!=='AbortError')message.textContent='The song could not start. Try again, or pick a service.';});
 });
 enlarge.addEventListener('click',()=>{setPlayerMinimized(false);minimizeButton.focus({preventScroll:true});});
 minimizeButton.addEventListener('click',()=>enlarge.focus({preventScroll:true}));
 // The page is for one song: stop at its end instead of moving on to another.
 window.handleTrackEnded=()=>{syncTransport();update();};
 for(const type of ['play','pause','ended','timeupdate','seeked'])musicPanel.addEventListener(type,update,true);
 window.addEventListener('trackchange',update);window.addEventListener('pageshow',update);
 site.addEventListener('click',()=>audio()?.pause());
 // On wide screens the cover is as tall as the column beside it.
 const column=document.querySelector('main>div'),measure=()=>document.documentElement.style.setProperty('--side',Math.round(column.getBoundingClientRect().height)+'px');
 new ResizeObserver(measure).observe(column);measure();
 update();
})();
