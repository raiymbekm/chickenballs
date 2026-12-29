// "Continue on our website" on the song pages links here with ?play=<track id>&t=<seconds>.
(()=>{
 const params=new URLSearchParams(location.search),id=params.get('play');
 if(!id||!catalog.some(track=>track.id===id))return;
 history.replaceState(history.state,'',location.pathname+location.hash);
 playTrack(id);setPlayerMinimized(false,false);
 const audio=playerScreen.querySelector('audio'),time=Number(params.get('t'));if(!audio)return;
 if(time>0){const resume=()=>{audio.currentTime=time;};if(audio.readyState)resume();else audio.addEventListener('loadedmetadata',resume,{once:true});}
 // Browsers may refuse to start sound on a fresh page; the player then waits, ready at the same spot.
 audio.play().catch(()=>{playerStatus.textContent='Press play to continue.';window.syncPlayerTransport?.();});
})();
