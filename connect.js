/* Verbindungen und Sonntag: holt Kalender, Stundenplan und Polar über die Server-Funktion «push»
   und fragt am Sonntag kurz, was die Woche Festes bringt. Links und Schlüssel gehen direkt an den Server
   und werden hier nicht gespeichert. In den Daten (learn.x) stehen nur die gelesenen Termine. */
window.Connect=function(C,coach){
const {$,esc,add,diff,wdOf,TODAY,WD,MON,DL,DN,pl,ic}=C,X=()=>C.L().x,con=()=>X().con=X().con||{};
const OLDFN='Die Server-Funktion «push» ist noch die alte. Veröffentliche sie in Supabase neu, dann geht es.';
async function call(body){
 if(!C.online())return {error:'Melde dich zuerst an, sonst weiss der Server nicht, wem der Kalender gehört.'};
 const {data,error}=await C.fn(body);if(!error)return data||{};
 let m='';try{m=(await error.context.json()).error||''}catch(e){}
 return {error:m==='Unbekannt'?OLDFN:m||'Der Server ist gerade nicht erreichbar.'}}

/* ---------- Kalender und Stundenplan ---------- */
const FROM=add(TODAY,-1),TO=add(TODAY,42);
function takeIcs(n,ics){
 const x=X(),r=n==='school'?Cal.school(ics,FROM,TO):{ev:Cal.parse(ics,FROM,TO).slice(0,400)};
 const old=JSON.stringify((x.cal||{})[n]||null);x.cal=Object.assign({},x.cal,{[n]:r});return JSON.stringify(r)!==old}
const found=n=>{const c=(X().cal||{})[n];return c?n==='school'?pl(Object.keys(c.d||{}).length,'Schultag','Schultage')+' und '+pl(c.ev.filter(e=>e.ex).length,'Prüfung','Prüfungen')+' in den nächsten 6 Wochen':pl(new Set(c.ev.map(e=>e.d+e.t)).size,'Termin','Termine')+' in den nächsten 6 Wochen':''};
async function getCal(links){
 const d=await call(links?{action:'cal',links}:{action:'cal'});if(d.error)return d.error;let err='',ch=false;
 for(const n of ['cal','school']){const s=d[n];if(!s)continue;if(s.error){if(!links||n in links)err=s.error}else if(s.text)ch=takeIcs(n,s.text)||ch}
 if(ch){C.saveL()}return err}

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
  const h=Math.round(s/360)/10,r=C.day(k);if(r.sl!==h&&(r.sl==null||r.slp)){r.sl=h;r.slp=1;dirty.add(k)}});
 list(d.recharge,'recharges').forEach(n=>{const k=n.date,v=+n.nightly_recharge_status;if(!near(k)||!(v>=1&&v<=6))return;const r=C.day(k),e=[15,30,50,65,80,95][v-1];if(r.en==null||r.enp&&r.en!==e){r.en=e;r.enp=1;dirty.add(k)}});
 dirty.forEach(k=>C.saveDay(k));return dirty.size}
async function getPolar(b){
 const d=await call(Object.assign({action:'polar'},b));if(d.error&&!d.state)return d;
 const s=d.state==='none'?undefined:d.state;if(con().polar!==s){con().polar=s;C.saveL()}
 if(d.state==='ok')d.new=takePolar(d);return d}

/* Im Hintergrund auffrischen, höchstens alle 30 Minuten */
let last=0;
async function refresh(force){
 const c=con(),url=v=>v===1;if(!C.online()||!force&&Date.now()-last<18e5)return;if(!url(c.cal)&&!url(c.school)&&!c.polar)return;last=Date.now();
 try{await Promise.all([url(c.cal)||url(c.school)?getCal():0,c.polar?getPolar():0]);C.soft()}catch(e){}}

/* ---------- Karte unter «Mehr» ---------- */
const fixes=()=>C.items().filter(x=>x.k==='fix');
const fixT=x=>(x.wd||[]).map(d=>DN[d]).join(' und ')+(x.time?', '+x.time+(x.to?' bis '+x.to:'')+' Uhr':'')+(x.from&&x.from>TODAY?', ab '+C.nice(x.from):'')+(x.until?', bis '+C.nice(x.until):'');
function card(){
 const c=con(),r=(i,t,s,a,on)=>'<div class="it"><span class="ico">'+ic(i)+'</span><button class="tx" data-act="'+a+'">'+t+'<small>'+esc(s)+'</small></button><span class="st'+(on?' on':'')+'">'+(on?'verbunden':'verbinden')+'</span></div>';
 return C.card('Verbindungen','einmal einrichten',r('cal','iPhone-Kalender',c.cal?found('cal'):'Deine Termine kommen von selbst in den Plan','conCal',c.cal)+r('brain','Stundenplan und Prüfungen',c.school?found('school'):'Abo aus schulNetz','conSchool',c.school)+r('gym','Polar Flow',c.polar==='ok'?'Training und Schlaf kommen von selbst':c.polar?'Noch nicht angemeldet':'Training und Schlaf','conPolar',c.polar==='ok'))
 +C.card('Feste Termine','jede Woche',fixes().map(x=>'<div class="it"><span class="clk">'+ic('clock')+'</span><button class="tx" data-act="edit" data-id="'+esc(x.id)+'">'+esc(x.t)+'<small>'+esc(fixT(x))+'</small></button></div>').join('')+'<p class="mute small" style="margin:6px 0 10px">Schreib es so, wie du es sagen würdest.</p><form data-form="fixAdd"><textarea name="t" rows="2" aria-label="Fester Termin" placeholder="Jeden Dienstag und Donnerstag 19 bis 20:30 Uhr Fussballtraining ab 12.1."></textarea><button class="btn wide" style="margin-top:8px">Eintragen</button></form>')}
const step=l=>'<ol class="pll" style="font-size:15.5px;margin:0 0 12px">'+l.map(x=>'<li>'+x+'</li>').join('')+'</ol>';
function calSheet(n){
 const on=con()[n],sc=n==='school';
 C.openSheet(C.bh(sc?'Stundenplan und Prüfungen':'iPhone-Kalender')+(on?'<p class="mute">'+found(n)+'.</p>':'')+step(sc?['Melde dich auf der Webseite deiner Schule im Portal (schulNetz) an.','Scrolle auf der Startseite ganz nach unten. Dort steht das Stundenplan-Abo. Gib es frei und lass dir die E-Mail senden.','Kopiere den Link aus der E-Mail und füge ihn hier ein.']
  :['Öffne auf dem iPhone die App Kalender und tippe unten auf «Kalender».','Tippe neben dem Kalender auf das kleine i und schalte «Öffentlicher Kalender» ein.','Tippe auf «Link teilen», dann auf «Kopieren», und füge ihn hier ein.'])
  +'<form data-form="conLink" data-n="'+n+'"><input class="in" name="t" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Link einfügen" aria-label="Kalender-Link"><p class="small mute" style="margin-top:8px">Der Link geht direkt auf deinen Server. Er steht nicht im Code, und niemand sonst sieht ihn.</p><div class="stack2"><button class="btn pri wide">Verbinden</button></div></form><p class="msg" id="conMsg" role="status"></p><div class="stack2"><label class="btn wide">Lieber eine .ics-Datei wählen<input type="file" accept=".ics,text/calendar" data-ics="'+n+'" hidden></label>'+(on?'<button class="linkbtn" data-act="conOff" data-n="'+n+'">Verbindung trennen</button>':'')+'</div>')}
const msg=(t,e)=>{if($('conMsg')){$('conMsg').textContent=t;$('conMsg').classList.toggle('err',!!e)}};
const CB=()=>C.url+'/functions/v1/push';
function polarSheet(){
 const s=con().polar;
 C.openSheet(C.bh('Polar Flow')+(s==='ok'?'<p class="mute">Verbunden. Neue Trainings haken sich selbst ab, dein Schlaf steht unter «Mehr». Es kommt nur, was deine Uhr nach dem Verbinden überträgt.</p><p class="msg" id="conMsg" role="status"></p><div class="stack2"><button class="btn pri wide" data-act="polNow">Jetzt abrufen</button><button class="linkbtn" data-act="polOff">Verbindung trennen</button></div>'
  :step(['Öffne <a class="tl" target="_blank" rel="noopener" href="https://admin.polaraccesslink.com">admin.polaraccesslink.com</a> und melde dich mit deinem Polar-Konto an.','Erstelle dort einen Client. Der Name ist egal. Bei der Rückkehr-Adresse (Redirect URL) fügst du die Adresse hier unten ein.','Kopiere «Client ID» und «Client Secret» in die beiden Felder.'])
  +'<button class="btn wide" data-act="polCopy">Rückkehr-Adresse kopieren</button><form data-form="polar"><label class="fld">Client ID<input class="in" name="id" autocomplete="off" autocapitalize="off" spellcheck="false"></label><label class="fld">Client Secret<input class="in" name="secret" type="password" autocomplete="off"></label><div class="stack2"><button class="btn pri wide">Weiter zur Anmeldung bei Polar</button></div></form><p class="msg" id="conMsg" role="status"></p><div id="polGo"></div>'))}
/* Ein Termin aus dem Kalender: beachten oder nicht */
function extSheet(id){const x=coach.findExt(id);if(!x)return;C.openSheet(C.bh(esc(x.t))+'<p class="mute">'+C.nice(x.date)+(x.time?', '+x.time+' bis '+x.to+' Uhr':'')+'. Kommt aus '+(x.src==='school'?'deinem Stundenplan':'deinem iPhone-Kalender')+'. Ändern kannst du ihn dort.</p><div class="stack2"><button class="btn wide" data-act="extHide" data-t="'+esc(x.t)+'">Termine mit diesem Namen nicht beachten</button><button class="linkbtn" data-act="close">Schliessen</button></div>')}

/* ---------- Sonntag: die neue Woche in zwei Minuten ---------- */
const due=()=>{const m=WD===6&&C.hour()>=12?add(MON,7):WD===0?MON:null;return m&&!(X().wo||{})[m]?m:null};
let wk=MON,neu=[];
const days=()=>[0,1,2,3,4,5,6].map(i=>add(wk,i)).filter(k=>k>=TODAY);
const title=()=>wk>MON?'Nächste Woche':'Diese Woche';
const prev=fix=>'<div class="wkp">'+days().map(k=>'<div><b>'+DN[wdOf(k)]+'</b><p>'+coach.daySum(k,fix).map((t,i)=>i?esc(t):'<span class="mute">'+esc(t)+'</span>').join('<br>')+'</p></div>').join('')+'</div>';
function sunday(m){wk=m||due()||(WD>=4?add(MON,7):MON);neu=[];
 C.openSheet(C.bh(title())+'<p class="mute">Das weiss ich schon:</p>'+prev(1)+'<label class="fld">Kommt noch etwas Festes dazu?<textarea id="sunT" rows="4" placeholder="Match Samstag 14 Uhr&#10;Zahnarzt Dienstag 16:30&#10;Geschichte Prüfung am Donnerstag"></textarea></label><p class="small mute">Mit dem Mikrofon auf der Tastatur kannst du es einfach sagen.</p><div class="stack2"><button class="btn pri wide" data-act="sunGo">Woche bauen</button></div>')}
function built(){C.openSheet(C.bh(title()+' steht')+(neu.length?'<p class="mute small">Neu eingetragen:</p>'+neu.map(x=>'<div class="it"><span class="tx">'+esc(x.t)+'<small>'+(x.k==='fix'?fixT(x):x.k==='habit'?'jeden Tag':C.nice(x.date)+(x.time?', '+x.time+' Uhr':''))+'</small></span><button class="x" data-act="sunDel" data-id="'+x.id+'" aria-label="'+esc(x.t)+' entfernen">'+ic('x')+'</button></div>').join(''):'')+prev(0)+'<div class="stack2"><button class="btn pri wide" data-act="sunOk">Passt so</button><button class="linkbtn" data-act="sunBack">Etwas fehlt noch</button></div>')}
/* Text verstehen: was eine Uhrzeit oder einen Tag hat, ist ein fester Termin */
function take(text,first){return C.parse(text).map(p=>{if(p.k==='todo'&&(p.time||/pr[üu]fung|\btest\b/i.test(p.t)))p.k='event';if(first&&p.k!=='habit'&&p.k!=='fix'&&p.date===TODAY&&first>TODAY&&!/heute/i.test(text)){if(p.k==='todo')p.date=first}if(p.k==='habit')delete p.date;return C.saveNew(p)})}
const pill=()=>{const m=due();return m?'<section class="card nowc"><h2>'+(m>MON?'Nächste Woche':'Diese Woche')+' in 2 Minuten</h2><p class="mute" style="margin:6px 0 12px">Sag mir kurz, was Festes ansteht. Den Rest plane ich.</p><button class="btn pri wide" data-act="sun">Woche bauen</button></section>':''};

const ACT={
 conCal:()=>calSheet('cal'),conSchool:()=>calSheet('school'),conPolar:()=>polarSheet(),
 conOff:async d=>{if(con()[d.n]===1){const e=await getCal({[d.n]:''});if(e){msg(e,1);return}}const x=X();delete x.con[d.n];if(x.cal)delete x.cal[d.n];C.saveL();C.closeSheet();C.render();C.toast('Getrennt.')},
 polCopy:async()=>{try{await navigator.clipboard.writeText(CB());C.toast('Kopiert.')}catch(e){msg(CB())}},
 polNow:async()=>{msg('Einen Moment…');const d=await getPolar();if(d.error)msg(d.error,1);else if(d.state!=='ok')polarSheet();else{msg(d.new?'Neue Daten sind da.':'Alles aktuell.');C.soft()}},
 polOff:async()=>{const d=await getPolar({off:1});if(d.error){msg(d.error,1);return}C.closeSheet();C.render();C.toast('Getrennt.')},
 extHide:d=>{const x=X();x.hide=[...new Set((x.hide||[]).concat(d.t.toLowerCase()))];C.saveL();C.closeSheet();C.render();C.toast('Diese Termine zählen nicht mehr.')},
 unhide:()=>{X().hide=[];C.saveL();C.render();C.toast('Alle Termine zählen wieder.')},
 sun:d=>sunday(d.m),sunBack:()=>sunday(wk),
 sunGo:()=>{const t=$('sunT').value.trim();if(t){neu=take(t,wk);C.saveL()}built()},
 sunDel:d=>{const x=C.it(d.id);if(x){x.del=1;C.put(x);C.saveL()}neu=neu.filter(n=>n.id!==d.id);built()},
 sunOk:()=>{const x=X();x.wo={[wk]:1};C.saveL();C.closeSheet();C.week(wk);C.toast('Deine Woche steht. Jeden Morgen kommt der Tag als Mitteilung.')}};
const FORM={
 fixAdd:f=>{const t=new FormData(f).get('t').trim();if(!t)return;const l=take(t);C.saveL();C.render();C.toast(l.length?l.map(x=>x.t).join(', ').slice(0,60)+' eingetragen.':'Das habe ich nicht verstanden.')},
 conLink:async f=>{const n=f.dataset.n,t=new FormData(f).get('t').trim();if(!t)return msg('Füge zuerst den Link ein.',1);msg('Ich lese den Kalender…');
  const e=await getCal({[n]:t});if(e){msg(e,1);return}con()[n]=1;C.saveL();C.closeSheet();C.render();C.toast('Verbunden: '+found(n)+'.')},
 polar:async f=>{const d=new FormData(f),id=d.get('id').trim(),secret=d.get('secret').trim();if(!id||!secret)return msg('Beide Felder braucht es.',1);msg('Einen Moment…');
  const r=await getPolar({id,secret,login:1});if(r.error||!/^https:\/\/flow\.polar\.com\//.test(r.url||'')){msg(r.error||'Das hat nicht geklappt.',1);return}
  msg('Tippe jetzt auf den Knopf und erlaube den Zugriff. Danach kommst du zurück.');$('polGo').innerHTML='<a class="btn pri wide" style="text-decoration:none" href="'+esc(r.url)+'">Bei Polar anmelden</a>'}};
document.addEventListener('change',async e=>{const n=e.target.dataset&&e.target.dataset.ics,f=n&&e.target.files[0];if(!f)return;
 const t=await f.text();if(!/^\s*\uFEFF?BEGIN:VCALENDAR/.test(t)){msg('Das ist keine Kalender-Datei.',1);return}takeIcs(n,t);con()[n]=2;C.saveL();C.closeSheet();C.render();C.toast('Gelesen: '+found(n)+'.')});
/* Rückkehr von der Anmeldung bei Polar */
const back=h=>{const m={ok:'Polar ist verbunden.',abgelaufen:'Die Anmeldung hat zu lange gedauert. Versuch es nochmals.',zustimmung:'Polar braucht noch deine Zustimmung. Bestätige sie im Polar-Konto und versuch es nochmals.',fehler:'Polar hat die Anmeldung abgelehnt. Prüfe Client ID und Secret.'}[h];if(!m)return;C.toast(m);if(h==='ok'){con().polar='ok';C.saveL()}};
return {ACT,FORM,card,refresh,extSheet,pill,back,sunday,hiddenN:()=>(X().hide||[]).length,takePolar,takeIcs}};
