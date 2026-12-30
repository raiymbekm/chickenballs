const musicPanel=document.getElementById('listening-room');
const playerIcons={
 play:'<path d="M6 3v18l15-9z"/>',pause:'<path d="M5 3h5v18H5zM14 3h5v18h-5z"/>',prev:'<path d="M4 4h3v16H4zM21 4v16L8 12z"/>',next:'<path d="M17 4h3v16h-3zM3 4v16l13-8z"/>',shuffle:'<path d="M2 6h5l8 12h6M2 18h5l2.2-3.3M12.8 9.3 15 6h6M17.5 2.5 21 6l-3.5 3.5M17.5 14.5 21 18l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="2"/>',autoplay:'<path d="M3 4h18v2.5H3zM3 10.5h9V13H3zM3 17h9v2.5H3zM15 10v11l7-5.5z"/>',repeat:'<path d="M4 11V6h16M20 13v5H4M16.5 2.5 20 6l-3.5 3.5M7.5 14.5 4 18l3.5 3.5" fill="none" stroke="currentColor" stroke-width="2"/>',minimize:'<path d="M4 15h16v3H4z"/>',drag:'<path d="M6 4h4v4H6zm8 0h4v4h-4zM6 10h4v4H6zm8 0h4v4h-4zM6 16h4v4H6zm8 0h4v4h-4z"/>',audio:'<path d="M3 9v6h4l6 5V4L7 9z"/>',external:'<path d="M13 3h8v8M21 3 10 14M10 5H4v15h15v-6" fill="none" stroke="currentColor" stroke-width="2"/>',
 youtube:window.platformIcons.youtube,soundcloud:window.platformIcons.soundcloud,spotify:window.platformIcons.spotify,drive:'<path d="M13 3h8v8M21 3 10 14M10 5H4v15h15v-6" fill="none" stroke="currentColor" stroke-width="2"/>'
};
function playerIcon(name){return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+playerIcons[name]+'</svg>';}
function iconButton(className,name,label,pressed){return '<button class="'+className+'" aria-label="'+label+'" title="'+label+'"'+(pressed===undefined?'':' aria-pressed="'+pressed+'"')+'>'+playerIcon(name)+'</button>';}
const toolbar=document.createElement('div');toolbar.className='player-toolbar';toolbar.innerHTML=iconButton('player-grip','drag','Move player. Drag or use arrow keys.')+'<span class="minimized-title"></span>'+'<div class="player-view-buttons">'+iconButton('minimize-player','minimize','Minimize player')+'</div>';musicPanel.prepend(toolbar);
const transport=document.createElement('div');transport.className='player-transport';transport.innerHTML='<div class="transport-main">'+iconButton('transport-prev','prev','Previous song')+iconButton('transport-play','play','Play current song')+iconButton('transport-next','next','Next song')+'</div><div class="queue-options">'+iconButton('shuffle-toggle','shuffle','Shuffle',false)+iconButton('autoplay-toggle','autoplay','Autoplay',true)+iconButton('repeat-toggle','repeat','Repeat: off',false)+'</div>';musicPanel.append(transport);
const playButton=transport.querySelector('.transport-play');
for(const [mode,button] of Object.entries(modeButtons)){button.innerHTML=playerIcon(mode);button.setAttribute('aria-label',mode.toUpperCase());button.title=mode==='audio'?'Play from this website':mode;}
const originalButton=document.getElementById('original-track');originalButton.innerHTML=playerIcon('external');originalButton.setAttribute('aria-label','Open original track');originalButton.title='Open original track';
let minimized=true,playerMotion=null;
const minimizeButton=toolbar.querySelector('.minimize-player');
toolbar.querySelector('.player-grip').remove();
const miniTitle=toolbar.querySelector('.minimized-title'),miniOpen=document.createElement('button');
miniOpen.type='button';miniOpen.className='minimized-title';miniOpen.title='Open music player';miniOpen.setAttribute('aria-label','Open music player');miniTitle.replaceWith(miniOpen);
function dockMiniPlayer(){
 const dock=document.querySelector('.header-player-dock');if(!dock||!minimized)return;
 const box=dock.getBoundingClientRect(),width=box.width;
 musicPanel.style.setProperty('--mini-width',width+'px');
 musicPanel.style.setProperty('--mini-left',box.left+scrollX+'px');
 musicPanel.style.setProperty('--mini-top',box.top+scrollY+'px');
}
function setPlayerMinimized(next,animate=true){
 const before=musicPanel.getBoundingClientRect();playerMotion?.cancel();
 minimized=next;musicPanel.classList.toggle('is-minimized',minimized);
 document.body.classList.toggle('player-is-expanded',!minimized);
 minimizeButton.setAttribute('aria-label','Minimize player');minimizeButton.title='Minimize player';minimizeButton.innerHTML=playerIcon('minimize');
 if(minimized)dockMiniPlayer();
 const after=musicPanel.getBoundingClientRect();
 if(animate&&!matchMedia('(prefers-reduced-motion:reduce)').matches&&before.width&&after.width){
  playerMotion=musicPanel.animate([
   {transformOrigin:'top left',transform:`translate(${before.left-after.left}px,${before.top-after.top}px) scale(${before.width/after.width},${before.height/after.height})`,opacity:.75},
   {transformOrigin:'top left',transform:'none',opacity:1}
  ],{duration:460,easing:'cubic-bezier(.22,.8,.25,1)'});
  playerMotion.onfinish=()=>playerMotion=null;
 }
}
musicPanel.classList.add('is-horizontal','is-minimized');
miniOpen.addEventListener('click',()=>{setPlayerMinimized(false);minimizeButton.focus({preventScroll:true});});
minimizeButton.addEventListener('click',event=>{event.stopPropagation();setPlayerMinimized(true);miniOpen.focus({preventScroll:true});});
musicPanel.addEventListener('click',event=>{if(minimized&&!event.composedPath().some(node=>node.matches?.('button,a,input')))setPlayerMinimized(false);});
window.addEventListener('resize',dockMiniPlayer);
window.addEventListener('pagenavigate',dockMiniPlayer);
document.fonts.ready.then(dockMiniPlayer);document.addEventListener('DOMContentLoaded',dockMiniPlayer);window.addEventListener('load',dockMiniPlayer);
window.dockMiniPlayer=dockMiniPlayer;
requestAnimationFrame(dockMiniPlayer);

let shuffle=false,autoplay=true,repeatMode='off',shuffleBag=[],playedHistory=[],shuffleCycleStarted=false;
function keepPlayerFloating(){musicPanel.classList.add('is-floating');document.body.classList.add('has-floating-player');}
window.floatMusicPlayer=keepPlayerFloating;
function availableTracks(){return getFilteredTracks();}
function nextTrackId(automatic=false){
 const tracks=availableTracks();if(!tracks.length)return null;
 if(shuffle){
  const eligible=tracks.filter(t=>t.id!==currentTrack.id).map(t=>t.id);
  shuffleBag=shuffleBag.filter(id=>eligible.includes(id));
  if(!shuffleBag.length){
   if(automatic&&shuffleCycleStarted&&repeatMode!=='all')return null;
   shuffleCycleStarted=true;shuffleBag=[...eligible];for(let i=shuffleBag.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[shuffleBag[i],shuffleBag[j]]=[shuffleBag[j],shuffleBag[i]];}
  }
  return shuffleBag.pop()||(automatic&&repeatMode!=='all'?null:tracks[0].id);
 }
 const index=tracks.findIndex(t=>t.id===currentTrack.id);
 if(automatic&&index===tracks.length-1&&repeatMode!=='all')return null;
 return tracks[(index+1)%tracks.length].id;
}
function advance(automatic=false){const id=nextTrackId(automatic);if(id){playedHistory.push(currentTrack.id);playTrack(id);}else playerStatus.textContent='End of this selection.';}
transport.querySelector('.transport-next').addEventListener('click',()=>advance());
transport.querySelector('.transport-prev').addEventListener('click',()=>{const tracks=availableTracks();if(!tracks.length)return;const previous=shuffle?playedHistory.pop():null;const index=tracks.findIndex(t=>t.id===currentTrack.id);playTrack(previous||tracks[(index-1+tracks.length)%tracks.length].id);});
transport.querySelector('.shuffle-toggle').addEventListener('click',e=>{shuffle=!shuffle;shuffleBag=[];shuffleCycleStarted=false;e.currentTarget.setAttribute('aria-pressed',String(shuffle));});
transport.querySelector('.autoplay-toggle').addEventListener('click',e=>{autoplay=!autoplay;e.currentTarget.setAttribute('aria-pressed',String(autoplay));});
transport.querySelector('.repeat-toggle').addEventListener('click',e=>{repeatMode=repeatMode==='off'?'all':repeatMode==='all'?'one':'off';e.currentTarget.innerHTML=playerIcon('repeat')+(repeatMode==='one'?'<span class="repeat-one">1</span>':'');e.currentTarget.title='Repeat: '+repeatMode;e.currentTarget.setAttribute('aria-label','Repeat: '+repeatMode);e.currentTarget.setAttribute('aria-pressed',String(repeatMode!=='off'));});
window.handleTrackEnded=()=>{if(repeatMode==='one')showPlayer(playerMode,true);else if(autoplay)advance(true);else syncTransport();};
playButton.addEventListener('click',()=>{const audio=playerScreen.querySelector('audio');if(audio){if(audio.paused)audio.play().catch(()=>playerStatus.textContent='Press play in the audio player.');else audio.pause();}else if(playerMode==='youtube'&&youtubeReady){if(youtubePlayer.getPlayerState()===1)youtubePlayer.pauseVideo();else youtubePlayer.playVideo();}else if(playerMode==='youtube'){requestedPlayback=true;playerStatus.textContent='Loading the player…';}else if(playerMode==='soundcloud'&&window.soundcloudWidget)window.soundcloudWidget.toggle();else{playerScreen.querySelector('iframe')?.focus();playerStatus.textContent='Use the play button inside the player.';}syncTransport();});
function syncTransport(){
 toolbar.querySelector('.minimized-title').textContent=currentTrack.title;
 const limited=playerMode==='spotify';transport.querySelectorAll('.autoplay-toggle,.repeat-toggle').forEach(b=>{b.disabled=limited;b.title=limited?'Spotify controls playback inside its embedded player.':'';});
 if(limited){markPlayButtons(false);playButton.innerHTML=playerIcon('play');playButton.setAttribute('aria-label','Use Spotify player controls');return;}
 if(playerMode==='soundcloud'&&window.soundcloudWidget){const widget=window.soundcloudWidget;widget.isPaused(paused=>{if(widget===window.soundcloudWidget)setPlayLabel(!paused);});return;}
 const audio=playerScreen.querySelector('audio');setPlayLabel(audio?!audio.paused:playerMode==='youtube'&&youtubeReady&&youtubePlayer?.getPlayerState()===1);
}
// Pauses or resumes the song in the player; false when only its embedded player can do that.
window.toggleCurrentTrack=()=>{
 if(playerMode==='youtube'?!youtubeReady:playerMode==='soundcloud'?!window.soundcloudWidget:playerMode!=='audio')return false;
 playButton.click();return true;
};
// Play buttons on cards, in lists and in the timeline show a pause icon while their song plays.
function markPlayButtons(playing){
 document.querySelectorAll('[data-play]').forEach(button=>{
  const on=playing&&button.dataset.play===currentTrack.id;
  if(on===button.classList.contains('is-playing'))return;
  button.classList.toggle('is-playing',on);
  const label=button.getAttribute('aria-label');
  if(on&&label){button.dataset.playLabel=label;button.setAttribute('aria-label',label.replace(/^(Play|Listen to)\b/,'Pause'));}
  else if(button.dataset.playLabel)button.setAttribute('aria-label',button.dataset.playLabel);
  const icon=button.querySelector('svg');if(icon)icon.outerHTML=playerIcon(on?'pause':'play');
  if(button.matches('.track-play'))button.textContent=on?'PAUSE':'PLAY';
  if(button.matches('.release-play'))button.lastChild.textContent=on?'PAUSE':'PLAY THE RELEASE';
 });
}
// The minimized player sits in the header. Once music has been started it follows the reader:
// when the header scrolls away, it moves to the bottom of the screen.
let hasPlayed=false,headerVisible=true;
function pinPlayer(){
 const pinned=hasPlayed&&!headerVisible;if(pinned===musicPanel.classList.contains('is-pinned'))return;
 musicPanel.classList.toggle('is-pinned',pinned);dockMiniPlayer();
 if(minimized&&pinned&&!matchMedia('(prefers-reduced-motion:reduce)').matches)musicPanel.animate([{transform:'translateY(90px)'},{transform:'none'}],{duration:260,easing:'cubic-bezier(.22,.8,.25,1)'});
 window.dispatchEvent(new Event('playerpin'));
}
if(document.querySelector('header'))new IntersectionObserver(([entry])=>{headerVisible=entry.isIntersecting;pinPlayer();}).observe(document.querySelector('header'));
document.addEventListener('keydown',event=>{
 if(event.key!=='Escape'||minimized||event.defaultPrevented||document.querySelector('dialog[open]'))return;
 minimizeButton.click();
});
window.addEventListener('pagenavigate',()=>setTimeout(syncTransport));
function setPlayLabel(playing){
 if(playing&&!hasPlayed){hasPlayed=true;document.body.classList.add('has-played');pinPlayer();}
 markPlayButtons(playing);playButton.innerHTML=playerIcon(playing?'pause':'play');playButton.title=playing?'Pause current song':'Play current song';playButton.setAttribute('aria-label',playing?'Pause current song':'Play current song');}
window.syncPlayerTransport=syncTransport;musicPanel.addEventListener('play',syncTransport,true);musicPanel.addEventListener('pause',syncTransport,true);musicPanel.addEventListener('ended',syncTransport,true);new MutationObserver(syncTransport).observe(playerStatus,{childList:true,characterData:true,subtree:true});
search.addEventListener('input',()=>{shuffleBag=[];shuffleCycleStarted=false;});document.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>{shuffleBag=[];shuffleCycleStarted=false;}));
keepPlayerFloating();syncTransport();
