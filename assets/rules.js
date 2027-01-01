/* Lucky Ludo by Rishu Kumar. Adapted game logic is covered by the
 * upstream MIT notice in LICENSE.txt.
 * Absolute track indices are zero based, red starts at 0. The shared path
 * has 51 playable cells per colour; the six home steps end at 56. */
const Rules = (() => {
  const H=56, safe=[0,8,13,21,26,34,39,47];
  const cell=(c,d)=>d<0||d>50 ? -1 : (13*c+d)%52;
  const same=(g,c,b)=>c===b || (g.mode==='Team' && (c+2)%4===b);
  const home=(g,c)=>g.p[c].filter(x=>x===H).length;
  const done=(g,c)=>home(g,c)>=(g.mode==='Quick'?1:4);
  const wins=(g,c)=>done(g,c)&&(g.mode!=='Team'||done(g,(c+2)%4));
  const progress=(g,c)=>g.p[c].reduce((a,d)=>a+d+1,0);
  function create(cfg){
    const p=Array.from({length:4},()=>[-1,-1,-1,-1]);
    if(cfg.mode==='Quick')for(let c of cfg.seats)p[c][0]=0;
    return {...cfg,p,turn:cfg.seats[0],lucky:-1,owner:-1,taps:0,rolls:0,streak:0,helped:0,waiting:[0,0,0,0],face:[6,6,6,6],pending:0,winner:-1};
  }
  function fair(){
    const a=new Uint8Array(1);
    do {crypto.getRandomValues(a)} while(a[0]>=252);
    return 1+a[0]%6;
  }
  // A streak must start with a human rolling their own die. The same
  // player may finish tapping that spot after the result, even on a pass.
  function resetGesture(g){
    if(g.lucky<0){g.owner=-1;g.taps=0}
  }
  function select(g,c,starting=false){
    if(g.winner>=0||g.lucky>=0||!g.seats.includes(c)||g.bot[c])return false;
    if(starting && g.turn===c && !g.pending && !done(g,c)){
      if(g.owner!==c){g.owner=c;g.taps=0}
    }
    if(g.owner!==c)return false;
    // A winning roll already shown by an opposing bot is final, even
    // while the last token is still moving. Other passes stay tappable.
    if(g.pending && g.bot[g.turn] && !same(g,c,g.turn) && available(g).some(m=>m.win))return false;
    if(++g.taps!==5)return false;
    g.lucky=c;
    return true;
  }
  function moves(g,c,r){
    const ms=[];
    for(let t=0;t<4;t++){
      const from=g.p[c][t],to=from<0?0:from+r;
      if((from<0&&r!==6)||to>H)continue;
      const k=cell(c,to),s=k<0||safe.includes(k),hit=[];
      let risk=0,reward=0,escape=0,near=0;
      for(let b of g.seats){
        if(same(g,c,b))continue;
        for(let j=0;j<4;j++){
          const d=g.p[b][j],q=cell(b,d); if(q<0)continue;
          if(!s&&q===k&&b!==g.lucky){hit.push([b,j,d]);reward+=100+d*2+progress(g,b)/4}
          if(!s&&q!==k&&(k-q+52)%52<=6 && d+(k-q+52)%52<=50)risk++;
          const before=cell(c,from);
          if(before>=0&&!safe.includes(before)&&(before-q+52)%52<=6)escape++;
          if(k>=0&&!safe.includes(q)&&(q-k+52)%52<=6 && q!==k && to+(q-k+52)%52<=50)near++;
        }
      }
      const finish=to===H,win=finish&&(g.mode==='Quick'||home(g,c)===3)&&(g.mode!=='Team'||done(g,(c+2)%4));
      const score=(win?5000:0)+(finish?290:0)+reward+(s?14:0)+(escape-risk)*12+
        (from<0?25:0)+(to>=51&&from<51?40:0)+near*6+to*.18+r*1.8;
      ms.push({t,from,to,hit,score,win,finish,safe:s&&k>=0});
    }
    return ms.sort((a,b)=>b.score-a.score);
  }
  // Secret Mode dice. Owner: useful numbers, never two sixes in a row.
  // Rivals: never a roll that can win or land on the owner.
  function decide(g,rand=Math.random){
    const c=g.turn,L=g.lucky;
    if(L<0||c!==L&&same(g,L,c))return fair();
    const pick=a=>a[Math.floor(rand()*a.length)];
    const all=[1,2,3,4,5,6];
    if(c!==L){
      const noWin=all.filter(r=>!moves(g,c,r).some(m=>m.win));
      const calm=noWin.filter(r=>!moves(g,c,r).some(m=>
        g.p[L].some(d=>cell(L,d)>=0&&!safe.includes(cell(L,d))&&cell(L,d)===cell(c,m.to))));
      return pick(calm.length?calm:noWin);
    }
    const six=moves(g,c,6)[0], since=g.since??9;
    const onTrack=g.p[c].some(d=>d>=0&&d<H);
    const small=all.slice(0,5).filter(r=>moves(g,c,r).length);
    if(six&&since>=1){
      const gap=onTrack&&small.length?3:1;
      const needed=six.win||six.finish||six.hit.length||!onTrack||!small.length;
      if(needed&&(six.win||since>=gap))return 6;
    }
    if(!small.length)return pick(all.slice(0,5));
    let best=small[0],value=-Infinity;
    for(const r of small){
      const v=moves(g,c,r)[0].score+rand()*20;
      if(v>value){value=v;best=r}
    }
    return best;
  }
  function roll(g,r=decide(g)){
    if(g.winner>=0||g.pending||!Number.isInteger(r)||r<1||r>6)throw Error('Invalid roll');
    const c=g.turn;
    g.base=g.streak;
    if(g.force&&c===g.lucky){
      if(g.streak<2){r=6;g.force=false}
      else if(r===6)r=1+Math.floor(Math.random()*5);
    }
    g.face[c]=r;g.rolls++;g.pending=r;
    if(c===g.lucky)g.since=r===6?0:(g.since??9)+1;
    g.streak=r===6?g.streak+1:0;
    g.penalty=!!(g.limit&&g.streak>=3);
    return available(g);
  }
  // swap: a number is already showing and no token has moved yet.
  function activate(g,c,swap=false){
    if(g.winner>=0||g.lucky>=0||g.turn!==c||g.bot[c]||done(g,c))return false;
    g.lucky=c;g.force=true;g.since=9;
    if(swap&&g.pending){
      if(g.pending===6){g.force=false;g.since=0}
      else if((g.base||0)<2){
        g.pending=g.face[c]=6;g.streak=(g.base||0)+1;g.penalty=false;
        g.force=false;g.since=0;
      }
    }
    return true;
  }
  function deactivate(g,c){
    if(g.lucky!==c||g.turn!==c)return false;
    g.lucky=-1;g.owner=-1;g.taps=0;g.force=false;
    return true;
  }
  function available(g){return !g.pending||g.penalty?[]:moves(g,g.turn,g.pending)}
  function apply(g,t){
    const c=g.turn,r=g.pending,ms=available(g),m=ms.find(x=>x.t===t);
    if(!r||(!m&&ms.length))throw Error('Invalid move');
    if(m){
      g.p[c][t]=m.to;
      for(const [b,j] of m.hit)g.p[b][j]=-1;
    }
    g.pending=0;
    if(wins(g,c)){g.winner=c;return m}
    if(!m||done(g,c)||!(r===6||m.hit.length||m.finish)){
      let i=g.seats.indexOf(c);
      do {i=(i+1)%g.seats.length}while(done(g,g.seats[i]));
      g.turn=g.seats[i];g.streak=0;
    }
    return m;
  }
  return {create,resetGesture,select,activate,deactivate,decide,roll,apply,available,moves,progress,same,done,cell,home,fair};
})();
if(typeof module!=='undefined')module.exports=Rules;


