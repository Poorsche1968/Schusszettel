'use strict';
const Profiles=(()=>{
 const key='schusszettel-profiles-v1',blank=()=>({items:[],primary:''});
 const bows=[['','Nicht festgelegt'],['Recurve','Recurve'],['Compound','Compound'],['Blank','Blankbogen']];
 function validate(p){
  if(!p||!Array.isArray(p.items)||p.items.some(x=>!x||!['id','archer','club','division','bow','equipmentId','arrowSet'].every(k=>typeof x[k]==='string')||!x.id||!x.archer.trim()||!bows.some(([v])=>v===x.bow))||
     new Set(p.items.map(x=>x.id)).size!==p.items.length||(p.items.length?!p.items.some(x=>x.id===p.primary):p.primary!==''))throw Error('Ungültige Schützenprofile');
  return p
 }
 let book=blank(),raw,locked=false,filter='',draft=false;
 try{raw=localStorage.getItem(key);if(raw!==null)book=validate(JSON.parse(raw))}catch{locked=true}
 function write(next){
  validate(next);
  if(locked||localStorage.getItem(key)!==raw)throw Error('Profile nicht verfügbar oder in einem anderen Fenster geändert. Bitte neu laden.');
  const json=JSON.stringify(next);
  localStorage.setItem(key,json);raw=json;book=next;
 }
 const list=()=>book.items.slice().sort((a,b)=>Number(b.id===book.primary)-Number(a.id===book.primary));
 const get=id=>book.items.find(p=>p.id===id);
 function apply(p){
  Object.assign(N,{profileId:p?.id||'',archer:p?.archer||'',club:p?.club||'',division:p?.division||'',bow:p?.bow||'Recurve',
   equipmentId:material.equipment.some(e=>e.id===p?.equipmentId)?p.equipmentId:'',arrowSet:p?.arrowSet||''});
 }
 function init(){if(!draft){if(book.primary||N.profileId)apply(get(book.primary));draft=true}}
 function completed(){draft=false;N.competition=N.targetNo=N.loc='';if(!N.profileId)N.archer=N.club=N.division=''}
 const button=(t,fn,c='s')=>el('button',{class:c,type:'button',onclick:fn},t);
 function panel(){
  const card=el('section',{class:'box profiles'}),current=get(N.profileId);
  const title=t=>el('h3',{},t);
  const pick=p=>{apply(p);render()};
  const change=fn=>{try{fn()}catch(e){alert('Profil konnte nicht gespeichert werden. '+e.message)}};
  function remove(p){
   if(!confirm('Profil „'+p.archer+'“ löschen? Gespeicherte Einheiten bleiben erhalten.'))return;
   change(()=>{
    const items=book.items.filter(x=>x.id!==p.id);
    write({items,primary:book.primary===p.id?(items[0]?.id||''):book.primary});
    if(filter===p.id)filter='';
    if(current===p)apply(get(book.primary));
    render()
   })
  }
  function face(p){
   const initial=p.archer.split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase();
   return el('button',{type:'button',class:'prof-face'},el('span',{},initial),el('div',{},el('strong',{},p.archer),p.id===book.primary?el('small',{class:'prof-star'},'★ Standard'):null,el('small',{},[p.club,p.division,p.bow].filter(Boolean).join(' · '))),el('b',{},'›'))
  }
  function menu(){
   card.replaceChildren(title('Profil auswählen'));
   for(const p of list())card.append(swipeRow(p,()=>pick(p),face(p),()=>remove(p),'Profil '+p.archer+' löschen'));
   card.append(button('＋ Neues Profil hinzufügen',()=>edit(),'p'),button('Ohne Profil fortfahren',()=>pick(null)),button('Zurück',summary))
  }
  function edit(p){
   card.classList.add('prof-editing');
   const a=p?{...p}:{id:uid(),archer:'',club:'',division:'',bow:'',equipmentId:'',arrowSet:''};
   let standard=!book.items.length||p?.id===book.primary;
   const form=el('form',{autocomplete:'off',onsubmit:e=>{
    e.preventDefault();a.archer=a.archer.trim();
    if(!a.archer){nameInput.focus();return}
    change(()=>{
     write({items:p?book.items.map(x=>x.id===p.id?a:x):[...book.items,a],primary:standard?a.id:book.primary});
     pick(a)
    })
   }});
   const name=field('Vor- und Nachname',a.archer,v=>a.archer=v),nameInput=name.querySelector('input');
   nameInput.placeholder='Vorname Nachname';nameInput.required=true;
   const bow=choice('Bogenklasse',a.bow,bows,v=>a.bow=v);
   if(!p){
    let people=[];
    try{people=Object.values(JSON.parse(localStorage.getItem('schuss-liga-v1'))?.people||{}).filter(x=>x&&!x.demo&&!x.removed&&[x.first,x.last].join(' ').trim())}catch{}
    if(people.length)form.append(choice('Aus Liga übernehmen','',[['','Optional'],...people.map((x,i)=>[String(i),[x.first,x.last].join(' ').trim()])],v=>{
     const x=people[v];if(!x)return;
     nameInput.value=a.archer=[x.first,x.last].join(' ').trim();
     bow.querySelector('select').value=a.bow=bows.find(([b])=>b&&x.bow?.startsWith(b))?.[0]||''
    }))
   }
   form.append(name,field('Verein',a.club,v=>a.club=v),field('Wettkampfklasse',a.division,v=>a.division=v),bow,
    choice('Equipment',a.equipmentId,[['','Ohne Zuordnung'],...material.equipment.map(e=>[e.id,e.name])],v=>a.equipmentId=v),
    field('Pfeilset (Name)',a.arrowSet,v=>a.arrowSet=v),
    standard?el('small',{},'★ Wird bei neuen Einheiten automatisch ausgewählt.'):check('Als Standardprofil verwenden',false,v=>standard=v),
    el('button',{class:'p',type:'submit'},'Profil speichern'),button('Abbrechen',summary));
   if(p)form.append(button('Profil löschen',()=>remove(p),'s prof-delete'));
   card.replaceChildren(title(p?'Profil bearbeiten':'Neues Profil'),form,el('small',{},'Nur in diesem Browser gespeichert.'))
  }
  function summary(){
   card.classList.remove('prof-editing');
   card.replaceChildren(title('Schützenprofil'));
   if(locked){card.append(el('small',{},'Lokale Profile können nicht geladen werden.'));return}
   if(current){
    const row=face(current);row.onclick=menu;
    card.append(row,el('div',{class:'g'},button('Wechseln',menu),button('Bearbeiten',()=>edit(current))),history(current))
   }else{
    if(book.items.length)card.append(button('Profil auswählen',menu));
    card.append(button('＋ Neues Profil hinzufügen',()=>edit(),'p'),el('small',{},'Auch ohne Profil möglich. Deine Angaben bleiben in diesem Browser.'))
   }
  }
  summary();return card
 }
 // Assign only the records reviewed by the user. Recheck ownership inside
 // the write transaction so a second tab cannot overwrite another profile.
 const owner=u=>String(u.archer||'').trim().normalize().toLocaleLowerCase('de');
 async function assignHistory(p,units){
  const reviewed=new Map(units.map(u=>[u.id,owner(u)])),updated=new Map();
  const db=await DB;
  await new Promise((resolve,reject)=>{
   const t=db.transaction('u','readwrite'),store=t.objectStore('u');
   const snapshot=store.getAll();
   t.oncomplete=()=>{S.units=snapshot.result;resolve()};
   t.onabort=()=>reject(t.error||Error('Übernahme abgebrochen'));
   snapshot.onsuccess=()=>{
    for(const u of snapshot.result){
     const name=reviewed.get(u.id);
     if(u.profileId||owner(u)!==name)continue;
     const fields={profileId:p.id};
     if(!name)fields.archer=p.archer;
     store.put(Object.assign(u,fields));updated.set(u.id,fields)
    }
   }
  });
  if(S.u&&updated.has(S.u.id))Object.assign(S.u,updated.get(S.u.id));
  return updated.size
 }
 function history(p){
  const free=S.units.filter(u=>!u.profileId);
  if(!free.length)return null;
  const names=new Map();
  for(const u of free)if(owner(u)&&owner(u)!==owner(p))names.set(owner(u),u.archer);
  const included=new Set(['',owner(p)]);
  const selected=()=>free.filter(u=>included.has(owner(u)));
  const count=el('small',{'aria-live':'polite'});
  const take=button('Jetzigen Stand übernehmen',async()=>{
   const units=selected();if(!units.length)return;
   if(!confirm(count.textContent+' dem Profil „'+p.archer+'“ zuordnen? Ergebnisse und eingetragene Namen bleiben erhalten.'))return;
   take.disabled=true;
   try{
    if(locked||localStorage.getItem(key)!==raw)throw Error('Profile geändert. Bitte neu laden.');
    const n=await assignHistory(p,units);
    if(n)filter=p.id;
    render();
    alert(n===1?'Eine Einheit übernommen.':n+' Einheiten übernommen.')
   }catch(e){take.disabled=false;alert('Übernahme fehlgeschlagen. '+e.message)}
  },'p');
  function refresh(){
   const a=selected();take.disabled=!a.length;
   count.textContent=a.length+(a.length===1?' Einheit':' Einheiten')+' · '+a.reduce((n,u)=>n+done(u),0)+' Pfeile'
  }
  const box=el('div',{class:'profile-history'},el('strong',{},'Bisherige Einheiten'),el('small',{},'Ohne Profil, aus Halle und Freiluft. Ziel: '+p.archer));
  if(names.size)box.append(el('details',{},el('summary',{},'Andere Namen einbeziehen ('+names.size+')'),
   Array.from(names,([id,name])=>check(name,false,on=>{if(on)included.add(id);else included.delete(id);refresh()}))));
  refresh();box.append(count,take);return box
 }
 function homePanel(){
  const select=selector();if(!select)return null;
  const box=el('details',{class:'box np profile-options'},el('summary',{},'Schützenprofil · '+select.querySelector('select').selectedOptions[0].textContent),select);
  const target=get(filter)||get(book.primary);
  if(target){
   const action=history(target);if(action)box.append(action)
  }
  return box
 }
 function selector(){
  const options=new Map(list().map(x=>[x.id,x.archer]));
  for(const u of S.units)if(u.profileId&&!options.has(u.profileId))options.set(u.profileId,(u.archer||'Profil')+' (Archiv)');
  if(!options.size){filter='';return null}
  if(filter!=='-'&&!options.has(filter))filter='';
  return choice('Schützenprofil',filter,[['','Alle Profile'],...options,['-','Ohne Profil']],v=>{filter=v;render();if(S.v==='home')$('#app').scrollTop=0})
 }
 function merge(p){
  validate(p);
  const items=new Map(book.items.map(x=>[x.id,x]));
  for(const x of p.items)items.set(x.id,x);
  return {items:[...items.values()],primary:book.primary||p.primary}
 }
 return {homePanel,panel,init,completed,selector,accept:u=>!filter||(filter==='-'?!u.profileId:u.profileId===filter),
  backup:()=>locked?undefined:book,merge,write,reset:()=>{draft=false;filter=''}}
})();
