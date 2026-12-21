'use strict';
const LeagueRules=(()=>{
 const valid=(n,max=10)=>Number.isInteger(n)&&n>=0&&n<=max;
 const total=a=>a.reduce((x,y)=>x+y,0);
 function value(s,n){
  if(!s)return null;
  if(s.quick)return valid(s.total,n*10)?s.total:null;
  const a=Array.from({length:n},(_,i)=>s.a[i]);
  return a.every(x=>valid(x))?total(a):null;
 }
 function result(m,d){
  let p=[0,0],rings=[0,0],sets=[],winner=null,done=false,tie=false,extra=[];
  if(m.walk!=null)return {p:m.walk?[0,6]:[6,0],rings,sets,winner:m.walk,done:true,tie,extra};
  for(let i=0;i<5;i++){
   const r=[0,1].map(j=>value(m.ends[i]?.[j],d.size*2));
   if(r.includes(null))break;
   let a=1+Math.sign(r[0]-r[1]);p[0]+=a;p[1]+=2-a;
   rings[0]+=r[0];rings[1]+=r[1];sets.push({r,a,p:[...p]});
   if(Math.max(...p)>=6||i===4){done=true;break}
  }
  if(done&&p[0]!==p[1])winner=+(p[1]>p[0]);
  if(done&&winner===null&&(d.format==='ko'||d.shoot)){
   tie=true;done=false;
   for(const e of m.extra){
    const r=[0,1].map(j=>value(e[j],d.size));
    if(r.includes(null))break;
    extra.push(r);
    if(r[0]!==r[1])winner=+(r[1]>r[0]);
    else if(e[2]===0||e[2]===1)winner=e[2];
    else if(e[2]===2)continue;
    done=winner!==null;break;
   }
  }
  return {p,rings,sets,winner,done,tie,extra};
 }
 function shuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
 function draw(ids,k,n,mode,ratings,locks){
  let teams=Array.from({length:k},(_,i)=>ids.filter(id=>locks[id]===i));
  if(teams.some(t=>t.length>n)||ids.length<k*n)throw Error('Aufstellung oder Teilnehmerzahl prüfen.');
  let free=shuffle(ids.filter(id=>!teams.flat().includes(id)));
  let rest=free.splice(k*n-teams.flat().length);
  const rating=id=>ratings[id],power=t=>total(t.map(rating));
  if(mode==='random')teams.forEach(t=>t.push(...free.splice(0,n-t.length)));
  if(mode==='balanced'||mode==='mixed'){
   free.sort((a,b)=>rating(b)-rating(a));
   while(free.length){
    let open=shuffle(teams.filter(t=>t.length<n)).sort((a,b)=>a.length-b.length||power(a)-power(b));
    let group=free.splice(0,open.length);
    if(mode==='mixed')group=shuffle(group);
    group.forEach((v,i)=>open[i].push(v));
   }
   if(mode==='balanced'){
    for(let step=0;step<100;step++){
     let best=0,swap;
     for(let i=0;i<k;i++)for(let j=i+1;j<k;j++){
      const a=teams[i],b=teams[j],diff=power(a)-power(b);
      a.forEach((x,u)=>b.forEach((y,v)=>{
       if(locks[x]!=null||locks[y]!=null)return;
       const gain=Math.abs(diff)-Math.abs(diff-2*(rating(x)-rating(y)));
       if(gain>best+1e-8){best=gain;swap=()=>{a[u]=y;b[v]=x}}
      }));
     }
     if(!swap)break;swap();
    }
   }
  }
  return {teams,rest};
 }
 function rounds(k,mode){
  let list=Array.from({length:k},(_,i)=>i),out=[];
  if(mode==='free')return [];
  if(mode==='one')return [[[0,1]]];
  if(mode==='random'||mode==='ko')list=shuffle(list);
  if(mode==='ko')return [knockout(list).pairs];
  if(list.length%2)list.push(null);
  for(let i=0;i<list.length-1;i++){
   let r=[];for(let j=0;j<list.length/2;j++){
    const pair=[list[j],list[list.length-1-j]];
    if(!pair.includes(null))r.push(pair)
   }
   out.push(r);list.splice(1,0,list.pop());
  }
  if(mode==='double')out.push(...out.map(r=>r.map(([x,y])=>[y,x])));
  return out;
 }
 function knockout(ids){
  let count=ids.length-2**(Math.ceil(Math.log2(ids.length))-1),pairs=[];
  for(let i=0;i<count;i++)pairs.push(ids.slice(i*2,i*2+2));
  return {pairs,bye:ids.slice(2*count)};
 }
 function table(d,days=[d]){
  const rows=d.teams.map((t,i)=>({i,name:t.name,m:0,w:0,l:0,u:0,sp:0,against:0,diff:0,rings:0,n:0,points:0,h:0,best:null,worst:null}));
  const games=[];
  for(const day of days)for(const m of day.matches){
   const z=result(m,day);if(!z.done)continue;
   let ids=m.ids.map(i=>day===d?i:rows.findIndex(r=>r.name===day.teams[i].name));if(ids.includes(-1))continue;
   const pts=ids.map((_,j)=>d.points[z.winner===null?1:z.winner===j?0:2]);games.push({ids,pts});
   ids.forEach((i,j)=>{
    let r=rows[i];r.m++;r[z.winner===null?'u':z.winner===j?'w':'l']++;r.points+=pts[j];r.sp+=z.p[j];r.against+=z.p[1-j];r.diff=r.sp-r.against;r.rings+=z.rings[j];r.n+=z.sets.length;
    z.sets.forEach(s=>{r.best=Math.max(r.best??0,s.r[j]);r.worst=Math.min(r.worst??Infinity,s.r[j])});
   });
  }
  for(const {ids,pts} of games){
   const [x,y]=ids.map(i=>rows[i]);
   if(x.points===y.points&&x.diff===y.diff){x.h+=pts[0];y.h+=pts[1]}
  }
  // A recorded tie-break applies only to this exact set of standings.
  const signature=JSON.stringify(rows.map(r=>[r.name,r.m,r.points,r.diff,r.h,r.rings]));
  rows.forEach(r=>{r.tieKey=signature;r.decision=d.decisions?.[signature]?.[r.i]||0});
  const keys=['points',...d.order.split(','),'decision'],cmp=(x,y)=>{for(const k of keys)if(y[k]!==x[k])return y[k]-x[k];return 0};
  rows.sort(cmp);rows.forEach((r,i)=>r.rank=i&&!cmp(r,rows[i-1])?rows[i-1].rank:i+1);return rows;
 }
 function stats(d,onlyTeam=null){
  const persons={};
  d.pool.forEach(id=>persons[id]={id,teams:[],spots:{},games:new Set(),ends:[],hits:Array(11).fill(0),rings:0,count:0,unknown:0,complete:0});
  d.matches.forEach((m,mi)=>{
   let z=result(m,d);if(!m.line||m.walk!=null)return;
   m.line.forEach((side,j)=>side.forEach((id,slot)=>{
    let x=persons[id];if(!x||onlyTeam!=null&&m.ids[j]!==onlyTeam)return;
    const team=m.ids[j];let full=true;
    z.sets.forEach((set,k)=>{
     let s=m.ends[k][j];x.games.add(mi);if(!x.teams.includes(team))x.teams.push(team);
     if(s.quick){x.unknown++;full=false;return}
     let arrows=s.a.slice(slot*2,slot*2+2);
     const marks=arrows.map((v,q)=>{
      const mark=s.marks?.[slot*2+q];
      if(!mark||mark.id!==id||!/^([LR])[1-9]\d*$/.test(mark.spot))return null;
      const t=x.spots[mark.spot]||(x.spots[mark.spot]={n:0,total:0,points:[]});
      t.n++;t.total+=v;t.avg=t.total/t.n;
      if(Number.isFinite(mark.x)&&Number.isFinite(mark.y))t.points.push(mark);
      return mark
     });
     x.ends.push({mi,k,team,marks,arrows,sum:total(arrows)});
     arrows.forEach(v=>{x.hits[v]++;x.rings+=v;x.count++});
    });
    if(full&&z.done&&z.sets.length)x.complete++;
   }));
  });
  const a=Object.values(persons);
  for(const p of a){
   p.avg=p.count?p.rings/p.count:null;p.best=p.count?Math.max(...p.ends.map(e=>e.sum)):null;p.worst=p.count?Math.min(...p.ends.map(e=>e.sum)):null;
   p.ranked=p.count>0&&(d.minimum?p.count>=d.minimum:p.complete>0)
  }
  a.sort((x,y)=>Number(y.ranked)-Number(x.ranked)||(y.avg??-1)-(x.avg??-1));
  a.forEach((p,i)=>p.rank=!p.ranked?'–':i&&p.avg===a[i-1].avg?a[i-1].rank:i+1);return a;
 }
 // Each regular slot holds two arrows. A shoot-off slot holds one.
 function moveSlot(m,j,from,to,draft=false){
  const line=(draft?m.draft:m.line)?.[j];
  if(!line||!line[from]||!line[to]||Math.abs(from-to)!==1)return false;
  [line[from],line[to]]=[line[to],line[from]];
  if(!draft)for(const [ends,width] of [[m.ends,2],[m.extra,1]]){
   for(const e of ends)for(const arrows of [e?.[j]?.a,e?.[j]?.marks]){
    if(!arrows?.length)continue;
    for(let k=0;k<width;k++){
     let a=from*width+k,b=to*width+k;
     if(a>=arrows.length&&b>=arrows.length)continue;
     [arrows[a],arrows[b]]=[arrows[b]??null,arrows[a]??null]
    }
   }
  }
  return true
 }
 return {moveSlot,result,table,stats,draw,shuffle,rounds,knockout,value,total,valid}
})();
if(typeof module!=='undefined')module.exports=LeagueRules;
