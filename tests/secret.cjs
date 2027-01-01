const R=require('../assets/rules.js'),assert=require('node:assert/strict');
let captured=0,lost=0,double6=0,games=3000;
for(let i=0;i<games;i++){
 const mode=['Classic','Quick','Team'][i%3],seats=mode==='Team'||i%2?[0,1,2,3]:[0,2],L=seats[i%seats.length];
 const g=R.create({mode,seats,bot:[false,false,false,false],limit:true});
 // switch on mid-game, after normal play
 for(let n=0;n<60||g.turn!==L;n++){const m=R.roll(g,R.fair());R.apply(g,m[0]?.t);if(g.winner>=0)break}
 if(g.winner>=0)continue;
 assert(!R.activate(g,(L+1)%4));assert(R.activate(g,L));
 let last=0,first=true,n=0;
 while(g.winner<0){
  assert(++n<5000,'game did not end');
  const c=g.turn,ms=R.roll(g,R.decide(g));
  if(c===L){if(!first&&g.pending===6&&last===6)double6++;if(first)assert(g.pending===6||g.base>=2);last=g.pending;first=false}
  const pick=(!R.same(g,L,c)&&ms.find(m=>m.hit.some(h=>h[0]===L)))||ms[Math.floor(Math.random()*ms.length)];
  if(pick?.hit.some(h=>h[0]===L)&&c!==L)captured++;
  R.apply(g,pick?.t);
 }
 if(!R.same(g,L,g.winner))lost++;
}
// third six is invalid, no token moves back
const h=R.create({mode:'Classic',seats:[0,1],bot:[],limit:true});
for(let i=0;i<2;i++){R.roll(h,6);R.apply(h,0)}
const before=JSON.stringify(h.p);assert.equal(R.roll(h,6).length,0);R.apply(h);
assert.equal(JSON.stringify(h.p),before);assert.equal(h.turn,1);
console.log({games,lost,captured,double6});
assert.equal(lost+captured+double6,0);
