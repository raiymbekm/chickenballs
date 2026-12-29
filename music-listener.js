const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));

// Turns the player's 28 frequency bands into the few signals the song pages' visualizer reacts to.
export function createListener(){
 const s={bass:0,mids:0,treble:0,kick:0,hat:0,drop:0,heat:0,kicks:0,drops:0};
 let bassMax=.8,trebleMean=0,bassAvg=0,trebleAvg=0,fast=0,slow=0,sinceKick=9,sinceHat=9,sinceDrop=9,quiet=0,silent=0;
 const average=(bands,a,b)=>{let sum=0;for(let i=a;i<b;i++)sum+=bands[i];return sum/(b-a);};
 s.update=(bands,dt)=>{
  const b=bands?average(bands,0,6):0,m=bands?average(bands,8,20):0,h=bands?average(bands,22,28):0;
  if(b+m+h>.02)silent=0;else silent+=dt;
  // Bass is scaled to the loudest recent level. Treble counts how far it jumps
  // above its own average, so constant hiss does nothing.
  bassMax=Math.max(b,.8,bassMax-dt*.012);trebleMean=trebleMean?trebleMean+(h-trebleMean)*(1-Math.exp(-dt*.8)):h;
  const bn=Math.pow(clamp(b/bassMax),2.6),tn=h>.12?clamp((h-trebleMean)*5+.22):0;
  sinceKick+=dt;sinceHat+=dt;sinceDrop+=dt;
  if(bn>.3&&bn-bassAvg>.13&&sinceKick>.2){s.kick=1;s.kicks++;sinceKick=0;}
  if(tn>.2&&tn-trebleAvg>.1&&sinceHat>.09){s.hat=1;sinceHat=0;}
  bassAvg+=(bn-bassAvg)*(1-Math.exp(-dt*9));trebleAvg+=(tn-trebleAvg)*(1-Math.exp(-dt*12));
  // The drop: music without low end for a while, then the low end returns at full weight.
  fast+=(bn-fast)*(1-Math.exp(-dt*7));
  if(silent>.5)quiet=0;else if(fast<.3)quiet+=dt;else if(fast>.5){if(quiet>2.5&&sinceDrop>6){s.drop=1;s.drops++;sinceDrop=0;}quiet=0;}
  s.kick*=Math.exp(-dt*6);s.hat*=Math.exp(-dt*9);s.drop=Math.max(0,s.drop-dt*.55);
  s.bass+=(bn-s.bass)*(1-Math.exp(-dt*(bn>s.bass?22:5)));s.mids+=(m-s.mids)*(1-Math.exp(-dt*8));s.treble+=(tn-s.treble)*(1-Math.exp(-dt*14));
  slow+=(fast-slow)*(1-Math.exp(-dt*1.2));s.heat=clamp(slow*1.25+s.drop*.6);
 };
 return s;
}
