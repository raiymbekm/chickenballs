let selectedArtist='All';
const PAGE_SIZE=24;
let isDiscography,lengthFilter,sortControl,list,search,more,showMore,selectedCollection='official',shown=PAGE_SIZE;
const escapeHTML=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function trackCard(t,i){
 const cover=artwork[t.id]||{artwork:'assets/chicken-balls-logo-purple.svg',missing:true};
 const date=catalogTools.date(t);
 // Only what is known: no date or length line when there is none.
 const dateLabel=t.dateLabel||(date?new Date(date+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'');
 const status=t.releaseStatus==='official'?`Released ${dateLabel}`:dateLabel;
 return `<article class="track" data-track="${t.id}"><div class="track-name"><span class="track-number">${String(i+1).padStart(2,'0')}</span><button class="art-play" data-play="${t.id}" aria-label="Play ${escapeHTML(t.title)}"><img src="${catalogTools.cover(t.id)}" alt="${cover.missing?'Placeholder cover':`Artwork for ${escapeHTML(t.title)}`}" loading="lazy" width="80" height="80"><span aria-hidden="true">${window.platformIcon('play')}</span></button><div><div class="track-title"><h4>${escapeHTML(t.title)}</h4>${releasePageLink(t)}</div><p>${escapeHTML(catalogTools.artist(t))}</p></div></div><span class="track-type">${status.trim()?`<span class="track-release-status">${escapeHTML(status.trim())}</span>`:''}${t.duration?`<span class="track-length">${t.duration}</span>`:''}</span><div class="track-links"><span class="duration">${t.duration||''}</span><button class="track-play" data-play="${t.id}" aria-label="Listen to ${escapeHTML(t.title)}">PLAY</button>${trackPlatformLinks(t)}</div></article>`;
}
// The home page shows releases, but its search covers the whole catalogue.
function tracksIn(status){return catalogTools.filter(catalog,{artist:selectedArtist,query:search.value,status,length:lengthFilter?.value||'all'});}
function activeCollection(){
 if(!isDiscography)return search.value.trim()?'all':'official';
 // A search or artist with nothing in the open tab shows what the other tabs have.
 return tracksIn(selectedCollection).length?selectedCollection:'all';
}
function getFilteredTracks(){return catalogTools.sort(tracksIn(activeCollection()),sortControl?.value||'newest');}
function render(){
 const found=getFilteredTracks();
 const seen=new Set(),cards=[];
 found.forEach((track,i)=>{
  const release=(!isDiscography||list.classList.contains('artwork-grid'))&&window.releaseGroups.find(group=>group.tracks.includes(track.id));
  if(release&&seen.has(release.id))return;if(release)seen.add(release.id);cards.push({track,release,index:i});
 });
 if(!isDiscography){
  // Count a multi-track release once before applying the landing-page limit.
  cards.sort((a,b)=>(b.release?.date||catalogTools.date(b.track)||'').localeCompare(a.release?.date||catalogTools.date(a.track)||'')||(a.release?.title||a.track.title).localeCompare(b.release?.title||b.track.title));
  cards.splice(12);
 }
 const order=sortControl?.value;
 if(order==='name-asc'||order==='name-desc'||order==='artist-asc')cards.sort((a,b)=>{
  const artist=order==='artist-asc'?a.track.artist.localeCompare(b.track.artist):0;
  return artist||(a.release?.title||a.track.title).localeCompare(b.release?.title||b.track.title,'en',{numeric:true,sensitivity:'base'})*(order==='name-desc'?-1:1);
 });
 const total=cards.length;
 if(isDiscography)cards.splice(shown);
 list.innerHTML=cards.map(({track,release},index)=>release?releaseCard(release):trackCard(track,index)).join('');
 if(more){
  const query=search.value.trim();
  more.textContent=query?(found.length===1?'SEE IT IN THE MUSIC CATALOGUE':`SEE ALL ${found.length} RESULTS IN THE MUSIC CATALOGUE`):'MUSIC CATALOGUE';
  more.href='discography.html'+(query?'?q='+encodeURIComponent(query):'');more.hidden=!!query&&!found.length;
 }
 if(showMore){showMore.hidden=total<=shown;showMore.textContent=`SHOW MORE (${total-shown} LEFT)`;}
 document.querySelectorAll('[data-collection]').forEach(button=>{
  const active=button.dataset.collection===activeCollection();button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));
  button.querySelector('span').textContent=tracksIn(button.dataset.collection).length;
 });
 document.getElementById('results-status').textContent=found.length?(isDiscography?`${found.length} ${found.length===1?'track':'tracks'}`:search.value.trim()?`${found.length} ${found.length===1?'track':'tracks'} found`:`${cards.length} latest ${cards.length===1?'release':'releases'}`):'No tracks found. Try another title or filter.';
 document.getElementById('total-count').textContent=isDiscography?`${catalog.length} TRACKS / EVERY CHAPTER`:search.value.trim()?'SEARCHING ALL OUR MUSIC':'OUR LATEST RELEASES';
 window.syncPlayerTransport?.();
}
function chooseFilter(artist){selectedArtist=artist;document.querySelectorAll('[data-filter]').forEach(b=>{const active=b.dataset.filter===artist;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});restart();}
// Any new filter, search or tab starts again from the first page.
function restart(){shown=PAGE_SIZE;render();}
function mountCatalog(){
 isDiscography=document.body.dataset.page==='discography';selectedArtist='All';selectedCollection='official';shown=PAGE_SIZE;
 lengthFilter=document.getElementById('length-filter');sortControl=document.getElementById('sort-tracks');
 list=document.getElementById('tracks');search=document.getElementById('search');more=document.getElementById('more');
 document.querySelector('.catalog-views')?.remove();document.getElementById('show-more')?.remove();showMore=null;
 if(isDiscography){
  const query=new URLSearchParams(location.search).get('q');if(query){search.value=query;selectedCollection='all';}
  showMore=document.createElement('button');showMore.type='button';showMore.id='show-more';showMore.className='load-more';list.after(showMore);
  showMore.addEventListener('click',()=>{
   const first=list.children.length;shown+=PAGE_SIZE;render();
   list.children[first]?.querySelector('button')?.focus({preventScroll:true});
  });
  document.querySelectorAll('[data-collection]').forEach(button=>{button.append(' ',document.createElement('span'));button.addEventListener('click',()=>{selectedCollection=button.dataset.collection;restart();});});
 }
document.querySelectorAll('[data-filter]').forEach(button=>{
 if(!isDiscography&&button.dataset.filter!=='All'&&!catalog.some(track=>track.artist===button.dataset.filter&&track.releaseStatus==='official'))button.hidden=true;
 if(!isDiscography&&button.dataset.filter==='All')button.textContent='ALL RELEASES';
 button.addEventListener('click',()=>chooseFilter(button.dataset.filter));
});
search.addEventListener('input',restart);
[lengthFilter,sortControl].filter(Boolean).forEach(control=>control.addEventListener('change',restart));
document.getElementById('reset-filters')?.addEventListener('click',()=>{search.value='';selectedCollection='official';lengthFilter.value='all';sortControl.value='newest';chooseFilter('All');});
document.getElementById('year').textContent=new Date().getFullYear();
const viewControls=document.createElement('div');viewControls.className='catalog-views';viewControls.setAttribute('role','group');viewControls.setAttribute('aria-label','Catalog display');viewControls.innerHTML='<button data-view="artwork" class="active" aria-pressed="true">ARTWORK</button><button data-view="list" aria-pressed="false">TRACK LIST</button>';document.querySelector('.archive-heading').after(viewControls);list.classList.add('artwork-grid');document.querySelector('.list-header').hidden=true;
viewControls.addEventListener('click',event=>{const button=event.target.closest('[data-view]');if(!button)return;const grid=button.dataset.view==='artwork';list.classList.toggle('artwork-grid',grid);document.querySelector('.list-header').hidden=grid;viewControls.querySelectorAll('button').forEach(b=>{const active=b===button;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});render();});
render();

}
window.mountCatalog=mountCatalog;mountCatalog();

// Each label release has its own page, named after its title (written by scripts/release-pages.mjs).
function releasePageLink(track){
 if(track.label!=='Chicken Balls Records'||track.releaseStatus!=='official'||!(track.releaseDate<=new Date().toISOString().slice(0,10)))return '';
 const page=track.title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 return `<a class="release-page-link" href="${page}/" target="_blank" rel="noopener" aria-label="${escapeHTML(track.title)} release page, opens in a new tab" title="Open the release page in a new tab"><span>RELEASE PAGE</span>${window.platformIcon('arrow')}</a>`;
}
function trackPlatformLinks(track){
 return window.trackServices(track).map(({key,label,url})=>`<a class="catalog-platform" href="${escapeHTML(url)}" target="_blank" rel="noopener" aria-label="${escapeHTML(track.title)} on ${label}" title="${label}">${window.platformIcon(key)}<span class="sr-only">${label}</span></a>`).join('');
}
function releaseCard(release){
 const first=catalog.find(t=>t.id===release.tracks[0]);
 const date=new Date(release.date+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
 return `<article class="track release-card" data-release="${release.id}"><div class="track-name"><button class="art-play" data-release-open="${release.id}" aria-label="Open ${escapeHTML(release.title)} track list"><img src="${catalogTools.cover(first.id)}" alt="Artwork for ${escapeHTML(release.title)}" loading="lazy" width="300" height="300"></button><div><h4>${escapeHTML(release.title)}</h4><p>${escapeHTML(release.artist)}</p><div class="copy-badge">EP · ${release.tracks.length} TRACKS</div></div></div><span class="track-type"><span class="track-release-status">Released ${date}</span><span>${escapeHTML(release.genre)}</span></span><div class="track-links"><button class="release-open" data-release-open="${release.id}">VIEW TRACKS</button>${trackPlatformLinks({...release,releaseStatus:'official'})}</div></article>`;
}
function openRelease(id){
 const release=window.releaseGroups.find(group=>group.id===id);if(!release)return;
 document.getElementById('release-dialog')?.remove();
 const tracks=release.tracks.map(id=>catalog.find(t=>t.id===id));
 const total=tracks.reduce((sum,t)=>sum+(catalogTools.seconds(t)||0),0),date=new Date(release.date+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});
 const dialog=document.createElement('dialog');dialog.id='release-dialog';dialog.className='release-dialog';dialog.setAttribute('aria-labelledby','release-dialog-title');
 dialog.innerHTML=`<button class="release-dialog-close" aria-label="Close release details" autofocus>×</button><div class="release-dialog-heading"><img src="${catalogTools.cover(tracks[0].id)}" alt="Artwork for ${escapeHTML(release.title)}" width="150" height="150"><div><span class="eyebrow">EP · ${tracks.length} TRACKS</span><h2 id="release-dialog-title">${escapeHTML(release.title)}</h2><p>${escapeHTML(release.artist)}</p><p>${date} · ${escapeHTML(release.genre)} · ${Math.floor(total/60)}:${String(Math.round(total%60)).padStart(2,'0')}</p></div></div><ol class="release-song-list">${tracks.map(t=>`<li data-track="${t.id}"><button class="release-song-play" data-play="${t.id}" aria-label="Play ${escapeHTML(t.title)}">${playerIcon('play')}</button><div><h3>${escapeHTML(t.title)}</h3><p>${escapeHTML(t.credit||t.artist)} · ${t.duration||'—'}</p></div><div class="release-song-links">${trackPlatformLinks(t)}</div></li>`).join('')}</ol><p class="release-copyright">${escapeHTML(release.copyright)}</p>`;
 // The native dialog handles focus trapping, Escape and returning focus to the cover.
 document.body.append(dialog);dialog.querySelector('.release-dialog-close').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();});
 dialog.addEventListener('close',()=>dialog.remove());dialog.showModal();updateTrackDetails();window.syncPlayerTransport?.();
}
document.addEventListener('click',event=>{const button=event.target.closest('[data-release-open]');if(button)openRelease(button.dataset.releaseOpen);});
window.addEventListener('pagenavigate',()=>document.getElementById('release-dialog')?.close());
