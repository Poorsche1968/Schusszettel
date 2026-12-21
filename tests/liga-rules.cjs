const R=require('../liga-core.js'),assert=require('node:assert/strict');
const d={size:3,format:'all',teams:[{name:'a'},{name:'b'}],points:[2,1,0],order:'diff,h',pool:[1,2,3,4,5,6]},m={ends:[],extra:[],line:[[1,2,3],[4,5,6]],ids:[0,1]};d.matches=[m];
const pair=(a,b)=>[a,b].map(total=>({quick:true,total}));
let states=new Set(),ends=new Set(),checks=0;
function test(){
 let a=0,b=0,k=0;for(let [x,y] of m.ends){if(a>=6||b>=6)break;k++;let z=x.total-y.total;a+=z>0?2:z===0?1:0;b+=z<0?2:z===0?1:0}
 const v=R.result(m,d);assert.deepEqual(v.p,[a,b]);assert.equal(v.done,a>=6||b>=6||k===5);assert.equal(v.sets.length,k);
 assert.equal(v.winner,v.done&&a!==b?+(b>a):null);states.add(a+':'+b);if(v.done)ends.add(a+':'+b);checks++;
}
function walk(){test();if(m.ends.length<5)for(let i=-1;i<=1;i++){m.ends.push(pair(40,40+i));walk();m.ends.pop()}
 for(let i=0;i<m.ends.length;i++)for(let v=-1;v<=1;v++){let old=m.ends[i];m.ends[i]=pair(40,40+v);test();m.ends[i]=old}}
walk();console.log({checks,states:states.size,ends:[...ends]});
m.ends=[[56,53],[55,55],[54,57],[58,56],[57,55]].map(x=>pair(...x));assert.deepEqual(R.result(m,d).p,[7,3]);assert.equal(R.stats(d)[0].count,0);assert.equal(R.table(d)[0].rings,280);
m.ends[0][0]={quick:false,a:[0,0,9,10,10,null]};assert.equal(R.result(m,d).sets.length,0);m.ends[0][0].a[5]=0;assert.equal(R.stats(d)[0].count,2);assert.equal(R.stats(d).find(x=>x.id===1).hits[0],2);
m.ends=Array.from({length:5},()=>pair(0,0));assert.equal(R.table(d)[0].points,1);d.format='ko';assert.equal(R.result(m,d).done,false);m.extra=[pair(29,29)];assert.equal(R.result(m,d).done,false);m.extra[0][2]=1;assert.equal(R.result(m,d).winner,1);m.extra[0][2]=2;m.extra.push(pair(30,29));assert.equal(R.result(m,d).winner,0);
for(let n=2;n<=32;n++){
 const r=R.rounds(n,'all');assert.equal(new Set(r.flat().map(p=>p.sort((a,b)=>a-b).join())).size,n*(n-1)/2);r.forEach(row=>assert.equal(new Set(row.flat()).size,row.length*2));assert.equal(R.rounds(n,'double').flat().length,n*(n-1))
 const ids=Array.from({length:n*3+2},(_,i)=>'p'+i);for(let mode of ['random','mixed','balanced']){
 const x=R.draw(ids,n,3,mode,Object.fromEntries(ids.map(i=>[i,Math.random()*10])),{p0:1});assert.equal(new Set([...x.teams.flat(),...x.rest]).size,ids.length);assert.equal(x.rest.length,2);assert(x.teams[1].includes('p0'))}
 let l=ids.slice(0,n),count=0;while(l.length>1){let {pairs,bye}=R.knockout(l);count+=pairs.length;l=[...bye,...pairs.map(x=>x[0])]};assert.equal(count,n-1)
}
console.log('OK')
const day={...d,format:'all',matches:[],teams:['A','B','C','D'].map(name=>({name}))};
function game(a,b){return {ids:[a,b],ends:[1,2,3].map(()=>pair(60,50)),extra:[]}}
day.matches=[game(0,1),game(1,2),game(3,0)];
const board=R.table(day);assert.equal(board[1].name,'A');assert.equal(board[2].name,'B');assert.equal(board[1].h,2);
day.matches.push(game(2,3));const tied=R.table(day);assert(tied.every(x=>x.rank===1));day.decisions={[tied[0].tieKey]:{2:4,1:3,0:2,3:1}};assert.equal(R.table(day)[0].name,'C');
day.matches[0].ends[0]=pair(44,55);assert(R.table(day).every(x=>x.decision===0));
let match=game(0,1);match.line=[[1,2,3],[4,5,6]];
match.ends=Array.from({length:3},()=>[{quick:false,a:[10,9,10,10,10,10]},{quick:true,total:58}]);
let flipped=structuredClone(match);flipped.line.reverse();day.matches=[match,flipped];
const p=R.stats(day).find(x=>x.id===1);
assert.deepEqual([p.games.size,p.count,p.rings,p.unknown,p.avg,p.complete],[2,6,57,3,9.5,1]);assert.equal(R.stats(day,1).find(x=>x.id===1).count,0);
for(let n=0;n<6;n++){let a=Array(6).fill(10);a[n]=null;assert.equal(R.value({a},6),null)}
assert.equal(R.value({quick:true,total:61},6),null);assert.equal(R.value({quick:true,total:0},6),0);
console.log('Tabelle, Wechsel und Summeneingabe OK');
const order={ids:[0,1],line:[[1,2,3],[4,5,6]],ends:[],extra:[]};
for(let i=0;i<5;i++)order.ends.push([{a:[10,9,8,7,0,6]},{quick:true,total:40,a:[9,8,7,6,5,4]}]);
order.extra=[[{a:[9,8,7]},{a:[6,5,4]}]];
const fixture={...day,format:'ko',matches:[order]},prev=R.result(order,fixture);
const playerData=()=>R.stats(fixture).map(p=>[p.id,p.ends,p.rings,p.hits]);
const orig=playerData();
assert(R.moveSlot(order,0,0,1));assert(R.moveSlot(order,1,1,2));
assert.deepEqual(order.line,[[2,1,3],[4,6,5]]);
assert.deepEqual(order.ends[4][0].a,[8,7,10,9,0,6]);assert.deepEqual(order.extra[0][0].a,[8,9,7]);
assert.deepEqual(order.ends[0][1].a,[9,8,5,4,7,6]);assert.deepEqual(R.result(order,fixture),prev);assert.deepEqual(playerData(),orig);
assert(!R.moveSlot(order,0,0,-1));order.draft=structuredClone(order.line);assert(R.moveSlot(order,0,1,2,true));assert.deepEqual(order.line[0],[2,1,3]);
order.ends.push([{a:[0]}, {a:[]}]);R.moveSlot(order,0,0,1);
assert.deepEqual(order.ends[5][0].a,[null,null,0,null]);assert.equal(R.value(order.ends[5][0],6),null);
console.log('Reihenfolge, Schützenzuordnung und Stechen OK')
{
 const a={a:[10,0,9,8,7,10],marks:[{id:1,spot:'L1',x:.1,y:0},{id:1,spot:'R2'},{id:2,spot:'L2'}]};
 const match={line:[[1,2,3],[4,5,6]],ids:[0,1],ends:[[a,{quick:true,total:35}]],extra:[]};
 const sample={...d,size:3,pool:[1,2,3,4,5,6],matches:[match]};
 const stat=id=>R.stats(sample).find(p=>p.id===id);
 assert.equal(stat(1).spots.R2.avg,0);assert.equal(stat(1).spots.R2.points.length,0);
 assert.equal(stat(1).spots.L1.points[0].x,.1);assert.deepEqual(stat(4).spots,{});
 R.moveSlot(match,0,0,1);assert.equal(stat(1).spots.L1.avg,10);assert.equal(stat(2).spots.L2.avg,9);
 assert.equal(a.marks[2].id,1);a.a[2]=null;assert.deepEqual(stat(1).spots,{});
 console.log('Spotwechsel, M, Teamsumme und unvollständige Passe OK')
}
