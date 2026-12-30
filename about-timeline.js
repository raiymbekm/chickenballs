// The About us story. index.html holds the text and the track ids of each past year; the label's own
// releases are added from the catalog, so a new release appears here without editing the page.
(() => {
 // Tracks shown with the cover of a longer release that is not in release-groups.js.
 const PART_OF={'sc-105887583':'Sometimes Evolution Sucks EP'};
 const PIXEL_ROWS=7;let story=null,eras=[];
 const wide=()=>innerWidth>800;
 function cover(track,image,row={}){
  const note=row.note||PART_OF[track.id];
  const title=window.releaseGroups?.find(group=>group.tracks[0]===track.id)?.title||track.title;
  const when=row.date||new Date(catalogTools.date(track)+'T12:00:00').toLocaleDateString('en-US',{month:'short',year:'numeric'});
  const button=document.createElement('button');button.className='about-cover';button.type='button';button.dataset.play=track.id;button.setAttribute('aria-label',`Play ${title}, ${when}`);
  button.innerHTML=`<time>${escapeHTML(when)}</time><span class="about-cover-art"><img src="${escapeHTML(image)}" alt="" loading="lazy" width="480" height="480"><span aria-hidden="true">${window.platformIcon('play')}</span></span>${escapeHTML(title)}${note?`<br>${escapeHTML(note)}`:''}`;
  return button;
 }
 function mount(){
  story=document.querySelector('.about-story');if(!story)return;
  story.querySelectorAll('[data-tracks]').forEach(row=>row.replaceChildren(...row.dataset.tracks.split(' ').map(id=>catalog.find(track=>track.id===id)).filter(Boolean).map(track=>cover(track,`assets/about/${track.id}.jpg`,row.dataset))));
  const years=new Map();
  catalog.filter(track=>track.releaseStatus==='official'&&track.label==='Chicken Balls Records'&&catalogTools.date(track)&&artwork[track.id])
   .sort((a,b)=>catalogTools.date(a).localeCompare(catalogTools.date(b)))
   .forEach(track=>{const year=catalogTools.date(track).slice(0,4);years.set(year,[...(years.get(year)||[]),track]);});
  story.querySelector('[data-label-releases]').replaceChildren(...[...years].map(([year,tracks])=>{const row=document.createElement('div');row.className='about-covers';row.dataset.year=year;row.append(...tracks.map(track=>cover(track,artwork[track.id].artwork)));return row;}));
  eras=[...story.querySelectorAll('.about-era')];
  eras.slice(1).forEach(era=>{if(era.querySelector('.about-pixels'))return;const pixels=document.createElement('canvas');pixels.className='about-pixels';pixels.setAttribute('aria-hidden','true');era.prepend(pixels);});
  measure();
 }
 // Squares get denser towards the next era. The pattern is fixed, so it does not flicker on resize.
 function drawPixels(){
  const size=wide()?40:24,columns=Math.ceil(innerWidth/size);
  eras.slice(1).forEach((era,index)=>{
   const pixels=era.querySelector('.about-pixels');if(pixels.width===columns&&pixels.dataset.size===String(size))return;
   pixels.width=columns;pixels.height=PIXEL_ROWS;pixels.dataset.size=size;pixels.style.width=columns*size+'px';
   const context=pixels.getContext('2d');context.fillStyle=getComputedStyle(era).backgroundColor;
   for(let y=0;y<PIXEL_ROWS;y++)for(let x=0;x<columns;x++){
    const noise=Math.abs(Math.sin((x+1)*127.1+(y+1)*311.7+index*74.7)*43758.5453)%1;
    if(noise<((y+1)/(PIXEL_ROWS+.6))**1.5)context.fillRect(x,y,1,1);
   }
  });
 }
 function measure(){
  if(!story?.isConnected)return;
  const player=document.getElementById('listening-room'),box=player?.getBoundingClientRect();
  const covered=box?.height&&getComputedStyle(player).position==='fixed'&&box.top>innerHeight/2?innerHeight-box.top:0;
  // Text taller than the free space pins by its end instead of its start, so all of it can be read.
  eras.forEach(era=>{const side=era.querySelector('.about-side');side.style.setProperty('--about-side-top',Math.min(0,innerHeight-covered-side.offsetHeight)+'px');});
  drawPixels();update();
 }
 function update(){
  if(!story?.isConnected)return;
  const area=story.getBoundingClientRect();if(area.top>innerHeight||area.bottom<0)return;
  const line=innerHeight*(wide()?.3:.4);
  eras.forEach(era=>{
   let year=era.dataset.year;
   era.querySelectorAll('.about-covers').forEach(row=>{if(row.getBoundingClientRect().top<=line)year=row.dataset.year;});
   const label=era.querySelector('.about-year');if(label.textContent!==year)label.textContent=year;
  });
 }
 addEventListener('scroll',update,{passive:true});addEventListener('resize',measure);addEventListener('pagenavigate',mount);
 // The player slides open or shut after a click, so measure again once it has settled.
 document.addEventListener('click',()=>setTimeout(measure,600));
 document.fonts?.ready.then(measure);
 mount();
})();
