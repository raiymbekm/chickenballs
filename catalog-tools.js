window.catalogTools = (() => {
 // The tabs of the music catalogue. A sketch is a Drive file that was never published anywhere:
 // no date, no streaming link, and short or not yet given to one of the projects.
 function collection(track){
  if(track.releaseStatus==='official')return 'official';
  const published=track.releaseDate||track.youtube||track.soundcloud||Object.keys(track.streamingLinks||{}).length;
  const loose=track.artist==='Raiko'||track.artist==='Unassigned'||(seconds(track)||0)<150;
  return String(track.id).startsWith('drive-')&&!published&&loose?'sketch':'other';
 }
 // Web-sized cover for cards and the player; scripts/covers.mjs makes the small copies.
 function cover(id){return artwork[id]?.small||artwork[id]?.artwork||'assets/chicken-balls-logo-purple.svg';}
 function artist(track){return track.credit||(track.artist==='Unassigned'?'Studio files':track.artist);}
 const names=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
 function seconds(track){
  if(Number.isFinite(track.durationSeconds))return track.durationSeconds;
  if(!/^\d+(?::\d{2}){1,2}$/.test(track.duration||''))return null;
  return track.duration.split(':').reduce((total,part)=>total*60+Number(part),0);
 }
 function date(track){return (track.releaseStatus==='official'?track.officialReleaseDate||track.releaseDate:track.releaseDate)||null;}
 function filter(tracks,{artist='All',query='',status='all',length='all'}={}){
  const term=query.trim().toLocaleLowerCase();
  return tracks.filter(track=>{
   const duration=seconds(track);
   return (artist==='All'||track.artist===artist)&&
    (track.title+' '+track.artist+' '+(track.credit||'')+' '+(window.releaseGroups?.find(group=>group.tracks.includes(track.id))?.title||'')).toLocaleLowerCase().includes(term)&&
    (status==='all'||collection(track)===status)&&
    (length==='all'||length==='wip'&&duration!==null&&duration<90||length==='full'&&duration!==null&&duration>=90||length==='unknown'&&duration===null);
  });
 }
 function sort(tracks,order='newest'){
  return [...tracks].sort((a,b)=>{
   if(order==='artist-asc')return names.compare(a.artist||'',b.artist||'')||names.compare(a.title,b.title)||names.compare(a.id,b.id);
   if(order==='name-asc'||order==='name-desc')return (names.compare(a.title,b.title)||names.compare(a.artist||'',b.artist||'')||names.compare(a.id||'',b.id||''))*(order==='name-desc'?-1:1);
   const first=date(a),second=date(b);
   if(!first||!second)return first?-1:second?1:names.compare(a.title,b.title);
   return first.localeCompare(second)*(order==='oldest'?1:-1)||names.compare(a.title,b.title);
  });
 }
 return {seconds,date,filter,sort,collection,cover,artist};
})();
