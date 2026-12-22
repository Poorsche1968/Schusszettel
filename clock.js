'use strict';
const ShotClock=(()=>{
 const key='schuss-uhr-v1';
 const defaults={prep:10,normal:120,extra:60,warn:30,sound:true,tone:'whistle',volume:45};
 const tones=[['whistle','Pfeife · hoch'],['beep','Piepton · klar'],['horn','Horn · tief']];
 let prefs={...defaults},audio,screenView,normal,normalInterval,activeSounds=[];
 try{Object.assign(prefs,JSON.parse(localStorage.getItem(key)))}catch{}
 function unlock(){
  try{
   audio=audio||new (window.AudioContext||window.webkitAudioContext)();
   if(audio.state!=='running')audio.resume().catch(()=>{})
  }catch{}
 }
 function silence(){
  for(const node of activeSounds)try{node.stop()}catch{}
  activeSounds=[]
 }
 function signal(count,t){
  if(!t.sound||!t.volume)return;
  unlock();if(!audio)return;
  silence();
  const whistle=t.tone==='whistle',horn=t.tone==='horn';
  const length=horn ? .34 : whistle ? .28 : .19;
  for(let i=0;i<count;i++){
   const start=audio.currentTime+.015+i*(length+.16);
   const o=audio.createOscillator(),g=audio.createGain();
   o.type=horn?'triangle':'sine';
   o.frequency.setValueAtTime(horn?392:whistle?1850:880,start);
   if(whistle)o.frequency.linearRampToValueAtTime(2060,start+.045);
   const peak=(horn ? .55 : whistle ? .19 : .3)*t.volume/100;
   g.gain.setValueAtTime(0,start);
   g.gain.linearRampToValueAtTime(peak,start+.012);
   g.gain.setValueAtTime(peak,start+length-.025);
   g.gain.linearRampToValueAtTime(0,start+length);
   o.connect(g);g.connect(audio.destination);o.start(start);o.stop(start+length+.01);activeSounds.push(o)
  }
 }
 function controller(holder,t,duration,save){
  for(const k in defaults)if(t[k]==null)t[k]=defaults[k];
  function state(){
   const r=holder.run;
   if(!r)return {phase:'ready',n:duration()};
   const n=Math.max(0,Math.ceil((r.end?r.end-Date.now():r.left)/1000));
   if(!r.done&&!n){
    r.done=true;r.left=0;delete r.end;save();signal(3,{...t,...r});vib()
   }else if(!r.done&&r.pre&&n<=r.seconds){
    r.pre=false;save();signal(1,{...t,...r})
   }
   if(r.done)return {phase:'end',n:0};
   return {phase:!r.end?'paused':r.pre?'prep':n<=r.warn?'yellow':'green',n:r.pre?n-r.seconds:n}
  }
  function toggle(){
   const now=Date.now(),r=holder.run;
   if(t.sound||r?.sound)unlock();
   if(!r||r.done){
    const seconds=duration();
    holder.run={seconds,pre:t.prep>0,warn:t.warn,sound:t.sound,tone:t.tone,volume:t.volume,end:now+1000*(t.prep+seconds)};
    signal(t.prep?2:1,t)
   }else if(r.end){
    if(r.end<=now){state();return}
    r.left=r.end-now;delete r.end;silence()
   }else r.end=now+r.left;
   save()
  }
  function reset(){
   if(holder.run?.end&&!confirm('Laufende Uhr zurücksetzen?'))return;
   delete holder.run;silence();save()
  }
  return {state,toggle,reset,t,holder}
 }
 const btn=(name,fn)=>el('button',{type:'button',onclick:fn},name);
 const svg=path=>el('span',{html:'<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>'});
 function settings(c,league,close,onSave){
  const t={...c.t};
  function num(label,k,min){
   return el('label',{},label,el('input',{type:'number',inputmode:'numeric',min,max:9999,required:true,value:t[k],oninput:e=>t[k]=+e.target.value}))
  }
  const vol=el('span',{},'Lautstärke · '+t.volume+' %');
  const volume=el('label',{},vol,el('input',{type:'range',min:0,max:100,value:t.volume,oninput:e=>{t.volume=+e.target.value;vol.textContent='Lautstärke · '+t.volume+' %'}}));
  const form=el('form',{class:'sc-settings',onsubmit:e=>{
   e.preventDefault();silence();
   if(onSave(t)===false)return;
   Object.assign(c.t,t);close()
  }},el('div',{class:'sc-head'},el('strong',{},'Schießuhr einstellen'),btn('Abbrechen',()=>{silence();close()})),
   el('small',{},'Sekunden · 0 deaktiviert Vorlauf oder Gelb. Änderungen gelten ab dem nächsten Start.'),
   el('div',{class:'sc-grid'},num('Vorlauf','prep',0),num('Schießzeit','normal',1),num('Gelb ab','warn',0),league?num('Stechen','extra',1):null),
   el('div',{class:'sc-grid'},choice('Signalton',t.tone,tones,v=>t.tone=v),volume),
   el('div',{class:'sc-head'},check('Tonsignale',t.sound,v=>t.sound=v),btn('▶︎ Vorhören',()=>signal(1,{...t,sound:true}))),
   el('button',{type:'submit',class:'p'},'Speichern'));
  return form
 }
 function open(c,title,league,onSave){
  if(screenView)return;
  const previous=document.activeElement,root=el('div',{class:'sc-full',role:'dialog','aria-modal':'true','aria-label':'Schießuhr'});
  screenView=root;
  let wake,editing=false,last='';
  async function keepAwake(){
   if(document.hidden||!navigator.wakeLock||screenView!==root)return;
   try{const lock=await navigator.wakeLock.request('screen');if(screenView!==root)lock.release();else wake=lock}catch{}
  }
  const heading=el('strong'),number=el('b',{class:'sc-number'}),note=el('span'),controls=el('div',{class:'sc-buttons'});
  const play=btn('',()=>{c.toggle();paint()});
  const gear=btn(svg('M10 2h4l.5 2.4 2 .9 2.1-1.2 2.8 3-1.3 2 1 2 2 .4v3l-2.5.5-.9 2 1 2-3 2.4-2-1.3-2 .7-.5 2h-3l-.5-2.4-2-.9-2 1.1-2.7-3 1.2-2-1-2-2-.5v-3l2.4-.5 1-2-1.1-2 3-2.5 2 1.3 2-.8ZM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0'),()=>{
   editing=true;
   const form=settings(c,league,()=>{form.remove();root.classList.remove('sc-config');editing=false;last='';paint();gear.focus()},onSave);
   root.classList.add('sc-config');root.append(form);form.scrollTop=0;form.querySelector('button').focus({preventScroll:true})
  });
  gear.setAttribute('aria-label','Schießuhr einstellen');
  const reset=btn('↺',()=>{c.reset();paint()});reset.setAttribute('aria-label','Zurücksetzen');
  const exit=btn('‹ Zurück',close);
  controls.append(reset,play,gear);
  root.append(el('div',{class:'sc-head'},exit,heading,el('span',{},title)),number,el('div',{class:'sc-bottom'},note,controls));
  root.onclick=e=>{
   if(editing||e.target.closest('button,form'))return;
   if(c.state().phase==='ready'){c.toggle();paint()}
  };
  function paint(){
   const {phase,n}=c.state();
   if(last===phase+'/'+n)return;
   last=phase+'/'+n;
   const running=['green','yellow','prep'].includes(phase);
   root.dataset.phase=phase;
   heading.textContent=({ready:'Bereit',prep:'Vorlauf',green:'Schießzeit',yellow:'Schießzeit',paused:'Pause',end:'Stopp'})[phase];
   number.textContent=n;number.classList.toggle('long',n>=1000);
   note.textContent=({ready:'',prep:league?'Hinter der 1-Meter-Linie warten':'Zur Schießlinie · noch nicht schießen',green:'Schießen freigegeben',yellow:'Restzeit',paused:'Schießen unterbrochen',end:'Schießzeit beendet'})[phase];
   play.textContent=running?'Ⅱ Pause':phase==='paused'?'▶︎ Fortsetzen':phase==='end'?'▶︎ Neu starten':'▶︎ Zum Starten tippen';
   gear.hidden=running;reset.hidden=phase==='ready'
  }
  function escape(e){if(e.key==='Escape'){if(editing)root.querySelector('form button').click();else close()}}
  function close(){
   if(editing)return;
   clearInterval(interval);root.remove();screenView=null;wake?.release();
   document.removeEventListener('keydown',escape);document.removeEventListener('visibilitychange',keepAwake);
   previous?.focus({preventScroll:true})
  }
  document.body.append(root);paint();if(previous?.blur)previous.blur();keepAwake();
  document.addEventListener('keydown',escape);document.addEventListener('visibilitychange',keepAwake);
  const interval=setInterval(paint,100)
 }
 function training(u){
  if(!normal||normal.id!==u.id){
   stop();
   const t={...prefs,normal:Math.min(9999,Math.max(1,Math.round(Number(u.timerSeconds)||prefs.normal)))};
   normal=controller({},t,()=>t.normal,()=>{});normal.id=u.id
  }
  const c=normal;
  open(c,u.type+' · P'+(S.p+1),false,t=>{
   try{localStorage.setItem(key,JSON.stringify(t))}catch{alert('Uhreinstellungen konnten nicht gespeichert werden.');return false}
   prefs=t;N.timerSeconds=t.normal;u.timerSeconds=t.normal;save(u).catch(()=>alert('Zeit konnte nicht in der Einheit gespeichert werden.'))
  });
  clearInterval(normalInterval);normalInterval=setInterval(()=>{
   const {phase,n}=c.state();
   if(S.v==='live'&&S.u?.id===c.id){
    const h=$('#hd');
    const text=phase==='ready'?u.title:({prep:'Vorlauf',paused:'Pause',end:'Stopp',green:'Schießzeit',yellow:'Schießzeit'})[phase]+' · '+n+' s';
    if(h.textContent!==text)h.textContent=text
   }
  },150)
 }
 function stop(){clearInterval(normalInterval);normal=null}
 return {training,controller,open,stop,seconds:()=>prefs.normal,signal}
})();
