'use strict';
let epoch=0,stage='',rollingAt=0,rollTimer=0,settled=false;
const path=[[1,6],[2,6],[3,6],[4,6],[5,6],[6,5],[6,4],[6,3],[6,2],[6,1],[6,0],[7,0],[8,0]];
function rot(x,y,t){
 for(let i=0;i<(t+8)%4;i++)[x,y]=[14-y,x];
 return [x,y];
}
function loc(c,t,d){
 let x,y;
 if(d===-1)[x,y]=[1.50+1.96*(t%2),1.50+1.96*Math.floor(t/2)];
 else if(d===56)[x,y]=[6.03+.49*(t%2),6.7+.6*Math.floor(t/2)];
 else if(d>=51)[x,y]=[d-50,7];
 else [x,y]=rot(...path[d%13],Math.floor(d/13));
 [x,y]=rot(x,y,c-g.seats[0]-1);
 return [(x+.5)*100/15,(y+.5)*100/15];
}
function stopTimers(){epoch++;clearTimeout(rollTimer);stage='off';}
function later(fn,ms){
 const tag=epoch;
 const go=()=>{if(tag===epoch){if(modal||document.hidden)setTimeout(go,120);else fn()}};
 return setTimeout(go,ms)
}
function wait(ms){return new Promise(resolve=>later(resolve,ms))}
function boardFrame(){
 let base='';
 for(let c=0;c<4;c++){
  for(let t=0;t<4;t++){
   const [x,y]=loc(c,t,-1);
   base+=`<div class="target" style="left:${x}%;top:${y}%;--clr:${["#ec1c23","#02a04a","#ffde16","#27aeff"][c]}"></div>`;
  }
 }
 return `<div class="bar">${icon('settings','ingamemenubtn','Game menu')}${pic('word','brand')}${btn('rules','?','round','Rules')}</div>
 <div id="table" class="stack">
 <div class="sides" id="top"></div>
 <div class="board" id="board">
 <img class="surface" src="art/board.png" alt="Ludo board" style="transform:rotate(${-(g.seats[0]+1)*90}deg)">${base}<div id="pieces"></div></div>
 <div class="sides bottom" id="bottom"></div>
 <div id="notice"></div></div>
 <div class="foot"><div></div><h3 class="gold" id="hint"></h3><div></div></div>`;
}
function begin(data,start){
 stopTimers();closeBox();g=data;if(!g)return home();
 setScreen('match',boardFrame());save('match',g);
 draw();stage='initial';
 if(start){noise('start');$('notice').innerHTML=pic('begin');later(()=>{$('notice').innerHTML='';ready()},770)}
 else if(g.pending){renderPads(false);resolveRoll()}else ready();
}
function renderPads(pointer){
 function dock(n,right){
  const c=(n+g.seats[0])%4;
  if(!g.seats.includes(c))return '<div></div>';
  const active=g.turn===c,won=R.done(g,c);
  return `<button class="dock ${right?'right':''} ${active?'':'inactive'}" data-player="${c}" aria-label="${esc(g.players[c])} dice">
   <span class="tag">${esc(g.players[c])}</span>
   ${pic('dice-pad-234','pad')}
   ${pic(g.style+c,'marker')}
   <span id="die${c}" class="die rest">${pic('dice'+g.face[c])}</span>
   ${active&&pointer&&!g.bot[c]?pic('Arrow_010001','pointer'):''}
   ${won?pic('win','cap'):''}
   ${active&&g.lucky>=0?'<span class="cloud" aria-hidden="true"></span>':''}
  </button>`
 }
 $('top').innerHTML=dock(1,false)+dock(2,true);
 $('bottom').innerHTML=dock(0,false)+dock(3,true);
}
function draw(legal=[]){
 const groups=new Map();
 for(const c of g.seats)for(let t=0;t<4;t++){
  const d=g.p[c][t],xy=loc(c,t,d),key=xy.join(',');
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push({c,t,d,xy});
 }
 let html='';
 for(const group of groups.values()){
  const n=group.length,cols=Math.ceil(Math.sqrt(n)),rows=Math.ceil(n/cols);
  group.forEach(({c,t,d,xy},i)=>{
   const legalMove=c===g.turn&&legal.some(m=>m.t===t);
   const scale=d===56?.53:n===1?1:Math.max(.3,1.32/cols);
   const x=xy[0]+(i%cols-(Math.min(n-Math.floor(i/cols)*cols,cols)-1)/2)*6.5/cols;
   const y=xy[1]+(Math.floor(i/cols)-(rows-1)/2)*6/rows;
   html+=`<div id="p${c}_${t}" data-token="${t}" class="pawn ${g.style} ${legalMove?'legal':''}" style="left:${x}%;top:${y}%;width:${scale*8.51}rem;height:${scale*(g.style==='pin'?11.34:8)}rem;z-index:${2+Math.floor(y/5)}">${pic(g.style+c)}</div>`;
  })
 }
 $('pieces').innerHTML=html;
}
function hint(s){$('hint').textContent=s}
function ready(){
 if(g.winner>=0)return victory();
 stage='ready';renderPads(true);draw();hint('');
 if(g.bot[g.turn])later(startRoll,510);
}
function startRoll(){
 if(stage!=='ready')return;
 const c=g.turn;if(g.bot[c])g.previousBot=true;stage='roll';rollingAt=performance.now();settled=false;
 const tag=epoch;
 const die=$('die'+c);die.classList.remove('rest');
 const arrow=die.parentElement.querySelector('.pointer');if(arrow)arrow.remove();
 noise('roll');
 let index=-1;
 const animate=time=>{
  if(epoch!==tag||stage!=='roll'||settled)return;
  const current=Math.max(0,Math.floor((time-rollingAt)/68))%8;
  if(current!==index){die.firstChild.src='art/r'+current+'.png';index=current}
  requestAnimationFrame(animate);
 };
 requestAnimationFrame(animate);
 rollTimer=later(reveal,620);
}
// Remote: 1 roll (v=0 normal), 2 move token v, 3 fixed dice v (0 off), 4 auto move, 5 skip turn, 6 restart.
function remote(a,v){
 const live=screen==='match'&&g&&!modal;
 if(live&&!g.bot[g.turn]){
  if(a===1&&stage==='ready'){g.remote=v;startRoll()}
  else if(a===2&&stage==='pick')move(v);
  else if(a===5&&(stage==='ready'||stage==='pick')){
   let i=g.seats.indexOf(g.turn);
   do{i=(i+1)%g.seats.length}while(R.done(g,g.seats[i]));
   g.turn=g.seats[i];g.pending=0;g.streak=0;save('match',g);ready();
  }
 }
 if(live){
  if(a===3){g.fixed=v;save('match',g)}
  else if(a===4){g.auto=!g.auto;save('match',g);if(g.auto&&stage==='pick'&&!g.bot[g.turn]){stage='auto';move(R.available(g)[0].t)}}
  else if(a===6)begin(R.create({mode:g.mode,seats:g.seats,bot:g.bot,players:g.players,avatars:g.avatars,style:g.style,limit:g.limit}),true);
 }
 return {fixed:live&&g.fixed||0,auto:!!(live&&g.auto),turn:live?g.players[g.turn]:'',stage:live?stage:'off',die:live?g.face[g.turn]:0,
  moves:live&&stage==='pick'?R.available(g).map(m=>m.t):[]};
}
// One-phone version of the remote: a small draggable panel on the game screen.
function floating(){
 const old=document.getElementById('float');if(old){old.remove();return}
 const box=document.createElement('div');box.id='float';
 box.style.cssText='position:fixed;left:8px;top:40%;z-index:50;width:132px;padding:4px;border-radius:8px;background:#000c;color:#fff;display:flex;flex-wrap:wrap;gap:3px;font:14px sans-serif;touch-action:none';
 const head=document.createElement('div');head.textContent='\u2630 drag';head.style.cssText='width:100%;text-align:center;padding:6px';box.append(head);
 head.onpointerdown=e=>{e.stopPropagation();head.setPointerCapture(e.pointerId);const x=e.clientX-box.offsetLeft,y=e.clientY-box.offsetTop;
  head.onpointermove=m=>{box.style.left=m.clientX-x+'px';box.style.top=m.clientY-y+'px'};head.onpointerup=()=>{head.onpointermove=null}};
 const add=(text,fn)=>{const b=document.createElement('button');b.textContent=text;b.style.cssText='flex:1 0 30%;padding:8px 2px;font:14px sans-serif';b.onclick=fn;box.append(b)};
 for(let n=1;n<=6;n++)add(n,()=>remote(1,n));
 add('Roll',()=>remote(1,0));add('Auto',()=>remote(4,0));add('Skip',()=>remote(5,0));add('Close',()=>box.remove());
 document.body.append(box);
}
function reveal(){
 if(settled||stage!=='roll')return;
 settled=true;R.roll(g,g.remote||(!g.bot[g.turn]&&g.fixed)||undefined);delete g.remote;stage='show';save('match',g);renderPads(false);
 const cube=$('die'+g.turn);
 cube.animate([{transform:'translateY(-13%)'},{transform:'translateY(4%)',offset:.6},{transform:'none'}],{duration:150});
 later(resolveRoll,210)
}
function resolveRoll(){
 const m=R.available(g);
 if(!m.length){
  stage='pass'; if(g.penalty)hint('Three sixes · Turn over');
  later(()=>{R.apply(g);save('match',g);ready()},g.penalty?1000:350);return;
 }
 stage='pick';
 if(g.bot[g.turn]||g.auto||m.every(x=>x.from===m[0].from)){
  stage='auto';later(()=>move(m[0].t),g.bot[g.turn]?350:130);return;
 }
 draw(m);hint('Choose a token');
}
function playInput(c){
 if(!g||g.bot[c]||modal||stage==='off'||stage==='winner')return;
 const start=c===g.turn&&stage==='ready';
 if(g.lucky<0){
  if(start&&g.owner===c&&g.taps===1&&g.previousBot)R.resetGesture(g);
  R.select(g,c,start);
  if(start)g.previousBot=false;
  save('match',g);
 }
 if(c===g.turn&&stage==='ready')startRoll();
}
// A tap acts on release, so a multi-finger hold never rolls or moves.
let tap=null,multi=false,holdTimer=0,holding=0,locked=false;
function cancelHold(){clearTimeout(holdTimer);holding=0}
function toggleSecret(n){
 const c=g.turn;
 if(n===2){
  if(!R.deactivate(g,c))return;
  save('match',g);renderPads(stage==='ready');
  return;
 }
 const swap=stage==='pick'||stage==='show';
 if(!R.activate(g,c,swap))return;
 save('match',g);renderPads(stage==='ready');
 if(stage==='ready')startRoll();
 else if(stage==='pick'){draw();resolveRoll()}
}
function fingers(e){
 const n=e.touches.length;
 if(n>1){multi=true;tap=null}
 if(!n){locked=false;cancelHold();return}
 const live=screen==='match'&&g&&!modal&&stage!=='off'&&stage!=='winner'&&!g.bot[g.turn];
 const want=!live?0:g.lucky<0?3:g.lucky===g.turn?2:0;
 if(locked||n!==want){cancelHold();return}
 if(holding===n)return;
 cancelHold();holding=n;
 const turn=g.turn,match=g,tag=epoch;
 holdTimer=setTimeout(()=>{
  holding=0;
  if(g!==match||epoch!==tag||modal||g.turn!==turn)return;
  locked=true;toggleSecret(n);
 },n===3?1000:2000);
}
for(const type of ['touchstart','touchend','touchcancel'])document.addEventListener(type,fingers,{passive:true});
document.addEventListener('pointerdown',e=>{
 if(!e.isPrimary)return;
 multi=false;tap=null;
 if(screen!=='match'||modal||e.button!==0)return;
 if(e.target.closest('[data-player],#board'))e.preventDefault();
 tap=e;
});
document.addEventListener('pointercancel',()=>{tap=null});
document.addEventListener('pointerup',e=>{
 const down=tap;tap=null;
 if(down&&e.isPrimary&&!multi)press(down);
});
function press(e){
 if(screen!=='match'||modal)return;
 const pad=e.target.closest('[data-player]');
 if(pad){
  const box=pad.querySelector('.die').getBoundingClientRect();
  if(e.clientX<box.left-4||e.clientX>box.right+4||e.clientY<box.top-5||e.clientY>box.bottom+5)return;
  playInput(+pad.dataset.player);return;
 }
 if(stage!=='pick')return;
 const token=e.target.closest('.legal');
 if(token){move(+token.dataset.token);return}
 if(!e.target.closest('#board'))return;
 let m=Infinity,best;
 for(const x of root.querySelectorAll('.legal')){
  const b=x.getBoundingClientRect(),d=Math.hypot(e.clientX-b.left-b.width/2,e.clientY-b.top-b.height*.68);
  if(d<m){m=d;best=x}
 }
 if(best&&m<$('board').offsetWidth*.058)move(+best.dataset.token)
}
document.addEventListener('click',e=>{
 const pad=e.target.closest('[data-player]');
 if(e.detail===0&&pad)playInput(+pad.dataset.player)
});
function flare(x,y){
 const f=document.createElement('img');f.src='art/spark.png';f.className='flare';f.style.left=x+'%';f.style.top=y+'%';$('board').appendChild(f);setTimeout(()=>f.remove(),550)
}
async function hop(a,x,y,ms,arc){
 const start=[parseFloat(a.style.left),parseFloat(a.style.top)];
 const frames=[];
 for(let i=0;i<=10;i++){
  const u=i/10,w=u*u*(3-2*u);
  frames.push({left:(start[0]+w*(x-start[0]))+'%',top:(start[1]+w*(y-start[1])-4*arc*u*(1-u))+'%'});
 }
 const motion=a.animate(frames,{duration:ms,fill:'forwards'});
 await motion.finished;a.style.left=x+'%';a.style.top=y+'%';motion.cancel();
}
async function move(t){
 if(!['auto','pick'].includes(stage))return;
 const c=g.turn,m=R.available(g).find(x=>x.t===t);
 if(!m)return;
 if(stage==='pick')R.resetGesture(g);
 const tag=epoch;stage='moving';hint('');draw();
 const a=$('p'+c+'_'+t);a.style.zIndex=40;
 a.style.width='8.51rem';a.style.height=g.style==='pin'?'11.34rem':'8rem';
 for(let d=m.from+1;d<=m.to;d++){
  if(epoch!==tag)return;
  await hop(a,...loc(c,t,d),d===0?310:118,d===0?5:1.85);
  if(epoch!==tag)return;
  noise('step',.73);
 }
 if(m.hit.length){
  noise('kill');flare(...loc(c,t,m.to));
  await Promise.all(m.hit.map(([b,j])=>hop($('p'+b+'_'+j),...loc(b,j,-1),530,6)));
 }else if(m.finish||m.safe){
  noise(m.finish?'goal':'safe',.68);flare(...loc(c,t,m.to));await wait(250)
 }
 if(epoch!==tag)return;
 R.apply(g,t);draw();save('match',g);
 later(ready,130)
}
function victory(){
 const c=g.winner;stage='winner';
 const order=g.seats.slice().sort((a,b)=>Number(R.same(g,b,c))-Number(R.same(g,a,c))||R.progress(g,b)-R.progress(g,a));
 opts.matches++;for(const b of order)if(R.same(g,c,b))opts.counts[b]++;
 save('options',opts);save('match',null);noise('cheer');
 popup('winner',`${pic('trophy','trophy')}<h1>Congratulations!</h1>
 <h3>${order.filter(b=>R.same(g,b,c)).map(b=>esc(g.players[b])).join(' & ')} won!</h3>
 ${order.map((b,i)=>`<div class="row ranks">${pic(R.same(g,b,c)?'win':'winner'+(i+1)+'number','icon')}${pic(g.avatars[b])}<span class="head">${esc(g.players[b])}</span>${pic(g.style+b)}${R.home(g,b)}/${g.mode==='Quick'?1:4}</div>`).join('')}
 <div class="row">${action('home','Menu')}${action('again','Replay','green')}</div>`,true);
 for(let i=0;i<72;i++){
  let n=document.createElement('i');n.className='conf';n.style.cssText=`left:${Math.random()*100}%;background:${colors[i%4]};animation-delay:${Math.random()*1.8}s;animation-duration:${2+Math.random()*2}s`;overlay.appendChild(n)
 }
}
home();

