'use strict';
let material = {equipment:[], sights:[]};
try { Object.assign(material, JSON.parse(localStorage.getItem('schuss-material')||'{}')); } catch {}
const storeMaterial=()=>localStorage.setItem('schuss-material',JSON.stringify(material));
const field=(name,value,change,type='text')=>el('label',{},name,el('input',{type,value:value??'',step:type==='number'?'any':null,oninput:e=>change(type==='number'?Number(e.target.value):e.target.value)}));
function choice(label,value,options,change){const s=el('select',{'aria-label':label,onchange:e=>change(e.target.value)},options.map(([v,t])=>el('option',{value:v},t)));s.value=String(value??'');return el('label',{},label,s);}
const check=(label,value,change)=>{const i=el('input',{type:'checkbox',onchange:e=>change(e.target.checked)});i.checked=!!value;return el('label',{class:'check'},i,label)};
const uid=()=>(crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2));
function extraNew(box){
  N.shaftMm=N.shaftMm||4.4;
  box.prepend(el('div',{class:'box'},el('h3',{},'Rundenvorlagen'),el('div',{class:'g'},
    el('button',{class:'s',onclick:()=>{Object.assign(N,{place:'Halle',dist:18,face:40,R:2,P:10,A:3,lay:'single'});render()}},'Halle · 60 Pfeile / 18 m'),
    el('button',{class:'s',onclick:()=>{Object.assign(N,{place:'Freiluft',bow:'Recurve',dist:70,face:122,R:2,P:6,A:6,lay:'single'});render()}},'Recurve · 72 Pfeile / 70 m')),
    el('small',{},'Vorlagen für Zielscheibenrunden. Ausschreibung, Altersklasse und Sonderfälle entscheidet der Veranstalter.')));
  const b=el('div',{class:'box'},el('h3',{},'Pfeile & Material'),
    check('Pfeile einzeln verfolgen',N.tracking,v=>{N.tracking=v;render()}),
    field('Pfeilnummern (durch Komma trennen)',N.arrowLabels||'1,2,3,4,5,6',v=>N.arrowLabels=v),
    field('Schaftdurchmesser (mm)',N.shaftMm,v=>N.shaftMm=Math.max(1,Math.min(12,v)),'number'),
    choice('Equipment',N.equipmentId||'',[['','Ohne Zuordnung'],...material.equipment.map(e=>[e.id,e.name])],v=>{N.equipmentId=v;render()}),
    field('Pfeilset (Name)',N.arrowSet||'',v=>N.arrowSet=v),
    ...(N.profileId?[]:[field('Schütze / Schützin',N.archer,v=>N.archer=v),field('Verein',N.club,v=>N.club=v),field('Wettkampfklasse',N.division,v=>N.division=v)]),
    field('Wettkampf',N.competition,v=>N.competition=v),field('Startnummer / Scheibe',N.targetNo,v=>N.targetNo=v),
    field('Trainingsnotizen',N.notes,v=>N.notes=v),field('Timer je Passe (Sekunden)',N.timerSeconds||ShotClock.seconds(),v=>N.timerSeconds=Math.max(1,Math.min(9999,Math.round(v))),'number'));

  box.insertBefore(b,box.lastElementChild);
}
function arrowIds(u){return [...new Set((u.arrowLabels||'1,2,3,4,5,6').split(',').map(s=>s.trim()).filter(Boolean))];}
function nextArrow(u){if(!u.tracking)return '';const used=(u.p[S.p]||[]).map(s=>s.arrowId);return arrowIds(u).find(n=>!used.includes(n))||'';}
function arrowEditor(u,box){if(!u.tracking)return;const b=el('details',{class:'box np'},el('summary',{},'Pfeilnummern · Passe '+(S.p+1)));b.open=true;
  (u.p[S.p]||[]).forEach((s,i)=>b.append(choice('Treffer '+(i+1)+' · '+keyOf(s),s.arrowId||'',[['','Nicht zugeordnet'],...arrowIds(u).map(n=>[n,n])],async v=>{
    if(v&&(u.p[S.p]||[]).some(t=>t!==s&&t.arrowId===v)){alert('Diese Nummer ist in der Passe bereits vergeben.');render();return;}s.arrowId=v;await save(u);render();
  })));box.prepend(b);
}
function groupPanel(u,sh){const g=AppCore.group(sh,u.face);return el('div',{class:'box'},el('h3',{},'Gruppierung'),
  el('p',{},g.diameter==null?'Mindestens zwei Trefferpositionen erforderlich.':'Gruppierungsdurchmesser: '+nf(g.diameter,2)+' cm'),
  el('small',{},'Größter Abstand zwischen zwei Treffermitten; unabhängig von der Lage zur Scheibenmitte. '+g.n+' von '+sh.length+' Pfeilen mit Position.'),
  g.n?el('p',{},'Gruppenmitte: '+nf(g.cx,2)+' cm rechts / '+nf(-g.cy,2)+' cm oben (negative Werte: links / unten).'):null,
  el('details',{},el('summary',{},'Gruppierungsdurchmesser je Passe'),(u.p||[]).map((p,i)=>{const a=AppCore.group(p,u.face);return el('p',{},'Passe '+(i+1)+': '+(a.diameter==null?'–':nf(a.diameter,2)+' cm')+' ('+a.n+' Positionen)')})));
}
function arrowDecimal(value){return value.toFixed(2).replace('.',',');}
function arrowContext(g){const u=g.u;return [g.set||('Ohne Set · '+fmt(u.date)+' · '+(u.title||'Einheit')),u.place,u.dist+' m',u.face+' cm',u.bow,{single:'Vollauflage',triple:'3er-Spot',vegas:'Vegas-Spot'}[u.lay||'single']].filter(Boolean).join(' · ');}
function arrowSpot(g){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  const positioned=g.shots.filter(s=>Number.isFinite(s.px)&&Number.isFinite(s.py));
  const spot=(g.u.lay||'single')!=='single',edge=spot ? .5 : 1;
  // Expand the view for misses; never invent a position for score-only entries.
  const extent=positioned.reduce((m,s)=>Math.max(m,Math.abs(s.px),Math.abs(s.py)),edge)+.06;
  svg.setAttribute('viewBox',[-extent,-extent,extent*2,extent*2].join(' '));
  svg.setAttribute('role','img');svg.setAttribute('aria-label','Pfeil '+g.id+': '+positioned.length+' Einschläge');
  const add=(tag,attrs,text)=>{const n=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v));if(text)n.textContent=text;svg.append(n);};
  add('title',{},'Alle erfassten Trefferpositionen von Pfeil '+g.id);
  const colors=['#ffe629','#ffe629','#e8332a','#e8332a','#3fb5cc','#3fb5cc','#111','#111','#fff','#fff'];
  for(let ring=spot?5:10;ring>=1;ring--)add('circle',{cx:0,cy:0,r:ring/10,fill:colors[ring-1],stroke:ring===7||ring===8?'#ddd':'#333','stroke-width':.004});
  add('circle',{cx:0,cy:0,r:.05,fill:'none',stroke:'#555','stroke-width':.003});
  for(const [x,y] of [[edge,0],[0,edge],[edge*.707,edge*.707],[edge*.707,-edge*.707]])add('line',{x1:-x,y1:-y,x2:x,y2:y,stroke:'#fff','stroke-width':.006,opacity:.8});
  positioned.forEach(s=>add('circle',{cx:s.px,cy:s.py,r:extent*.033,fill:'#111',stroke:'#fff','stroke-width':extent*.010,opacity:.85}));
  return svg;
}
function arrowCard(g,context=false){
  const stats=g.group;
  return el('section',{class:'arrow-card'},el('h4',{},'Pfeil-Nr. '+g.id),context?el('small',{class:'arrow-context'},arrowContext(g)):null,
    arrowSpot(g),el('div',{class:'arrow-metrics'},el('b',{},'Schnitt: '+arrowDecimal(g.average)),
    el('span',{},'Gruppengröße: '+(stats.diameter==null?'–':arrowDecimal(stats.diameter)+' cm')),
    el('small',{},g.shots.length+' Treffer · '+stats.n+' mit Position'),
    stats.n<2?el('small',{},stats.n?'Gruppe ab 2 Positionen':'Keine Trefferpositionen erfasst'):null));
}
function arrowPrintPages(u){
  const cohorts=new Map();
  for(const g of AppCore.arrowGroups([u])){if(!cohorts.has(g.cohort))cohorts.set(g.cohort,[]);cohorts.get(g.cohort).push(g);}
  const pages=[];
  for(const groups of cohorts.values())for(let i=0;i<groups.length;i+=9){
    pages.push(el('section',{class:'print-arrow-page'},el('h2',{},'Pfeilanalyse · '+(i/9+1)+' / '+Math.ceil(groups.length/9)),
      el('p',{},'Name: '+(u.archer||'________________')+' · Datum: '+fmt(u.date)),
      el('p',{},arrowContext(groups[0])),
      el('div',{class:'arrow-grid'},groups.slice(i,i+9).map(g=>arrowCard(g))),
      el('small',{class:'arrow-legend'},'Gruppengröße = größter Abstand zwischen zwei Treffermitten. Schnitt aus allen zugeordneten Ringwerten (X = 10, M = 0). Nur erfasste Positionen werden eingezeichnet.')));
  }
  return pages;
}
function arrowAnalysis(units){const groups=AppCore.arrowGroups(units);const comparisons=AppCore.arrowOffsets(units);
  return el('div',{class:'box'},el('h3',{},'Pfeile über mehrere Passen'),el('small',{},'Alle Einschläge je Pfeilnummer, getrennt nach Pfeilset, Ort, Distanz, Auflage, Spot-Variante und Bogenklasse. Ohne Set bleiben Einheiten getrennt. Auffällige Werte sind ein Hinweis zur Prüfung des Pfeils.'),
    el('div',{},comparisons.filter(c=>c.leftRight||c.upDown).map(c=>el('div',{class:'warn'},el('b',{},'Pfeil '+c.id+' wiederholt auffällig'),el('p',{},c.label),el('p',{},c.n+' Passen · '+(c.leftRight?nf(Math.abs(c.mx),1)+' cm '+(c.mx<0?'links':'rechts'):'')+(c.leftRight&&c.upDown?' / ':'')+(c.upDown?nf(Math.abs(c.my),1)+' cm '+(c.my<0?'oben':'unten'):'')+' gegenüber den anderen Pfeilen.')))),el('small',{},'Hinweise ab 3 Passen mit jeweils mindestens 2 Vergleichspfeilen: mindestens 1 cm Abweichung, 75 % gleiche Richtung und mehr als 2 Standardfehler. Keine Schadensdiagnose. Ohne Pfeilset nur Vergleich innerhalb einer Einheit.'),groups.length?el('div',{class:'arrow-grid'},groups.map(g=>arrowCard(g,true))):el('p',{},'Noch keine nummerierten Pfeile.'));
}
let trendFilter={place:'Freiluft',dist:'',bow:'',face:'',from:'',to:'',period:'month'};
function trendsView(box){box.append(Liga.entry());const f=trendFilter,b=el('div',{class:'box'},el('h3',{},'Wochen & Monate'));
  const select=(k,l,opts)=>choice(l,f[k],opts,v=>{f[k]=v;render()});
  const profiles=Profiles.selector();if(profiles)b.append(profiles);
  b.append(select('place','Saison',[['Freiluft','Freiluft'],['Halle','Halle']]),select('period','Zeitraum',[['week','Wochen (ab Montag)'],['month','Monate']]),
    select('dist','Distanz',[['','Alle'],...[...new Set(S.units.map(u=>u.dist))].sort((a,b)=>a-b).map(v=>[v,v+' m'])]),
    select('bow','Bogen',[['','Alle'],['Recurve','Recurve'],['Compound','Compound'],['Blank','Blank']]),
    select('face','Auflage',[['','Alle'],...[40,60,80,122].map(v=>[v,v+' cm'])]),
    field('Von',f.from,v=>{f.from=v;render()},'date'),field('Bis',f.to,v=>{f.to=v;render()},'date'));
  const units=S.units.filter(Profiles.accept).filter(u=>u.place===f.place&&(!f.dist||u.dist==f.dist)&&(!f.bow||u.bow===f.bow)&&(!f.face||u.face==f.face)&&(!f.from||u.date>=f.from)&&(!f.to||u.date<=f.to));
  const data=AppCore.trends(units,f.period),gold=data.filter(d=>d.goldRate!=null);
  b.append(el('h3',{},'Schnitt pro Pfeil'),scoreChart(data.map(d=>d.average),data.map(d=>d.key),data.map(d=>({title:d.key,detail:arrowInfo(d.sum,d.n)}))),el('h3',{},'Gold-Quote (9–10) in %'),scoreChart(gold.map(d=>d.goldRate),gold.map(d=>d.key),gold.map(d=>({title:d.key,detail:d.gold+' von '+d.individual+' im Gold'})),'gold'),
    el('small',{},'Gold-Quote nur aus einzeln erfassten Pfeilen. Summen fließen nur in den Schnitt ein.'),
    ...(data.length?data.map(d=>el('p',{},d.key+': '+d.n+' Pfeile · Ø '+nf(d.average,2)+' · Gold '+(d.goldRate==null?'–':nf(d.goldRate,1)+' %'))):[el('p',{},'Keine Daten für diesen Filter.')]));
  box.append(b,arrowAnalysis(units));
}
function materialView(box){
  const b=el('div',{class:'box'},el('h3',{},'Equipment'),el('button',{class:'s',onclick:()=>{material.equipment.push({id:uid(),name:'Neues Setup'});storeMaterial();render()}},'Setup hinzufügen'));
  material.equipment.forEach(e=>{const d=el('details',{},el('summary',{},e.name));
    [['name','Name'],['string','Sehne'],['drawWeight','Zuggewicht (lbs)'],['stabilizers','Stabilisatoren'],['arrowSet','Pfeilset'],['arrows','Pfeilkonfiguration (Spine, Länge, Spitze)']].forEach(([k,l])=>d.append(field(l,e[k],v=>{e[k]=v;storeMaterial()})));
    d.append(el('button',{class:'s',onclick:()=>{if(confirm('Setup löschen? Gespeicherte Einheiten behalten ihre Materialdaten.')){material.equipment=material.equipment.filter(x=>x!==e);storeMaterial();render()}}},'Setup löschen'));b.append(d)});
  const s=el('div',{class:'box'},el('h3',{},'Visierbuch'),el('button',{class:'s',onclick:()=>{material.sights.push({id:uid(),distance:18,arrowSet:'',mark:'',date:today()});storeMaterial();render()}},'Visiereinstellung hinzufügen'));
  [...material.sights].sort((a,b)=>a.distance-b.distance||String(a.arrowSet||'').localeCompare(String(b.arrowSet||''))).forEach(e=>{const d=el('details',{},el('summary',{},e.distance+' m · '+(e.arrowSet||'Pfeilset fehlt')+' · '+e.mark));
    [['distance','Distanz (m)','number'],['arrowSet','Pfeilset','text'],['mark','Visiereinstellung','text'],['date','Datum','date'],['notes','Notiz','text']].forEach(([k,l,t])=>d.append(field(l,e[k],v=>{e[k]=v;storeMaterial()},t)));
    d.append(el('button',{class:'s',onclick:()=>{if(confirm('Visiereinstellung löschen?')){material.sights=material.sights.filter(x=>x!==e);storeMaterial();render()}}},'Löschen'));s.append(d)});box.append(b,s);
}
async function fetchWeather(u){
  if(u.place!=='Freiluft'||u.date!==today())return;
  try {
    if(!navigator.geolocation)throw Error('Standort wird nicht unterstützt.');
    const p=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{timeout:12000,maximumAge:300000}));
    const url=new URL('https://api.open-meteo.com/v1/forecast');
    url.search=new URLSearchParams({latitude:p.coords.latitude.toFixed(3),longitude:p.coords.longitude.toFixed(3),current:'temperature_2m,wind_speed_10m,wind_direction_10m',timezone:'auto'});
    const r=await fetch(url,{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Wetterdienst antwortet nicht.');
    const j=await r.json(),c=j.current;if(!c||!['temperature_2m','wind_speed_10m','wind_direction_10m'].every(k=>Number.isFinite(c[k])))throw Error('Wetterdaten unvollständig.');
    u.weather={temperature:c.temperature_2m,speed:c.wind_speed_10m,direction:c.wind_direction_10m,time:c.time,timezone:j.timezone,source:'Open-Meteo'};u.temp=c.temperature_2m;delete u.weatherError;
  }catch(e){u.weatherError='Wetter nicht abrufbar: '+(e.message||'Standortzugriff abgelehnt.');}
  await save(u);if(S.u===u)render();
}
function unitDetails(u,box){const b=el('details',{class:'box np'},el('summary',{},'Material, Wetter & Tagebuch'));b.append(field('Notizen',u.notes,async v=>{u.notes=v;await save(u)}),field('Schütze / Schützin',u.archer,async v=>{u.archer=v;await save(u)}),field('Verein',u.club,async v=>{u.club=v;await save(u)}),field('Wettkampfklasse',u.division,async v=>{u.division=v;await save(u)}),field('Wettkampf',u.competition,async v=>{u.competition=v;await save(u)}),field('Startnummer / Scheibe',u.targetNo,async v=>{u.targetNo=v;await save(u)}));
  b.append(el('p',{},u.equipment?Object.entries(u.equipment).filter(([k])=>k!=='id').map(([k,v])=>v).filter(Boolean).join(' · '):'Kein Equipment zugeordnet.'),el('p',{},'Pfeilset: '+(u.arrowSet||'–')));
  if(u.weather)b.append(el('p',{},`${u.weather.temperature} °C · ${u.weather.speed} km/h · Wind aus ${u.weather.direction}° · ${u.weather.time} ${u.weather.timezone||''}`),el('a',{href:'https://open-meteo.com/',target:'_blank',rel:'noopener'},'Wetterdaten: Open-Meteo'));
  if(u.weatherError)b.append(el('p',{},u.weatherError));
  if(u.place==='Freiluft'&&u.date===today())b.append(el('button',{class:'s',onclick:()=>fetchWeather(u)},'Wetter per Standort aktualisieren'));
  box.append(b,groupPanel(u,shots(u)),arrowAnalysis([u]));
}
function printSheet(u){
  const old=document.getElementById('print-sheet');if(old)old.remove();
  const out=el('article',{id:'print-sheet'},el('h1',{},'Schusszettel'),el('p',{},[u.competition||u.title,u.division,fmt(u.date),u.loc].filter(Boolean).join(' · ')),el('p',{},'Name: '+(u.archer||'________________')+' · Verein: '+(u.club||'________________')),el('p',{},`${u.bow} · ${u.place} · ${u.dist} m · ${u.face} cm · Startnr./Scheibe: ${u.targetNo||'________'}`));
  let total=0;
  for(let round=0;round<u.R;round++){
    const columns=Math.min(u.A,6),table=el('table'),head=['Passe',...Array.from({length:columns},(_,i)=>String(i+1)),'Summe','Gesamt',u.place==='Halle'?'10':'10+X',u.place==='Halle'?'9':'X'];
    table.append(el('thead',{},el('tr',{},head.map(h=>el('th',{},h)))));const body=el('tbody');
    for(let p=round*u.P;p<(round+1)*u.P;p++){
      const sh=[...(u.p[p]||[])].sort((a,b)=>b.v-a.v||b.x-a.x),val=u.mode<=2?(sh.length?sum(sh):null):u.mode===3?(u.sums[p]??null):null;
      if(val!==null&&val!=='')total+=Number(val);
      for(let offset=0;offset<u.A;offset+=columns){const last=offset+columns>=u.A;
        body.append(el('tr',{},el('td',{},String(p%u.P+1)+(u.A>6?' ['+(offset+1)+'–'+Math.min(offset+columns,u.A)+']':'')),Array.from({length:columns},(_,i)=>el('td',{},sh[offset+i]?keyOf(sh[offset+i]):'')),el('td',{},last?(val??''):''),el('td',{},last&&val!=null&&val!==''?total:''),el('td',{},last&&sh.length?sh.filter(s=>s.v===10).length:''),el('td',{},last&&sh.length?sh.filter(s=>u.place==='Halle'?s.v===9:s.x).length:'')));
      }
    }
    table.append(body);out.append(el('h2',{},'Durchgang '+(round+1)),table);
    if(u.mode===4)out.append(el('p',{},'Durchgangssumme: '+(u.sums[round]??'________')));
  }
  out.append(el('div',{class:'print-footer'},el('p',{},'Gesamtergebnis: '+tot(u)+' / '+mx(u)+' · Erfasst: '+done(u)+' / '+u.R*u.P*u.A+' Pfeile'),el('div',{class:'print-signatures'},el('p',{},'Schütze/Schützin',el('span',{},'Unterschrift')),el('p',{},'Schreiber/in',el('span',{},'Unterschrift')))));
  if(u.mode>2)out.append(el('p',{},'Nur Summen erfasst; Einzelwerte und Trefferzählungen sind nicht vollständig dokumentiert.'));
  if(u.printAnalysis){const a=el('section',{class:'print-analysis'},el('h2',{},'Trefferbild & Auswertung'),LY(u)==='single'?plot(shots(u)):plotL(u,shots(u)),groupPanel(u,shots(u)),...charts(shots(u),pe(u,0).map(q=>q[1]),pe(u,0).map(q=>q[0]),'Passenverlauf'));out.append(a);}
  out.append(...arrowPrintPages(u));
  const toolbar=el('div',{class:'np print-toolbar'},el('button',{class:'s',onclick:()=>window.print()},'Drucken / als PDF speichern'),el('button',{class:'s',onclick:()=>{out.remove();document.body.classList.remove('print-preview')}},'Zurück zur App'));
  out.append(toolbar);document.body.append(out);document.body.classList.add('print-preview');window.scrollTo(0,0);
}

function photoLoupe(ph,W){
  const node=el('div',{class:'photo-loupe',role:'img','aria-label':'Vergrößerter Einstich mit Fadenkreuz'}),canvas=el('canvas',{width:180,height:180}),label=el('div');node.append(canvas,label);
  const ctx=canvas.getContext('2d');
  return {show(d,clientX,clientY){
    if(!node.isConnected)document.body.append(node);
    node.style.left=clientX<innerWidth/2?'auto':'12px';node.style.right=clientX<innerWidth/2?'12px':'auto';
    node.style.top=clientY<260?'auto':'calc(env(safe-area-inset-top) + 12px)';node.style.bottom=clientY<260?'calc(env(safe-area-inset-bottom) + 80px)':'auto';
    const scale=ph.img.width/W,X=(ph.cx+d.px*ph.r)*scale,Y=(ph.cy+d.py*ph.r)*scale,size=180*scale/3;
    ctx.fillStyle='#111';ctx.fillRect(0,0,180,180);ctx.drawImage(ph.img,X-size/2,Y-size/2,size,size,0,0,180,180);
    for(const [color,width] of [['#000',4],['#fff',2]]){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(70,90);ctx.lineTo(110,90);ctx.moveTo(90,70);ctx.lineTo(90,110);ctx.stroke();}
    label.textContent='3× Lupe · '+keyOf(d);
  },hide(){node.remove()}};
}
function backupPanel(){
  const stamp=Number(localStorage.bk)||0,stale=!stamp||Date.now()-stamp>14*864e5;
  const col=localStorage.bkc==='1';
  const head=el('div',{class:'backup-head'},el('h3',{},'Datensicherung'),el('button',{class:'s backup-toggle','aria-label':col?'Datensicherung aufklappen':'Datensicherung zusammenklappen','aria-expanded':String(!col),onclick:()=>{localStorage.bkc=col?'0':'1';render();}},col?'▾':'▴'));
  if(col)return el('section',{class:'box backup-panel backup-collapsed'+(stale?' backup-due':''),'aria-label':'Datensicherung'},head);
  return el('section',{class:'box backup-panel'+(stale?' backup-due':''),'aria-label':'Datensicherung'},head,
    el('p',{},stamp?'Letzte Sicherungsdatei erstellt: '+new Date(stamp).toLocaleString('de-DE'):'Noch keine Sicherungsdatei erstellt.'),
    el('button',{class:'p',onclick:exp},'Jetzt Daten sichern'),
    el('label',{class:'s backup-load'},'Sicherung wiederherstellen',el('input',{type:'file',accept:'.json,application/json',onchange:async e=>{if(e.target.files[0])await restoreBackup(e.target.files[0]);}})),
    el('small',{},'Enthält Schützenprofile, Einheiten, Pfeilnummern, Material, Visierbuch und Klicker. Speichere die JSON-Datei in Dateien oder deiner Cloud und lade sie auf dem neuen Handy. Prüfe, dass die Datei tatsächlich gespeichert wurde.'));
}
async function restoreBackup(file){
  try{
    const j=AppCore.validateBackup(JSON.parse(await file.text()));
    const before=Profiles.backup(),combined=j.profiles?Profiles.merge(j.profiles):null;
    if(!confirm((combined?j.profiles.items.length+' Schützenprofile, ':'')+j.units.length+' Einheiten und '+j.clicks.length+' Klickertage importieren? Gleiche Einträge werden ersetzt; andere bleiben erhalten.'))return;
    const merge=(old,items)=>[...new Map([...old,...items].map(e=>[e.id,e])).values()];
    const previous=material,next=j.material?{equipment:merge(material.equipment,j.material.equipment),sights:merge(material.sights,j.material.sights)}:material;
    material=next;let changed=false;try{storeMaterial();if(combined&&combined.items.length){Profiles.write(combined);changed=true}const db=await DB;await new Promise((resolve,reject)=>{const t=db.transaction(['u','k'],'readwrite');t.oncomplete=resolve;t.onabort=()=>reject(t.error||Error('Import abgebrochen'));t.onerror=()=>reject(t.error);try{for(const u of j.units)t.objectStore('u').put({...u,p:u.p.map(p=>p||[])});for(const k of j.clicks)t.objectStore('k').put(k);}catch(e){t.abort();reject(e);}});}
    catch(e){material=previous;if(changed)Profiles.write(before);storeMaterial();throw e;}
    Profiles.reset();ShotClock.stop();dismissNotice('units');S.units=await all();S.k=Object.fromEntries((await allK()).map(k=>[k.id,k]));S.u=null;S.ph=null;S.v='home';render();alert('Sicherung wiederhergestellt.');
  }catch(e){alert(e.message||'Die Datei konnte nicht importiert werden.');}
}
function photoAssignments(u,ph){
  const selected=ph.cand.filter(d=>d.owned),b=el('div',{class:'box'},el('h3',{},ph.stage==='assign'?'2. Passen zuordnen':'1. Eigene Pfeile auswählen'));
  b.append(el('p',{},selected.length+' eigene Pfeile von '+ph.cand.length+' Vorschlägen ausgewählt.'));
  if(ph.stage!=='assign'){
    b.append(el('p',{},'Tippe deine Pfeile im Foto an oder wähle sie hier. Fremde und bereits erfasste Pfeile nicht markieren.'),el('button',{class:'s',onclick:()=>{ph.cand.forEach(d=>d.owned=false);render()}},'Auswahl aufheben'));
    ph.cand.forEach((d,i)=>b.append(check('Treffer '+(i+1)+' · '+keyOf(d),d.owned,v=>{d.owned=v;render()})));
    b.append(el('button',{class:'p',disabled:!selected.length,onclick:()=>{ph.stage='assign';ph.pan=false;render()}},'Auswahl bestätigen und Passen zuordnen'));return b;
  }
  b.append(el('button',{class:'s',onclick:()=>{ph.stage='select';render()}},'Eigene Pfeile erneut auswählen'));
  ph.cand.forEach((d,i)=>{if(!d.owned)return;const row=el('div',{class:'photo-assignment'},el('b',{},'Treffer '+(i+1)+' · '+keyOf(d)),choice('Passe für Treffer '+(i+1),d.end??'',[['','Bitte wählen'],...Array.from({length:u.R*u.P},(_,p)=>[p,'Passe '+(p+1)+' ('+(u.p[p]||[]).length+'/'+u.A+')'])],v=>d.end=v));
    if(u.tracking)row.append(choice('Pfeilnummer für Treffer '+(i+1),d.arrowId||'',[['','Unbekannt'],...arrowIds(u).map(n=>[n,n])],v=>d.arrowId=v));b.append(row);});return b;
}

// One notice per deletion batch. Dismissing it never invokes the undo action.
let currentNotice;
function dismissNotice(kind){
 if(currentNotice&&(!kind||kind===currentNotice.kind))currentNotice.close();
}
function undoNotice(kind,text,button,clear){
 if(currentNotice)currentNotice.close(currentNotice.kind!==kind);
 const bar=el('div',{id:'lg-undo',role:'status',class:'np'},el('span',{},text),button);
 let start=null,blocked=false;
 const close=(discard=true)=>{
  if(currentNotice?.bar!==bar)return;
  clearTimeout(timer);bar.remove();currentNotice=null;if(discard)clear()
 };
 const timer=setTimeout(()=>close(),10000);
 currentNotice={bar,kind,close};
 bar.addEventListener('pointerdown',e=>{
  if(start||e.button!==0)return;
  start={id:e.pointerId,x:e.clientX,y:e.clientY};blocked=false;
  try{e.target.setPointerCapture(e.pointerId)}catch{}
 });
 bar.addEventListener('pointermove',e=>{
  if(start?.id!==e.pointerId)return;
  const dy=Math.min(0,e.clientY-start.y);
  if(dy<-6)blocked=true;
  bar.style.transform='translate(-50%,'+dy+'px)'
 });
 function end(e){
  if(start?.id!==e.pointerId)return;
  const dy=start.y-e.clientY,dx=Math.abs(start.x-e.clientX);
  start=null;bar.style.transform='';
  if(e.type==='pointerup'&&dy>=26&&dy>dx){blocked=true;close()}
 }
 bar.addEventListener('pointerup',end);
 bar.addEventListener('pointercancel',end);
 bar.addEventListener('click',e=>{if(blocked&&e.detail){e.preventDefault();e.stopPropagation()}},true);
 document.body.append(bar)
}

let deletedUnits=[];
const deletingUnits=new Set();
async function deleteUnit(u,direct=false){
 if(deletingUnits.has(u.id)||!direct&&!confirm('„'+u.title+'“ vom '+fmt(u.date)+' löschen?'))return;
 deletingUnits.add(u.id);
 try{
  // Read and delete the stored record atomically, retaining its original ID.
  const stored=await tx('readwrite',s=>{const read=s.get(u.id);s.delete(u.id);return read});
  S.units=S.units.filter(x=>x.id!==u.id);
  if(S.u?.id===u.id){S.u=null;S.ph=null;ShotClock.stop();if(S.v==='sheet')S.v='home'}
  if(stored){
   deletedUnits.push(stored);
   const count=deletedUnits.length;
   undoNotice('units',count===1?'Einheit gelöscht':count+' Einheiten gelöscht',
    el('button',{class:'l-link',type:'button',onclick:restoreUnits},'Rückgängig'),()=>{deletedUnits=[]});
   vib()
  }
  if(S.v==='home')render()
 }catch(err){alert('Löschen fehlgeschlagen. '+err.message)}
 finally{deletingUnits.delete(u.id)}
}
async function restoreUnits(e){
 const batch=deletedUnits,button=e.currentTarget;
 if(!batch.length||button.disabled)return;
 deletedUnits=[];button.disabled=true;
 try{
  await tx('readwrite',s=>{let request;for(const unit of batch)request=s.add(unit);return request});
  if(!deletedUnits.length)dismissNotice('units');
  S.units=await all();
  if(S.v==='home')render()
 }catch(err){
  if(button.isConnected){deletedUnits=batch.concat(deletedUnits);button.disabled=false}
  alert('Wiederherstellung fehlgeschlagen. '+err.message)
 }
}

/* Wischen zum Löschen (wie bei iOS-Erinnerungen): nach links ziehen, rot, „Löschen". */
let swOpen=null;
function swipeRow(u,onOpen,fg,onDelete,deleteLabel="Einheit löschen"){
  const OPEN=96,row=el('div',{class:'sw'}),del_=el('button',{class:'sw-del','aria-label':deleteLabel},'Löschen');
  fg.classList.add('sw-fg');row.append(del_,fg);
  let x0=0,y0=0,base=0,dx=0,drag=false,tracking=false,moved=false,open=false;
  // An open archive entry can be dragged further on either the label or the red action.
  const surface=row;
  const threshold=OPEN+40;
  let armed=false,pointer;
  const set=v=>{
    if(armed!==(-v>=threshold)){
      armed=!armed;row.classList.toggle('sw-armed',armed);
      del_.textContent=armed?'Loslassen ✓':'Löschen';
      if(armed)vib()
    }
    dx=v;fg.style.transform=v?`translateX(${v}px)`:'';del_.style.display=v?'flex':'none';};
  const close=()=>{open=false;fg.classList.remove('drag');set(0);if(swOpen===api)swOpen=null;};
  const api={close};
  const remove=(direct=false)=>{close();onDelete(direct)};
  del_.style.display='none';
  del_.addEventListener('click',e=>{e.stopPropagation();if(!moved||!e.detail)remove();});
  surface.addEventListener('pointerdown',e=>{
    if(!e.isPrimary&&e.pointerType==='touch')return;
    if(e.pointerType==='mouse'&&e.button!==0)return;
    if(swOpen&&swOpen!==api)swOpen.close();
    pointer=e.pointerId;
    tracking=true;drag=false;moved=false;x0=e.clientX;y0=e.clientY;base=open?-OPEN:0;
  });
  surface.addEventListener('pointermove',e=>{
    if(!tracking||e.pointerId!==pointer)return;
    const mx=e.clientX-x0,my=e.clientY-y0;
    if(!drag){
      if(Math.abs(mx)<8)return;
      if(Math.abs(my)>Math.abs(mx)){tracking=false;return;}
      drag=true;moved=true;fg.classList.add('drag');try{surface.setPointerCapture(e.pointerId);}catch{}
    }
    set(Math.max(-row.offsetWidth,Math.min(0,base+mx)));
  });
  const end=e=>{
    if(e.pointerId!==pointer||(!tracking&&!drag))return;tracking=false;
    if(!drag)return;drag=false;fg.classList.remove('drag');
    const w=row.offsetWidth;
    // A fast swipe can cross the threshold between the last move and release.
    set(Math.max(-w,Math.min(0,base+e.clientX-x0)));
    if(armed)remove(true);
    else if(dx<-OPEN*0.6){open=true;swOpen=api;set(-OPEN);}
    else close();
    setTimeout(()=>{moved=false;},0);
  };
  surface.addEventListener('pointerup',end);surface.addEventListener('pointercancel',e=>{if(e.pointerId===pointer){tracking=drag=false;close()}});
  fg.addEventListener('keydown',e=>{
    if(e.key==='Escape')close();
    if(e.key==='Delete'){e.preventDefault();remove()}
  });
  fg.addEventListener('click',e=>{
    if(moved){e.stopPropagation();return;}
    if(open){close();return;}
    onOpen();
  });
  return row;
}
