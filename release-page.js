// Song pages (written by scripts/release-pages.mjs): "Play here" plays on the page, and the button
// beside it opens the website's own player, which is loaded here but stays hidden until then.
(()=>{
 const id=window.initialTrack,play=document.getElementById('play'),enlarge=document.getElementById('enlarge'),site=document.getElementById('continue'),message=document.getElementById('message');
 const PLAY='M6 3v18l15-9z',PAUSE='M5 3h5v18H5zM14 3h5v18h-5z';
 const audio=()=>playerScreen.querySelector('audio');
 // Without this, an iPhone on silent mutes audio that runs through the visualizer.
 try{if(navigator.audioSession)navigator.audioSession.type='playback';}catch{}
 function update(){
  const own=currentTrack.id===id,sound=audio(),playing=own&&!!sound&&!sound.paused;
  play.querySelector('span').textContent=playing?'Pause':'Play here';play.querySelector('path').setAttribute('d',playing?PAUSE:PLAY);
  const time=Math.floor(sound?.currentTime||0),started=!own||time>0;
  site.textContent=started?'Continue on our website':'Visit our website';
  site.href=started?'./?play='+encodeURIComponent(currentTrack.id)+(time?'&t='+time:''):'./';
 }
 // Wide screens have room for the player below the page, so it opens with the music. On phones it
 // would cover the page, so there it opens only with the enlarge button.
 const openPlayer=()=>{if(matchMedia('(min-width:800px)').matches)setPlayerMinimized(false);};
 play.addEventListener('click',()=>{
  message.textContent='';
  if(currentTrack.id!==id){playTrack(id);openPlayer();return;}
  const sound=audio();if(!sound.paused){sound.pause();return;}
  openPlayer();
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
