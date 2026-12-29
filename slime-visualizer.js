// Phone header visualizer: a pixel slime in the white panel beside the title.
// Quiet: it roams the panel in cold colors and may slide past the edges.
// Playing: it moves to the middle, reacts to bass, kicks, treble and the drop, and heats up.
const WHITE='#f7f7f2',YELLOW='#ffc42e',RED='#f94a40',BLUE='#2563eb',PURPLE='#6322f2',PINK='#ff8ac9';
const COLD=[BLUE,PURPLE,PINK],HOT=[RED,YELLOW,PINK];
const PANEL=10,NODES=30; // default panel width in cells, points along the body
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n)),mod=(n,m)=>((n%m)+m)%m;
const hash=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s);};

// Turns the player's 28 frequency bands into the few signals the slime reacts to.
function createListener(){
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

// `strip` is the small version in the phone player: pixels of the same size as in the header,
// just fewer rows, filling a wide strip in which the slime lies down. With `fill` (song pages) the
// marbling covers the whole strip, and the body only decides where the heat starts.
export function createSlime(ctx,{strip=false,fill=false}={}){
 const music=createListener(),nodes=[],lumps=[],spray=[],pointer={on:false,x:0,y:0,time:-9};
 let COLS=PANEL,width=0,height=0,ratio=1,cell=1,ch=1,cols=0,rows=0,offset=0,x0=0,grid=[],trail=[],tint=[],stamps=0;
 let t=3,flow=0,center=0,px=5,py=16,vx=0,vy=0,kicks=0,drops=0,shed=1;
 const set=(x,y,color)=>{if(x>=0&&x<cols&&y>=0&&y<rows)grid[y*cols+x]=color;};

 function fit(w,h,panel,dpr){
  width=w;height=h;ratio=dpr;if(strip){COLS=Math.round(w/(panel/PANEL));panel=w;}cell=panel/COLS;cols=Math.ceil(w/cell);rows=Math.max(1,Math.round(h/cell));ch=h/rows;offset=w-cols*cell;x0=cols-COLS;
  if(grid.length!==cols*rows){grid=Array(cols*rows).fill(null);trail=new Float32Array(cols*rows);tint=new Uint8Array(cols*rows);}
 }

 function move(clientX,clientY,box){
  const x=(clientX-box.left-offset)/cell,y=(clientY-box.top)/ch,now=performance.now()/1000,fresh=now-pointer.time>.25;
  const fromX=fresh?x:pointer.x,fromY=fresh?y:pointer.y,steps=Math.max(1,Math.ceil(Math.hypot(x-fromX,y-fromY)*1.5));
  for(let s=0;s<=steps;s++){
   const sx=fromX+(x-fromX)*s/steps,sy=fromY+(y-fromY)*s/steps;stamps++;
   for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
    const d=Math.hypot(a,b),gx=Math.floor(sx+a),gy=Math.floor(sy+b),i=gy*cols+gx,value=1.25-d*.16;
    if(d<=2.3&&gx>=0&&gx<cols&&gy>=0&&gy<rows&&value>trail[i]){trail[i]=value;tint[i]=Math.floor(d*1.2+stamps*.06)%3;}
   }
  }
  pointer.x=x;pointer.y=y;pointer.time=now;pointer.on=true;
 }

 function slime(dt,playing){
  t+=dt*(1+music.mids*.7);flow+=dt*(.5+music.mids*.9+music.bass*.8+music.drop*3);
  center+=((playing?1:0)-center)*(1-Math.exp(-dt*2.2));
  const roam=1-center*.85;
  let goalX=COLS/2+(4.6*Math.sin(t*.47)+1.6*Math.sin(t*1.07+1))*roam*(strip?COLS*.06:1),goalY=rows*(.5+(.3*Math.sin(t*.31+.6)+.1*Math.sin(t*.83))*roam);
  if(pointer.on){goalX+=(clamp(pointer.x-x0,-1,COLS+1)-goalX)*.6;goalY+=(pointer.y-goalY)*.6;}
  if(music.kicks!==kicks){kicks=music.kicks;lumps.push(-1.3);const a=hash(kicks,3)*6.28;vx+=Math.cos(a)*12;vy+=Math.sin(a)*(strip?5:20);}
  const burst=music.drops!==drops;drops=music.drops;
  const pull=9+center*5;vx+=((goalX-px)*pull-vx*4.6)*dt;vy+=((goalY-py)*pull-vy*4.6)*dt;px+=vx*dt;py+=vy*dt;
  for(let i=lumps.length;i--;){lumps[i]+=dt*5.2;if(lumps[i]>1.4)lumps.splice(i,1);}

  // The body: a bending spine, thick in the middle, with lumps travelling along it.
  const length=(strip?rows*3.2:rows)*(.8+.13*Math.sin(t*.61)+.05*Math.sin(t*1.7))*(1+music.bass*.12),bend=1.5*Math.sin(t*.39+.9)+.3*Math.sin(t*1.1),turn=(.75*Math.sin(t*.33)+.35*Math.sin(t*.71+2))*(1-center*.45)*(strip?.35:1);
  const fat=(strip?rows/12:1)*(5.1+.9*Math.sin(t*.77)+.35*Math.sin(t*2.1))*(1+music.bass*.42)*(1-center*.12);
  let x=0,y=0,sumX=0,sumY=0;nodes.length=0;
  for(let i=0;i<=NODES;i++){
   const s=i/NODES*2-1,a=(strip?0:Math.PI/2)+turn+bend*(strip?.5:1)*s+.32*Math.sin(s*2.3-t*1.3);x+=Math.cos(a)*length/NODES;y+=Math.sin(a)*length/NODES;sumX+=x;sumY+=y;
   let lump=0;for(const l of lumps)lump+=.5*Math.exp(-(((s-l)/.24)**2));
   nodes.push({x,y,s,a,r:fat*Math.pow(1-s**4*.97,.5)*(.92+.24*Math.sin(s*4.2-t*1.1)+.1*Math.sin(s*9+t*1.7)+lump)});
  }
  const ox=px-sumX/(NODES+1),oy=py-sumY/(NODES+1),any=()=>nodes[Math.floor(Math.random()*nodes.length)];
  const spit=(n,power)=>{const a=n.a+(Math.random()<.5?-1:1)*Math.PI/2+(Math.random()-.5),r=n.r+.3;spray.push({x:x0+ox+n.x+Math.cos(a)*r,y:oy+n.y+Math.sin(a)*r,vx:Math.cos(a)*power,vy:Math.sin(a)*power,life:.5+Math.random()*.7,c:Math.floor(Math.random()*9),burst:false});};
  if(!fill&&music.hat>.75)for(let i=0;i<3;i++)spit(any(),9+Math.random()*10);
  shed-=dt;if(!fill&&shed<0){shed=.8+Math.random()*1.4;spit(any(),4);}
  if(burst)for(let i=0;i<150;i++){const a=Math.PI*(.6+Math.random()*.8);spray.push({x:x0+(strip?COLS:Math.random()*4),y:Math.random()*rows,vx:Math.cos(a)*(14+Math.random()*115),vy:Math.sin(a)*30,life:.8+Math.random()*1.2,c:Math.floor(Math.random()*9),burst:true});}

  const flood=music.drop>0?Math.pow(music.drop,1.4)*rows*.75*clamp((1-music.drop)*9+.15):0,grain=.55,spikes=(music.treble*1.1+music.hat*1.3)*(strip?.6:1);
  for(let gy=0;gy<rows;gy++)for(let gx=0;gx<COLS;gx++){
   let best=99,q=0;for(const n of nodes){const d=Math.hypot(gx+.5-ox-n.x,gy+.5-oy-n.y);if(d-n.r<best){best=d-n.r;q=d/n.r;}}
   const bristle=spikes>.15&&hash(gx+Math.floor(t*11)*7,gy)>.55?spikes:0;
   if(!fill&&best-bristle-flood>=0){set(x0+gx,gy,WHITE);continue;}
   // Marbled diagonal waves that drift through the body. Never rings around a centre: nested
   // ovals on a tall body looked anatomical.
   const u=gx-ox,v=gy-oy,band=mod(Math.floor((u*.62+v*.3)*grain+.75*Math.sin(v*.42*grain+t*.8)+.55*Math.sin(u*.5*grain-v*.23*grain-t*.55)-flow*.8-(fill?music.bass*.9:0))+(fill&&bristle>.35&&hash(gy,gx+Math.floor(t*11))>.8?1:0),3);
   set(x0+gx,gy,(music.heat*1.35>.25+.3*Math.sin(u*.45+t)*Math.sin(v*.3-t*.7)+(fill?Math.min(q,2)*.12:q*.2)+hash(gx,gy)*.25?HOT:COLD)[band]);
  }
  for(let i=spray.length;i--;){
   const d=spray[i],slow=Math.exp(-dt*2.6);d.life-=dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.vx*=slow;d.vy*=slow;
   if(d.life<0){spray.splice(i,1);continue;}
   // Only the drop may splatter over the title; everyday droplets stay in the panel.
   const gx=Math.floor(d.x);if(gx>=x0||d.burst)set(gx,Math.floor(d.y),(music.heat>.5||d.burst?HOT:COLD)[d.c%3]);
  }
 }

 function draw(dt,bands,playing){
  if(!cols)return;
  music.update(bands,dt);if(performance.now()/1000-pointer.time>.9)pointer.on=false;
  grid.fill(null);slime(dt,playing);ctx.clearRect(0,0,width,height);
  const snap=v=>Math.round(v*ratio)/ratio,palette=music.heat>.5?HOT:COLD;
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
   const i=y*cols+x;let color=grid[i];
   if(trail[i]>0){trail[i]=Math.max(0,trail[i]-dt*.85);if(trail[i]>.12+hash(x,y)*.45)color=palette[(tint[i]+Math.floor((1.25-trail[i])*3))%3];}
   if(!color)continue;
   const left=snap(offset+x*cell),top=snap(y*ch);ctx.fillStyle=color;ctx.fillRect(left,top,snap(offset+(x+1)*cell)-left,snap((y+1)*ch)-top);
  }
  Object.assign(ctx.canvas.dataset,{effect:'slime',bass:music.bass.toFixed(2),treble:music.treble.toFixed(2),heat:music.heat.toFixed(2),drops:String(music.drops),center:center.toFixed(2)});
 }
 return {fit,move,draw};
}
