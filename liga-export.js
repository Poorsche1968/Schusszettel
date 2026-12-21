'use strict';
// All output formats share the same rows. Empty values stay empty.
const LeagueExport=(()=>{
 const utf=s=>new TextEncoder().encode(s);
 function report({d,scope,sections,name,team,avg,standings,champion,score}){
  const R=LeagueRules,boards=[],rows=R.table(d),matches=d.matches.map((m,i)=>({m,i,z:R.result(m,d)})).filter(({m,i})=>(scope.mi==null||scope.mi===i)&&(scope.team==null||m.ids.includes(scope.team)));
  const subset={...d,matches:matches.map(x=>x.m)},stats=R.stats(subset,scope.team).filter(p=>(scope.who==null||scope.who===p.id)&&(scope.mi==null||matches[0]?.m.line?.flat().includes(p.id))&&(scope.team==null||p.teams.includes(scope.team)||d.teams[scope.team].ids.includes(p.id)));
  const add=(title,head,body,page=false)=>boards.push({title,head,body,page});
  const label=i=>matches[i].m.ids.map(team).join(' – ');
  if(sections.overview){
   add('Gesamtübersicht',['Verein','Wettkampftag','Anwesend','Eingesetzt','Ergebnis'],[[d.club||'–',d.day,d.pool.length,stats.filter(x=>x.games.size).length,champion(rows)||'Zwischenstand']],true);
   const [header,...data]=standings(rows);add('Tabelle des Tages',header,data);
   add('Startaufstellungen',['Mannschaft','Schützen'],[...d.teams.map(t=>[t.name,t.ids.map(name).join(', ')]),['Ersatz',d.pool.filter(id=>!d.teams.some(t=>t.ids.includes(id))).map(name).join(', ')||'–']]);
  }
  if(sections.matches){
   const lines=[],teams=[],arrows=[];
   for(let {m,i,z} of matches){
    const l=m.ids.map(team).join(' – ');
    lines.push([i+1,m.r,l,...Array.from({length:5},(_,k)=>z.sets[k]?.r.join(':')||''),score(m),!z.done?'Offen':z.winner==null?'Remis':team(m.ids[z.winner])+(m.walk!=null?' (Nichtantritt)':'')]);
    m.ids.forEach((v,j)=>{
     if(scope.team!=null&&v!==scope.team)return;
     teams.push([i+1,team(v),m.line?.[j].map(name).join(', ')||'Offen',z.rings[j],z.sets.length?avg(z.rings[j]/z.sets.length):'–']);
     z.sets.forEach((s,k)=>arrows.push([i+1,k+1,team(v),s.r[j],j?2-s.a:s.a,s.p[j],m.ends[k][j].quick?'Summe':'Einzeln']));
     z.extra.forEach((s,k)=>arrows.push([i+1,'St. '+(k+1),team(v),s[j],'–','–',m.extra[k][j].a.map(x=>x||'M').join(' / ')]))
    })
   }
   add('Begegnungen',['Nr.','Runde','Begegnung','P1','P2','P3','P4','P5','Satzstand','Sieger'],lines,true);
   add('Einsätze',['Nr.','Team','Aufstellung','Ringe','Ø Passe'],teams);
   add('Sätze und Stechen',['Nr.','Passe','Team','Ringe','Punkte','Stand','Eingabe'],arrows)
  }
  if(sections.ranking){
   add('Einzelwertung',['Rang','Schütze','Team','Einsätze','Pfeile','Ringe','Ø Pfeil','Ø Passe','Beste','Nur Summe'],stats.map(p=>[p.rank,name(p.id),p.teams.map(team).join(', '),p.games.size,p.count,p.count?p.rings:'',avg(p.avg),avg(p.count?p.avg*2:null),p.best,p.unknown]),true);
   add('Trefferverteilung',['Name','10','9','8','7','6','5','4','3','2','1','M'],stats.map(p=>[name(p.id),...p.hits.slice().reverse()]));
  }
  if(sections.sheets){
   for(let p of stats){
    if(!p.games.size&&!scope.who)continue;
    const data=[];
    matches.forEach(({m,z,i},k)=>{
     if(!m.line||m.walk!=null)return;
     let j=m.line.findIndex(t=>t.includes(p.id));if(j<0||scope.team!=null&&m.ids[j]!==scope.team)return;
     let pos=m.line[j].indexOf(p.id);
     z.sets.forEach((s,n)=>{
      const side=m.ends[n][j],a=side.quick?['','']:side.a.slice(2*pos,2*pos+2).map(x=>x||'M');
      data.push([i+1,label(k),team(m.ids[j]),n+1,...a,side.quick?'Nur Summe':side.a[pos*2]+side.a[pos*2+1],s.p.join(':'),score(m)])
     });
     z.extra.forEach((_,n)=>data.push([i+1,label(k),team(m.ids[j]),'St. '+(n+1),m.extra[n][j].a[pos]||'M','','–','–',score(m)]))
    });
    add(name(p.id),['Nr.','Match','Team','Passe','Pfeil 1','Pfeil 2','Ringe','Stand','Ende'],data,true);
    if(Object.keys(p.spots).length)add('Spots · '+name(p.id),['Spot','Pfeile','Ringe','Ø Pfeil','Grafisch'],Object.entries(p.spots).map(([k,t])=>[k,t.n,t.total,avg(t.avg),t.points.length]));
    add('Bilanz · '+name(p.id),['Einsätze','Passen','Pfeile','Ringe','Max.','%','Ø Pfeil','Ø Passe','Beste','Tiefste'],[[p.games.size,p.ends.length,p.count,p.count?p.rings:null,p.count*10,avg(p.count?p.avg*10:null),avg(p.avg),avg(p.count?p.avg*2:null),p.best,p.worst]]);
   }
  }
  return boards
 }
 const meta=d=>[d.title,d.club,d.date,d.place,d.league,d.season,d.dist+' m'].filter(Boolean).join('  ·  ');
 function csv(d,blocks){
  const cell=v=>{let s=String(v??'');if(typeof v==='string'&&/^\s*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
  const rows=[[meta(d)],...blocks.flatMap(b=>[[],[b.title],b.head,...b.body])];
  return '\ufeff'+rows.map(r=>r.map(cell).join(';')).join('\r\n')
 }
 // Uncompressed ZIP entries with CRC-32 for a dependency-free Open XML workbook.
 function zip(files){
  let data=[],dir=[],offset=0,size=0;const u=(v,n=4)=>Array.from({length:n},(_,i)=>(v>>>(8*i))&255),s=v=>u(v,2);
  for(const [path,str] of Object.entries(files)){
   const fn=utf(path),bytes=utf(str);let crc=-1;
   for(let b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
   let common=[...s(20),...s(0),...s(0),...s(0),...s(33),...u(~crc),...u(bytes.length),...u(bytes.length),...s(fn.length),...s(0)];
   let head=new Uint8Array([...u(0x04034b50),...common,...fn]),idx=new Uint8Array([...u(0x02014b50),...s(20),...common,...Array(10).fill(0),...u(offset),...fn]);
   data.push(head,bytes);dir.push(idx);offset+=head.length+bytes.length;size+=idx.length
  }
  return new Blob([...data,...dir,new Uint8Array([...u(0x06054b50),...u(0),...s(dir.length),...s(dir.length),...u(size),...u(offset),...s(0)])])
 }
 function xlsx(d,blocks){
  const base='http://schemas.openxmlformats.org/',rel=base+'officeDocument/2006/relationships',ns=base+'spreadsheetml/2006/main',rels=body=>'<Relationships xmlns="'+base+'package/2006/relationships">'+body+'</Relationships>';
  const escape=v=>String(v??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  let files={'_rels/.rels':rels('<Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/>')},sheets='',links='',types='',used=new Set();
  blocks.forEach(({title,head,body},i)=>{
   const id=i+1;let name=title.replace(/[\\/?*\[\]:']/g,' ').trim().slice(0,30)||'Daten',root=name,k=1;
   while(used.has(name.toLowerCase()))name=root.slice(0,24)+' '+(++k);used.add(name.toLowerCase());
   sheets+='<sheet name="'+escape(name)+'" sheetId="'+id+'" r:id="rId'+id+'"/>';
   links+='<Relationship Id="rId'+id+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+id+'.xml"/>';
   types+='<Override PartName="/xl/worksheets/sheet'+id+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
   const cols=head.map((x,j)=>'<col min="'+(j+1)+'" max="'+(j+1)+'" width="'+Math.min(50,Math.max(12,...[head,...body].map(r=>String(r[j]??'').length+3)))+'" customWidth="1"/>').join('');
   const rows=[[meta(d)],head,...body].map((row,r)=>'<row r="'+(r+1)+'">'+row.map((v,j)=>{
    let ref=String.fromCharCode(65+j)+(r+1);
    if(typeof v==='string'&&/^\d+,\d{2}$/.test(v)&&/^Ø|^%/.test(head[j]))v=Number(v.replace(',','.'));
    return '<c r="'+ref+'" '+(typeof v==='number'?'t="n"><v>'+v+'</v>':'t="inlineStr"><is><t>'+escape(v)+'</t></is>')+'</c>'
   }).join('')+'</row>').join('');
   files['xl/worksheets/sheet'+id+'.xml']='<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+cols+'</cols><sheetData>'+rows+'</sheetData></worksheet>'
  });
  files['xl/workbook.xml']='<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+sheets+'</sheets></workbook>';
  files['xl/_rels/workbook.xml.rels']=rels(links);
  files['[Content_Types].xml']='<Types xmlns="'+base+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+types+'</Types>';
  return zip(files)
 }
 function pdf(pages){
  const chunks=[],offsets=[0];let pos=0;
  function put(v){let bytes=typeof v==='string'?utf(v):v;chunks.push(bytes);pos+=bytes.length}
  function obj(i,body,bin){offsets[i]=pos;put(i+' 0 obj\n'+body);if(bin){put('\nstream\n');put(bin);put('\nendstream')}put('\nendobj\n')}
  put('%PDF-1.4\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,j)=>(3+3*j)+' 0 R').join(' ')+'] >>');
  pages.forEach((bytes,k)=>{
   const i=3+3*k;obj(i,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /F '+(i+1)+' 0 R >> >> /Contents '+(i+2)+' 0 R >>');
   obj(i+1,'<< /Type /XObject /Subtype /Image /ColorSpace /DeviceRGB /Width 1488 /Height 2105 /BitsPerComponent 8 /Filter /DCTDecode /Length '+bytes.length+' >>',bytes);
   const cmd=utf('q 595 0 0 842 0 0 cm /F Do Q');obj(i+2,'<< /Length '+cmd.length+' >>',cmd)
  });
  const start=pos;put('xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF');
  return new Blob(chunks)
 }
 async function printPages(d,blocks){
  const c=document.createElement('canvas');c.width=1488;c.height=2105;const x=c.getContext('2d');x.scale(2.5,2.5);
  const pages=[],ink='#13334e',accent='#17629b';let y=0,logo;
  if(d.logo?.startsWith('data:image/')){logo=new Image();logo.src=d.logo;try{await logo.decode()}catch{logo=null}}
  function text(s,l,t,size=10,bold=false,col=ink,max=535){x.fillStyle=col;x.font=(bold?'bold ':'')+size+'px Arial, sans-serif';x.fillText(s,l,t,max)}
  function finish(){if(!y)return;const data=c.toDataURL('image/jpeg',.92).split(',')[1];pages.push(Uint8Array.from(atob(data),v=>v.charCodeAt(0)))}
  function start(){
   finish();x.fillStyle='white';x.fillRect(0,0,596,842);x.fillStyle=accent;x.fillRect(30,26,535,3);
   text('SCHUSSZETTEL    /    LIGA     •     '+(d.closed?'ABSCHLUSS':'ZWISCHENSTAND'),30,47,9,true,accent);
   text(d.title,30,74,20,true,ink,445);text(meta({...d,title:''}),30,94,10,false,ink,450);
   if(logo)x.drawImage(logo,487,38,78,39);
   text('M = Fehlschuss    ·    Nur Summe = keine Einzelwerte    ·    Stechen separat',30,815,9,false,accent);
   text('Seite '+(pages.length+1),520,815,9,true);y=113
  }
  for(const b of blocks){
   const weights=b.head.map(t=>/Team|Name|Schütz|Begegnung|Match|Verein|Ergebnis|Aufstellung|Sieger/.test(t)?2.6:/^P\d$|^\d+$|^M$/.test(t)?0.87:1.45);
   const widths=weights.map(w=>535*w/LeagueRules.total(weights));
   function row(r,h=false,even=false){
    x.font='10px Arial';const lines=r.map((v,j)=>{if(h)return [String(v)];
     let l=[''];for(let letter of String(v??'–')){let k=l.length-1;if(x.measureText(l[k]+letter).width>widths[j]-8)l.push(letter);else l[k]+=letter}return l});
    let height=8+Math.max(...lines.map(l=>l.length))*13;
    if(!h&&y+height>791){start();title()}
    x.fillStyle=h?'#194d77':even?'#edf4fa':'#f9fbfd';x.fillRect(30,y,535,height);
    let at=30;lines.forEach((l,j)=>{l.forEach((v,k)=>text(v,at+4,y+14+k*13,9.5,h,h?'white':ink,widths[j]-7));at+=widths[j]});y+=height
   }
   function title(){text(b.title,30,y+14,14,true,accent);y+=24;row(b.head,true)}
   if(!y||b.page||y>699)start();title();
   b.body.forEach((r,i)=>row(r,false,i%2===0));if(!b.body.length){text('Keine gewerteten Einzelwerte vorhanden.',35,y+16);y+=23}y+=16
  }
  finish();c.width=1;return pdf(pages)
 }
 async function build(options,type){
  let {d}=options,blocks=report(options);
  let contents=type==='xlsx'?xlsx(d,blocks):type==='csv'?csv(d,blocks):await printPages(d,blocks);
  return new File([contents],'Liga-'+d.date+'-'+(options.scope.mi!=null?'Match-'+(options.scope.mi+1):options.scope.who?options.name(options.scope.who):options.scope.team!=null?options.team(options.scope.team):'Tag').replace(/[^a-zA-Z0-9äöüÄÖÜß-]/g,'_')+'.'+type,{type:{pdf:'application/pdf',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',csv:'text/csv;charset=utf-8'}[type]})
 }
 return {build,report}
})();
