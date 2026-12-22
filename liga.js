'use strict';
const Liga=(()=>{
 const R=LeagueRules,key='schuss-liga-v1',blank=()=>({version:1,people:{},days:[],current:null});
 let db=blank(),blocked=false;
 try{db=JSON.parse(localStorage.getItem(key))||blank()}catch{blocked=true}
 let d=db.days.find(x=>x.id===db.current),screen='menu',mi=0,index=0,cursor=null,who=null,season=false,clock=null,teamFilter=-1;
 const E=(...a)=>el(...a),div=(cls,...kids)=>E('div',{class:cls},...kids),group=(...k)=>div('lg',...k),box=(...k)=>div('box',...k),h=t=>E('h3',{},t),sub=t=>E('small',{},t),b=(t,fn,cls='s')=>E('button',{class:cls,onclick:fn,type:'button'},t),main=(t,f)=>b(t,f,'p'),link=(t,f)=>b(t,f,'l-link'),name=id=>db.people[id]?([db.people[id].first,db.people[id].last].join(' ').trim()||'Ohne Namen'):'Unbesetzt',avg=n=>n==null?'–':n.toFixed(2).replace('.',','),team=i=>d.teams[i]?.name||'–';
 function save(){
  if(!blocked)try{localStorage.setItem(key,JSON.stringify(db));return true}catch{}
  if(!document.getElementById('lg-alert'))document.body.append(E('strong',{id:'lg-alert'},'Speichern fehlgeschlagen. Jetzt Liga-JSON sichern!'));
  return false
 }
 function show(s=screen,top=true){
  screen=s;S.v='liga';if(d)db.current=d.id;save();let y=$('#app').scrollTop;render();$('#app').scrollTop=top?0:y
 }
 const refresh=()=>show(screen,false);
 const entry=()=>E('button',{class:'l-entry',onclick:()=>show('menu')},div('',E('strong',{},'Liga'),sub(d?d.title+'   /   '+fmt(d.date):'Wettkampf, Training und Auswertung')),E('b',{},'›'));
 function resume(){if(d?.matches.length&&!d.closed&&(S.v==='liga'||!S.u)){show('plan');return true}return false}
 function field(label,obj,k,type='text',cb){
  const input=E('input',{type,value:obj[k]??'',oninput:e=>{let v=e.target.value;obj[k]=type==='number'?(v===''?null:+v):v;save()},onchange:()=>cb?.()});
  return E('label',{},label,input)
 }
 function pick(label,v,items,fn){
  const e=E('select',{onchange:x=>fn(x.target.value)},items.map(([i,l])=>E('option',{value:i},l)));e.value=String(v);
  return E('label',{},label,e)
 }
 function download(data,file,type='application/json'){
  const url=URL.createObjectURL(new Blob([data],{type})),a=E('a',{href:url,download:file});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
 }
 function addPerson(first,last='',bow='',est=null){let id=uid();db.people[id]={id,first,last,bow,est};return id}
 function fresh(training,demo=false){
  const ids=demo?['Lea Wolf','Jan Kern','Mia Roth','Ben Lenz','Pia Berg','Tom Hahn','Nina Reim','Lars Vogt','Eva Kurz','Luca Frei','Ina Koch','Max Beck','Lina Paul','Erik Brand'].map((l,i)=>Object.values(db.people).find(x=>!x.removed&&x.demo&&name(x.id)===l)?.id||(()=>{let id=addPerson(...l.split(' '),'Recurve',9.6-i*.15);db.people[id].demo=true;return id})()):[];
  d={id:uid(),title:demo?'Beispieltraining':training?'Ligatraining':'Ligawettkampf',date:today(),place:'',club:'',league:'',season:String(new Date().getFullYear()),dist:18,day:1,training,size:3,k:demo?4:training?2:8,format:'all',mode:training?'random':'manual',pool:ids,locks:{},teams:[],matches:[],points:[2,1,0],order:'diff,h',minimum:0,quick:!training,shoot:false,demo};
  db.days.unshift(d);season=false;mi=0;teamFilter=-1;
  if(demo){distribute();schedule();show('plan')}else show('setup')
 }
 const backup=()=>download(JSON.stringify(db),'Liga-'+today()+'.json');
 async function restore(file){
  if(!file)return;
  try{
   const data=JSON.parse(await file.text());
   if(Array.isArray(data.units)){
    const names=[...new Set(data.units.map(x=>x.archer?.trim()).filter(Boolean))];
    for(let n of names)if(confirm('Profil aus Einzelzettel übernehmen? '+n+' (bei Namensgleichheit als eigene Person)')){
     let [f,...l]=n.split(/\s+/);let id=addPerson(f,l.join(' '));if(d&&!d.matches.length)d.pool.push(id)
    }
    refresh();return
   }
   if(data.version!==1||!Array.isArray(data.days)||!data.people||Array.isArray(data.people))throw Error();
   for(const day of data.days){if(!day.pool.every(id=>data.people[id])||!day.teams.every(t=>Array.isArray(t.ids))||!Array.isArray(day.matches))throw Error();R.table(day);R.stats(day)}
   if(!confirm('Diese Liga-Sicherung als Ligabestand laden? Vorher wird der bisherige Ligabestand als Datei gesichert.'))return;
   backup();clearTimeout(undoTimer);removals.length=0;document.getElementById('lg-undo')?.remove();db=data;d=db.days.find(x=>x.id===db.current)||db.days[0];mi=0;season=false;show('menu')
  }catch{alert('Keine passende Liga- oder Schusszettel-Sicherung.')}
 }
 const removals=[];
 let undoTimer;
 function offerUndo(item){
  removals.push(item);
  clearTimeout(undoTimer);
  const clear=()=>{removals.length=0;document.getElementById('lg-undo')?.remove()};
  undoTimer=setTimeout(clear,10000);
  document.getElementById('lg-undo')?.remove();
  const undo=b('Rückgängig',()=>{
   if(db!==item.store){clear();return}
   const previous=db.current;
   const days=db.days.slice(),people={...db.people};
   const restored=[];

   for(const entry of removals.slice().reverse()){
    if(entry.person){
     const {person,drafts}=entry;
     people[person.id]=person;
     for(const {day,at} of drafts)if(!day.scheduled&&!day.matches.length&&!day.pool.includes(person.id)){
      day.pool.splice(at,0,person.id);restored.push([day,person.id])
     }
    }else if(!days.includes(entry.day))days.splice(entry.at,0,entry.day);
   }
   const before=db.days,profiles=db.people;
   db.days=days;db.people=people;
   if(!d)db.current=removals.find(x=>x.active)?.day.id??null;
   if(!save()){
    for(const [day,id] of restored)day.pool=day.pool.filter(x=>x!==id);
    db.days=before;db.people=profiles;db.current=previous;return
   }
   if(!d)d=db.days.find(x=>x.id===db.current);
   clear();if(S.v==='liga'&&['menu','pool','people','profile'].includes(screen))refresh()
  },'l-link');
  document.body.append(E('div',{id:'lg-undo',role:'status'},E('span',{},removals.length===1?'Eintrag gelöscht':removals.length+' Einträge gelöscht'),undo))
 }
 function archiveRow(day){
  const progress=day.closed?'Beendet':day.matches.length?day.matches.filter(m=>R.result(m,day).done).length+'/'+day.matches.length+' fertig':'Entwurf';
  const label=[day.title,fmt(day.date),progress].join(' · ');
  const open=()=>{
   d=day;mi=0;season=false;teamFilter=-1;
   show(day.closed?'table':day.matches.length||day.scheduled?'plan':'setup')
  };
  const remove=direct=>{
   const at=db.days.indexOf(day);
   if(at<0||!direct&&!confirm('„'+label+'“ löschen? Alle Matches und Ergebnisse dieses Tages werden gelöscht. Die Schützenprofile bleiben erhalten.'))return;
   const previous=db.current;
   db.days.splice(at,1);
   if(d===day)db.current=null;
   if(!save()){db.days.splice(at,0,day);db.current=previous;return}
   offerUndo({day,at,active:d===day,store:db});
   if(d===day){d=null;mi=index=0;cursor=null;season=false;teamFilter=-1}
   vib();refresh()
  };
  const row=swipeRow(day,open,E('button',{type:'button',class:'l-row'},label),remove,label+' löschen');
  row.classList.add('l-archive');
  return row
 }
 function menu(a){
  a.append(div('l-hero',sub('SCHUSSZETTEL    /    LIGA · 37.8'),E('h2',{},'An die Schießlinie'),group(main('Wettkampf',()=>fresh(false)),b('Training',()=>fresh(true)))),
   box(h('Schnellstart'),b('Beispiel mit 14 Schützen öffnen',()=>fresh(true,true)),sub('4 Teams, 2 Ersatzschützen, 6 Matches. Die Beispieldaten bleiben getrennt von der Leistungsberechnung.')),
   box(h('Wettkampftage & Archiv'),db.days.length?db.days.map(archiveRow):sub('Noch kein Wettkampftag.')),
   box(h('Schützen & Daten'),group(b('Profile und Vergleich',()=>show('people')),b('Liga sichern',backup)),E('label',{},'Liga-Sicherung laden oder Namen aus Schusszettel-JSON übernehmen',E('input',{type:'file',accept:'.json',onchange:e=>restore(e.target.files[0])})),sub('Die Liga hat eine eigene Sicherung. Alle Einträge bleiben in diesem Browser auf diesem Gerät.')))
 }
 let profileBack='people';
 function removePerson(person,direct=false){
  const id=person.id;
  if(db.people[id]!==person||person.removed)return;
  if(!direct&&!confirm('Profil „'+name(id)+'“ löschen? Bestehende Spielpläne und Ergebnisse bleiben erhalten.'))return;
  // A deleted day can still be restored while its undo message is visible.
  const days=db.days.concat(removals.filter(x=>x.day).map(x=>x.day));
  const drafts=[];
  let referenced=false;
  for(const day of days){
   const at=day.pool.indexOf(id);
   if(at<0)continue;
   if(day.scheduled||day.matches.length||day.closed){referenced=true;continue}
   drafts.push({day,at});day.pool.splice(at,1)
  }
  if(referenced)db.people[id]={id,first:person.first,last:person.last,bow:person.bow,removed:true};
  else delete db.people[id];
  if(!save()){
   db.people[id]=person;for(const {day,at} of drafts)day.pool.splice(at,0,id);return
  }
  offerUndo({person,drafts,store:db});
  vib();
  if(screen==='profile')show(profileBack);else refresh()
 }
 function people(a){
  const setup=screen==='pool',list=Object.values(db.people).filter(p=>!p.removed&&(!setup||!p.demo||d.demo));
  const x={first:'',last:'',bow:'',est:null};
  a.append(box(h('Neues Profil'),group(field('Vorname',x,'first'),field('Nachname',x,'last')),group(field('Bogenklasse',x,'bow'),field('Ø je Pfeil (0–10)',x,'est','number')),main('Schützen hinzufügen',()=>{
   if(!x.first.trim()||x.est!=null&&!(x.est>=0&&x.est<=10))return alert('Vorname und ggf. Schnitt von 0 bis 10 angeben.');
   const id=addPerson(x.first.trim(),x.last.trim(),x.bow.trim(),x.est);if(setup)d.pool.push(id);refresh()
  })));
  if(setup){
   const lines=E('textarea',{rows:4,placeholder:'Lea Wolf\nJan Kern\nMia Roth'});
   a.append(E('details',{class:'box'},E('summary',{},'Mehrere Namen einfügen'),sub('Eine Person je Zeile. Gleiche Namen bitte einzeln zuordnen.'),lines,b('Zur Anwesenheit hinzufügen',()=>{
    for(let n of new Set(lines.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean))){
     const known=Object.values(db.people).filter(p=>!p.removed&&!p.demo&&name(p.id)===n);
     if(known.length>1){alert('Bitte manuell wählen · '+n);continue}
     const [first,...rest]=n.split(/\s+/);let id=known[0]?.id||addPerson(first,rest.join(' '));
     if(!d.pool.includes(id))d.pool.push(id)
    }refresh()
   })))
  }
  if(setup&&d.training){
   const count=d.format==='one'?2:Math.floor(d.pool.length/d.size),spare=d.pool.length-count*d.size;
   if(count>=2&&spare>=0)a.append(box(h('Schnellauslosung'),sub(d.pool.length+' anwesend · '+count+' Teams mit je '+d.size+' · '+spare+' Ersatz'),main('Jetzt zufällig auslosen',()=>{
    if(d.teams.some(t=>t.ids.length)&&!confirm('Teams neu auslosen? Passende Fixierungen bleiben erhalten.'))return;
    d.k=count;d.mode='random';distribute();show('teams')
   }),link('Andere Verfahren mit '+d.k+' Teams',()=>{if(d.pool.length<d.k*d.size)return alert('Teamzahl unter Tag reduzieren.');clean();show('teams')})))
  }
  if(setup)a.append(box(h(d.pool.length+' anwesend · '+Math.floor(d.pool.length/d.size)+' volle Teams möglich'),group(b('Alle',()=>{d.pool=list.map(p=>p.id);refresh()}),b('Keine',()=>{d.pool=[];refresh()})),sub('Bei einer neuen Auswahl die Aufstellung anschließend prüfen.')));
  const panel=box(h('Schützenliste'));
  const known=[...new Set(S.units.map(u=>u.archer?.trim()).filter(Boolean))].filter(n=>!list.some(p=>name(p.id)===n));
  if(known.length)panel.append(pick('Aus Einzelzetteln übernehmen','',[['','Namen wählen'],...known.map(n=>[n,n])],n=>{if(n){const [f,...l]=n.split(/\s+/);const id=addPerson(f,l.join(' '));if(setup)d.pool.push(id);refresh()}}));
  list.forEach(p=>{
   let label=name(p.id)+(p.bow?' · '+p.bow:'')+(p.demo?' (Demo)':'');
   const open=()=>{profileBack=screen;who=p.id;show('profile')};
   if(setup){
    panel.append(group(check(label,d.pool.includes(p.id),on=>{d.pool=on?[...d.pool,p.id]:d.pool.filter(id=>id!==p.id);refresh()}),link('Profil ›',open)))
   }else{
    const face=E('button',{class:'lg l-person-link',type:'button'},E('strong',{},label),E('span',{},'Profil ›'));
    const row=swipeRow(p,open,face,direct=>removePerson(p,direct),'Profil '+label+' löschen');
    row.classList.add('l-archive','l-profile-row');panel.append(row)
   }
  });a.append(panel);
  if(setup)a.append(main('Zur Mannschaftsaufstellung',()=>{if(d.pool.length<d.k*d.size)return alert('Es fehlen '+(d.k*d.size-d.pool.length)+' Personen. Teamzahl unter „Tag“ ändern.');clean();show('teams')}))
 }
 function profile(a){
  let p=db.people[who];
  if(p.removed)a.append(box(h(name(who)),sub('Profil gelöscht · bisherige Ergebnisse')));
  else a.append(box(h('Profil'),group(field('Vorname',p,'first'),field('Nachname',p,'last')),group(field('Bogenklasse',p,'bow'),field('Schätzwert je Pfeil',p,'est','number')),sub('Änderungen gelten für diese Person über alle Einsätze hinweg.')));
  const history=box(h('Entwicklung nach Tagen'));
  db.days.filter(x=>x.pool.includes(who)).sort((a,b)=>a.date.localeCompare(b.date)).forEach(x=>{
   let y=R.stats(x).find(p=>p.id===who);history.append(b(fmt(x.date)+' · '+x.title+' · '+y.count+' Pfeile · Ø '+avg(y.avg),()=>{d=x;season=false;show('person')},'l-row'))
  });a.append(history);
  if(!p.removed)a.append(b('Profil löschen',()=>removePerson(p),'s l-delete-profile'))
 }
 const formats=[['all','Jeder gegen jeden'],['double','Hin- und Rückrunde'],['random','Zufällige Runden'],['ko','K.-o.-System'],['free','Freie Begegnungen'],['one','Einzelnes Match']];
 function setup(a){
  let p=box(h('Wettkampftag'),field('Bezeichnung',d,'title'),group(field('Datum',d,'date','date'),field('Ort',d,'place')),field('Verein',d,'club'),group(field('Liga',d,'league'),field('Saison',d,'season')),group(field('Wettkampftag 1–4',d,'day','number'),field('Distanz in m',d,'dist','number')));
  p.append(E('label',{},'Vereinslogo für die PDF',E('input',{type:'file',accept:'image/*',onchange:e=>{
   let f=e.target.files[0];if(!f)return;let im=new Image();im.onload=()=>{let c=E('canvas');c.width=200;c.height=100;let r=Math.min(200/im.width,100/im.height);c.getContext('2d').drawImage(im,0,0,r*im.width,r*im.height);d.logo=c.toDataURL();URL.revokeObjectURL(im.src);refresh()};im.src=URL.createObjectURL(f)
  }})),d.logo?link('Logo entfernen',()=>{delete d.logo;refresh()}):nullNode());
  a.append(p);
  if(!d.matches.length&&!d.scheduled){
   if(!d.training)a.append(box(h('DSB · Bundes- und Regionalliga'),sub('8 Mannschaften · 7 Begegnungen pro Team und Tag · 4 Wettkampftage. Team 1 ist das eigene Team. Für einen Ausschnitt kann die Zahl reduziert werden. Bei vorgegebener Reihenfolge „Freie Begegnungen“ wählen.')));
   a.append(box(h('Format'),pick('Spielplan',d.format,d.training?formats:formats.filter(([v])=>['all','free','one','ko'].includes(v)),v=>{d.format=v;if(v==='one')d.k=2;refresh()}),group(d.format!=='one'?field('Teams',d,'k','number'):sub('2 Teams'),d.training?field('Aktive pro Team',d,'size','number'):sub('3 Aktive je Team')),sub('2 Pfeile pro Person · bis zu 5 Sätze · ab 6 gewonnen'),check('Team 1 einzeln, andere als Summe starten',d.quick,v=>{d.quick=v;save()}),d.training&&d.format!=='ko'?check('Stechen bei 5:5',d.shoot,v=>{d.shoot=v;save()}):sub(d.format==='ko'?'Stechen bei 5:5':'5:5 bleibt unentschieden.')))
  }
  a.append(box(h('Wertung'),group(...['Sieg','Remis','Niederlage'].map((t,i)=>field(t,d.points,i,'number',()=>{if(!R.valid(d.points[i],100))d.points[i]=[2,1,0][i];refresh()}))),
   pick('Bei Punktgleichheit',d.order,[['diff,h','DSB · Satzdifferenz, direkter Vergleich'],['diff,sp,rings','Differenz, gewonnene Satzpunkte, Ringe'],['diff,rings','Differenz, Ringe'],['rings,diff','Ringe, Differenz']],v=>{d.order=v;save()}),
   field('Mindestens so viele Pfeile für Rang (0 = ein volles Match)',d,'minimum','number'),sub('Offene Gleichstände am vierten Tag per Stechen vor Ort klären. Individuelle Ranglisten sind Zusatzstatistiken.')));
  a.append(main(d.scheduled?'Zurück zum Spielplan':'Anwesenheit auswählen',()=>{
   if(!d.title.trim()||!d.date||!Number.isInteger(d.k)||d.k<2||!Number.isInteger(d.size)||d.size<1||!Number.isInteger(d.day)||d.day<1||d.day>4||!d.dist||d.dist<1)return alert('Titel, Datum, Teamgröße, Teamzahl, Tag und Distanz prüfen.');
   show(d.scheduled?'plan':'pool')
  }))
 }
 function nullNode(){return document.createTextNode('')}
 function clean(){
  d.teams=Array.from({length:d.k},(_,i)=>({name:d.teams[i]?.name||(d.demo?['Blau','Orange','Grün','Rot'][i]:null)||('Team '+(i+1)),ids:(d.teams[i]?.ids||[]).filter(id=>d.pool.includes(id)).slice(0,d.size)}));
  for(let id of Object.keys(d.locks))if(!d.teams[d.locks[id]]?.ids.includes(id))delete d.locks[id]
 }
 function rating(id){
  const p=db.people[id];let n=0,r=0;
  for(let x of db.days)if(x!==d&&!x.demo&&x.dist===d.dist&&x.pool.includes(id)&&(!x.bows||x.bows[id]===p.bow)){
   const v=R.stats(x).find(q=>q.id===id);r+=v.rings;n+=v.count
  }
  return n?r/n:p.est
 }
 function distribute(){
  clean();if(d.mode==='manual')return;
  let ratings=Object.fromEntries(d.pool.map(id=>[id,rating(id)]));
  if(d.mode!=='random'){
   let missing=d.pool.filter(id=>ratings[id]==null||ratings[id]<0||ratings[id]>10);
   if(missing.length)return alert('Im Profil den Schnitt ergänzen für '+missing.map(name).join(', '))
  }
  let x=R.draw(d.pool,d.k,d.size,d.mode,ratings,d.locks);
  x.teams.forEach((ids,i)=>d.teams[i].ids=ids)
 }
 function teams(a){
  clean();const spare=d.pool.filter(id=>!d.teams.some(t=>t.ids.includes(id)));
  a.append(box(h(d.k+' Teams · '+(d.teams.every(t=>t.ids.length===d.size)?spare.length+' Ersatz':(d.k*d.size-d.teams.flatMap(t=>t.ids).length)+' freie Plätze')),sub(d.teams.every(t=>t.ids.length===d.size)?spare.map(name).join(' · '):'Erst auslosen oder die Plätze von Hand besetzen.'),pick('Verteilung',d.mode,[['random','Zufällig'],['balanced','Leistungsorientiert'],['mixed','Leistungsgruppen mischen'],['manual','Manuell']],v=>{d.mode=v;refresh()}),d.mode!=='manual'?main(d.teams.some(t=>t.ids.length)?'Neu auslosen':'Auslosen',()=>{d.lastDraw=copy(d.teams.map(t=>t.ids));distribute();refresh()}):sub('Je Platz einen Schützen auswählen. Bereits zugeordnete Personen tauschen beim Verschieben den Platz.'),d.lastDraw&&d.lastDraw.length===d.k&&d.lastDraw.flat().every(id=>d.pool.includes(id))&&d.lastDraw.every(t=>t.length===d.size)?link('Letzte Auslosung zurücknehmen',()=>{d.lastDraw.forEach((ids,i)=>d.teams[i].ids=ids);delete d.lastDraw;refresh()}):null,sub('Name antippen zum Tauschen. „Fest“ hält die Person im Team. Team 1 ist dein Team.')));
  if(d.training&&d.teams.every(t=>t.ids.length===d.size))a.append(link('Direkt zum Spielplan ›',()=>a.lastElementChild.click()));
  d.teams.forEach((t,i)=>{
   let panel=box(group(field('Mannschaft '+(i+1),t,'name'),link(t.ids.length&&t.ids.every(id=>d.locks[id]!=null)?'Lösen':'Team fixieren',()=>{
    let lock=t.ids.some(id=>d.locks[id]==null);for(let id of t.ids)if(lock)d.locks[id]=i;else delete d.locks[id];refresh()
   })));
   for(let j=0;j<Math.min(d.size,t.ids.length+1);j++){
    let id=t.ids[j];panel.append(group(pick('',id||'',[['','– frei –'],...d.pool.map(v=>[v,name(v)])],v=>{
     if(v===id)return;
     let prev=d.teams.find(x=>x.ids.includes(v));if(prev){let k=prev.ids.indexOf(v);if(id)prev.ids[k]=id;else prev.ids.splice(k,1)}
     if(v)t.ids[j]=v;else t.ids.splice(j,1);delete d.locks[id];delete d.locks[v];refresh()
    }),id?check('Fest',d.locks[id]!=null,v=>{if(v)d.locks[id]=i;else delete d.locks[id];refresh()}):null))
   }
   a.append(panel)
  });
  if(!d.reserve)d.reserve={};
  a.append(box(h('Ersatzpool'),spare.length?d.training?spare.map(name).join(' · '):spare.map(id=>pick(name(id),d.reserve[id]??'',[['','Team zuweisen'],...d.teams.map((t,i)=>[i,t.name])],v=>{if(v==='')delete d.reserve[id];else d.reserve[id]=+v;save()})):'Kein Ersatz'),main('Spielplan erstellen',()=>{
   if(!d.training&&spare.some(id=>!d.teams[d.reserve[id]]))return alert('Jeden Ersatzschützen einem Kader zuordnen.');
   if(d.teams.some(t=>t.ids.length!==d.size||!t.name.trim())||new Set(d.teams.flatMap(t=>t.ids)).size!==d.k*d.size||new Set(d.teams.map(t=>t.name.trim().toLowerCase())).size!==d.k)return alert('Alle Teams vollständig und mit unterschiedlichen Namen besetzen.');
   schedule();show('plan')
  }))
 }
 function match(ids,r){return {ids,r,ends:[],extra:[],line:null,walk:null}}
 function schedule(){
  d.scheduled=true;for(const id of d.teams.flatMap(t=>t.ids))if(d.reserve)delete d.reserve[id];d.bows=Object.fromEntries(d.pool.map(id=>[id,db.people[id].bow]));d.matches=[];
  R.rounds(d.k,d.format).forEach((row,i)=>row.forEach(pair=>d.matches.push(match(pair,i+1))));
 }
 function score(m){let z=R.result(m,d);return z.p.join(':')+(z.done&&z.tie?' n. St.':z.tie?' · Stechen':'')}
 function roundIds(r){return d.matches.filter(m=>m.r===r).flatMap(m=>m.ids)}
 function repeatDay(){
  const old=d;
  d={...copy(old),id:uid(),matches:[],revisions:[],decisions:{},closed:false,scheduled:false,date:today(),day:Math.min(4,old.day+1)};
  d.pool=d.pool.filter(id=>!db.people[id]?.removed);clean();
  db.days.unshift(d);season=false;mi=0;show('setup')
 }
 function plan(a){
  const done=d.matches.filter(m=>R.result(m,d).done).length,last=Math.max(0,...d.matches.map(m=>m.r));
  a.append(box(h(d.title),sub([fmt(d.date),d.place,d.league,d.season].filter(Boolean).join(' · ')),group(E('strong',{},done+' / '+d.matches.length+' beendet'),link('Wertung ›',()=>show('setup'))),!d.matches.some(x=>x.line)?link('Teams & Auslosung ›',()=>{if(d.format==='free'&&d.matches.length&&!confirm('Freien Spielplan zurücksetzen?'))return;d.matches=[];d.scheduled=false;show('teams')}):null));
  for(let r=1;r<=last;r++){
   const panel=box(h('Runde '+r));d.matches.forEach((m,i)=>{
    if(m.r!==r)return;
    const z=R.result(m,d);
    panel.append(b(group(div('',E('strong',{},m.ids.map(team).join(' – ')),sub(z.done?z.winner===null?'Unentschieden':team(m.ids[z.winner])+' gewinnt':m.line?'Live · '+(z.tie?'Stechen':'Passe '+(z.sets.length+1)):'Aufstellung wählen')),E('b',{},m.line?score(m):'›')),()=>{mi=i;if(m.line)openCurrent();else lineup()},'l-row'+(z.done?' over':m.line?' running':'')))
   });
   const idle=d.teams.map((t,i)=>i).filter(i=>!roundIds(r).includes(i));
   if(idle.length&&d.format!=='ko')panel.append(sub('Pause · '+idle.map(team).join(', ')));
   if(d.format==='ko'&&r===1&&d.k>roundIds(1).length)panel.append(sub('Freilos · '+d.teams.map((_,i)=>i).filter(i=>!roundIds(1).includes(i)).map(team).join(', ')));
   a.append(panel)
  }
  if(d.format==='free'&&!d.closed){
   let x={r:last||1,i:0,j:1},opts=d.teams.map((t,i)=>[i,t.name]);
   a.append(box(h('Begegnung hinzufügen'),field('Runde',x,'r','number'),group(pick('Team A',0,opts,v=>x.i=+v),pick('Team B',1,opts,v=>x.j=+v)),main('Hinzufügen',()=>{
    if(x.i===x.j||!Number.isInteger(x.r)||x.r<1||x.r>last+1||[x.i,x.j].some(i=>roundIds(x.r).includes(i)))return alert('Zwei freie Teams und eine gültige Runde wählen.');
    d.matches.push(match([x.i,x.j],x.r));refresh()
   })))
  }
  if(done===d.matches.length&&done){
   let winners=d.matches.filter(m=>m.r===last).map(m=>m.ids[R.result(m,d).winner]);
   if(d.format==='ko'&&last===1)winners.push(...d.teams.map((_,i)=>i).filter(i=>!roundIds(1).includes(i)));
   if(d.format==='ko'&&winners.length>1)a.append(main('Nächste K.-o.-Runde',()=>{
    R.knockout(winners).pairs.forEach(ids=>d.matches.push(match(ids,last+1)));refresh()
   }));
   else a.append(main(d.closed?'Ergebnisformular':'Tag abschließen & auswerten',()=>{d.closed=true;show('export')}))
  }
  
  if(d.matches.some(m=>m.line))a.append(b(d.training?'Neues Training mit diesem Kader':'Nächsten Tag mit Kader anlegen',repeatDay));
  if(d.revisions?.length)a.append(sub(d.revisions.length+' frühere K.-o.-Stände in der Liga-Sicherung.'))
 }
 function lineup(){
  const m=d.matches[mi];if(m.draft){show('line');return}m.draft=m.ids.map((i,j)=>{
   const prev=d.matches.filter(x=>x.r<m.r&&x.line&&x.ids.includes(i)).sort((x,y)=>y.r-x.r)[0];
   return [...(m.line?.[j]||prev?.line[prev.ids.indexOf(i)]||d.teams[i].ids)]
  });show('line')
 }
 function orderRow(m,j,k,field,draft=false){
  const side=(draft?m.draft:m.line)[j];
  const buttons=[-1,1].map(step=>{
   const to=k+step;
   const control=b(step<0?'↑':'↓',()=>{
    if(!R.moveSlot(m,j,k,to,draft))return;
    if(!draft)record(m,{order:[j,k,to]});
    if(!draft&&cursor?.[0]===j){
     const width=index>=5?1:2,slot=Math.floor(cursor[1]/width);
     if(slot===k||slot===to)cursor[1]+=(slot===k?step:-step)*width;
    }
    const y=$('#app').scrollTop;
    refresh();
    if(!draft)$('#app .l-order').open=true;
    $('#app').scrollTop=y
   },'s');
   control.disabled=to<0||to>=side.length;
   control.setAttribute('aria-label',name(side[k])+(step<0?' nach oben':' nach unten'));
   return control
  });
  return div('l-order-row',field,...buttons)
 }
 function orderPanel(m){
  return E('details',{class:'box l-order'},E('summary',{},'Reihenfolge ändern'),
   sub('Gilt für dieses Match. Alle Pfeile bleiben beim jeweiligen Schützen.'),
   ...m.line.map((side,j)=>div('l-order-team',h(team(m.ids[j])),...side.map((id,k)=>orderRow(m,j,k,E('span',{},(k+1)+'. '+name(id)))))))
 }
 function line(a){
  const m=d.matches[mi],busy=d.matches.filter(x=>x!==m&&x.r===m.r&&x.line).flatMap(x=>x.line.flat());
  a.append(sub('Runde '+m.r+' · Wechsel nur zwischen Matches'));
  if(!d.training)a.append(sub('Einträge im Meldezettel und Startberechtigung vor Ort prüfen.'));
  if(m.graph==null)m.graph=!!db.graph;
  a.append(box(h('Trefferaufnahme'),mode(m),sub('Pro Person eine Reihe. Pfeil 1 links, Pfeil 2 rechts. Spot in der Grafik je Pfeil änderbar.')),options());
  m.draft.forEach((side,j)=>{
   let panel=box(h(team(m.ids[j])));
   side.forEach((id,k)=>panel.append(orderRow(m,j,k,pick('Platz '+(k+1),id,d.pool.filter(i=>i===id||(!busy.includes(i)&&(d.training||d.teams[m.ids[j]].ids.includes(i)||d.reserve?.[i]===m.ids[j]))).map(i=>[i,name(i)]),v=>{
    let pos=side.indexOf(v);if(pos!==-1)side[pos]=id;side[k]=v;refresh()
   }),true)));
   a.append(panel)
  });
  const start=(walk=null)=>{
   const ids=m.draft.flat();if(new Set(ids).size!==2*d.size||ids.some(i=>busy.includes(i)))return alert('Eine Person ist in dieser Runde doppelt besetzt. Bitte Aufstellung prüfen.');
   m.line=m.draft;delete m.draft;m.past=[];m.future=[];delete m.run;m.walk=walk;m.ends=[];m.extra=[];openCurrent()
  };
  a.append(main('Match starten',()=>start()),E('details',{class:'box'},E('summary',{},'Nichtantritt erfassen'),...m.ids.map((id,j)=>b(team(id)+' gewinnt 6:0',()=>{if(confirm('Ohne geschossene Pfeile werten?'))start(j)}))))
 }
 function side(quick=false){return {quick,total:null,a:[]}}
 function current(){return d.matches[mi]}
 function openCurrent(){
  const m=current(),z=R.result(m,d);cursor=null;
  if(z.done){show('final');return}
  index=z.tie?5+z.extra.length:z.sets.length;
  if(z.tie&&z.extra.length&&m.extra[z.extra.length-1][2]!==2)index--;
  edit(index)
 }
 function focusEmpty(e,n,first=0){
  for(const j of [first,1-first])if(!e[j].quick)for(let k=0;k<n;k++)if(e[j].a[k]==null)return [j,k];
  return null
 }
 function edit(k){
  index=k;const m=current(),tie=k>=5,arr=tie?m.extra:m.ends,i=tie?k-5:k;
  if(!arr[i])arr[i]=m.ids.map((id,j)=>side(!tie&&(arr[i-1]?.[j].quick??(d.quick&&id!==0))));
  cursor=focusEmpty(arr[i],d.size*(tie?1:2));m.tab=cursor?.[0]??0;show('live')
 }
 function update(fn,paint=true,remember=true){
  const m=current(),later=d.matches.filter(x=>x.r>m.r);
  if(d.format==='ko'&&later.length){
   if(!confirm('Diese Änderung setzt spätere K.-o.-Runden zurück. Der bisherige Spielplan bleibt in der JSON-Sicherung erhalten.'))return false;
   if(!d.revisions)d.revisions=[];d.revisions.push(copy(d.matches));d.matches=d.matches.filter(x=>x.r<=m.r)
  }
  if(remember&&screen==='live')record(m,snapshot(m,index));
  d.closed=false;fn();
  if(paint)refresh();else save();return true
 }
 function strip(m,z){
  return div('l-strip',...Array.from({length:5},(_,k)=>{
   let r=z.sets[k],disabled=!r&&k!==z.sets.length||!r&&z.done;
   let t=b([E('b',{},r?r.r.join(' · '):'P'+(k+1)),sub(r?['Verloren','Remis','Sieg'][r.a]:disabled?'–':'Offen')],()=>edit(k),'l-chip '+(r?'res'+r.a:'')+(screen==='live'&&index===k?' chosen':''));t.disabled=disabled;return t
  }))
 }
 function banner(m,z){
  return div('l-board',E('b',{},team(m.ids[0])),E('strong',{},z.p.join(' : ')),E('b',{},team(m.ids[1])))
 }
 const copy=x=>JSON.parse(JSON.stringify(x));
 function record(m,item){
  if(!m.past)m.past=[];
  m.past.push(item);if(m.past.length>50)m.past.shift();m.future=[]
 }
 const entryAt=(m,i)=>i>=5?m.extra[i-5]:m.ends[i];
 function snapshot(m,i){return {i,tab:m.tab,data:copy(entryAt(m,i)),cursor:index===i?cursor?.slice():null}}
 function historyBar(m){
  const actions=['past','future'].map((key,i)=>{
   const target=i?'past':'future';
   const btn=link(i?'↷ Wiederholen':'↶ Rückgängig',()=>{
    let item=m[key]?.[m[key].length-1];if(!item)return;
    const transfer=rev=>{m[key].pop();if(!m[target])m[target]=[];m[target].push(rev)};
    if(item.order){
     let [j,k,to]=item.order;R.moveSlot(m,j,k,to);transfer(item);
     if(screen==='live')cursor=focusEmpty(entryAt(m,index),d.size*(index>=5?1:2));refresh();return
    }
    if(!update(()=>{
     transfer(snapshot(m,item.i));index=item.i;
     (index>=5?m.extra:m.ends)[index>=5?index-5:index]=item.data;
     m.tab=item.tab??0;cursor=item.cursor||focusEmpty(item.data,d.size*(index>=5?1:2))
    },false,false))return;
    show('live',false)
   });
   btn.disabled=!m[key]?.length;return btn
  });
  return div('lg lp-tools',...actions)
 }
 function mode(m){
  return div('lp-modes',...['Ringzahlen','Grafische Treffer'].map((label,i)=>b(label,()=>{
   if(screen==='live'&&!!m.graph!==!!i){
    if(i&&cursor)m.tab=cursor[0];
    if(!i){
     const e=entryAt(m,index),j=m.tab??0;
     if(!cursor||cursor[0]!==j||e[j].quick)cursor=focusEmpty(e,d.size*(index>=5?1:2),j)
    }
   }
   m.graph=db.graph=!!i;refresh()
  },'s'+(!!m.graph===!!i?' on':''))))
 }
 function options(){
  if(!db.times)db.times={prep:10,normal:120,extra:60,warn:30,sound:false};
  const t=db.times;
  const seconds=(label,key,min)=>E('label',{},label,E('input',{type:'number',inputmode:'numeric',min,max:9999,value:t[key],onchange:ev=>{
   const f=ev.target;if(f.value!==''&&Number.isInteger(+f.value)&&+f.value>=min&&+f.value<=9999){t[key]=+f.value;save()}f.value=t[key]
  }}));
  return E('details',{class:'box lp-options'},E('summary',{},'Schießuhr einstellen'),sub('Alle Zeiten in Sekunden. Änderungen gelten ab dem nächsten Start.'),
   group(seconds('Vorlauf','prep',0),seconds('Schießzeit','normal',1)),group(seconds('Stechen','extra',1),seconds('Warnung ab','warn',0)),check('Tonsignale',t.sound,v=>{t.sound=v;save();if(v)beep(1)}))
 }
 function timer(m){
  if(!db.times)options();
  const label=E('strong',{}),go=b('',toggle,'s'),reset=link('↺',()=>{
   if(m.run?.end&&!confirm('Laufende Uhr zurücksetzen?'))return;
   delete m.run;save();paint()
  });
  reset.setAttribute('aria-label','Schießuhr zurücksetzen');
  const panel=div('lp-clock',label,go,reset);
  const duration=()=>index>=5?db.times.extra:db.times.normal;
  function toggle(){
   const now=Date.now(),r=m.run;
   if(!r||r.done){
    m.run={end:now+1000*(db.times.prep+duration()),seconds:duration(),warn:db.times.warn,pre:!!db.times.prep,sound:db.times.sound};
    if(m.run.sound)beep(m.run.pre?2:1)
   }else if(r.end){r.left=Math.max(0,r.end-now);delete r.end}
   else r.end=now+r.left;
   save();paint()
  }
  function paint(){
   const r=m.run;
   let left=r?Math.max(0,Math.ceil((r.end?r.end-Date.now():r.left)/1000)):db.times.prep||duration();
   if(r&&!r.done){
    if(!left){r.done=true;r.left=0;delete r.end;if(r.sound)beep(3);vib();save()}
    else if(r.pre&&left<=r.seconds){r.pre=false;if(r.sound)beep(1);save()}
   }
   const pre=r?r.pre&&!r.done:db.times.prep>0;
   let text=(r?.done?'Ende':pre?'Vorlauf':'Schießen')+' · '+(pre&&r?left-r.seconds:left)+' s';
   if(label.textContent!==text)label.textContent=text;
   label.style.color=r?.done?'#ff998e':pre?'#8ddaff':left<=(r?.warn??db.times.warn)?'#ffd267':'#74efc3';
   const title=r?.end?'Pause':!r||r.done?'Start':'Fortsetzen';
   if(go.textContent!==title)go.textContent=title
  }
  paint();clock=setInterval(()=>{if(!panel.isConnected)clearInterval(clock);else paint()},100);return panel
 }
 const spotKey=(k,per)=>((k%per)?'R':'L')+(1+Math.floor(k/per));
 const spotList=()=>Array.from({length:2*d.size},(_,k)=>spotKey(k,2));
 function target(points=[]){
  const c=E('canvas',{width:600,height:600}),ctx=c.getContext('2d');ctx.scale(2,2);
  drawSpot(ctx,150,150,135);
  for(const p of points)if(Number.isFinite(p?.x)){
   ctx.beginPath();ctx.arc(150+p.x*135,150+p.y*135,5,0,Math.PI*2);ctx.fillStyle='#061425dd';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1.6;ctx.stroke()
  }
  return c
 }
 function assign(m,j,s,k,per,v,mark){
  if(!s.marks)s.marks=[];
  const id=m.line[j][Math.floor(k/per)];
  s.marks[k]=v==null?null:{id,spot:s.marks[k]?.spot||spotKey(k,per),...mark};
  s.a[k]=v
 }
 function spotEditor(m,e,j,k,per){
  const s=e[j],id=m.line[j][Math.floor(k/per)],old=s.marks?.[k];
  let spot=old?.spot||spotKey(k,per),point=Number.isFinite(old?.x)?{x:old.x,y:old.y}:null,v=s.a[k];
  const canvas=div('lp-target'),apply=main('Übernehmen',()=>commit(v)),title=E('strong',{}),modal=div('l-root lp-modal');
  function close(){modal.remove()}
  function commit(value){
   if(!update(()=>{
    assign(m,j,s,k,per,value,{spot,...point});
    if(per===1)e[2]=null;
    cursor=focusEmpty(e,per*d.size,j);if(value!=null&&R.value(s,per*d.size)!=null&&R.value(e[1-j],per*d.size)==null)m.tab=1-j
   }))return;
   close()
  }
  function draw(){
   const c=target(point?[point]:[]);
   c.onclick=ev=>{
    const rect=c.getBoundingClientRect(),x=(ev.clientX-rect.left-rect.width/2)/(.45*rect.width),y=(ev.clientY-rect.top-rect.height/2)/(.45*rect.height);
    point={x,y};v=AppCore.score(x/2,y/2,{lay:'triple',face:40,place:'Halle',bow:d.bows?.[id]||db.people[id].bow,shaftMm:4.4}).v;
    draw()
   };
   canvas.replaceChildren(c);apply.disabled=v==null;title.textContent='Pfeil '+(k%per+1)+' · '+(v==null?'offen':v||'M')
  }
  modal.append(box(group(h(name(id)),link('Schließen',close)),group(title,pick('Spot',spot,spotList().map(x=>[x,(x[0]==='L'?'Links ':'Rechts ')+x.slice(1)]),x=>spot=x)),canvas,sub('Treffer antippen und bei Bedarf neu setzen. 40 cm · Schaft 4,4 mm'),group(b('Löschen',()=>commit(null)),b('M',()=>{point=null;commit(0)}),apply)));
  draw();document.body.append(modal)
 }
 function graphic(m,e,j,per){
  const s=e[j],panel=div('lp-spots');
  m.line[j].forEach((id,i)=>{
   const arrows=Array.from({length:per},(_,q)=>{
    const k=i*per+q,p=s.marks?.[k],v=s.a[k];
    const btn=b([target([p]),E('span',{},(p?.spot||spotKey(k,per))+' · '+(v==null?'–':v||'M'))],()=>spotEditor(m,e,j,k,per),'lp-hit'+(cursor?.[0]===j&&cursor[1]===k?' active':''));
    btn.setAttribute('aria-label',name(id)+' Pfeil '+(q+1));return btn
   });
   const vals=Array.from({length:per},(_,q)=>s.a[i*per+q]);
   panel.append(div('lp-pair',arrows[0],div('',E('strong',{},name(id)),sub(vals.map(v=>v==null?'–':v||'M').join(' + ')),E('b',{},vals.every(v=>v!=null)?R.total(vals):'–')),arrows[1]))
  });return panel
 }
 // Keep the same buttons mounted while scoring, including consecutive taps.
 let keypad=null,writeScore=null;
 function activePad(){return writeScore?keypad:null}
 function bindPad(prompt,put){
  writeScore=put;
  if(!keypad){
   keypad=div('liga-pad',div('l-prompt'));
   KEYS.filter(k=>k!=='X').forEach(v=>{
    const btn=b(v,()=>writeScore?.(v==='M'?0:v),'');
    btn.style.background=KC[v];btn.style.color=[3,4,7,8].includes(v)?'white':'#101b25';keypad.append(btn)
   });
   const del=b('⌫',()=>writeScore?.(null));del.setAttribute('aria-label','Pfeil löschen');keypad.append(del)
  }
  keypad.firstElementChild.textContent=prompt
 }
 function live(a){
  let m=current(),z=R.result(m,d),tie=index>=5,e=tie?m.extra[index-5]:m.ends[index],per=tie?1:2,n=d.size*per;
  const val=j=>R.value(e[j],n),ready=()=>val(0)!=null&&val(1)!=null;
  const next=main('Weiter',()=>{if(!ready())return;delete m.run;openCurrent()});
  function status(){
   next.disabled=!ready();next.textContent=!ready()?'Eingabe unvollständig':R.result(m,d).done?'Ergebnis ansehen':'Weiter';
   if(tie&&ready()&&val(0)===val(1)&&e[2]==null){next.textContent='Zentrum entscheiden';next.disabled=true}
   let p=R.result(m,d);board.querySelector('strong').textContent=p.p.join(' : ');chips.replaceChildren(...strip(m,p).children)
  }
  const board=banner(m,z),chips=strip(m,z);
  a.append(group(link('‹ Matches',()=>show('plan')),E('strong',{},tie?'Stechen '+(index-4):'Passe '+(index+1)),timer(m)),board,chips,mode(m),historyBar(m));
  if(m.graph){
   if(m.tab==null)m.tab=0;
   a.append(div('lp-modes lp-teams',...m.ids.map((id,j)=>b(team(id)+' · '+(val(j)??(e[j].quick?'–':R.total(e[j].a.filter(v=>v!=null))+'…')),()=>{m.tab=j;refresh()},'s'+(m.tab===j?' on':'')))))
  }
  const grid=div('l-sides');a.append(grid);
  for(let j=0;j<2;j++){
   if(m.graph&&j!==m.tab)continue;
   let s=e[j],panel=div('l-side'+(j?' lp-away':''));grid.append(panel);
   panel.append(tie?sub('1 Pfeil je Person'):link(s.quick?'Teamsumme ▾':'Einzelpfeile ▾',()=>{
    if(!s.quick&&s.a.some(v=>v!=null)&&!confirm('Zur Summe wechseln? Bisherige Pfeile bleiben als Entwurf, zählen aber nicht einzeln.'))return;
    update(()=>{if(!s.quick)s.total=val(j);s.quick=!s.quick;cursor=focusEmpty(e,n,j)})
   }));
   if(s.quick){
    let edited=false;
    const input=E('input',{class:'l-sum',onblur:()=>edited=false,'aria-label':'Ringe '+team(m.ids[j]),inputmode:'numeric',placeholder:'–',value:s.total??'',oninput:ev=>{
     let v=ev.target.value;if(!/^\d*$/.test(v)||+v>n*10){ev.target.value=s.total??'';return}
     if(!update(()=>s.total=v===''?null:+v,false,!edited))ev.target.value=s.total??'';
     else{edited=true;a.querySelector('.lp-tools').replaceWith(historyBar(m))}
     status()
    }});
    panel.append(input,sub('von '+n*10+' Ringen'),...m.line[j].map(id=>sub(name(id))))
   }else{
    if(m.graph)panel.append(graphic(m,e,j,per));else m.line[j].forEach((id,i)=>{
     let row=div('l-arrows');let sum=0,all=true;
     for(let q=0;q<per;q++){
      let k=i*per+q,v=s.a[k],active=cursor&&cursor[0]===j&&cursor[1]===k;
      let btn=b(v==null?'–':v||'M',()=>{cursor=[j,k];refresh()},'l-ball'+(active?' selected':''));
      btn.setAttribute('aria-label',name(id)+' Pfeil '+(q+1)+' · '+(v??'offen'));
      if(v!=null){btn.style.background=KC[v||'M'];btn.style.color=[3,4,7,8].includes(v)?'white':'#101b25';sum+=v}else all=false;
      row.append(btn)
     }
     row.append(E('strong',{},all?sum:'–'));panel.append(div('l-person',E('span',{title:name(id)},name(id)),row))
    });
    panel.append(div('l-total',(val(j)??R.total(s.a.filter(v=>v!=null)))+' / '+n*10))
   }
  }
  if(tie&&ready()&&val(0)===val(1)){
   a.append(box(h('Ringgleichheit · nächster Zentrumspfeil'),...m.ids.map((i,j)=>b(team(i)+(e[2]===j?' ✓':''),()=>{update(()=>e[2]=j)})),b('Weiteres Stechen',()=>update(()=>e[2]=2))))
  }
  a.append(next,orderPanel(m),options());
  const parallel=d.matches.map((x,i)=>[i,x]).filter(([i,x])=>x!==m&&x.r===m.r&&!R.result(x,d).done);
  if(parallel.length)a.append(pick('Parallel wechseln','',[['','Andere Begegnung wählen'],...parallel.map(([i,x])=>[i,x.ids.map(team).join(' – ')+' · '+score(x)])],v=>{if(v!==''){mi=+v;if(current().line)openCurrent();else lineup()}}));
  if(!m.ends.some(e=>e.some(s=>s.total!=null||s.a.some(v=>v!=null))))a.append(link('Aufstellung ändern',lineup));
  if(!tie&&z.tie)a.append(link('Zum Stechen',openCurrent));
  if(cursor&&!m.graph){
   const [j,k]=cursor;
   const put=v=>{
    if(v!=null&&Number.isFinite(e[j].marks?.[k]?.x)){
     if(v===e[j].a[k]){cursor=focusEmpty(e,n,j);refresh();return}
     if(!confirm('Ringzahl ändern und den grafischen Trefferpunkt entfernen? Der Spot bleibt erhalten.'))return
    }
    update(()=>{
    if(v==null&&e[j].a[k]==null){
     let prev=[];for(let u=0;u<=j;u++)if(!e[u].quick)for(let l=0;l<(u===j?k:n);l++)if(e[u].a[l]!=null)prev=[u,l];
     if(prev.length){assign(m,prev[0],e[prev[0]],prev[1],per,null);cursor=prev}
    }else{assign(m,j,e[j],k,per,v);cursor=v==null?[j,k]:focusEmpty(e,n,j)}
    if(tie)e[2]=null;vib()
   })};
   bindPad(name(m.line[j][Math.floor(k/per)])+' · Pfeil '+(k%per+1),put)
  }
  status()
 }
 function final(a){
  const m=current(),z=R.result(m,d);
  a.append(banner(m,z),div('l-winner',z.winner==null?'Unentschieden':team(m.ids[z.winner])+' gewinnt'),strip(m,z));
  if(m.walk!=null)a.append(sub('Nichtantritt · 6:0'),b('Wertung zurücknehmen',()=>{if(update(()=>m.walk=null,false))openCurrent()}));
  else{
   a.append(box(h('Passen korrigieren'),...z.sets.map((s,k)=>b('P'+(k+1)+'   ·   '+s.r.join(' : ')+' Ringe   /   '+s.p.join(':')+'   ›',()=>edit(k),'l-row')),...z.extra.map((s,k)=>b('Stechen '+(k+1)+'   ·   '+s.join(' : ')+'   ›',()=>edit(5+k),'l-row'))));
   if(m.ends.length>z.sets.length||m.extra.length>z.extra.length)a.append(sub('Spätere Eingaben sind gespeichert, zählen aber nach der Korrektur nicht.'))
  }
  a.append(historyBar(m),orderPanel(m),main('Zum Spielplan',()=>show('plan')),b('Match exportieren',()=>show('matchExport')))
 }
 function tableData(){
  const days=season&&!d.training&&d.league.trim()?db.days.filter(x=>!x.training&&x.season===d.season&&x.league===d.league&&x.day<=d.day):[d];
  return R.table(d,days)
 }
 function matrix(rows){
  return div('l-scroll',E('table',{},...rows.map((row,i)=>E('tr',{},...row.map(x=>E(i?'td':'th',{},String(x??'–')))))))
 }
 const standings=rows=>[['#','Team','M','S','U','N','Sätze','±','Ringe','Pkt.'],...rows.map(r=>[r.rank,r.name,r.m,r.w,r.u,r.l,r.sp+':'+r.against,r.diff,r.rings,r.points])];
 function table(a){
  const rows=tableData();let win=champion(rows);
  if(!d.training&&d.league.trim())a.append(check('Saison bis Tag '+d.day+' · Zuordnung nach Teamnamen',season,v=>{season=v;refresh()}));
  a.append(box(h(win||'Zwischenstand'),matrix(standings(rows)),sub('Nur abgeschlossene Matches · Sätze = Satzpunkte · ± = Differenz')));
  if(rows.some((x,i)=>i&&rows[i-1].rank===x.rank)){
   a.append(sub('Bei gleicher Wertung bleibt der Platz vorerst geteilt.'));
   if(d.day===4&&d.matches.length&&d.matches.every(m=>R.result(m,d).done)){
    for(let rank of new Set(rows.map(r=>r.rank))){
     const tied=rows.filter(r=>r.rank===rank);if(tied.length<2)continue;
     const order=tied.map(r=>r.i);
     a.append(box(h('Tabellenstechen · ab Platz '+rank),sub('Reihenfolge der Wettkampfleitung eintragen, bester Platz zuerst.'),
      ...tied.map((r,j)=>pick('Platz '+(rank+j),r.i,tied.map(t=>[t.i,t.name]),v=>order[j]=+v)),
      b('Entscheidung übernehmen',()=>{
       if(new Set(order).size!==order.length)return alert('Jede Mannschaft genau einmal eintragen.');
       if(!d.decisions)d.decisions={};const k=rows[0].tieKey;if(!d.decisions[k])d.decisions[k]={};
       order.forEach((v,j)=>d.decisions[k][v]=order.length-j);refresh()
      })))
    }
   }
  }
  if(rows.some(r=>r.decision))a.append(link('Entscheidung des Tabellenstechens zurücksetzen',()=>{delete d.decisions[rows[0].tieKey];refresh()}));
  rows.forEach(r=>a.append(box(h(r.name),group(sub(r.n+' Passen'),sub('Ø '+avg(r.n?r.rings/r.n:null)+' / Passe'),sub('Ø '+avg(r.n?r.rings/(2*d.size*r.n):null)+' / Pfeil')),sub('Beste / schwächste Passe   '+(r.best??'–')+' / '+(r.worst??'–')),link('Team exportieren',()=>{teamFilter=r.i;show('teamExport')}))));
 }
 function champion(rows){
  if(!d.matches.length||!d.matches.every(m=>R.result(m,d).done))return '';
  if(d.format==='ko'){
   const m=d.matches[d.matches.length-1];return d.matches.length===d.k-1?'K.-o.-Sieger · '+team(m.ids[R.result(m,d).winner]):''
  }
  return rows[1]?.rank===1?'Gleichstand an der Spitze':'Platz 1 · '+rows[0].name
 }
 function stats(a){
  const list=R.stats(d);
  a.append(box(h('Einzelwertung'),sub('Ø pro Pfeil · '+(d.minimum?'mind. '+d.minimum+' Pfeile':'mind. ein vollständiges Einzelmatch')+'. Nur vollständig gewertete Passen mit Einzelpfeilen.')));
  list.forEach(p=>a.append(b(group(div('',E('strong',{},p.rank+'   '+name(p.id)),sub(p.teams.map(team).join(', ')||'Kein Einsatz')),div('',E('strong',{},'Ø '+avg(p.avg)),sub(p.count+' Pfeile'))),()=>{who=p.id;show('person')},'l-row')))
 }
 function person(a){
  const p=R.stats(d).find(x=>x.id===who);
  a.append(box(h(name(who)),sub(p.teams.map(team).join(' · ')||'Kein Einsatz'),E('h2',{},p.count?p.rings+' / '+p.count*10+' Ringe · '+avg(10*p.avg)+' %':'Keine Einzelwerte'),group(sub(p.games.size+' Einsätze'),sub(p.ends.length+' Einzelpassen'),sub(p.count+' Pfeile')),group(sub('Ø '+avg(p.avg)+' je Pfeil'),sub('Ø '+avg(p.count?p.avg*2:null)+' je Passe')),sub('Beste / schwächste Passe   '+(p.best??'–')+' / '+(p.worst??'–')),sub(p.unknown+' weitere Passen nur als Teamsumme'),matrix([['Ring',10,9,8,7,6,5,4,3,2,1,'M'],['Treffer',...p.hits.slice().reverse()]])));
  const visuals=box(h('Trefferbild nach Spot'),sub('L = links · R = rechts · von oben nach unten. Schnitt aller zugeordneten Einzelpfeile. Punkte nur aus der Grafik.'));
  const spots=div('lp-report');
  for(const key of spotList()){
   const t=p.spots[key];
   spots.append(div('',E('strong',{},key+' · Ø '+avg(t?.avg)),target(t?.points),sub((t?.n||0)+' Pfeile · '+(t?.points.length||0)+' Punkte')))
  }
  visuals.append(spots);
  const trend=box(h('Leistungsentwicklung'),sub('Ø je Pfeil pro gewerteter Passe · Skala 0 bis 10'));
  if(!p.ends.length)trend.append(sub('Noch keine vollständige Einzelpasse.'));
  for(const e of p.ends)trend.append(div('lp-trend',sub('M'+(e.mi+1)+' · P'+(e.k+1)),div('',E('i',{style:'width:'+5*e.sum+'%'})),E('strong',{},avg(e.sum/2))));
  a.append(visuals,trend);
  for(let i of p.games){
   let m=d.matches[i],ends=p.ends.filter(e=>e.mi===i);
   a.append(box(h(m.ids.map(team).join(' – ')+' · '+score(m)),sub('Runde '+m.r+' · Ø '+avg(ends.length?R.total(ends.map(e=>e.sum))/(2*ends.length):null)),matrix([['Passe','Pfeil 1','Pfeil 2','Ringe'],...ends.map(e=>[e.k+1,...e.arrows.map((v,q)=>(v||'M')+' '+(e.marks[q]?.spot||'')),e.sum])])))
  }
  a.append(group(b('Tage vergleichen',()=>{profileBack='person';show('profile')}),b('PDF & Daten',()=>show('personExport'))))
 }
 function output(a){
  const scope={matchExport:{mi},personExport:{who},teamExport:{team:teamFilter}}[screen]||{};
  const sections={overview:true,matches:!scope.who,ranking:true,sheets:true};
  if(scope.mi!=null||scope.who||scope.team!=null)sections.overview=false;
  const panel=box(h(scope.who?name(who):scope.team!=null?team(scope.team):scope.mi!=null?current().ids.map(team).join(' – '):'Ergebnisformular'),sub('Tagesauswertung · Abschnitt auswählen'),...Object.entries({overview:'Übersicht & Tabelle',matches:'Begegnungen und Sätze',ranking:'Einzelwertung',sheets:'Schusszettel und Pfeildaten'}).filter(([k])=>sections[k]).map(([k,t])=>check(t,true,v=>sections[k]=v)));
  let revision=0;
  const target=div('l-files');panel.addEventListener('change',()=>{revision++;target.replaceChildren()});
  async function create(type){
   try{
    if(!Object.values(sections).some(Boolean))return alert('Mindestens einen Abschnitt auswählen.');
    const job=++revision;target.replaceChildren(sub('Dokument wird erstellt …'));
    const f=await LeagueExport.build({d,scope,sections,name,team,avg,standings,champion,score},type);
    if(job!==revision)return;target.replaceChildren(h(f.name),main('Auf Gerät speichern',()=>download(f,f.name,f.type)));
    if(navigator.canShare?.({files:[f]}))target.append(b('Teilen …',async()=>{try{await navigator.share({files:[f]})}catch(e){if(e.name!=='AbortError')alert(e.message)}}));
    if(type==='pdf')target.append(b('Öffnen / Drucken',()=>{let url=URL.createObjectURL(f);const win=window.open(url,'_blank');if(!win)download(f,f.name,f.type);else setTimeout(()=>{try{win.print()}catch{}},900);setTimeout(()=>URL.revokeObjectURL(url),120000)}));
    target.scrollIntoView({block:'nearest'})
   }catch(e){target.replaceChildren(sub('Export fehlgeschlagen · '+e.message))}
  }
  panel.append(group(...['PDF','XLSX','CSV'].map(t=>b(t,()=>create(t.toLowerCase())))),target);a.append(panel,sub('Verfügbare Teilen-Ziele hängen vom Gerät ab. PDF zum Drucken ggf. in der Dateivorschau öffnen.'));
  if(d.closed&&screen==='export')create('pdf')
 }
 function view(a){
  writeScore=null;clearInterval(clock);$('#hd').textContent='Liga';
  const root=div('l-root');a.append(root);
  if(screen!=='menu'){
   let back=screen==='profile'?profileBack:screen==='person'?'stats':screen==='line'||screen==='final'||screen==='live'?'plan':screen==='matchExport'?'final':screen==='personExport'?'person':screen==='teamExport'?'table':screen==='teams'?'pool':screen==='pool'?'setup':screen==='setup'&&d?.scheduled?'plan':'menu';
   if(screen!=='live')root.append(group(link('‹ '+({menu:'Liga',people:'Schützenliste',pool:'Anwesenheit',setup:'Tag',plan:'Matches',stats:'Rangliste',final:'Ergebnis',person:'Einzelwertung',table:'Tabelle'}[back]),()=>show(back)),link('Sichern',backup)));
   if(['table','plan','stats','export'].includes(screen))root.append(div('l-tabs',...['plan','table','stats','export'].map((s,i)=>b(['Matches','Tabelle','Schützen','Export'][i],()=>show(s),'s'+(screen===s?' on':'')))));
  }
  root.classList.toggle('l-live',screen==='live');
  ({menu,setup,pool:people,people,profile,teams,plan,line,live,final,table,stats,person,export:output,matchExport:output,teamExport:output,personExport:output})[screen](root)
 }
 return {view,entry,resume,activePad}
})();
