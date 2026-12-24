/* Verbindungen und Sonntag: holt Kalender, Stundenplan und Polar über die Server-Funktion «push»
   und fragt am Sonntag kurz, was die Woche Festes bringt. Links und Schlüssel gehen direkt an den Server
   und werden hier nicht gespeichert. In den Daten (learn.x) stehen nur die gelesenen Termine. */
window.Connect=function(C,coach){
const {$,esc,add,diff,wdOf,TODAY,WD,MON,DL,DN,pl,ic}=C,X=()=>C.L().x,con=()=>X().con=X().con||{};
const OLDFN='Die Server-Funktion «push» ist noch die alte. Veröffentliche sie in Supabase neu, dann geht es.';
async function call(body){
 if(!C.online())return {error:'Melde dich zuerst an, sonst weiss der Server nicht, wem das gehört.'};
 const {data,error}=await C.fn(body);if(!error)return data||{};
 let m='';try{m=(await error.context.json()).error||''}catch(e){}
 return {error:m==='Unbekannt'?OLDFN:m||'Der Server ist gerade nicht erreichbar.'}}

/* ---------- Kalender und Stundenplan ---------- */
const FROM=add(TODAY,-1),TO=add(TODAY,42);
const cals=()=>(X().cal||{}).list||[];
const setCal=o=>{const x=X(),old=JSON.stringify(x.cal||{});x.cal=Object.assign({},x.cal,o);return JSON.stringify(x.cal)!==old};
const evOf=(ics,id)=>Cal.parse(ics,FROM,TO).slice(0,400).map(e=>Object.assign(e,{c:id}));
const evs=()=>((X().cal||{}).cal||{}).ev||[];
const takeIcs=(n,ics)=>setCal({[n]:Cal.school(ics,FROM,TO)});
/* Antwortet ein Kalender gerade nicht, bleiben seine letzten Termine stehen. Dateien bleiben immer. */
function takeCals(l){
 const files=cals().filter(c=>c.file),old=evs(),list=l.map(c=>{const was=cals().find(x=>x.id===c.id);return {id:c.id,name:c.name||c.text&&Cal.name(c.text)||was&&was.name||'Kalender',err:c.error||undefined}}).concat(files);
 const ev=l.flatMap(c=>c.text?evOf(c.text,c.id):old.filter(e=>e.c===c.id||!e.c&&c.id==='cal')).concat(files.flatMap(f=>old.filter(e=>e.c===f.id)));
 con().cal=l.length?1:files.length?2:undefined;return setCal({list,cal:{ev}})}
const cnt=id=>new Set(evs().filter(e=>!id||e.c===id).map(e=>e.d+e.t+(e.time||''))).size;
const found=n=>{const c=(X().cal||{})[n];return !c?'':n==='school'?pl(Object.keys(c.d||{}).length,'Schultag','Schultage')+' und '+pl(c.ev.filter(e=>e.ex).length,'Prüfung','Prüfungen')+' in den nächsten 6 Wochen':(cals().length>1?cals().length+' Kalender, ':'')+pl(cnt(),'Termin','Termine')+' in den nächsten 6 Wochen'};
/* b: {add:[{url,name}]}, {remove:id} oder {links:{school}}. Ohne b wird nur aufgefrischt. */
async function getCal(b){
 const d=await call(Object.assign({action:'cal'},b));if(d.error)return d;
 if(!d.cals&&b&&(b.add||b.remove))return {error:OLDFN};
 const before=JSON.stringify(con());let ch=takeCals(d.cals||(d.cal?[Object.assign({id:'cal',name:''},d.cal)]:[]));
 if(d.school){if(d.school.text)ch=takeIcs('school',d.school.text)||ch;else if(b&&b.links)return {error:d.school.error}}
 if(ch||JSON.stringify(con())!==before)C.saveL();return d}

/* ---------- Polar ---------- */
const SP={RUNNING:'Laufen',STRENGTH_TRAINING:'Krafttraining',SOCCER:'Fussball',FOOTBALL:'Fussball',CYCLING:'Velo',WALKING:'Gehen',SWIMMING:'Schwimmen',TREADMILL_RUNNING:'Laufen auf dem Band',ROAD_RUNNING:'Laufen',TRAIL_RUNNING:'Laufen im Gelände',CORE:'Rumpftraining',HIKING:'Wandern'};
const list=(o,k)=>Array.isArray(o)?o:o&&Array.isArray(o[k])?o[k]:[];
const isoMin=s=>{const m=String(s||'').match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?/);return m?Math.round((+m[1]||0)*60+(+m[2]||0)+(+m[3]||0)/60):0};
function takePolar(d){
 const dirty=new Set(),near=k=>k&&k<=TODAY&&diff(k,TODAY)<=7&&(C.DB().days[k]||diff(k,TODAY)<=1),by={};
 list(d.exercises,'exercises').forEach(e=>{const at=String(e.start_time||e['start-time']||''),k=at.slice(0,10),min=isoMin(e.duration);if(!near(k)||min<5)return;
  const raw=String(e.detailed_sport_info||e['detailed-sport-info']||e.sport||'').toUpperCase(),hr=e.heart_rate||e['heart-rate']||{};
  (by[k]=by[k]||[]).push({t:SP[raw]||SP[String(e.sport||'').toUpperCase()]||(raw?raw[0]+raw.slice(1).toLowerCase().replace(/_/g,' '):'Training'),time:at.slice(11,16)||'12:00',min,hr:hr.average||undefined})});
 for(const k in by){const r=C.day(k),l=by[k].sort((a,b)=>a.time<b.time?-1:1),o=(r.plan||[]).find(p=>p.tr==='fit');
  /* Das geplante Training hakt sich selbst ab, Fussball zählt für sich */
  const hit=o&&l.find(p=>p.min>=15&&!/Fussball|Gehen/.test(p.t));if(hit){hit.id=o.id;if(!r.done[o.id]){r.done[o.id]=Date.now();dirty.add(k)}}
  if(JSON.stringify(r.pol||[])!==JSON.stringify(l)){r.pol=l;dirty.add(k)}}
 list(d.sleep,'nights').forEach(n=>{const k=n.date,s=['light_sleep','deep_sleep','rem_sleep'].reduce((a,f)=>a+(+n[f]||0),0)||(Date.parse(n.sleep_end_time)-Date.parse(n.sleep_start_time))/1000;if(!near(k)||!(s>3600))return;
  const h=Math.round(s/360)/10,r=C.day(k);if(r.sl!==h&&(r.sl==null||r.slp)){r.sl=h;r.slp=1;dirty.add(k)}
  /* Einschlafen (sb, nach Mitternacht über 1440) und Aufwachen (se): Danach richtet sich der Tag, siehe night() in coach.js */
  const at=x=>{const m=String(x||'').match(/^(\d{4}-\d\d-\d\d)T(\d\d):(\d\d)/);return m&&[m[1],+m[2]*60+ +m[3]]},b=at(n.sleep_start_time),e=at(n.sleep_end_time);
  if(b&&e&&e[0]===k){const sb=b[1]+(b[0]===k?1440:0);if(b[0]>=add(k,-1)&&(r.sb!==sb||r.se!==e[1])){r.sb=sb;r.se=e[1];dirty.add(k)}}});
 list(d.recharge,'recharges').forEach(n=>{const k=n.date,v=+n.nightly_recharge_status;if(!near(k)||!(v>=1&&v<=6))return;const r=C.day(k),e=[15,30,50,65,80,95][v-1];if(r.en==null||r.enp&&r.en!==e){r.en=e;r.enp=1;dirty.add(k)}});
 dirty.forEach(k=>C.saveDay(k));return dirty.size}
async function getPolar(b){
 const d=await call(Object.assign({action:'polar'},b));if(d.error&&!d.state)return d;
 const s=d.state==='none'?undefined:d.state;if(con().polar!==s){con().polar=s;C.saveL()}
 if(d.state==='ok')d.new=takePolar(d);return d}

/* ---------- Ladekabel: Zwei Kurzbefehle melden Einschlafen und Aufwachen ---------- */
async function getPlug(b){
 const d=await call(Object.assign({action:'sleep'},b));if(d.error)return d;
 const on=d.state==='ok'?1:undefined;if(con().plug!==on){con().plug=on;C.saveL()}
 for(const k in d.nights||{}){const n=d.nights[k];if(k>TODAY||diff(k,TODAY)>7||n.s==null)continue;const r=C.day(k),pb=n.s+1440;if(r.pb!==pb||r.pw!==n.w){r.pb=pb;if(n.w==null)delete r.pw;else r.pw=n.w;C.saveDay(k)}}
 return d}
/* Im Hintergrund auffrischen, höchstens alle 30 Minuten. Fehlt am Morgen noch der Schlaf von Polar, alle 5 Minuten. */
let last=0;
async function refresh(force){
 const c=con(),url=v=>v===1;if(!C.online()||!force&&Date.now()-last<((c.polar&&C.rec(TODAY).se==null||c.plug&&C.rec(TODAY).pw==null)&&new Date().getHours()<14?3e5:18e5))return;if(!url(c.cal)&&!url(c.school)&&!c.polar&&!c.plug)return;last=Date.now();
 if(c.plug)getPlug().then(()=>C.soft()).catch(()=>{}); /* zuerst: geht am schnellsten */
 try{await Promise.all([url(c.cal)||url(c.school)?getCal():0,c.polar?getPolar():0]);C.soft()}catch(e){}}

/* ---------- Karte unter «Mehr» ---------- */
const fixes=()=>C.items().filter(x=>x.k==='fix');
const fixT=x=>(x.wd||[]).map(d=>DN[d]).join(' und ')+(x.time?', '+x.time+(x.to?' bis '+x.to:'')+' Uhr':'')+(x.from&&x.from>TODAY?', ab '+C.nice(x.from):'')+(x.until?', bis '+C.nice(x.until):'');
const count=()=>{const c=con();return [c.cal,c.school,c.polar==='ok',c.plug].filter(Boolean).length};
function links(){
 const c=con(),r=(i,t,s,a,on)=>'<div class="it"><span class="ico">'+ic(i)+'</span><button class="tx" data-act="'+a+'">'+t+'<small>'+esc(s)+'</small></button><span class="st'+(on?' on':'')+'">'+(on?'verbunden':'verbinden')+'</span></div>';
 return C.card('','',r('cal','Deine Kalender',c.cal?found('cal'):'Deine Termine kommen von selbst in den Plan','conCal',c.cal)+r('brain','Stundenplan und Prüfungen',c.school?found('school'):'Abo aus schulNetz','conSchool',c.school)+r('gym','Polar Flow',c.polar==='ok'?'Training und Schlaf kommen von selbst':c.polar?'Noch nicht angemeldet':'Training und Schlaf','conPolar',c.polar==='ok')+r('moon','Ladekabel am Bett',c.plug?'Meldet von selbst, wann du schläfst und aufstehst':'Wecker nach 8 Stunden und Tag ab dem Aufstehen','conPlug',c.plug))}
function terms(){return mine()+C.card('Als Liste einfügen','','<p class="mute small" style="margin-bottom:10px">Eine Zeile pro Termin, einmalig oder jede Woche. Du kannst auch eine ganze Liste einfügen.</p><form data-form="fixAdd"><textarea name="t" class="grow" rows="5" aria-label="Termine, eine Zeile pro Termin" placeholder="Jeden Dienstag 19 bis 20:30 Uhr Fussballtraining&#10;Match Samstag 14 Uhr&#10;12.1. 16:30 Zahnarzt"></textarea><button class="btn pri wide" style="margin-top:8px">Alle eintragen</button></form>')}
/* Was schon eingetragen ist: zuerst jede Woche, dann die nächsten einzelnen Termine */
let allEv=false;
const line=(x,act)=>'<div class="it"><span class="clk">'+ic('clock')+'</span><button class="tx" data-act="edit" data-id="'+esc(x.id)+'">'+esc(x.t)+'<small>'+esc(whenT(x))+'</small></button>'+(act||'')+'</div>';
const whenT=x=>x.k==='fix'?'Jeden '+fixT(x):x.k==='habit'?((x.days&&x.days.length?'Jeden '+x.days.map(d=>DN[d]).join(' und '):'Jeden Tag')+(x.time?', '+x.time+' Uhr':'')):C.nice(x.date)+(x.time?', '+x.time+(x.to?' bis '+x.to:'')+' Uhr':'');
function mine(){const f=fixes(),e=C.items().filter(x=>x.k==='event'&&x.date>=TODAY).sort((a,b)=>a.date+(a.time||'')<b.date+(b.time||'')?-1:1),n=allEv?e.length:6;
 return C.card('Deine Termine','<button class="btn" data-act="add">'+ic('plus')+' Neu</button>',(f.length?'<div class="sec">Jede Woche</div>'+f.map(x=>line(x)).join(''):'')+(e.length?'<div class="sec" style="margin-top:16px">Einzelne Termine</div>'+e.slice(0,n).map(x=>line(x)).join('')+(e.length>n?'<button class="linkbtn" data-act="evAll">Alle '+e.length+' zeigen</button>':''):'')||'<p class="empty">Noch nichts eingetragen.</p>')}
const step=l=>'<ol class="pll" style="font-size:15.5px;margin:0 0 12px">'+l.map(x=>'<li>'+x+'</li>').join('')+'</ol>';
const icsBtn=n=>'<label class="btn wide">Lieber eine .ics-Datei wählen<input type="file" accept=".ics,text/calendar" data-ics="'+n+'" hidden></label>';
const PRIV='<p class="small mute" style="margin-top:8px">Der Link geht direkt auf deinen Server. Er steht nicht im Code, und niemand sonst sieht ihn.</p>';
function schoolSheet(){const on=con().school;
 C.openSheet(C.bh('Stundenplan und Prüfungen')+(on?'<p class="mute">'+found('school')+'.</p>':'')+step(['Melde dich auf der Webseite deiner Schule im Portal (schulNetz) an.','Scrolle auf der Startseite ganz nach unten. Dort steht das Stundenplan-Abo. Gib es frei und lass dir die E-Mail senden.','Kopiere den Link aus der E-Mail und füge ihn hier ein.'])
  +'<form data-form="conLink"><input class="in" name="t" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Link einfügen" aria-label="Kalender-Link">'+PRIV+'<div class="stack2"><button class="btn pri wide">Verbinden</button></div></form><p class="msg" id="conMsg" role="status"></p><div class="stack2">'+icsBtn('school')+(on?'<button class="linkbtn" data-act="conOff">Verbindung trennen</button>':'')+'</div>')}
/* Mehrere Kalender: Liste, darunter ein Feld für beliebig viele Links */
function calSheet(text){
 const l=cals();
 C.openSheet(C.bh('Deine Kalender')+l.map(c=>'<div class="it"><span class="ico">'+ic('cal')+'</span><span class="tx">'+esc(c.name)+'<small>'+(c.err?esc(c.err)+' Ich zeige den letzten Stand.':pl(cnt(c.id),'Termin','Termine')+' in den nächsten 6 Wochen'+(c.file?' (Datei)':''))+'</small></span><button class="x" data-act="calDel" data-id="'+esc(c.id)+'" aria-label="'+esc(c.name)+' trennen">'+ic('x')+'</button></div>').join('')
  +'<form data-form="calAdd"><label class="fld">'+(l.length?'Weitere Kalender':'Links zu deinen Kalendern')+'<textarea name="t" class="grow" rows="3" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Ein Link pro Zeile">'+esc(text||'')+'</textarea></label>'+PRIV+'<p class="msg" id="conMsg" role="status"></p><div class="stack2"><button class="btn pri wide">Verbinden</button></div></form>'
  +'<details class="note" style="margin-top:12px"'+(l.length?'':' open')+'><summary>So bekommst du den Link: iCloud</summary>'+step(['Öffne auf dem iPhone die App Kalender und tippe unten auf «Kalender».','Tippe neben dem Kalender auf das kleine i und schalte «Öffentlicher Kalender» ein.','Tippe auf «Link teilen», dann auf «Kopieren».'])+'</details>'
  +'<details class="note"><summary>So bekommst du den Link: Google</summary>'+step(['Öffne am PC calendar.google.com und klicke links beim Kalender auf die drei Punkte, dann auf «Einstellungen und Freigabe».','Scrolle zu «Kalender integrieren».','Kopiere «Privatadresse im iCal-Format». Die öffentliche Adresse geht nicht, solange der Kalender privat ist.'])+'</details>'
  +'<p class="small mute">Verbinde nur deine eigenen Kalender. Polar-Kalender brauchst du nicht, deine Trainings kommen über Polar Flow. Gleiche Termine aus zwei Kalendern zählen nur einmal.</p><div class="stack2">'+icsBtn('cal')+'</div>')}
const msg=(t,e)=>{if($('conMsg')){$('conMsg').textContent=t;$('conMsg').classList.toggle('err',!!e)}};
const CB=()=>C.url+'/functions/v1/push';
function polarSheet(){
 const s=con().polar;
 C.openSheet(C.bh('Polar Flow')+(s==='ok'?'<p class="mute">Verbunden. Neue Trainings haken sich selbst ab, dein Schlaf steht unter «Mehr». Es kommt nur, was deine Uhr nach dem Verbinden überträgt.</p><p class="msg" id="conMsg" role="status"></p><div class="stack2"><button class="btn pri wide" data-act="polNow">Jetzt abrufen</button><button class="linkbtn" data-act="polOff">Verbindung trennen</button></div>'
  :step(['Öffne <a class="tl" target="_blank" rel="noopener" href="https://admin.polaraccesslink.com">admin.polaraccesslink.com</a> und melde dich mit deinem Polar-Konto an.','Erstelle dort einen Client. Der Name ist egal. Bei der Rückkehr-Adresse (Redirect URL) fügst du die Adresse hier unten ein.','Kopiere «Client ID» und «Client Secret» in die beiden Felder.'])
  +'<button class="btn wide" data-act="polCopy">Rückkehr-Adresse kopieren</button><form data-form="polar"><label class="fld">Client ID<input class="in" name="id" autocomplete="off" autocapitalize="off" spellcheck="false"></label><label class="fld">Client Secret<input class="in" name="secret" type="password" autocomplete="off"></label><div class="stack2"><button class="btn pri wide">Weiter zur Anmeldung bei Polar</button></div></form><p class="msg" id="conMsg" role="status"></p><div id="polGo"></div>'))}
let plugL='';
async function plugSheet(b){
 C.openSheet(C.bh('Ladekabel am Bett')+'<p class="mute">Einen Moment…</p>');const d=await getPlug(Object.assign({on:1},b));if($('sheet').hidden)return;
 if(d.error){C.openSheet(C.bh('Ladekabel am Bett')+'<p class="mute">'+esc(d.error)+'</p>');return}
 plugL=d.link;const l=d.last,z=l&&new Date(l.at);
 C.openSheet(C.bh('Ladekabel am Bett')+'<p class="mute">Einstecken heisst schlafen, ausstecken heisst wach. Der Wecker klingelt 8 Stunden nach dem Einschlafen, an freien Tagen nie vor deiner normalen Zeit, und dein Tag beginnt, wenn du wirklich aufstehst. An Schultagen gilt deine feste Zeit.</p><p class="small" style="margin:10px 0"><b>Letztes Signal:</b> '+(l?(l.e==='s'?'eingesteckt':'ausgesteckt')+', '+C.nice(C.key(z))+' um '+z.toTimeString().slice(0,5)+' Uhr':'noch keines')+'</p>'
 +'<p class="small" style="margin:10px 0"><b>Notfall-Wecker ohne Internet:</b> Stell in der Uhr-App einen Wecker auf 8:30 und nenn ihn «Notfall». Die Automation schaltet ihn ein, bevor sie das Internet braucht, und wieder aus, sobald der richtige Wecker läuft.</p>'
 +'<div class="fld">1. Beim Einstecken</div>'+step(['Kopiere den Link hier unten.','App «Kurzbefehle», unten «Automation», dann «+», dann «Ladegerät». Wähle «Ist verbunden» und «Sofort ausführen», dann «Weiter» und «Neue leere Automation».','Such nach «Wecker» und nimm die Aktion, die einen Wecker ein- oder ausschaltet. Wähle «Notfall» und «ein». Sie steht ganz oben.','Aktion «Inhalte von URL abrufen»: Link einsetzen.','Aktion «Zahlen aus Eingabe abrufen».','Aktion «Wenn»: Zahlen «ist grösser als» 0.','Zwischen «Wenn» und «Sonst»: Aktion «Timer starten», als Dauer die Variable «Zahlen» wählen, Einheit Minuten.','Ganz unten, nach «Ende von Wenn»: nochmals die Wecker-Aktion, aber «Notfall» und «aus».'])
 +'<button class="btn wide" data-act="plugC" data-e="s">Link fürs Einstecken kopieren</button><div class="fld">2. Beim Ausstecken</div>'+step(['Kopiere den zweiten Link.','Nochmals «+», «Ladegerät», aber «Ist getrennt» und «Sofort ausführen».','Zuerst die Wecker-Aktion: «Notfall» und «aus».','Aktion «Inhalte von URL abrufen»: zweiten Link einsetzen.','Darunter die Aktion «App öffnen» mit Polar Flow, damit die Uhr ihre Daten schickt.'])
 +'<button class="btn wide" data-act="plugC" data-e="w">Link fürs Ausstecken kopieren</button><div class="fld">3. Testen</div><p class="mute small">Tippe auf den Knopf und steck das Kabel ein. Nach einer Minute muss der Timer klingeln. Erlaube dabei alles, was das iPhone fragt. Lass deinen normalen Wecker an Schultagen trotzdem an.</p><div class="stack2"><button class="btn pri wide" data-act="plugT">'+(b&&b.test?'Test läuft 10 Minuten, jetzt einstecken':'Test starten')+'</button><button class="linkbtn" data-act="plugOff">Links löschen</button></div><p class="msg" id="conMsg" role="status"></p>')}
/* Ein Termin aus dem Kalender: beachten oder nicht */
function extSheet(id){const x=coach.findExt(id);if(!x)return;C.openSheet(C.bh(esc(x.t))+'<p class="mute">'+C.nice(x.date)+(x.time?', '+x.time+' bis '+x.to+' Uhr':'')+'. Kommt aus '+(x.src==='school'?'deinem Stundenplan':'deinem Kalender'+(cals().find(c=>c.id===x.c)?' «'+esc(cals().find(c=>c.id===x.c).name)+'»':''))+'. Ändern kannst du ihn dort.</p><div class="stack2"><button class="btn wide" data-act="extHide" data-t="'+esc(x.t)+'">Termine mit diesem Namen nicht beachten</button><button class="linkbtn" data-act="close">Schliessen</button></div>')}

/* ---------- Sonntag: die neue Woche in zwei Minuten ---------- */
const due=()=>{const m=WD===6&&C.hour()>=12?add(MON,7):WD===0?MON:null;return m&&!(X().wo||{})[m]?m:null};
let wk=MON,neu=[],sunBad=[];
const days=()=>[0,1,2,3,4,5,6].map(i=>add(wk,i)).filter(k=>k>=TODAY);
const title=()=>wk>MON?'Nächste Woche':'Diese Woche';
const prev=fix=>'<div class="wkp">'+days().map(k=>'<div><b>'+DN[wdOf(k)]+'</b><p>'+coach.daySum(k,fix).map((t,i)=>i?esc(t):'<span class="mute">'+esc(t)+'</span>').join('<br>')+'</p></div>').join('')+'</div>';
function sunday(m){wk=m||due()||(WD>=4?add(MON,7):MON);neu=[];
 C.openSheet(C.bh(title())+'<p class="mute">Das weiss ich schon:</p>'+prev(1)+'<label class="fld">Kommt noch etwas Festes dazu?<textarea id="sunT" class="grow" rows="4" placeholder="Match Samstag 14 Uhr&#10;Zahnarzt Dienstag 16:30&#10;Geschichte Prüfung am Donnerstag"></textarea></label><p class="small mute">Mit dem Mikrofon auf der Tastatur kannst du es einfach sagen.</p><div class="stack2"><button class="btn pri wide" data-act="sunGo">Woche bauen</button></div>')}
function built(){C.openSheet(C.bh(title()+' steht')+(sunBad.length?'<div class="note"><b>Nicht verstanden</b>'+sunBad.map(b=>'<p class="small" style="margin-top:6px">«'+esc(b[0].slice(0,80))+'»: '+b[1]+'</p>').join('')+'<button class="btn" data-act="sunBack">Verbessern</button></div>':'')+(neu.length?'<p class="mute small">Neu eingetragen:</p>'+neu.map(x=>'<div class="it"><span class="tx">'+esc(x.t)+'<small>'+esc(whenT(x))+'</small></span><button class="x" data-act="sunDel" data-id="'+x.id+'" aria-label="'+esc(x.t)+' entfernen">'+ic('x')+'</button></div>').join(''):'')+prev(0)+'<div class="stack2"><button class="btn pri wide" data-act="sunOk">Passt so</button><button class="linkbtn" data-act="sunBack">Etwas fehlt noch</button></div>')}
/* Eine Zeile so aufräumen, dass auch eingefügte Listen gelesen werden: «Sa, 09.01.27, 14.00, Match» */
const MO=['jan','feb','mär','apr','mai','jun','jul','aug','sep','okt','nov','dez'],LONG={mo:'Montag',di:'Dienstag',mi:'Mittwoch',do:'Donnerstag',fr:'Freitag',sa:'Samstag',so:'Sonntag'};
function tidy(l){
 l=l.replace(/[;,\t|]+/g,' ').replace(/^\s*[-•*]\s*/,'').replace(/\b(\d{4})-(\d\d)-(\d\d)\b/g,(_,y,m,d)=>+d+'.'+ +m+'.'+y)
  .replace(/(\d{1,2})\.\s*(jan|feb|mär|apr|mai|jun|jul|aug|sep|okt|nov|dez)[a-zä]*\.?(?:\s+(20\d\d))?(?=\s|$)/gi,(_,d,m,y)=>d+'.'+(MO.indexOf(m.toLowerCase())+1)+'.'+(y||''))
  .replace(/\b(\d{1,2})\.\s?(\d{1,2})\.\s?(\d\d)(?=\s|$)/g,'$1.$2.20$3').replace(/([^\d\s]{3})\.\s+/g,'$1 ').replace(/\s+/g,' ').trim();
 /* Steht ein Datum da, braucht es den Wochentag nicht */
 if(/\d{1,2}\.\s?\d{1,2}\.(20\d\d)?(\s|$)/.test(l)&&!/\bjede[nrs]?\b|tags\b/i.test(l))l=l.replace(/(^|\s)(?:am\s+)?(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|mo|di|mi|do|fr|sa|so)\.?(?=\s+(?:den\s+)?\d)/i,'$1').replace(/(^|\s)den(?=\s\d)/i,'$1').trim();
 return l.replace(/^(mo|di|mi|do|fr|sa|so)\.?(?=\s+\d)/i,x=>LONG[x.slice(0,2).toLowerCase()])}
const same=p=>C.items().find(x=>x.k===p.k&&x.t.toLowerCase()===p.t.toLowerCase()&&(x.time||'')===(p.time||'')&&(p.k==='fix'?String(x.wd)===String(p.wd):p.k==='habit'?String(x.days||'')===String(p.days||''):x.date===p.date));
/* Text verstehen, Zeile für Zeile. strict: Ohne Tag ist es kein Termin. first: Tag für Aufgaben ohne Tag */
function take(text,first,strict){
 const neu=[],bad=[];let old=0;
 for(const raw of String(text).split('\n')){if(!raw.trim())continue;const l=tidy(raw),ps=C.parse(l);
  if(!ps.length){bad.push([raw.trim(),'Hier fehlt der Name.']);continue}
  for(const p of ps){const one=p.k!=='habit'&&p.k!=='fix',gone=one&&p.date<TODAY,none=one&&p.date===TODAY&&!/heute/i.test(l)&&!/\d\.\s?\d/.test(l.replace(/\d{1,2}\.\d\d\s*uhr/i,''));
   if(gone){bad.push([raw.trim(),'Dieses Datum ist vorbei.']);break}
   if(none&&(strict||p.time)){bad.push([raw.trim(),'Welcher Tag?']);break}
   if(one&&(strict||p.time||/pr[üu]fung|\btest\b/i.test(p.t)))p.k='event';if(none&&first&&first>TODAY)p.date=first;if(strict&&p.k==='habit'&&p.time){p.k='fix';p.wd=p.days&&p.days.length?p.days:[0,1,2,3,4,5,6];delete p.days}if(p.k==='habit')delete p.date;
   if(same(p)){old++;continue}neu.push(C.saveNew(p))}}
 return {neu,bad,old}}
let last1={neu:[],bad:[],old:0};
function result(){const r=last1;C.openSheet(C.bh(r.neu.length?pl(r.neu.length,'Termin','Termine')+' eingetragen':'Noch nichts eingetragen')+(r.old?'<p class="mute small">'+(r.old===1?'Einer war':r.old+' waren')+' schon eingetragen.</p>':'')
 +(r.bad.length?'<div class="note" style="margin-top:10px"><b>'+(r.bad.length===1?'Eine Zeile habe':r.bad.length+' Zeilen habe')+' ich nicht verstanden</b>'+r.bad.map(b=>'<p class="small" style="margin-top:6px">«'+esc(b[0].slice(0,80))+'»: '+b[1]+'</p>').join('')+'<form data-form="fixBad"><textarea name="t" class="grow" rows="'+Math.min(8,r.bad.length+1)+'" aria-label="Zeilen verbessern" style="margin-top:10px">'+esc(r.bad.map(b=>b[0]).join('\n'))+'</textarea><button class="btn wide">Verbessert, nochmals versuchen</button></form></div>':'')
 +r.neu.map(x=>line(x,'<button class="x" data-act="fixDel" data-id="'+x.id+'" aria-label="'+esc(x.t)+' entfernen">'+ic('x')+'</button>')).join('')+'<div class="stack2"><button class="btn pri wide" data-act="close">Fertig</button></div>')}
const pill=()=>{const m=due();return m?'<section class="card nowc"><h2>'+(m>MON?'Nächste Woche':'Diese Woche')+' in 2 Minuten</h2><p class="mute" style="margin:6px 0 12px">Sag mir kurz, was Festes ansteht. Den Rest plane ich.</p><button class="btn pri wide" data-act="sun">Woche bauen</button></section>':''};

const ACT={
 conCal:()=>calSheet(),conSchool:()=>schoolSheet(),conPolar:()=>polarSheet(),conPlug:()=>plugSheet(),plugT:()=>plugSheet({test:1}),
 plugC:async d=>{try{await navigator.clipboard.writeText(plugL+d.e);C.toast('Kopiert. Behalte den Link für dich.')}catch(e){msg(plugL+d.e)}},
 plugOff:async()=>{const d=await getPlug({off:1});if(d.error){msg(d.error,1);return}C.closeSheet();C.render();C.toast('Gelöscht. Entferne auch die beiden Automationen.')},
 conOff:async()=>{if(con().school===1){const d=await getCal({links:{school:''}});if(d.error){msg(d.error,1);return}}const x=X();delete x.con.school;if(x.cal)delete x.cal.school;C.saveL();C.closeSheet();C.render();C.toast('Getrennt.')},
 calDel:async(d,b)=>{const c=cals().find(x=>x.id===d.id);if(!c)return;if(!b.dataset.sure){b.dataset.sure=1;msg('Tippe nochmals auf das Kreuz, um «'+c.name+'» zu trennen.');return}
  if(c.file){const list=cals().filter(x=>x!==c);setCal({list,cal:{ev:evs().filter(e=>e.c!==c.id)}});if(!list.length)delete con().cal;C.saveL()}else{msg('Einen Moment…');const r=await getCal({remove:c.id});if(r.error){msg(r.error,1);return}}
  C.render();calSheet();C.toast('«'+c.name+'» ist getrennt.')},
 polCopy:async()=>{try{await navigator.clipboard.writeText(CB());C.toast('Kopiert.')}catch(e){msg(CB())}},
 polNow:async()=>{msg('Einen Moment…');const d=await getPolar();if(d.error)msg(d.error,1);else if(d.state!=='ok')polarSheet();else{msg(d.new?'Neue Daten sind da.':'Alles aktuell.');C.soft()}},
 polOff:async()=>{const d=await getPolar({off:1});if(d.error){msg(d.error,1);return}C.closeSheet();C.render();C.toast('Getrennt.')},
 extHide:d=>{const x=X();x.hide=[...new Set((x.hide||[]).concat(d.t.toLowerCase()))];C.saveL();C.closeSheet();C.render();C.toast('Diese Termine zählen nicht mehr.')},
 evAll:()=>{allEv=true;C.render()},fixDel:d=>{const x=C.it(d.id);if(x){x.del=1;C.put(x);C.saveL();C.render()}last1.neu=last1.neu.filter(n=>n.id!==d.id);result()},
 unhide:()=>{X().hide=[];C.saveL();C.render();C.toast('Alle Termine zählen wieder.')},
 sun:d=>sunday(d.m),sunBack:()=>{const n=neu,t=sunBad.map(b=>b[0]).join('\n');sunday(wk);neu=n;$('sunT').value=t},
 sunGo:()=>{const t=$('sunT').value.trim();sunBad=[];if(t){const r=take(t,wk);neu=neu.concat(r.neu);sunBad=r.bad;C.saveL()}built()},
 sunDel:d=>{const x=C.it(d.id);if(x){x.del=1;C.put(x);C.saveL()}neu=neu.filter(n=>n.id!==d.id);built()},
 sunOk:()=>{const x=X();x.wo={[wk]:1};C.saveL();C.closeSheet();C.week(wk);C.toast('Deine Woche steht. Jeden Morgen kommt der Tag als Mitteilung.')}};
const FORM={
 fixAdd:f=>{const t=new FormData(f).get('t');if(!t.trim())return;last1=take(t,null,1);C.saveL();C.render();result()},
 fixBad:f=>{const r=take(new FormData(f).get('t'),null,1);last1={neu:last1.neu.concat(r.neu),bad:r.bad,old:last1.old+r.old};C.saveL();C.render();result()},
 conLink:async f=>{const t=new FormData(f).get('t').trim();if(!t)return msg('Füge zuerst den Link ein.',1);msg('Ich lese den Stundenplan…');
  const d=await getCal({links:{school:t}});if(d.error){msg(d.error,1);return}con().school=1;C.saveL();C.closeSheet();C.render();C.toast('Verbunden: '+found('school')+'.')},
 calAdd:async f=>{const t=new FormData(f).get('t'),l=[...new Set(t.match(/(?:webcals?|https?):\/\/[^\s<>"]+/gi)||[])];if(!l.length)return msg(t.trim()?'Darin ist kein Link. Er beginnt mit webcal:// oder https://.':'Füge zuerst einen Link ein.',1);msg(l.length>1?'Ich lese '+l.length+' Kalender…':'Ich lese den Kalender…');
  const d=await getCal({add:l.map(url=>({url}))});if(d.error){msg(d.error,1);return}
  const bad=l.map((u,i)=>[u,(d.added[i]||{}).error]).filter(x=>x[1]),ok=l.length-bad.length;C.render();calSheet(bad.map(x=>x[0]).join('\n'));
  if(bad.length)msg((ok?pl(ok,'Kalender','Kalender')+' verbunden. ':'')+(bad.length===1?'Dieser Link ging nicht: ':'Diese '+bad.length+' Links gingen nicht: ')+[...new Set(bad.map(x=>x[1]))].join(' '),1);else C.toast(pl(ok,'Kalender','Kalender')+' verbunden.')},
 polar:async f=>{const d=new FormData(f),id=d.get('id').trim(),secret=d.get('secret').trim();if(!id||!secret)return msg('Beide Felder braucht es.',1);msg('Einen Moment…');
  const r=await getPolar({id,secret,login:1});if(r.error||!/^https:\/\/flow\.polar\.com\//.test(r.url||'')){msg(r.error||'Das hat nicht geklappt.',1);return}
  msg('Tippe jetzt auf den Knopf und erlaube den Zugriff. Danach kommst du zurück.');$('polGo').innerHTML='<a class="btn pri wide" style="text-decoration:none" href="'+esc(r.url)+'">Bei Polar anmelden</a>'}};
document.addEventListener('change',async e=>{const n=e.target.dataset&&e.target.dataset.ics,f=n&&e.target.files[0];if(!f)return;
 const t=await f.text();if(!/^\s*\uFEFF?BEGIN:VCALENDAR/.test(t)){msg('Das ist keine Kalender-Datei.',1);return}if(n==='school'){takeIcs(n,t);con().school=2}else{const id='f'+Date.now().toString(36);setCal({list:cals().concat({id,name:Cal.name(t)||f.name.replace(/\.ics$/i,''),file:1}),cal:{ev:evs().concat(evOf(t,id))}});con().cal=con().cal||2}C.saveL();C.closeSheet();C.render();C.toast('Gelesen: '+found(n)+'.')});
/* Das Feld wächst mit den Zeilen */
document.addEventListener('input',e=>{const t=e.target;if(t.classList&&t.classList.contains('grow')){t.style.height='auto';t.style.height=Math.min(t.scrollHeight+2,innerHeight*.6)+'px'}});
/* Rückkehr von der Anmeldung bei Polar */
const back=h=>{const m={ok:'Polar ist verbunden.',abgelaufen:'Die Anmeldung hat zu lange gedauert. Versuch es nochmals.',zustimmung:'Polar braucht noch deine Zustimmung. Bestätige sie im Polar-Konto und versuch es nochmals.',fehler:'Polar hat die Anmeldung abgelehnt. Prüfe Client ID und Secret.'}[h];if(!m)return;C.toast(m);if(h==='ok'){con().polar='ok';C.saveL()}};
return {ACT,FORM,getPlug,links,terms,count,refresh,extSheet,pill,back,sunday,hiddenN:()=>(X().hide||[]).length,takePolar}};
