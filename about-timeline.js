// The About us story. index.html holds the text and the track ids of each past year; the label's own
// releases are added from the catalog, so a new release appears here without editing the page.
(() => {
 const FIRST_YEAR=2012;let story=null;
 function cover(track,image,note=''){
  const button=document.createElement('button');button.className='about-cover';button.type='button';button.dataset.play=track.id;button.setAttribute('aria-label','Play '+track.title);
  button.innerHTML=`<span class="about-cover-art"><img src="${escapeHTML(image)}" alt="" loading="lazy" width="480" height="480"><span aria-hidden="true">${window.platformIcon('play')}</span></span>${escapeHTML(track.title)}${note?`<br>${escapeHTML(note)}`:''}`;
  return button;
 }
 function mount(){
  story=document.querySelector('.about-story');if(!story)return;
  story.querySelectorAll('[data-tracks]').forEach(row=>row.replaceChildren(...row.dataset.tracks.split(' ').map(id=>catalog.find(track=>track.id===id)).filter(Boolean).map(track=>cover(track,`assets/about/${track.id}.jpg`,row.dataset.note))));
  const years=new Map();
  catalog.filter(track=>track.releaseStatus==='official'&&track.label==='Chicken Balls Records'&&catalogTools.date(track)&&artwork[track.id])
   .sort((a,b)=>catalogTools.date(a).localeCompare(catalogTools.date(b)))
   .forEach(track=>{const year=catalogTools.date(track).slice(0,4);years.set(year,[...(years.get(year)||[]),track]);});
  story.querySelector('[data-label-releases]').replaceChildren(...[...years].map(([year,tracks])=>{const row=document.createElement('div');row.className='about-covers';row.dataset.year=year;row.append(...tracks.map(track=>cover(track,artwork[track.id].artwork)));return row;}));
  const last=Math.max(2026,...[...years.keys()].map(Number));
  story.querySelector('.about-progress').replaceChildren(...Array.from({length:last-FIRST_YEAR+1},()=>document.createElement('i')));
  story.classList.add('is-live');update();
 }
 // Keep the pinned year clear of the player, which can sit over the top or the bottom of the window.
 function clearPlayer(){
  const player=document.getElementById('listening-room'),box=player?.getBoundingClientRect();let top=0,bottom=0;
  if(box?.height&&getComputedStyle(player).position==='fixed'){
   if(box.top<innerHeight/2){if(box.left<story.querySelector('.about-now').getBoundingClientRect().right)top=Math.max(0,box.bottom);}
   else bottom=innerHeight-box.top;
  }
  story.style.setProperty('--player-top',top+'px');story.style.setProperty('--player-bottom',bottom+'px');
 }
 function update(){
  if(!story?.isConnected)return;
  const area=story.getBoundingClientRect();if(area.top>innerHeight||area.bottom<0)return;
  clearPlayer();
  const pinned=story.querySelector('.about-now').getBoundingClientRect();
  const line=innerWidth>800?innerHeight*.45:pinned.bottom+(innerHeight-pinned.bottom)*.35;
  let era=story.querySelector('.about-era'),year=era.dataset.year;
  story.querySelectorAll('.about-era').forEach(item=>{
   if(item.getBoundingClientRect().top>line)return;
   era=item;year=item.dataset.year;
   item.querySelectorAll('.about-covers').forEach(row=>{if(row.getBoundingClientRect().top<=line)year=row.dataset.year;});
  });
  story.className='about-story is-live about-'+era.dataset.color;
  story.querySelector('.about-year').textContent=year;
  story.querySelector('.about-era-name').textContent=era.querySelector('h4').firstChild.textContent.trim();
  story.querySelectorAll('.about-progress i').forEach((step,i)=>step.classList.toggle('is-past',FIRST_YEAR+i<=Number(year)));
 }
 addEventListener('scroll',update,{passive:true});addEventListener('resize',update);addEventListener('pagenavigate',mount);addEventListener('trackchange',()=>requestAnimationFrame(update));
 // The player slides open or shut after a click, so measure again once it has settled.
 document.addEventListener('click',()=>{requestAnimationFrame(update);setTimeout(update,600);});
 mount();
})();
