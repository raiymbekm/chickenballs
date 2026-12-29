// The song pages' visualizer: a pixel slime that fills the whole panel. It rises from the bottom
// with the sound under it (bass on the left, treble on the right) in hot colors, against a cold
// marbled field. Every kick sends a wave across and the drop floods the panel.
const YELLOW='#ffc42e',RED='#f94a40',BLUE='#2563eb',PURPLE='#6322f2',PINK='#ff8ac9';
const HOT=[RED,YELLOW,PINK];
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n)),mod=(n,m)=>((n%m)+m)%m;
const hash=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s);};

export function createSongVisualizer(ctx,music){
 const BANDS=28,peak=new Float32Array(BANDS).fill(.3),floor=new Float32Array(BANDS),level=new Float32Array(BANDS),waves=[];
 let width=0,height=0,ratio=1,cols=0,rows=0,cw=1,ch=1,t=3,flow=0,on=0,kicks=0,jump=0;

 // Same call as the slime's: `panel` is the header panel's width, ten pixels across.
 function fit(w,h,panel,dpr){width=w;height=h;ratio=dpr;cols=Math.round(w/(panel/10));rows=Math.max(4,Math.round(h/(panel/10)));cw=w/cols;ch=h/rows;}

 function draw(dt,bands,playing){
  if(!cols)return;
  music.update(bands,dt);
  on+=((playing?1:0)-on)*(1-Math.exp(-dt*5));t+=dt;flow+=dt*(.6+music.bass*3+music.drop*5);
  // Each band is measured against its own recent range, so every part of the panel moves,
  // in quiet songs as well as in heavily compressed ones.
  for(let i=0;i<BANDS;i++){
   const b=bands?bands[i]:0;peak[i]=Math.max(b,.12,peak[i]-dt*.05);
   floor[i]=b<floor[i]?floor[i]+(b-floor[i])*(1-Math.exp(-dt*12)):floor[i]+(b-floor[i])*(1-Math.exp(-dt*.5));
   const goal=b<.03?0:Math.pow(clamp((b-floor[i])/Math.max(.12,peak[i]-floor[i])),1.25)*.8+b*.2;
   level[i]+=(goal-level[i])*(1-Math.exp(-dt*(goal>level[i]?45:9)));
  }
  if(music.kicks!==kicks){kicks=music.kicks;waves.push(-2);jump=1;}
  jump*=Math.exp(-dt*9);
  for(let i=waves.length;i--;){waves[i]+=dt*(30+cols);if(waves[i]>cols+4)waves.splice(i,1);}
  const flood=music.drop>0?Math.pow(music.drop,1.5):0,tick=Math.floor(t*14),snap=v=>Math.round(v*ratio)/ratio;
  for(let x=0;x<cols;x++){
   const p=x/(cols-1)*(BANDS-1),i=Math.min(BANDS-2,Math.floor(p)),f=p-i,s=f*f*(3-2*f),v=level[i]*(1-s)+level[i+1]*s;
   const top=on*(rows*(.06+.86*v+flood)+jump*1.2+.5*Math.sin(x*.5+t*2.2))+(1-on)*rows*(.22+.1*Math.sin(x*.28+t*.9)+.06*Math.sin(x*.61-t*1.3));
   const front=waves.some(w=>Math.abs(x-w)<1.3);
   for(let y=0;y<rows;y++){
    const up=rows-1-y,marble=Math.floor(x*.34+up*.2+.75*Math.sin(up*.3+t*.8)+.55*Math.sin(x*.27-t*.55)-flow);
    let color;
    if(up<top-.5)color=HOT[mod(marble,3)];
    else if(front||music.hat*on>.35&&x>cols*.35&&hash(x+tick*7,y)>.93)color=PINK;
    else color=mod(marble,2)?BLUE:PURPLE;
    const l=snap(x*cw),u=snap(y*ch);ctx.fillStyle=color;ctx.fillRect(l,u,snap((x+1)*cw)-l,snap((y+1)*ch)-u);
   }
  }
  Object.assign(ctx.canvas.dataset,{effect:'slime',bass:music.bass.toFixed(2),drops:String(music.drops),kicks:String(music.kicks),levels:Array.from(level,v=>v.toFixed(2)).join()});
 }
 return {fit,draw};
}
