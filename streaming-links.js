(() => {
 function links(track,compact){
  const group=document.createElement('div');group.className='streaming-links'+(compact?' player-streaming-links':'');group.setAttribute('role','group');group.setAttribute('aria-label','Streaming platforms for '+track.title);
  for(const {key,label,url} of window.trackServices(track)){
   const link=document.createElement('a');link.className='platform-link';link.href=url;link.target='_blank';link.rel='noopener';link.dataset.platform=key;link.dataset.destination='track';
   const action='Listen to '+track.title+' on '+label;link.setAttribute('aria-label',action);link.title=action;
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.innerHTML=window.platformIcons[key];link.append(svg);
   const text=document.createElement('span');text.className=compact?'sr-only':'platform-name';text.textContent=label;link.append(text);
   group.append(link);
  }
  group.hidden=!group.childElementCount;return group;
 }
 function updatePlayerLinks(){
  const actions=document.querySelector('.player-actions');actions.querySelector('.player-streaming-links')?.remove();actions.append(links(currentTrack,true));
 }
 window.renderFeaturedStreamingLinks=function(){const release=window.latestRelease;if(release){const copy=document.querySelector('#latest-release .latest-copy'),note=copy?.querySelector('.latest-actions');const track={...release,...catalog.find(t=>t.id===release.id)};if(copy){copy.querySelector('.streaming-links')?.remove();copy.insertBefore(links(track,false),note||null);}}};window.renderFeaturedStreamingLinks();
 window.addEventListener('trackchange',updatePlayerLinks);updatePlayerLinks();
})();
