/* Der Coach: plant jeden Tag selbst und führt durch jede Einheit.
   Er liest Interview, Ziele, Termine, Energie und was zuletzt geklappt hat, sucht die freie Zeit und füllt sie.
   Eine Einheit hat die Id «p:<Bereich>:<Datum>». Erledigt steht wie alles andere in days[datum].done.
   Persönliche Angaben stehen nur in den Daten (learn.x.cfg), nie hier im Code. */
window.Coach=function(C){
const {$,esc,pad,add,diff,wdOf,monday,TODAY,clamp,pl,ic}=C,PL=window.PL;
const TR={fit:{n:'Training',i:'gym',a:'koerper'},eng:{n:'Englisch',i:'book',a:'schule'},auto:{n:'Fahrprüfung',i:'car',a:'frei'},bm:{n:'Berufsmatura',i:'brain',a:'schule'},geld:{n:'Einkommen',i:'coin',a:'geld'},proj:{n:'Arbeit mit Abgabe',i:'book',a:'schule'}};
const TK=Object.keys(TR).filter(t=>t!=='proj'); /* nur die Ziel-Bereiche, der Alltag zählt nicht dazu */
TR.all={n:'Alltag',i:'leaf',a:'frei'};
const GOAL={eng:/englisch|english|\bb2\b|first|cambridge|diplom/i,auto:/fahr|führer|autoprüf/i,bm:/matur|\bbm\b|abschlussprüf|lap\b/i,geld:/geld|einkommen|verdien|business|selbst(st)?ändig|standbein|firma/i,fit:/fitness|training|muskel|liegest|klimmz|marathon|joggen/i};
const X=()=>C.L().x,cfg=t=>(X().cfg||{})[t]||{},A=()=>C.P().a;
const mins=t=>+t.slice(0,2)*60+ +t.slice(3,5),hm=m=>pad(Math.floor(m/60))+':'+pad(m%60);
const nowM=()=>{const d=new Date();return d.getHours()*60+d.getMinutes()};
const goalOf=t=>C.goals().filter(g=>GOAL[t].test(g.title+' '+(g.short||''))).sort((a,b)=>(a.date||'9')<(b.date||'9')?-1:1)[0];
const dateOf=t=>{const g=goalOf(t);return cfg(t).date||g&&g.date||null};
const paused=t=>!!((X().off||{})[t]);
const track=id=>String(id).split(':')[1];
const isPlan=id=>/^p:/.test(id);

/* ---------- Was weiss der Coach über deine Zeit? ---------- */
/* Kalender-Termine kommen vom iPhone (cal) und vom Stundenplan (school), beide gelesen in cal.js. */
const src=n=>(X().cal||{})[n]||{},sch=()=>src('school');
const hidden=t=>(X().hide||[]).includes(t.toLowerCase());
/* Steht derselbe Termin in zwei Kalendern oder schon von Hand in der App, zählt er nur einmal */
const flat=t=>t.toLowerCase().replace(/[^a-z0-9äöüéèà]/g,''),twin=(a,b)=>{if((a.time||'')!==(b.time||''))return false;const x=flat(a.t),y=flat(b.t);return x===y||!!a.time&&Math.min(x.length,y.length)>3&&(x.includes(y)||y.includes(x))};
function ext(k){
 const have=C.items().filter(x=>x.k==='event'&&x.date===k||x.k==='fix'&&(x.wd||[]).includes(wdOf(k))&&!(x.from>k)&&!(x.until&&x.until<k)),out=[];
 ['school','cal'].forEach(n=>(src(n).ev||[]).filter(e=>e.d===k).forEach((e,i)=>{if(hidden(e.t)||have.some(h=>twin(h,e))||out.some(h=>twin(h,e)))return;out.push({id:'c:'+n+':'+k+':'+i,k:'event',t:e.t,date:k,time:e.time,to:e.to,src:n,c:e.c,ex:e.ex,over:e.over,area:'frei'})}));
 return out}
const findExt=id=>ext(id.split(':')[2]).find(x=>x.id===id);
/* Ferien: läuft gerade [1, letzter Tag] oder kommt noch [0, erster Tag] */
const holNext=()=>{const h=(X().hol||[]).concat(sch().hol||[]).filter(h=>h[1]>=TODAY).sort((a,b)=>a[0]<b[0]?-1:1)[0];return h?h[0]<=TODAY?[1,h[1]]:[0,h[0]]:null};
const holiday=k=>(X().hol||[]).concat(sch().hol||[]).some(h=>k>=h[0]&&k<=h[1])||/ferien/i.test((C.L().wp[monday(k)]||{}).mode||'');
const festive=k=>['12-25','01-01'].includes(k.slice(5)),eve=k=>['12-24','12-31'].includes(k.slice(5)); /* eve: keine Schule, aber bis zum Fest ein normaler, kürzerer Tag */
/* Besetzte Zeit an diesem Tag: Liste von [von, bis] in Minuten. Dazwischen liegen Zwischenstunden. */
function slots(k){
 if(holiday(k)||festive(k)||eve(k)||C.rec(k).off)return null;
 const d=sch().d,ks=d?Object.keys(d).sort():[];
 if(ks.length&&k>=ks[0]&&k<=ks[ks.length-1])return d[k]||null;
 return usual(wdOf(k))}
const block=k=>{const s=slots(k);return s&&[s[0][0],s[s.length-1][1]]};
function usual(w){ /* normale Woche: zuerst dein Eintrag, dann das Interview, sonst Montag bis Freitag 8 bis 17 Uhr */
 const s=(X().sched||{})[w];if(s!==undefined){if(!s)return null;const o=[];for(let i=0;i<s.length;i+=2)o.push([mins(s[i]),mins(s[i+1])]);return o}
 const a=A(),h=a.weekHours&&a.weekHours['d'+w],on=(a.schoolDays||[]).concat(a.workDays||[]);
 if(h!=null)return h>0?[[480,Math.min(1320,Math.round(480+(h+(h>5?1:0))*60))]]:null;
 if(on.length)return on.includes(w)?[[480,1020]]:null;
 return w<5?[[480,1020]]:null}
const way=()=>clamp(X().way||A().commute||30,5,120);
/* Schultag: so viele Minuten vor Schulbeginn gehst du aus dem Haus, und so lange brauchst du nach dem Aufstehen, bis du bereit bist */
const lead=()=>clamp(X().lead||way()+15,way(),180),ready=()=>clamp(X().rt||30,10,150),flen=()=>clamp(cfg('fit').len||60,20,150);
/* Direkt von der Schule ins Training: Uhrzeit in Minuten, wenn für diesen Wochentag eine eingetragen ist (cfg.fit.at), sonst 0 */
const straight=k=>{const b=block(k),t=(cfg('fit').at||{})[wdOf(k)];return b&&t&&!paused('fit')&&mins(t)>=b[1]+15&&!(X().sk||{})[uid('fit',k)]&&fitDays(monday(k)).includes(wdOf(k))&&!sporty(k)?mins(t):0};
/* Weg ins Training (cfg.fit.trip) und was danach fest dazugehört, zum Beispiel Sauna an freien Tagen (cfg.fit.after = {t,s,min}) */
const trip2=()=>clamp(cfg('fit').trip||0,0,90),after2=k=>!block(k)&&cfg('fit').after||null;
const tail=k=>straight(k)?10:way(); /* so lange dauert es nach der letzten Lektion, bis wieder etwas geplant wird */
const done7=()=>{let n=0,d=0;for(let i=1;i<=7;i++){const k=add(TODAY,-i),r=C.rec(k);if(r.off)continue;(r.plan||[]).filter(p=>!p.mini).forEach(p=>{n++;if(r.done[p.id])d++})}return {n,d}};
const form=()=>{const x=done7();return x.n<6?0:x.d/x.n<.5?-1:x.d/x.n>=.9?1:0};
const low=k=>k===TODAY&&C.energy(k)!=null&&C.energy(k)<35;

/* Prüfung oder Fahrstunde im Kalender? Dann richtet sich der Plan danach. */
const EXAM=/prüfung|\btest\b|klausur|probe\b|vortrag/i,NOEX=/fahr|führer|theorie|probeprüf|arzt/i,LESSON=/fahrstunde|fahrlehr/i;
const own=()=>C.items().filter(x=>(x.k==='event'||x.k==='todo')&&x.date&&!x.done).concat(['cal','school'].flatMap(n=>(src(n).ev||[]).filter(e=>!hidden(e.t)&&!(e.n>1)).map(e=>({t:e.t,date:e.d}))));
/* Fussball und anderer Sport im Kalender zählen zu deinen Trainings */
const SPORT=/fuss?ball|fußball|\bmatch\b|training|\bgym\b|turnier|testspiel|meisterschaft/i,MATCH=/\bmatch\b|turnier|testspiel|meisterschaft|spiel gegen/i;
const sporty=k=>C.eventsOn(k).some(x=>SPORT.test(x.t)||MATCH.test(x.t)),matchOn=k=>C.eventsOn(k).some(x=>MATCH.test(x.t));
/* Welche Tage der Woche sind Trainingstage? Rund um Fussball verteilt, nie am Tag vor einem Match */
/* Schon trainiert: im Plan abgehakt oder von Polar gemeldet */
const trained=k=>{const r=C.rec(k);return Object.keys(r.done||{}).some(i=>i.startsWith('p:fit:'))||(r.pol||[]).some(p=>p.min>=20&&p.t!=='Gehen')};
function fitDays(mo){
 const sd=cfg('fit').days||A().sportDays,sn=(cfg('fit').days||[]).length||+(A().sportFreq&&A().sportFreq.n)||4,n0=clamp(cfg('fit').n||Math.max(4,sn),1,6),pref=sd&&sd.length>=sn?sd:{1:[3],2:[1,5],3:[0,2,5],4:[0,1,3,5],5:[0,1,3,4,5],6:[0,1,2,3,4,5]}[n0];
 const D=[0,1,2,3,4,5,6],k=i=>add(mo,i),over=i=>k(i)<TODAY||k(i)===TODAY&&C.hour()>=20,own=D.filter(i=>k(i)<=TODAY&&!sporty(k(i))&&trained(k(i))),sp=D.filter(i=>sporty(k(i))),out=own.slice();
 const ok=D.filter(i=>!over(i)&&!own.includes(i)&&!sp.includes(i)&&!festive(k(i))&&!C.rec(k(i)).off&&!matchOn(add(k(i),1))&&dateOf('eng')!==add(k(i),1)&&driveTest(k(i))!==add(k(i),1));
 /* Verpasstes wird nicht auf einmal nachgeholt: höchstens etwa jeder zweite Tag, der noch bleibt */
 let n=Math.max(sp.length?1:0,n0-sp.length)-own.length;const rest=D.filter(i=>!over(i)&&!own.includes(i)).length;if(rest<7)n=Math.min(n,Math.floor(rest*.6));
 while(n-->0){const b=ok.filter(i=>!out.includes(i)).map(i=>[i,Math.min(2,...sp.concat(out).map(j=>Math.abs(i-j)))*2+(pref.includes(i)?1.5:0)]).sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0];if(!b)break;out.push(b[0])}
 return out}
const examFor=k=>own().filter(x=>EXAM.test(x.t)&&!NOEX.test(x.t)&&diff(k,x.date)>=1&&diff(k,x.date)<=7).sort((a,b)=>a.date<b.date?-1:1)[0];
const driveTest=k=>{const e=own().filter(x=>/fahrprüf|führerprüf|praktische prüf/i.test(x.t)&&x.date>=k).sort((a,b)=>a.date<b.date?-1:1)[0];return e?e.date:dateOf('auto')};

/* ---------- Welche Einheiten passen an diesen Tag? ---------- */
/* Grosse Arbeit mit Abgabetermin (learn.x.proj = {t,due,from,min,steps:[[Titel,[Teilschritte]]]}, kommt mit dem Code).
   Bis zum Termin steht sie zuoberst im Tag. Wie viele Blöcke es braucht, rechnet die App jeden Tag neu aus dem, was noch offen ist. */
const proj=()=>{const p=X().proj;return p&&p.steps&&!paused('proj')?p:null};
const projN=()=>{const p=X().proj;return Object.entries(C.DB().days).reduce((s,[d,r])=>s+(d<(p.from||'')?0:Object.keys(r.done||{}).filter(i=>i.startsWith('p:proj:')).length),0)};
function projDay(k){const p=proj();if(!p||k<p.from||k>p.due)return 0;
 const did=Object.keys(C.rec(TODAY).done||{}).filter(i=>i.startsWith('p:proj:'+TODAY)).length,left=p.steps.length-projN()+did;if(left<=0)return 0;
 let w=0;for(let d=TODAY;d<=p.due;d=add(d,1))w+=pw(d);return clamp(Math.ceil(left*pw(k)/Math.max(1,w)),1,4)}
const pw=k=>C.rec(k).off?0:festive(k)?.5:eve(k)||evs(k).some(e=>e[1]-e[0]>=240)?1:block(k)?1:2; /* so viel Platz hat ein Tag */
/* Eine Einheit heisst «Bereich» oder «Bereich:2» für den zweiten Block am selben Tag. */
const uid=(w,k)=>{const [t,r]=w.split(':');return 'p:'+t+':'+k+(r?':'+r:'')};
/* Wie viele Lernblöcke trägt der Tag? Freie Tage viele, lange Schultage wenige. Nach schwachen Wochen automatisch weniger. */
function room(k){
 const b=block(k),late=C.eventsOn(k).some(x=>x.time&&mins(x.time)>=1020);
 return festive(k)?2:clamp((eve(k)?5:!b?7:b[1]<=840?5:3+(slots(k).some((s,i,l)=>i&&s[0]-l[i-1][1]>=90)?1:0))-(late?1:0)-(outOn(add(k,-1))?2:0)-(k===TODAY&&tired()?1:0)+(b?form():ramp()),2,8)}
/* Am Anfang bewusst etwas weniger, damit der Plan zu schaffen ist. Klappt es, kommt von selbst mehr dazu. */
const ramp=()=>done7().n<12?-1:form();
/* Einkommen und Fahrprüfung: einmal am Tag reicht, ausser es eilt oder läuft sehr gut */
const cap=(t,d)=>festive(d)?1:t==='geld'?(room(d)>6?2:1):t==='auto'?(room(d)>6||driveTest(d)&&diff(d,driveTest(d))<=21?2:1):2;
/* Alle Ziele kommen jede Woche dran. Was den nächsten Termin hat, bekommt mehr Blöcke: von Montag an der Reihe nach verteilt. */
function want(k){
 if(C.rec(k).off)return [];
 const LT=['eng','bm','auto','geld'],got={eng:0,bm:0,auto:0,geld:0},mo=monday(k);let sum=0,out=[];
 for(let d=mo;d<=k;d=add(d,1)){
  if(C.rec(d).off)continue;
  const until=x=>x?diff(d,x):null,eE=until(dateOf('eng')),eB=until(dateOf('bm')),eA=until(driveTest(d)),ex=examFor(d),near=(n,a,b,c)=>n==null?c:n<=0?0:n<=21?a:n<=60?b:c;
  const W={eng:near(eE,4,3,1.5),bm:ex?4:near(eB,4,2.5,1.5),auto:near(eA,3,2,1),geld:1};
  LT.forEach(t=>{if(paused(t))W[t]=0});
  const tot=LT.reduce((a,t)=>a+W[t],0);out=[];if(!tot)continue;
  const has=t=>out.filter(x=>x.split(':')[0]===t).length,put=t=>{const n=has(t);if(!W[t]||n>=cap(t,d))return false;out.push(n?t+':2':t);got[t]++;sum++;return true};
  if(ex)put('bm');if(C.eventsOn(d).some(x=>LESSON.test(x.t)))put('auto');
  for(let n=room(d);out.length<n;){const t=LT.filter(x=>W[x]&&has(x)<cap(x,d)).sort((x,y)=>(got[x]+1)/W[x]-(got[y]+1)/W[y]||has(x)-has(y))[0];if(!t||!put(t))break}}
 if(!paused('fit')&&fitDays(mo).includes(wdOf(k)))out.splice(1,0,'fit');
 const pj=projDay(k);if(pj){const ex=examFor(k)?1:0;out=out.slice(0,Math.max(1+ex,out.length-pj-1));for(let i=pj;i;i--)out.unshift(i>1?'proj:'+i:'proj')}
 const sk=X().sk||{},vb=paused('eng')?[]:['eng:v'];out=out.filter(w=>!sk[uid(w,k)]);
 if(low(k))return out.slice(0,2).concat(vb).filter(w=>!sk[uid(w,k)]);
 out=out.concat(vb); /* jeden Tag einmal Verben */
 /* Alltag: füllt die Lücken mit dem, was sowieso guttut */
 return out.concat(daily(k),minis(k)).filter(w=>!sk[uid(w,k)])}
/* Kleine Dinge über den Tag verteilt, jeden Tag andere. Frei fünf, an Schultagen drei und mit freiem Mittag vier. */
const sunrise=k=>{const d=new Date(k+'T12:00');return Math.round(380+110*Math.cos((diff('2026-12-21',k)%365.25)/365.25*2*Math.PI)-60-d.getTimezoneOffset())}; /* ungefähr, für die Schweiz */
const trip=k=>evs(k).find(e=>!near0(e[2])&&e[0]>night(k).wake+60); /* Termin, für den du aus dem Haus gehst */
const ATSCHOOL=['licht','gehen','fremd','erklaer']; /* geht auch über Mittag in der Schule */
/* Nur an Tagen, an denen es passt. Was hier nicht steht, geht immer. */
const FITS={
 licht:k=>night(k).wake+20>=sunrise(k),
 warm:k=>!block(k), /* an Schultagen ist am Abend das kalte Duschen dran */
 fremd:k=>!!block(k)||!!trip(k),
 strasse:()=>!paused('auto'),nachsprech:()=>!paused('eng'),machen:()=>!paused('geld'),
 krume:k=>!C.rec(k).off&&!festive(k),
 treppe:k=>!fitDays(monday(k)).includes(wdOf(k))&&!sporty(k),
 leiste:k=>!paused('fit')&&!sporty(k)&&!matchOn(add(k,1))};
function minis(k){
 if(paused('all'))return [];
 const n=diff('2026-01-01',k),b=block(k),M=PL.MINI,fits=i=>!FITS[i]||FITS[i](k);
 /* Passt eine Idee nicht, springt die Suche eine halbe Runde weiter. So kommt nicht zweimal hintereinander dasselbe. */
 const turn=(l,s)=>{const h=l.length>>1;for(let j=0;j<2*l.length;j++){const i=l[(s+(j>>1)+j%2*h)%l.length];if(fits(i))return i}},p=(w,s)=>turn(Object.keys(M).filter(i=>M[i].w===w&&i!=='kalt'),s==null?n:s);
 const noon=()=>n%4===0&&fits('strasse')?'strasse':!b&&n%2&&trip(k)?'fremd':b?ATSCHOOL[n%ATSCHOOL.length]:turn(Object.keys(M).filter(i=>M[i].w==='d'&&!['strasse','fremd'].includes(i)),n);
 const aft=[1,4].includes(wdOf(k))&&fits('leiste')?'leiste':turn(Object.keys(M).filter(i=>M[i].w==='a'&&i!=='leiste'),n);
 return (b?[ready()<60&&p(n%2?'m':'f',n>>1),b[1]>840&&noon(),aft,p('e')]:[p('m'),p('f'),noon(),aft,p('e')]).concat('kalt','mut').filter((i,j,l)=>i&&l.indexOf(i)===j).map(i=>'all:'+i)}
/* Besondere Uhrzeiten: warm duschen etwa 90 Minuten vor dem Schlafen, Kopf leeren ganz am Schluss */
const AT={warm:N=>N.end-100,kalt:(N,b)=>b?N.end-100:N.wake+20,mut:(N,b,k)=>{const u=PL.MUT[mutI(k)][3];return b?u==='s'?b[0]-20:u==='h'?(straight(k)?b[1]+15:b[1]+way()-15):Math.max(b[1]+way()+15,960):930},kopf:N=>N.end-25};
/* Mutprobe: jeden Tag eine andere, passend zu Schultag (s) oder freiem Tag (f) */
const mutI=k=>{const n=Math.abs(diff('2026-01-01',k)),q=Math.floor(n/4),b=block(k),ix=f=>PL.MUT.map((m,i)=>i).filter(i=>f(PL.MUT[i][3])),sp=ix(w=>w&&(w==='f')===!b),all=ix(w=>!w);return n%4?all[(n-q-1)%all.length]:sp[q%sp.length]}; /* jeden vierten Tag eine, die nur an diesem Tag geht */
const mutN=k=>Object.entries(C.DB().days).filter(([d,r])=>d<k&&Object.keys(r.done||{}).some(i=>/^p:all:.*:mut$/.test(i))).length+1;
const cold=()=>Math.min(90,15+5*Object.values(C.DB().days).reduce((s,r)=>s+Object.keys(r.done||{}).filter(i=>/^p:all:.*:kalt$/.test(i)).length,0));
const daily=k=>{const w=wdOf(k),b=block(k),o=[];if(paused('all'))return o;const gym=!paused('fit')&&fitDays(monday(k)).includes(w)&&flen()>=75;if(!b&&!festive(k)&&!gym)o.push('all:raus');if(!b&&[2,5].includes(w))o.push('all:ordnung');if(w===6)o.push('all:woche');if(!fitDays(monday(k)).includes(w)&&!sporty(k))o.push('all:dehnen');o.push('all:lesen');if(!festive(k))o.push('all:serie');return o};

/* Welche Einheit kommt als Nächstes? n zählt, wie oft du den Bereich schon gemacht hast. */
const count=t=>Object.values(C.DB().days).reduce((s,r)=>s+Object.keys(r.done||{}).filter(i=>i.startsWith('p:'+t+':')&&!/^p:eng:[^:]+:v/.test(i)).length,0); /* der tägliche Verben-Block zählt nicht zur Reihenfolge der Lektionen */
const lv=t=>(X().lv||{})[t]||0;
function make(w,k,n,short){
 const t=w.split(':')[0],r2=w.split(':')[1],o={id:uid(w,k),k:'plan',tr:t,area:TR[t].a,n},s=short||low(k)||festive(k)?1:0;if(s)o.short=1;
 if(t==='all'&&PL.MINI[r2]){const a=PL.MINI[r2],N=night(k),b=block(k);o.ty=r2;o.mini=1;o.t=a.t;o.min=a.min;o.sub=a.z;if(r2==='kalt')o.sub=cold()+' Sekunden, '+a.z;
  o.at=a.w==='m'?N.wake+20:a.w==='f'?N.wake+35:a.w==='d'?775:a.w==='a'?(b?b[1]+way():945):N.end-75;
  if(b&&ATSCHOOL.concat('strasse').includes(r2)&&!(r2==='licht'&&FITS.licht(k)))o.at=775;if(AT[r2])o.at=AT[r2](N,b,k);if(r2==='mut'){const u=PL.MUT[o.i=mutI(k)];if(u[3]==='s'||u[3]==='h')o.fix=1;o.t='Mutprobe: '+u[0];o.min=u[4]||a.min;o.sub='Nummer '+mutN(k)+', '+a.z}if(r2==='fremd'&&!b&&trip(k)){o.at=trip(k)[0]-20;o.fix=1}return o}
 if(t==='all'){const a=PL.DO[r2]||PL.DO.lesen;o.ty=r2 in PL.DO?r2:'lesen';o.t=a.t;o.min=o.short||block(k)?a.s0||a.min:a.min;o.at=o.ty==='lesen'?Math.floor((night(k).end-30-o.min)/15)*15:block(k)&&o.ty!=='serie'?0:(!block(k)&&a.free)||a.at||0;o.sub=PL.KURZ[o.ty];return o}
 if(t==='proj'){const p=X().proj;o.ty='step';o.min=s?30:p.min||50;o.t=p.t;if(+r2===3&&!block(k))o.at=810;return o}
 if(r2==='v'){o.ty='verb';o.n=Math.max(0,diff('2026-12-23',k));o.min=s?10:15;o.t='Englisch: Verben konjugieren';o.sub=vbT(o.n).map(z=>z.n).join(' und ');if(!block(k))o.at=690;return o}
 if(r2&&!block(k))o.at=t==='eng'?810:t==='bm'?840:930; /* zweiter Block am Nachmittag: mit Abstand bleibt mehr hängen */
 if(t==='fit'){const w=PL.FITSEQ[n%4],easy=Math.floor(n/4)%6===5;o.ty=w;o.min=s?25:flen();
  const C2=Math.floor(n/4),fb=[0,1,2,3,4,5,6].filter(i=>sporty(add(monday(k),i))).length;if(w==='C')o.ty=fb>1?'D':C2%2?'E':'C'; /* mit Fussball in der Woche reicht das Laufen dort */
  /* Der Plan sagt nur, wann. Was er trainiert, entscheidet er selbst; o.ty ist bloss der Vorschlag im Player. */
  o.t='Training';o.sub='du entscheidest, was';if(easy)o.easy=1}
 if(t==='eng'){const d=dateOf('eng'),near=d&&diff(k,d)<=45,seq=SEQ[near?'near':'eng'];
  o.ty=s?'q':seq[n%seq.length];o.min=s?10:{lek:30,teil:30,q:20,dict:15,write:50,speak:15,mock:45}[o.ty];if(o.ty==='write')o.i=ord(seq,n,'write')%PL.WRITE.length;if(o.ty==='teil')o.i=ord(seq,n,'teil')%PL.EXAM.length;
  o.t={q:'Englisch: Grammatik wiederholen',teil:o.ty==='teil'&&teilT(PL.EXAM[o.i]),dict:'Englisch: Hören und schreiben',write:o.ty==='write'&&'Englisch: '+PL.WRITE[o.i][0]+' schreiben',speak:'Englisch: Sprechen üben',mock:'Englisch: Probeprüfung, ein Teil'}[o.ty];if(o.ty==='lek')setLek(o,lekAt('eng',0))}
 if(t==='auto'){const les=C.eventsOn(k).some(x=>LESSON.test(x.t));o.ty=les?'log':s?'cmd':['cmd','q','cmd'][n%3];o.min=les?5:15;o.t={log:'Fahrstunde auswerten',cmd:'Fahrprüfung im Kopf durchfahren',q:'Fahrprüfung: schwierige Situationen'}[o.ty]}
 if(t==='bm'){const e=examFor(k);if(e&&!(r2&&diff(k,e.date)===1)){const d=diff(k,e.date);o.ty=r2?'abruf':d===1?'letzt':d===2?'probe':d>=5?'neu':'abruf';o.ex=e.t.slice(0,60);o.min=s?20:d===2?45:35;o.t=o.ex+': '+PL.LEARN[o.ty].t;o.sub=d===1?'morgen ist es so weit':'in '+pl(d,'Tag','Tagen')}
  else{const sq=SEQ.bm;o.ty=s?'q':sq[n%sq.length];o.min=s?10:{q:15,lek:30,fall:25}[o.ty];o.i=ord(sq,n,'fall')%PL.FALL.length;const f=PL.FALL[o.i];o.t={q:'Matura-Karten: '+['Wirtschaft und Recht','Geschichte','Deutsch'][Math.floor(n/2)%3]+' zuerst',fall:'Matura, '+f[0]+': '+f[1]}[o.ty];if(o.ty==='lek')setLek(o,lekAt('bm',0))}}
 if(t==='geld'){const l=cfg('geld').way==='job'?PL.JOB:PL.BIZ,i=bizAt(n);o.ty='biz';o.i=i;o.min=s?15:((cfg('geld').way==='job'?PL.JOBM:PL.BIZM)[i]||30);o.t='Einkommen: '+l[i][0]}
 /* Viel freie Zeit: Einheiten dürfen länger sein */
 o.sub=o.sub||PL.KURZ[t+'.'+o.ty];const bl=block(k);if(!s&&(!bl||bl[1]<=840)){const m={'bm.lek':[30,0],'eng.q':[25,17],'bm.q':[20,14],'auto.q':[20,14],'auto.cmd':[20,9]}[t+'.'+o.ty];if(m){o.min=m[0];if(m[1])o.cards=m[1]}}
 return o}
/* ---------- Lernweg: fertige Lektionen (lektion.js) in fester Reihenfolge ----------
   learn.x.lek[Schlüssel] = Tag, an dem die Lektion fertig wurde. Schlüssel: «e.tense» oder «b.w1». */
const teilT=s=>'Englisch: '+(s[0].y==='h'?'Hörtext':'Lesetext')+(s[1]?' und Lückentext':' wie in '+(s[0].y==='h'?'Listening ':'')+/Part \d/.exec(s[0].t)[0]);
const SEQ={near:['lek','teil','lek','mock','lek','write','teil','lek','q','speak','lek','teil'],eng:['lek','q','dict','lek','write','teil','lek','speak','q','mock'],bm:['lek','fall','lek','q']};
const ord=(sq,n,ty)=>{let c=0;for(let i=0;i<n;i++)if(sq[i%sq.length]===ty)c++;return c}; /* der wievielte Block dieser Art ist es? */
/* Was dir schwerfällt, kommt zuerst (cfg.bm.first = Fachkürzel): zwei davon, dann eins vom Rest */
const bmSeq=()=>{const f=cfg('bm').first;if(!f)return PL.BML;const a=PL.BML.filter(o=>f.includes(o.f)),b=PL.BML.filter(o=>!f.includes(o.f)),out=[];while(a.length||b.length)out.push(...a.splice(0,2),...b.splice(0,1));return out};
const LEK={eng:()=>PL.ENP.map(k=>({id:'e2.'+k,k,t:PL.EN[k].n,l:PL.ENL[k],own:c=>c.g===k})),bm:()=>bmSeq().map(o=>({id:'b.'+o.id,k:o.id,f:o.f,t:o.t,l:o.l,re:o.k,own:c=>c.g===o.f&&o.c.includes(+c.id.split('.')[2])}))};
const lekOf=id=>LEK[id[0]==='e'?'eng':'bm']().find(l=>l.id===id),lekD=id=>(X().lek||{})[id];
const openL=t=>LEK[t]().filter(l=>!lekD(l.id));
/* Zuerst alle offenen Lektionen der Reihe nach, danach von vorn die, die am längsten her sind */
const lekAt=(t,i)=>{const a=openL(t),d=LEK[t]().filter(l=>lekD(l.id)).sort((x,y)=>lekD(x.id)<lekD(y.id)?-1:1),l=a.concat(d);return l[i%l.length]};
/* Lektionen verteilen, wenn die Uhrzeiten stehen: So stimmt die Reihenfolge, auch wenn ein Block gekürzt wird oder du eine Lektion von Hand machst */
const deal=(L,c)=>{const p=X().proj;L=L.filter(o=>{if(o.tr!=='proj')return true;if(!p)return false;const i=c.proj=c.proj==null?projN():c.proj+1;if(!p.steps[i])return false;o.i=i;o.t=p.t+': '+p.steps[i][0];o.sub='Schritt '+(i+1)+' von '+p.steps.length+(o.time?', Frist '+hm(mins(o.time)+o.min)+' Uhr':'');return true});L.forEach(o=>{if(o.ty==='lek')setLek(o,lekAt(o.tr,c[o.tr]=c[o.tr]==null?0:c[o.tr]+1))});return L};
function setLek(o,l){const all=LEK[o.tr]();o.lk=l.id;o.t=(o.tr==='eng'?'Englisch: ':'Matura: ')+l.t;o.sub='Lektion '+(all.findIndex(x=>x.id===l.id)+1)+' von '+all.length+(lekD(l.id)?', zum Auffrischen':o.tr==='eng'?', auf Prüfungsniveau':', alles ist drin');return o}
const bizAt=n=>{const l=cfg('geld').way==='job'?PL.JOB:PL.BIZ,m=n+(cfg('geld').st||0);return m<l.length?m:l.length-3+(m-l.length)%3};

/* ---------- Freie Zeit suchen und Uhrzeiten setzen ---------- */
const DUR=x=>/schicht|gastro|einsatz/i.test(x.t)?300:/weihnacht|silvester|familienf|ausgang|party|hochzeit/i.test(x.t)?360:MATCH.test(x.t)?120:SPORT.test(x.t)?90:60;
const evs=k=>C.eventsOn(k).filter(x=>x.time||x.all).map(x=>{if(!x.time)return [480,1320,x];const a=mins(x.time);return [a,Math.max(a+15,x.to?(mins(x.to)<a?1440:mins(x.to)):a+DUR(x)),x]});
const hits=(l,a,b)=>l.some(z=>a<z[1]&&b>z[0]);
/* Schlaf: jeden Tag fast gleich, auch frei. Das ist erholsamer als ausschlafen, und 8 Stunden bleiben immer.
   Eigene Zeiten stehen in learn.x.sleep, sonst gilt für Schultage das Interview. */
const plan8=()=>{const a=A(),s=X().sleep||{},sw=(s.school||[])[1]||(a.wake||{}).school||'06:30';return {school:[(s.school||[])[0]||(a.bed||{}).school||hm((mins(sw)+960)%1440),sw],free:s.free&&s.free.join()!=='22:00,06:00'?s.free:['23:30','08:00']}} /* 22 bis 6 Uhr war nur ein Vorschlag, er steht noch in alten Daten */;
const late12=m=>m<720?m+1440:m;
const early=()=>(X().sla||{}).m||0; /* so viele Minuten früher ins Bett, wenn Polar zu wenig Schlaf zeigt */
/* Freier Tag: normale Zeit, ausser ein früher Termin verlangt es (75 Minuten für bereit machen und Weg) */
const first=k=>Math.min(9999,...C.eventsOn(k).filter(x=>x.time).map(x=>mins(x.time)-(near0(x)?45:75)));
const near0=x=>/online|zoom|teams|telefon|videocall|zu hause/i.test(x.t); /* dafür musst du nirgends hin */
const freeWake=k=>clamp(Math.min(mins(plan8().free[1]),first(k)),240,720);
const usualBed=k=>{const p=plan8(),n=add(k,1),b=block(n);return Math.min(late12(mins((b?p.school:p.free)[0])),b?9999:freeWake(n)+1440-480,1439)-early()};
/* War oder wird es an diesem Abend später? Die App merkt das selbst, gefragt wird nie. Ergebnis: Bettzeit in Minuten, nach Mitternacht über 1440.
   1. Polar kennt die echte Einschlafzeit (days[..].sb am Morgen danach).  2. Die App war nachts offen (days[..].aw).  3. Ein später Termin im Kalender. */
function outOn(k){
 const base=usualBed(k),n=C.rec(add(k,1)),far=m=>m>base+60?m:0;
 if(n.sb!=null)return far(n.sb);if(n.pb!=null)return far(n.pb); /* pb und pw: Ladekabel ein- und ausgesteckt */
 const cal=C.eventsOn(k).filter(x=>x.time&&mins(x.time)>=1020).map(x=>{const a=mins(x.time),t=x.over?Math.min(x.over,a+600):x.to?mins(x.to):a+(a>=1200?180:DUR(x));return (t<=a?t+1440:t)+way()+15});
 return far(Math.max(0,C.rec(k).aw||0,...cal))}
function night(k){
 const p=plan8(),b=block(k),o=outOn(add(k,-1)),r=C.rec(k),bed=usualBed(k),out=outOn(k);let wake=b?mins(p.school[1]):freeWake(k),real=0;const top=Math.max(wake,Math.min(660,first(k)));
 if(o&&!b)wake=clamp(Math.ceil((o+480-1440)/5)*5,wake,top); /* genau 8 Stunden dazu, aber nie später als 11 Uhr */
 if(!b&&r.pb!=null)wake=clamp(r.pb+495-1440,wake,top); /* dann klingelt auch der Wecker */
 const up=r.se!=null?r.se:r.pw;if(up!=null&&!b){real=r.se!=null?1:2;wake=clamp(Math.ceil(up/5)*5,240,840)} /* wirklich aufgewacht. An Schultagen gilt immer die feste Zeit */
 return {wake,real,bed:out||bed,end:bed,out,nap:!b&&(r.slp&&r.sl!=null?r.sl<6.5:o?o+450-1440>wake:false),coffee:bed-540,first:first(k),min:freeWake(k)}}
const tired=()=>{const r=C.rec(TODAY);return !!r.slp&&r.sl!=null&&r.sl<6.5};
/* Alle zwei Wochen: Schläfst du laut Polar im Schnitt zu wenig, rückt die Bettzeit 15 Minuten nach vorn. Nie weniger als 8 Stunden im Bett. */
function tune(){
 const x=X(),a=x.sla||{},l=[];for(let i=0;i<14;i++){const k=add(TODAY,-i),r=C.rec(k);if(r.slp&&r.sl&&!outOn(add(k,-1)))l.push(r.sl)}
 if(l.length<10||a.d&&diff(a.d,TODAY)<14)return;
 const v=l.reduce((p,c)=>p+c,0)/l.length,m=clamp((a.m||0)+(v<7?15:v>8.2?-15:0),0,45);x.sla={d:TODAY,m,v:Math.round(v*10)/10};C.saveL()}
/* Mittag und Abendessen suchen sich einen Platz neben Schule und Terminen */
function meals(k){
 const S=slots(k)||[],E=evs(k).map(e=>[e[0]-15,e[1]+15]),all=S.concat(E),out=[];
 const lunch=S.length?S.slice(1).map((s,i)=>[S[i][1],s[0]]).filter(g=>g[1]>690&&g[0]<810).map(g=>g[0]>=680?g[0]:Math.max(g[0],Math.min(705,g[1]-40))).concat(S[S.length-1][1]<=840?(straight(k)?[S[S.length-1][1]+10]:[]).concat(S[S.length-1][1]+way()):[]):[750,780,720,810];
 const l=lunch.find(m=>!hits(all,m,m+40));if(l!=null)out.push([l,l+40,'Mittagessen']);
 const b=block(k),d=(b&&b[1]>=960?[!paused('fit')&&fitDays(monday(k)).includes(wdOf(k))&&!sporty(k)?clamp((straight(k)?straight(k)+10:Math.ceil((b[1]+way()+15+trip2())/15)*15+5)+flen()+trip2(),1080,1200):clamp(b[1]+way()+105,1080,1170)]:[]).concat([1110,1080,1065,1140,1170,1230,1260]).find(m=>!hits(all,m,m+45));if(d!=null)out.push([d,d+45,'Abendessen']);
 if(night(k).nap){const n=[810,840,780,855].find(m=>!hits(all,m,m+20));if(n!=null)out.push([n,n+20,'Powernap, Wecker auf 20 Minuten'])}
 return out}
/* trim: was neu geplant ist und nicht mehr passt, kommt gekürzt oder gar nicht */
const QUIET=['q','lek','verb','fall','biz','neu','abruf','probe','letzt','frei','write']; /* das geht auch in einer Zwischenstunde */
const wOf=o=>{const p=o.id.split(':');return p[1]+(p[3]?':'+p[3]:'')};
const big0=l=>l.find(o=>o.ty==='q'&&o.min<=25);
function layout(k,list,from,trim){
 const S=slots(k),b=block(k),N=night(k),end=Math.min(N.end-30,1380),eat=meals(k),busy=eat.map(m=>[m[0],m[1]]),lun=eat.find(m=>m[2]==='Mittagessen'),mv=X().mv||{};
 if(S){busy.push([S[0][0]-lead(),S[0][0]]); /* vor der Schule ist Platz, bis du aus dem Haus gehst */S.forEach((s,i)=>busy.push([s[0]-10,s[1]+(i===S.length-1?tail(k):5)]))
  if(straight(k))busy.push([S[S.length-1][1],straight(k)])}
 evs(k).forEach(e=>busy.push([e[0]-(near0(e[2])?5:30),e[1]+(LESSON.test(e[2].t)?15:near0(e[2])?5:30)]));
 C.todosOn(k).filter(x=>x.time&&!x.done).forEach(x=>{const m=mins(x.time);busy.push([m,m+45])});
 const start=Math.max(N.wake+(b?ready():45),from||0),gap=15,sg=straight(k),ride=way()>=40&&b&&!sg&&big0(list),ord=b?['fit','auto','eng','bm','geld']:['eng','fit','bm','auto','geld'],rank=o=>o.tr==='all'?9:o.tr==='proj'?(+o.id.split(':')[3]||1)<3?-2.5+(+o.id.split(':')[3]||1)/10:1.2+(+o.id.split(':')[3])/100:o.tr==='fit'&&sg?-3:o.ty==='verb'?1.5:mv[o.id]?-2:o.ex&&o.ty!=='neu'?-1:ord.indexOf(o.tr)+(/:2$/.test(o.id)?5:0);
 const taken=busy.slice(),hard=busy.slice(),les=evs(k).find(e=>LESSON.test(e[2].t));
 const fest=evs(k).find(e=>e[1]>=1260&&e[1]-e[0]>=120); /* nach einem langen Abend kommt höchstens noch Lesen */
 const small=list.filter(o=>o.mini).sort((x,y)=>(y.ty==='kalt')-(x.ty==='kalt')),big=list.filter(o=>!o.mini);
 big.sort((x,y)=>rank(x)-rank(y)).forEach(o=>{
  const m0=mv[o.id]&&mins(mv[o.id]);if(m0!=null&&m0>=(from||0)&&!hits(evs(k),m0,m0+o.min)){o.time=mv[o.id];taken.push([m0-gap,m0+o.min+gap]);hard.push([m0,m0+o.min]);return}
  /* Langer Schulweg: Verben auf der Hinfahrt, eine kurze Kartenrunde auf der Heimfahrt */
  const bus=b&&way()>=40&&(o.ty==='verb'?b[0]-way():o.ty==='serie'?b[0]-way()+20:o===ride?b[1]+15:null);if(bus&&o.ty==='serie'){o.t='Englisch hören: Podcast';o.min=30;o.sub='nur hören, Handy bleibt in der Tasche'}if(bus&&bus>=(from||0)&&!hits(evs(k),bus,bus+o.min)){o.time=hm(bus);o.sub='unterwegs, '+String(o.sub||'').replace(/^unterwegs, /,'');return}
  const after=o.ty==='log'&&les?les[1]+15:0,quiet=QUIET.includes(o.ty)&&o.min<=45;
  const dir=o.tr==='fit'&&sg;if(dir)o.at=sg;let own=o.tr==='fit'&&!dir&&(!b||b[1]<=840)&&lun?taken.concat([[lun[0]-20,lun[1]+75]]):taken;if(b&&!quiet&&!dir)own=own.concat([[o.tr==='fit'?0:b[0]-way(),b[1]+way()+15]]);if(o.tr==='fit'&&!b&&outOn(add(k,-1)))own=own.concat([[0,780]]);
  const go=o.tr==='fit',pre=go&&!dir?trip2():0,ex=go&&!o.short&&after2(k),post=go?trip2()+(ex?ex.min:0):0; /* Hin- und Rückweg gehören zum Training */
  const slot=()=>{let m=Math.ceil(Math.max(start+pre,after,o.at||0)/(dir?5:15))*(dir?5:15),g=0;while(g++<90){const c=own.find(z=>m-pre<z[1]&&m+o.min+post>z[0]);if(!c)break;m=Math.ceil((c[1]+pre)/15)*15}return m};
  const last=o.tr==='fit'?Math.min(end,N.end-75):fest&&o.ty!=='lesen'?Math.min(end,fest[0]):end; /* gut eine Stunde vor dem Schlafen kein Training mehr */
  let m=slot();if(m+o.min>last&&o.at&&o.tr!=='all'){o.at=0;m=slot()}if(m+o.min>last&&trim&&!o.short){Object.assign(o,make(wOf(o),k,o.n,1));m=slot()}
  if(m+o.min<=last){o.time=hm(m);taken.push([m-pre-gap,m+o.min+(dir?(trip2()||way()):post)+(go?(b?10:trip2()?gap:45):gap)]);hard.push([m-pre,m+o.min]);if(post)hard.push([m+o.min+(b?5:0),m+o.min+post+(b?5:0)])}else delete o.time});
 /* Kleine Dinge kommen in die Pausen dazwischen */
 const lern=big.filter(o=>o.time&&['eng','bm','auto','geld','proj'].includes(o.tr)).map(o=>mins(o.time)+o.min);
 const tr=big.find(o=>o.tr==='fit'&&o.time);
 small.forEach(o=>{if(o.ty==='kalt'&&tr&&b)o.at=mins(tr.time)+tr.min; /* nach dem Training duschst du sowieso */if(o.ty==='krume'&&lern.length)o.at=Math.max(...lern);if(o.fix&&!mv[o.id]&&o.at>=(from||0)){o.time=hm(o.at);return}const m1=mv[o.id]&&mins(mv[o.id]),m0=m1!=null&&hits(evs(k),m1,m1+o.min)?null:m1;let m=m0!=null&&m0>=(from||0)?m0:Math.ceil(Math.max(o.at,from||0)/5)*5,g=0;if(m!==m0)while(g++<60){const c=hard.find(z=>m<z[1]&&m+o.min>z[0]);if(!c)break;m=Math.ceil(c[1]/5)*5}
  if(m+o.min<=N.end-(o.ty==='kopf'?10:30)&&(m===m0||m<o.at+(o.at===775?90:240))){o.time=hm(m);hard.push([m,m+o.min])}else delete o.time});
 return (trim?list.filter(o=>o.time):list).sort((x,y)=>(x.time||'99')<(y.time||'99')?-1:1)}

/* ---------- Der ganze Tag als Ablauf ---------- */
const span=m=>{const h=Math.floor(m/60),r=m%60;return h?h+' Std.'+(r?' '+r:''):r+' Min.'};
function dayline(k){
 const S=slots(k)||[],N=night(k),P=planOn(k),E=evs(k),T=C.todosOn(k),H=C.habitsOn(k),r=C.rec(k),L=[],put=(a,b,y,t,o)=>L.push(Object.assign({a,b,y,t},o));
 const gapUsed=P.some(p=>p.time&&S.length&&mins(p.time)<S[S.length-1][1]&&mins(p.time)>S[0][0])||S.some((s,i)=>i&&s[0]-S[i-1][1]>=60);
 const wa=A().workDays||[],nm=wa.includes(wdOf(k))&&!(A().schoolDays||[]).includes(wdOf(k))?'Arbeit':'Schule';
 if(S.length)(gapUsed?S:[[S[0][0],S[S.length-1][1]]]).forEach(s=>put(s[0],s[1],'school',nm));
 if(S.length&&X().lead){const e=S[S.length-1][1];put(S[0][0]-lead(),S[0][0],'go','Aus dem Haus',{s:'Schulweg, Schule ab '+hm(S[0][0])+' Uhr.'});put(e,straight(k)||e+way(),'go',straight(k)?'Direkt ins Training':'Heimweg')}
 const ft=P.find(p=>p.tr==='fit'&&p.time),tw=trip2();if(ft&&tw){const a=mins(ft.time),dir=straight(k)&&X().lead,ex=!ft.short&&after2(k),z=a+ft.min+(block(k)?5:0);if(!dir)put(a-tw,a,'go','Weg ins Training');if(ex)put(z,z+ex.min,'go',ex.t,{s:ex.s});put(z+(ex?ex.min:0),z+(ex?ex.min:0)+tw,'go','Heimweg')}
 meals(k).forEach(m=>put(m[0],m[1],'meal',m[2]));
 E.forEach((e,i)=>put(e[0],e[1],'event',e[2].t,{x:e[2],go:!e[2].all&&!near0(e[2])&&!E.some((f,j)=>j!==i&&f[1]<=e[0]&&e[0]-f[1]<45)?e[0]-30:null}));
 P.filter(p=>p.time).forEach(p=>put(mins(p.time),mins(p.time)+p.min,'plan',p.t,{x:p}));
 (r.pol||[]).filter(p=>!p.id).forEach(p=>put(mins(p.time),mins(p.time)+p.min,'polar',p.t,{x:p}));
 H.concat(T).filter(x=>x.time).forEach(x=>put(mins(x.time),mins(x.time)+(x.k==='todo'?45:5),'item',x.t,{x}));
 /* Eigene Aufgaben ohne Uhrzeit bekommen den nächsten freien Platz */
 const busy=L.map(l=>[l.a-5,l.b+5]).concat(S.map((s,i)=>[s[0]-10,s[1]+(i===S.length-1?tail(k):0)])),loose=[],from=Math.max(k===TODAY?nowM()+5:0,N.wake+45);
 T.filter(x=>!x.time).forEach(x=>{if(x.done){loose.push(x);return}
  let m=Math.ceil(Math.max(from,x.per==='a'?1080:x.per==='n'?720:0)/15)*15,g=0;while(g++<60){const c=busy.find(z=>m<z[1]&&m+30>z[0]);if(!c)break;m=Math.ceil(c[1]/15)*15}
  if(m+30<=N.bed-15&&k>=TODAY){put(m,m+30,'item',x.t,{x});busy.push([m-5,m+35])}else loose.push(x)});
 L.sort((p,q)=>p.a-q.a||p.b-q.b);
 if(!L.length||N.wake<=L[0].a)L.unshift({a:N.wake,b:N.wake+(S.length&&X().rt?ready():20),y:'wake',t:'Aufstehen',s:S.length&&X().rt?'Bad, anziehen, Frühstück. Bereit um '+hm(N.wake+ready())+' Uhr.':(N.real===1?'Laut Polar. ':N.real?'Laut Ladekabel. ':outOn(add(k,-1))&&!block(k)?'Später, weil der Abend davor länger wird. ':'')+'Gleich Licht an oder kurz raus, Wasser trinken, essen.'});
 const lu=L.find(l=>l.t==='Mittagessen');if(lu)lu.s=lu.a<=N.coffee-30?'Koffein nur bis '+hm(N.coffee)+' Uhr, sonst schläfst du schlechter.':'Ab jetzt kein Koffein mehr, sonst schläfst du schlechter.';
 if(N.bed<=1440&&!L.some(l=>l.b>N.bed-30&&!(l.x&&l.x.mini)))L.push({a:N.bed-30,b:N.bed,y:'calm',t:'Runterfahren',s:'Tasche und Kleider bereit, Handy weg, Licht runter.'});
 L.sort((p,q)=>p.a-q.a||p.b-q.b);
 const out=[];let e=0;L.forEach(l=>{if(out.length&&l.a-e>=60)out.push({a:e,b:l.a,y:'free',t:span(l.a-e)+' frei'});out.push(l);e=Math.max(e,l.b)});
 if(N.bed-e>=60&&e<N.end-60)out.push({a:e,b:N.bed,y:'free',t:span(N.bed-e)+' frei'});if(N.bed>=e)out.push({a:N.bed,b:Math.max(N.bed,1440),y:'bed',t:'Schlafen',s:'Aufstehen um '+hm(night(add(k,1)).wake)+' Uhr.'});
 return {L:out,day:C.eventsOn(k).filter(x=>!x.time&&!x.all),loose:loose.concat(H.filter(x=>!x.time)),wake:N.wake}}
const ICO={go:'clock',calm:'moon',school:'brain',meal:'leaf',wake:'sun',bed:'moon',event:'clock',polar:'ok'};
/* «Englisch: Verben konjugieren» wird zu Fach und Inhalt, damit man das Fach auf einen Blick sieht */
const two=o=>{const m=o.tr==='all'?null:/^([^:]{3,40}): (.+)$/.exec(o.t);return m?[m[1],m[2]]:[o.t,o.tr==='fit'?o.sub||'':'']};
function lineHtml(k){
 const D=dayline(k),nw=k===TODAY?nowM():-1,cur=D.L.filter(l=>l.a<=nw&&nw<l.b&&l.y!=='free').pop();
 return (D.day.length?'<div class="chips dayc">'+D.day.map(x=>'<button data-act="edit" data-id="'+esc(x.id)+'">'+esc(x.t)+'</button>').join('')+'</div>':'')+'<ol class="dl">'+D.L.map(l=>{
  if(l.y==='free')return '<li class="free"><span></span><p>'+l.t+'</p></li>';
  const x=l.x,ck=l.y==='plan'||l.y==='item',dn=ck&&C.isDone(x,k)||l.y==='polar',small=['wake','bed','meal','calm'].includes(l.y),sub=l.y==='plan'?x.min+' Min.'+(x.sub?', '+x.sub:''):l.y==='polar'?l.b-l.a+' Min.'+(x.hr?', Puls '+x.hr:'')+' (Polar)':small?l.s||'':x&&x.all?'den ganzen Tag':'bis '+(l.y==='event'&&x.to||hm(l.b%1440))+(l.go!=null?', los etwa um '+hm(l.go):'');
  const tap=l.y==='plan'?'plSheet':l.y==='event'||l.y==='item'?'edit':l.y==='school'?'sched':['wake','bed','calm'].includes(l.y)?'slpSheet':'';
  return '<li class="'+(l.y==='calm'?'meal':l.y)+(x&&x.mini?' mini':'')+(dn?' done':'')+(l===cur?' cur':'')+(nw>=l.b&&!ck?' past':'')+'"><time>'+hm(l.a%1440)+'</time>'+(tap?'<button class="tx" data-act="'+tap+'" data-id="'+esc(x?x.id:'')+'">':'<div class="tx">')+'<b>'+esc(l.t)+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'')+(tap?'</button>':'</div>')+(ck?C.chk(x,k):'<span class="ico">'+ic(ICO[l.y])+'</span>')+'</li>'}).join('')+'</ol>'
  +(D.loose.length?'<div class="sec">Ohne feste Zeit</div>'+D.loose.map(x=>C.row(x,k)).join(''):'')}
/* ---------- Heute: der Plan als Liste, die eine Aufgabe von jetzt und der Satz vom Trainer ---------- */
/* Was genau zu tun ist, wenn keine eigenen Teilschritte da sind */
const HOW={'eng.lek':['Vier Fragen zum Einstufen lösen','Regel und Beispiele lesen','Aufgaben wie an der Prüfung lösen'],'eng.q':['Karten der Reihe nach beantworten','Bei Fehlern die Erklärung lesen','Falsche Karten nochmals lösen'],'eng.verb':['Zeitform anschauen','Verben einsetzen','Falsche Verben wiederholen'],'eng.teil':['Text lesen oder anhören','Fragen beantworten','Lösungen vergleichen'],'eng.dict':['Satz anhören','Aufschreiben, was du verstehst','Mit der Lösung vergleichen'],'eng.write':['Aufbau und Sätze anschauen','140 bis 190 Wörter schreiben','Mit der Liste kontrollieren'],'eng.speak':['Aufgabe laut beantworten und aufnehmen','Anhören','Zwei Sätze verbessern'],'eng.mock':['Einen Teil der Probeprüfung lösen','Mit den Lösungen vergleichen','Drei Fehler richtig aufschreiben'],
 'auto.cmd':['Situation lesen','Laut sagen, was du der Reihe nach machst','Antippen, was du vergessen hast'],'auto.q':['Situation lesen und entscheiden','Bei Fehlern die Erklärung lesen'],'auto.log':['Antippen, was schwierig war','Einen Satz dazu schreiben'],
 'bm.q':['Karten der Reihe nach beantworten','Bei Fehlern die Erklärung lesen','Falsche Karten nochmals lösen'],'bm.lek':['Erste Fragen lösen, raten ist okay','Das Wichtigste lesen','Schwierigere Aufgaben lösen'],'bm.fall':['Aufgabe zuerst selbst lösen','Mit der Lösung vergleichen'],
 fit:['Sachen bereitlegen und aufwärmen','Trainieren, was du heute willst','Kurz dehnen und etwas trinken']};
const stepsOf=o=>o.k!=='plan'?[]:(o.tr==='proj'?((X().proj||{steps:[]}).steps[o.i]||[])[1]:o.tr==='geld'?((cfg('geld').way==='job'?PL.JOB:PL.BIZ)[o.i||0]||[])[1]:o.tr==='fit'?HOW.fit:HOW[o.tr+'.'+o.ty]||(PL.LEARN[o.ty]||{}).s)||[];
/* Titel und Fach getrennt, damit man beides auf einen Blick sieht */
const nameOf=o=>{if(o.k!=='plan')return [o.t,''];if(o.tr==='proj'){const p=X().proj,a=p&&p.steps[o.i];return a?[a[0],p.t]:[o.t,'']}if(o.tr==='bm'&&o.ty==='q')return [o.t.replace(/^Matura-/,''),TR.bm.n];if(o.tr==='auto'){const x=o.t.replace(/^Fahrprüfung:? /,'');return [x[0].toUpperCase()+x.slice(1),TR.auto.n]}const w=two(o);return w[1]&&o.tr!=='fit'?[w[1][0].toUpperCase()+w[1].slice(1),w[0]]:[o.t,o.tr==='fit'?o.sub||'':TR[o.tr].n]};
function agenda(){
 const k=TODAY,D=dayline(k),nw=nowM(),L=[],task=(x,a,b)=>{const w=nameOf(x);L.push({id:x.id,x,a,b,t:w[0],s:w[1],tr:x.k==='plan'?x.tr:'todo',task:1,done:C.isDone(x,k),min:x.min||0,tap:x.k==='plan'?'plSheet':'edit'})};
 D.day.forEach(x=>L.push({id:x.id,z:'Heute',t:x.t,s:'',tap:'edit'}));
 D.L.forEach(l=>{const x=l.x;
  if(l.y==='plan'){if(x.tr!=='all')task(x,l.a,l.b)}else if(l.y==='item'){if(x.k==='todo')task(x,l.a,x.time?0:l.b)}
  else if(l.y==='event')L.push({id:x.id,ev:1,z:x.all?'Ganz':'',a:l.a,b:l.b,go:l.go,t:l.t,s:x.all?'den ganzen Tag':'Bis '+(x.to||hm(l.b%1440))+(l.go!=null&&nw<l.go?', los um '+hm(l.go):''),past:nw>=l.b,tap:'edit'});
  else if(l.y==='school')L.push({id:'',ev:1,a:l.a,b:l.b,t:l.t,s:'Bis '+hm(l.b),past:nw>=l.b,tap:'sched'});
  else if(l.y==='polar')L.push({id:'',a:l.a,b:l.b,t:l.t,s:l.b-l.a+' Min., von Polar gemessen',past:1})});
 planOn(k).filter(o=>o.tr!=='all'&&!o.time).forEach(o=>task(o));D.loose.filter(x=>x.k==='todo').forEach(x=>task(x));
 const cur=L.find(l=>l.task&&!l.done);if(cur)cur.cur=1;
 return {L,cur,steps:cur?stepsOf(cur.x):[],say:say2(L,cur)}}
/* Feste Regeln, keine KI: Der Satz passt zu Uhrzeit, Frist und dem, was schon gemacht ist. Höchstens zwei Sätze */
function say2(L,c){
 const r=C.rec(TODAY),nw=nowM(),T=L.filter(l=>l.task),left=T.filter(l=>!l.done),p=X().proj;
 if(r.off)return 'Heute ist Ausfalltag. Ruh dich aus, nichts stapelt sich.';
 if(!T.length)return 'Heute steht nichts Wichtiges an. Erhol dich gut.';
 if(!c)return 'Genau so geht ein guter Tag. '+(nw>=1080?'Leg das Handy weg und schlaf gut, morgen liegt schon alles bereit.':'Der Rest vom Tag gehört dir.');
 const ev=L.find(l=>l.ev&&!l.past&&l.a<=nw&&nw<l.b),go=L.find(l=>l.ev&&l.go!=null&&l.go>nw&&l.go>=(c.a||0)&&l.go<=Math.max(nw,c.a||0)+(c.min||30)+60),wait=c.a!=null&&c.a>nw+20;
 if(ev&&ev.t)return (ev.z?'Heute ist «'+ev.t+'».':'Gerade läuft «'+ev.t+'» bis '+hm(ev.b%1440)+'.')+' Danach geht es hier weiter.';
 const last=T.filter(l=>l.done).sort((a,b)=>(+r.done[b.id]||+b.x.done||0)-(+r.done[a.id]||+a.x.done||0))[0],what=c.min?c.min+' Minuten '+(c.tr==='proj'?'«'+p.t+'»':TR[c.tr].n):'«'+c.t+'»',ex=c.x.ex&&examFor(TODAY),d=p?diff(TODAY,p.due):0,n=p&&p.steps?p.steps.length-projN():0;
 const a=last?['Stark, «'+last.t+'» ist erledigt.','Gut gemacht, das ist weg.','Sauber, weiter so.'][T.filter(l=>l.done).length%3]:'';
 const b=left.length===1?(T.length>1?'Der letzte Block für heute. Danach ist Feierabend.':'Nur das hier. Danach ist Feierabend.')
  :!last&&c.tr==='proj'&&d>=0?'Zuerst «'+p.t+'». '+(d===0?'Heute':d===1?'Morgen':'In '+d+' Tagen')+' ist Abgabe, '+pl(n,'Schritt fehlt','Schritte fehlen')+' noch.'
  :!last&&ex?'Zuerst die Prüfung: «'+ex.t+'» ist '+(diff(TODAY,ex.date)===1?'morgen':'in '+diff(TODAY,ex.date)+' Tagen')+'.'
  :wait?'Um '+hm(c.a)+' geht es '+(last?'weiter':'los')+': '+what+'.'
  :go?'Jetzt '+what+'. Um '+hm(go.go)+' musst du los.':last?'Jetzt '+what+'.':'Fang mit '+what+' an, dann läuft der Rest leichter.';
 return a&&b.split('. ').length<3&&left.length>1&&!go?a+' '+b:b}
/* Lernzeit eines Tages in Minuten. r.mi ist gemessen, sonst zählt die geplante Dauer */
const LERN=['proj','eng','bm','auto'];
const minBy=k=>{const r=C.rec(k),m={},o={};(r.list||[]).forEach(x=>m[x.id]=x.m);(r.plan||[]).forEach(x=>m[x.id]=x.min);Object.keys(r.done||{}).filter(i=>isPlan(i)&&track(i)!=='all').forEach(i=>{const t=track(i);o[t]=(o[t]||0)+((r.mi||{})[i]||m[i]||30)});return o};
const learnMin=k=>{const o=minBy(k);return LERN.reduce((s,t)=>s+(o[t]||0),0)};
const learnPlan=()=>planOn(TODAY).filter(o=>LERN.includes(o.tr)).reduce((s,o)=>s+o.min,0);
/* Kleine Dinge von heute, das Tägliche zuerst */
const small=()=>planOn(TODAY).filter(o=>o.tr==='all').sort((a,b)=>(a.mini?1:0)-(b.mini?1:0));
const projT=()=>{const p=X().proj;return p&&p.steps&&TODAY<=p.due&&!paused('proj')?{t:p.t,d:diff(TODAY,p.due),n:Math.min(projN(),p.steps.length),of:p.steps.length}:null};

/* ---------- Woche, Ziele, Lernen: Daten für die Seiten in app.js ---------- */
const dayL=k=>{const n=diff(TODAY,k);return n===0?'heute':n===1?'morgen':n>1&&n<7?C.DL[wdOf(k)]:C.nice(k).replace(/\.$/,'')};
const whenL=f=>dayL(f[0])+(f[0]===TODAY&&f[1].time?', '+f[1].time:'');
/* Die nächsten offenen Blöcke eines Bereichs: [Tag, Block] */
const upc=(t,n,max)=>{const out=[];if(!paused(t))for(let i=0;i<=max&&out.length<n;i++){const k=add(TODAY,i);planOn(k).forEach(o=>{if(o.tr===t&&out.length<n&&!C.rec(k).done[o.id])out.push([k,o])})}return out};
const names1=t=>t==='proj'?(X().proj||{}).t||TR.proj.n:TR[t].n;
/* Jedes Ziel mit Tagen, Stand und nächstem Schritt. Was zuerst fällig ist, steht zuoberst; Bereiche ohne Datum am Schluss */
function targets(){
 const p=projT(),L=[],G=C.goals(),used={},all=C.P().goals;
 const nx=t=>{const f=upc(t,1,14)[0];return paused(t)?{when:'pausiert'}:f?{when:whenL(f),t:nameOf(f[1])[0]}:{when:''}};
 if(p)L.push({v:'tr:proj',tr:'proj',t:p.t,d:p.d,p:p.n/p.of*100,s:p.n+' von '+p.of+' Schritten',nx:p.n<p.of?nx('proj'):{when:'alles gemacht'}});
 G.forEach(g=>{const sh=g.short||'',n=!sh||sh.length===14&&g.title.startsWith(sh)?g.title:sh;if(p&&n.toLowerCase().includes(p.t.toLowerCase()))return;const t=TK.find(x=>!used[x]&&goalOf(x)===g),i=all.indexOf(g);if(t)used[t]=1;
  const ms=[1,2,3].map(j=>g.miles&&g.miles['m'+j]?{t:g.miles['m'+j],d:g.miles['d'+j]}:null).filter(x=>x&&(!x.d||x.d>=TODAY))[0];
  L.push({v:'goal:'+i,i,tr:t,off:t&&paused(t),t:n,d:g.date?diff(TODAY,g.date):null,p:g.now||0,s:(g.now||0)+'% geschafft',nx:t?nx(t):ms?{t:ms.t,when:ms.d?dayL(ms.d):''}:{when:''}})});
 const W=week(monday(TODAY));TK.filter(t=>!used[t]).forEach(t=>L.push({v:'tr:'+t,tr:t,off:paused(t),t:TR[t].n,d:null,free:1,p:t==='fit'?(W.fit.n?W.fit.d/W.fit.n*100:0):share(t),s:t==='fit'?(W.fit.n?W.fit.d+' von '+W.fit.n+' diese Woche':'Diese Woche keins geplant'):status(t).split('. ')[0].replace(/\.$/,''),nx:nx(t)}));
 const r=x=>x.off?3:x.d==null?2:x.d<0?4:0;return L.sort((a,b)=>r(a)-r(b)||(a.d==null?0:a.d-b.d))}
/* Der Weg zum dringendsten Ziel: das zuletzt Erledigte und die nächsten vier Schritte. [Zustand, Text, rechts] */
function way1(x){
 const t=x.tr;if(!t)return [];
 if(t==='proj'){const S=X().proj.steps,n=projN(),U=upc('proj',8,14);return S.map((a,i)=>[i<n?'ok':i===n?'nx':'',a[0],i<n?'erledigt':((f=>f?whenL(f):'')(U.find(f=>f[1].i===i)))]).slice(Math.max(0,n-1),n+4)}
 return upc(t,5,28).map((f,i)=>[i?'':'nx',nameOf(f[1])[0],whenL(f)])}
function urgent(x){
 if(x.tr==='proj'){const p=projT(),left=p.of-p.n;return left<=0?'Alle '+p.of+' Schritte sind gemacht. Stark.':x.s+' sind gemacht. '+(p.d===0?'Heute ist Abgabe.':'Mit '+pl(Math.ceil(left/p.d),'Schritt','Schritten')+' pro Tag schaffst du es.')}
 return x.s+'. '+(x.off?'Dieser Bereich ruht gerade.':x.tr?'Jeder Block im Plan bringt dich näher.':'Trag den nächsten Schritt ein, dann kommt er in deinen Tag.')}
/* Trainer-Satz zur Woche. Feste Regeln: Abgabe, Prüfung, sonst was am meisten vorkommt */
function weekSay(ks){
 const p=X().proj,due=p&&p.steps&&!paused('proj')&&ks.includes(p.due)&&p.due>=TODAY,B=ks.filter(k=>k>=TODAY).flatMap(k=>planOn(k)).filter(o=>o.tr!=='all'),n={};
 if(ks[6]<TODAY){const m=ks.reduce((s,k)=>s+learnMin(k),0);return m?'Diese Woche ist vorbei. Du hast '+dur(m)+' gelernt.':'Diese Woche ist vorbei.'}
 if(diff(TODAY,ks[0])>28)return 'So weit voraus plane ich noch nicht. Termine kannst du schon eintragen.';
 B.forEach(o=>n[o.tr]=(n[o.tr]||0)+1);const top=Object.entries(n).filter(e=>e[0]!=='proj').sort((a,b)=>b[1]-a[1])[0];
 if(due)return (p.due===TODAY?'Heute':'Am '+C.DL[wdOf(p.due)])+' ist Abgabe von «'+p.t+'». Bis dahin geht das vor'+(wdOf(p.due)<6?', danach kommt wieder mehr anderes.':'.');
 const ex=ks.filter(k=>k>=TODAY).flatMap(k=>own().filter(x=>x.date===k&&EXAM.test(x.t)&&!NOEX.test(x.t)))[0];
 if(ex)return (ex.date===TODAY?'Heute':'Am '+C.DL[wdOf(ex.date)])+' ist «'+ex.t+'». '+(ex.date===TODAY?'Du schaffst das.':'In den Tagen davor übst du dafür.');
 if(n.proj)return '«'+p.t+'» geht diese Woche vor. Danach '+(top?'kommt am meisten '+TR[top[0]].n+'.':'hast du frei.');
 return top?pl(B.length,'Block ist','Blöcke sind')+' geplant, am meisten für '+TR[top[0]].n+'. Halte dich an den Plan, mehr braucht es nicht.':'Noch nichts geplant. Trag deine Termine ein, den Rest plane ich.'}
/* Lernen: ein Fach mit der nächsten Lektion, dem, was noch wackelt, und dem ganzen Lernweg */
const wayEnd=t=>{if(!LEK[t])return null;let end=null;const op=openL(t);if(op.length&&!paused(t)){const s=new Set(op.map(l=>l.id));for(let i=0;i<=28&&s.size;i++){const k=add(TODAY,i);planOn(k).forEach(o=>{if(o.lk&&s.delete(o.lk)&&!s.size)end=k})}}return end};
function subject(t){
 const L=LEK[t],all=L?L():[],op=L?openL(t):[],q=Q(),d=t==='auto'?driveTest(TODAY):dateOf(t),left=d?diff(TODAY,d):null,off=paused(t),td=today().filter(o=>o.tr===t&&!C.rec(TODAY).done[o.id]);
 let r;const ex=left!=null&&left>0?'Noch '+pl(left,'Tag','Tage')+' bis zur Prüfung':'';
 if(op.length){const l=op[0],o=td.find(o=>o.lk===l.id),pw=left>7?Math.ceil(op.length/(left/7)):0;
  r={h:l.t,a:'Lektion '+(all.indexOf(all.find(x=>x.id===l.id))+1)+' von '+all.length,b:(o?o.min:30)+' Min.',btn:'Lektion starten',act:o?'plGo':'lekGo',id:o?o.id:l.id,
   say:(ex?ex+', '+pl(op.length,'Lektion fehlt','Lektionen fehlen')+'. '+(pw?'Mit '+(pw===1?'einer':pw)+' pro Woche schaffst du alle.':''):all.length===op.length?'Fang hier an. Alles, was du brauchst, ist drin.':(all.length-op.length)+' Lektionen hast du schon. Weiter geht es mit dieser.')+(o&&o.time?' Heute um '+o.time+' steht sie im Plan.':'')}}
 else{const f=upc(t,1,9)[0];r={h:f?nameOf(f[1])[0]:TR[t].n,a:f?(f[0]===TODAY?'Heute':f[0]===add(TODAY,1)?'Morgen':dayL(f[0]))+(f[1].time?', '+f[1].time+' Uhr':''):'',b:f?f[1].min+' Min.':'',btn:'Jetzt üben',act:'plAny',id:'',say:(ex?ex+'. ':'')+(L?'Alle Lektionen sind gemacht. Jetzt wiederholst du, was noch wackelt.':'Kurz und oft bringt hier am meisten.')}}
 if(off)Object.assign(r,{say:'Dieses Fach ruht gerade. Es kommt nicht in deinen Plan.',btn:'Weitermachen',act:'pause'});
 const cards=L?DECK[t]():[],bad=all.map(l=>{const c=cards.filter(x=>q[x.id]&&l.own(x));return {t:l.t,id:l.id,p:c.length?Math.round(c.reduce((s,x)=>s+Math.min(2,q[x.id][0]),0)/c.length/2*100):100}}).filter(x=>x.p<80).sort((a,b)=>a.p-b.p).slice(0,3);
 const end=wayEnd(t),done=all.filter(l=>lekD(l.id));
 return Object.assign(r,{off,bad,miss:t==='auto'?Object.entries(X().miss||{}).filter(e=>e[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,3):[],all:all.length,done:done.length,
  way:done.map(l=>['ok',l.t,'gemacht',l.id,l.f?PL.BM[l.f].n:'']).concat(op.map((l,i)=>[i?'':'nx',l.t,i?'30 Min.':'jetzt dran',l.id,l.f?PL.BM[l.f].n:''])),
  next:L?[]:upc(t,6,21).map((f,i)=>[i?'':'nx',nameOf(f[1])[0],whenL(f)]),status:L?'':status(t),
  end:end?'So wie geplant bist du am '+ +end.slice(8)+'. '+['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'][+end.slice(5,7)-1]+' mit allen durch.':''})}

/* Kurzfassung für die Mitteilung am Morgen */
const brief=k=>dayline(k).L.filter(l=>['school','event','plan','item'].includes(l.y)&&!(l.x&&l.x.mini)&&!(l.y==='item'&&l.x.k==='habit')).map(l=>hm(l.a)+' '+l.t);
/* Für die Mitteilungen: Termine mit Zeit (a von, b bis, go losgehen) und die Schulzeit */
const fixed=k=>{const E=evs(k);return {te:E.map(e=>({t:e[2].t.slice(0,60),a:e[0],b:e[1],go:near0(e[2])||E.some(f=>f!==e&&f[1]<=e[0]&&e[0]-f[1]<45)?null:e[0]-30})),bz:slots(k)||[]}};
const daySum=(k,fix)=>{const P=fix?[]:planOn(k),S=slots(k);return [S?'Schule '+hm(S[0][0])+' bis '+hm(S[S.length-1][1]):holiday(k)?'Ferien':'frei'].concat(C.eventsOn(k).concat(P.filter(p=>p.tr!=='all')).sort((a,b)=>(a.time||'')<(b.time||'')?-1:1).map(x=>(x.time?x.time+' ':'')+x.t))};

/* Heute steht fest, Verpasstes rückt am selben Tag nach hinten. Alte Tage bleiben, wie sie waren: nichts stapelt sich. */
const sig=k=>JSON.stringify([25,C.eventsOn(k).map(x=>x.t+x.time+(x.to||'')+(x.all||'')),X().mv,X().sk,C.todosOn(k).filter(x=>x.time).map(x=>x.time),low(k),X().cfgu||0,slots(k),X().off||{},night(k)]);
function today(){
 const r=C.day(TODAY);if(r.off)return [];
 const s=sig(TODAY),old=r.plan||[];
 if(!r.plan||r.psig!==s){
  const keep=old.filter(o=>r.done[o.id]||o.xt),have=keep.map(o=>o.id),skip=r.skip||{},n={};
  const fresh=want(TODAY).filter(w=>!have.includes(uid(w,TODAY))&&!skip[uid(w,TODAY)]).map(w=>{const t=w.split(':')[0];if(w!=='eng:v')n[t]=n[t]==null?count(t):n[t]+1;return make(w,TODAY,n[t])});
  r.plan=keep.concat(layout(TODAY,fresh,nowM()>night(TODAY).wake+75?nowM()+5:0,!old.length).filter(o=>o.time||old.some(x=>x.id===o.id&&(!x.time||mins(x.time)+x.min<=nowM()))));r.psig=s} /* was wegen eines neuen Termins nicht mehr passt, fällt weg. Verpasstes bleibt stehen */
 const mi=o=>o.mini&&!r.done[o.id],open=r.plan.filter(o=>!r.done[o.id]&&!o.mini); /* Kleines rückt nicht nach, es kommt morgen wieder */
 if(open.some(o=>o.time&&mins(o.time)+45<nowM())){const o=layout(TODAY,open,nowM()+5);r.plan=r.plan.filter(x=>r.done[x.id]||mi(x)).concat(o)}
 r.plan.sort((x,y)=>(x.time||'99')<(y.time||'99')?-1:1);
 const op=r.plan.filter(o=>!r.done[o.id]&&!o.xt),dl=deal(op,{});if(dl.length<op.length)r.plan=r.plan.filter(o=>!op.includes(o)||dl.includes(o));
 return r.plan}
let cache={},ck='';
function planOn(k){
 if(k<TODAY)return (C.rec(k).plan||[]).map(o=>Object.assign({k:'plan'},o));
 const t=today();if(k===TODAY)return t;
 if(diff(TODAY,k)>28)return [];
 const s=JSON.stringify([C.DB().learn.u,C.DB().profile.u,(C.rec(TODAY)||{}).u,X().cfgu]);if(s!==ck){ck=s;cache={}}
 if(!cache.n){cache.n={};TK.forEach(t2=>{const td=C.rec(TODAY);cache.n[t2]=count(t2)+t.filter(o=>o.tr===t2&&o.ty!=='verb'&&!o.xt&&!td.done[o.id]).length});cache.l={};['eng','bm'].forEach(t2=>{const c=t.filter(o=>o.tr===t2&&o.ty==='lek'&&!o.xt&&!C.rec(TODAY).done[o.id]).length;if(c)cache.l[t2]=c-1});const pc=t.filter(o=>o.tr==='proj'&&!C.rec(TODAY).done[o.id]).length;if(X().proj)cache.l.proj=projN()+pc-1;cache.to=TODAY}
 while(cache.to<k){const d=cache.to=add(cache.to,1);cache[d]=deal(layout(d,want(d).map(w=>make(w,d,w.startsWith('all')||w==='eng:v'||w.startsWith('proj')?0:cache.n[w.split(':')[0]]++)),0,1),cache.l)}
 return cache[k]||[]}
const find=id=>{const p=String(id).split(':'),o=(C.rec(p[2]).plan||[]).find(x=>x.id===id)||(p[2]>TODAY?planOn(p[2]).find(x=>x.id===id):null);return o?Object.assign({k:'plan'},o):TR[p[1]]?{id,k:'plan',tr:p[1],t:TR[p[1]].n,area:TR[p[1]].a,min:20,ty:'q',n:0}:null};
const next=()=>today().filter(o=>!C.rec(TODAY).done[o.id]&&!(o.mini&&(!o.time||mins(o.time)+45<nowM())))[0];

/* ---------- Karten: was falsch war, kommt morgen wieder, was sitzt, nach 3, 7 und 21 Tagen ---------- */
/* Aufgaben aus kurs.js: Auswahl ohne 'm' am Anfang, Umformungen (Part 4) als 'k'. Übungen aus den Schritten zählen erst mit, wenn du sie einmal gesehen hast */
const kq=q=>typeof q[2]==='number'?['m',...q]:q;
const KC=k=>{const o=PL.KURS[k],n=PL.EN[k].n,c=(id,q,e)=>Object.assign({id:'k.'+k+'.'+id,q:kq(q),g:k,n,r:''},e);return {p:o.p.map((q,i)=>c('p'+i,q,{pre:i})),k:o.k.map((q,i)=>c('k'+i,['k',...q],{ex:1})),u:o.u.map((q,i)=>c('u'+i,q,{opt:1})),s:o.s.map((s,j)=>s.x.map((q,i)=>c('s'+j+'.'+i,q,{opt:1})))}};
const DECK={eng:()=>PL.ENP.flatMap(k=>{const c=KC(k),q=Q();return c.k.concat(c.p,c.u,c.s.flat()).filter(x=>!x.opt||q[x.id])}).map(c=>Object.assign(c,{pre:null,ex:0})).concat(Object.entries(PL.EN).flatMap(([k,t])=>t.q.map((q,i)=>({id:'e.'+k+'.'+i,q,g:k,n:t.n,r:t.r})))),auto:()=>PL.AUTO.q.map((q,i)=>({id:'a.'+i,q,g:'a',n:PL.AUTO.n,r:PL.AUTO.r})),bm:()=>Object.entries(PL.BM).flatMap(([k,t])=>t.q.map((q,i)=>({id:'b.'+k+'.'+i,q,g:k,n:t.n,r:t.r})))};
const Q=()=>X().q=X().q||{};
function pick(t,n){const all=DECK[t](),q=Q(),due=all.filter(c=>q[c.id]&&q[c.id][1]<=TODAY).sort((a,b)=>q[a.id][0]-q[b.id][0]).slice(0,Math.ceil(n*.6)),out=due.slice();
 const wait=t==='auto'?[]:openL(t),nu=all.filter(c=>!q[c.id]&&!(t==='bm'&&wait.some(l=>l.own(c))));if(t==='eng')nu.sort((a,b)=>wait.some(l=>l.own(a))-wait.some(l=>l.own(b)));if(t==='bm'){const g=Object.keys(PL.BM),st=count('bm')%g.length;nu.sort((a,b)=>(g.indexOf(a.g)-st+9)%3-(g.indexOf(b.g)-st+9)%3)}
 out.push(...nu.slice(0,n-out.length));
 if(out.length<n)out.push(...all.filter(c=>!out.includes(c)).sort((a,b)=>(q[a.id]?q[a.id][1]:'')<(q[b.id]?q[b.id][1]:'')?-1:1).slice(0,n-out.length));
 return out}
const grade=(id,ok)=>{const o=Q()[id]||[0,''],s=ok?Math.min(4,o[0]+1):0;Q()[id]=[s,add(TODAY,ok?[1,3,7,21,45][s]:1)]};
const safe=t=>{const d=DECK[t](),q=Q();return [d.filter(c=>q[c.id]&&q[c.id][0]>=2).length,d.length]};
const weak=t=>{const q=Q(),m={};DECK[t]().forEach(c=>{if(q[c.id]&&q[c.id][0]===0)m[c.n]=(m[c.n]||0)+1});const e=Object.entries(m).sort((a,b)=>b[1]-a[1])[0];return e&&e[0]};
const missTop=()=>Object.entries(X().miss||{}).filter(e=>e[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,3).map(e=>e[0]);

/* ---------- Training ausrechnen ---------- */
const fitLv=()=>Object.assign({push:30,pull:6,reps:[6,12],rounds:8,easy:390,fast:285,slow:345,int:4},cfg('fit'));
const pace=s=>Math.floor(s/60)+':'+pad(s%60);
function workout(o){
 const c=fitLv(),L=lv(o.ty),cut=o.short?2:o.easy?1:0,S=[];
 if(o.ty==='C'){const n=Math.max(2,Math.min(8,c.int+Math.max(0,L))-cut),f=c.fast-Math.max(0,c.int+L-8)*3;
  S.push({t:'1 km einlaufen',b:'Pace '+pace(c.easy)+'. Du solltest dabei reden können.'});
  for(let i=1;i<=n;i++){S.push({t:'500 m schnell',b:'Pace '+pace(f)+', also '+pace(Math.round(f/2))+' Minuten. Runde '+i+' von '+n+'.',sec:Math.round(f/2)},{t:'500 m locker',b:'Pace '+pace(c.slow)+', also '+pace(Math.round(c.slow/2))+' Minuten. Weiterlaufen, nicht stehen.',sec:Math.round(c.slow/2)})}
  S.push({t:'1 km auslaufen',b:'So langsam, wie du willst. Danach 5 Minuten Waden und Hüfte dehnen.'});return S}
 if(o.ty==='E'){const m=o.short?20:clamp(35+L*5,30,70)-(o.easy?10:0);return [{t:m+' Minuten locker laufen',b:'Pace um '+pace(c.easy)+' oder langsamer. Wenn du nicht in ganzen Sätzen reden kannst, bist du zu schnell. Das macht deine Intervalle später besser.',sec:m*60},{t:'Kurz dehnen',b:'Waden, Oberschenkel, Hüfte, je 40 Sekunden.'}]}
 if(o.ty==='D'){const LL=Math.max(0,L),n=Math.max(4,c.rounds+LL%5-cut*2),p=Math.max(45,90-10*Math.floor(LL/5));
  S.push({t:'Aufwärmen',b:'5 Minuten: Arme kreisen, 5 lockere Klimmzüge, 10 Liegestütze, 10 Kniebeugen.'});
  for(let i=1;i<=n;i++)S.push({t:c.reps[0]+' Klimmzüge + '+c.reps[1]+' Liegestütze',b:'Runde '+i+' von '+n+'. Sauber bleiben. Geht nichts mehr, mach die Runde mit weniger fertig.',p:i<n?p:120});
  for(let i=1;i<=(o.short?1:3);i++)S.push({t:'20 Kettlebell Swings',b:'Satz '+i+'. Ohne Kettlebell: 15 Sprungkniebeugen.',p:75});
  S.push({t:'Plank',b:'Bauch und Po fest.',sec:60},{t:'Auslaufen',b:'3 Minuten gehen, Schultern und Brust dehnen.'});return S}
 const W=PL.WORK[o.ty];S.push({t:'Aufwärmen',b:W.w});
 W.x.slice(0,o.short?3:9).forEach(e=>{const lo=e.r[0],hi=e.r[1],st=Math.floor((hi-lo)/e.r[2])+1,l=Math.max(0,(e.b?e.b(c):0)+L),v=Math.min(e.v.length-1,Math.floor(l/st)),r=l>=e.v.length*st?hi:lo+e.r[2]*(l%st),n=Math.max(2,e.s-(cut?1:0));
  for(let i=1;i<=n;i++)S.push(Object.assign({t:e.v[v],b:'Satz '+i+' von '+n+(e.sec?'':': '+r+' Wiederholungen'+(e.e?' '+e.e:''))+'. '+e.h,p:e.p},e.sec?{sec:r}:{}))});
 S.push({t:'Fertig machen',b:'2 Minuten aushängen und dehnen. Trink etwas und iss Eiweiss.'});return S}

/* Was ist gemeint, wie geht es, warum? Steht beim Antippen und in der Einheit selbst */
const eKey=o=>o.tr==='all'?o.ty:o.tr==='fit'?'fit':o.tr+'.'+o.ty;
const explain=(o,steps)=>{const e=PL.ERKL[eKey(o)],a=o.tr==='all'?PL.MINI[o.ty]||PL.DO[o.ty]:null,l=steps?o.ty==='mut'&&o.tr==='all'?PL.MUT[o.i][2]:o.tr==='proj'?((X().proj||{steps:[]}).steps[o.i]||[])[1]:a&&a.l||(o.tr==='geld'?((cfg('geld').way==='job'?PL.JOB:PL.BIZ)[o.i||0]||[])[1]:null):null;
 return e?'<div class="expl"><h3>Was ist gemeint?</h3><p>'+esc(e[0])+'</p>'+(l?'<h3>So geht es</h3><ol>'+l.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>':'')+'<h3>Warum?</h3><p>'+esc(e[1])+'</p></div>':''};

/* ---------- Durch eine Einheit führen ---------- */
let S=null,tm=null,wl=null,rec=null;
const box=()=>{let b=$('plr');if(!b){b=document.createElement('div');b.id='plr';b.className='iv plr';b.hidden=true;document.body.appendChild(b)}return b};
const stopT=()=>{clearInterval(tm);tm=null};
function beep(){try{const a=beep.a=beep.a||new (window.AudioContext||window.webkitAudioContext)();[0,.22].forEach(t=>{const o=a.createOscillator(),g=a.createGain();o.frequency.value=880;g.gain.value=.15;o.connect(g).connect(a.destination);o.start(a.currentTime+t);o.stop(a.currentTime+t+.14)})}catch(e){}if(navigator.vibrate)navigator.vibrate([200,100,200])}
function say(t,l,r){try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang=l;u.rate=r||1;const v=speechSynthesis.getVoices().find(x=>x.lang.replace('_','-')===l);if(v)u.voice=v;speechSynthesis.speak(u)}catch(e){}}
function start(id){
 const o=find(id);if(!o)return;const F=[],old=lpGet(o);
 if(o.tr==='fit')F.push({y:'frei',sec:o.min*60});
 else if(o.ty==='verb')F.push(...verbs(o));
 else if(o.ty==='lek'&&o.tr==='eng')F.push(...kurs(lekOf(o.lk).k));
 else if(o.ty==='lek'){const l=lekOf(o.lk),all=DECK[o.tr](),mine=all.filter(l.own).map(c=>Object.assign({},c,{r:'',n:l.t})),q=Q();F.push(...matur(l,mine));
  /* dazu, was aus früheren Lektionen heute fällig ist */
  all.filter(c=>!l.own(c)&&q[c.id]&&q[c.id][1]<=TODAY).sort((a,b)=>q[a.id][0]-q[b.id][0]).slice(0,Math.max(4,(o.cards||0)-mine.length)).forEach(c=>F.push({y:'card',c}))}
 else if(o.ty==='teil')PL.EXAM[o.i||0].forEach(e=>F.push(...part(e)));
 else if(o.ty==='q'){const n=o.cards||(o.short?8:o.tr==='eng'?14:10);pick(o.tr,n).forEach(c=>F.push({y:'card',c}))}
 else if(o.ty==='dict'){const c=count('eng')*6;for(let i=0;i<(o.short?3:6);i++)F.push({y:'dict',s:PL.DICT[(c+i)%PL.DICT.length]})}
 else if(o.ty==='write'){const i=o.i==null?Math.floor(o.n/10)%PL.WRITE.length:o.i,w=PL.WRITE[i],m=PL.MODEL[i];F.push({y:'step',t:'So baust du den Text auf',b:w[1],l:m.p},{y:'step',t:'Sätze, die du brauchen kannst',b:'Such dir drei aus und bau sie ein.',l:PL.PHRASE[w[0]]},{y:'write',w},{y:'step',t:'Selber kontrollieren',b:'',l:['Stimmt die Zeit bei jedem Verb? (yesterday = Past Simple, since = Present Perfect)','Hat jedes he, she, it ein -s?','Hast du mindestens einen Satz mit If und einen im Passiv?','Hast du drei Bindewörter wie however, although, therefore?','Sind es 140 bis 190 Wörter?']},{y:'text',t:'Mustertext zum Vergleichen',b:'So könnte eine gute Lösung aussehen. Such drei Ausdrücke, die du das nächste Mal brauchst.',x:m.m})}
 else if(o.ty==='speak'){const i=Math.floor(o.n/3);[0,1].forEach(j=>{const p=PL.SPEAK[(i+j)%PL.SPEAK.length];const nr=+(/Part (\d)/.exec(p[0])||[])[1]||1;F.push({y:'step',t:p[0],b:p[1],l:PL.TALK[nr],rec:1,sec:60})});F.push({y:'step',t:'Anhören und verbessern',b:'',l:['Was hast du zweimal gleich gesagt? Finde ein anderes Wort.','Welcher Satz war falsch? Sag ihn dreimal richtig.','Hast du begründet? Mit because, that’s why, for example.']})}
 else if(o.ty==='mock'){const p=[['Reading and Use of English','Mach zwei Teile daraus in 25 Minuten. Rate, wenn du etwas nicht weisst: Falsche Antworten geben keinen Abzug.'],['Listening','Mach zwei Teile. Hör jede Aufnahme zweimal, wie an der Prüfung.'],['Writing','Schreib einen der Texte in 40 Minuten mit 140 bis 190 Wörtern.']][Math.floor(o.n/5)%3];F.push({y:'step',t:'Offizielle Übungsprüfung: '+p[0],b:p[1],url:'https://www.cambridgeenglish.org/exams-and-tests/qualifications/first/preparation/',sec:p[0]==='Writing'?2400:1500},{y:'step',t:'Korrigieren',b:'Vergleich mit den Lösungen.',l:['Was war falsch, und welche Regel steckt dahinter?','War es Grammatik, Wortschatz oder Zeitdruck?','Schreib drei Sätze richtig auf.']})}
 else if(o.ty==='cmd'){const m=missTop(),n=o.short?3:o.cards||6,l=PL.CMD.map((c,i)=>({c,s:c[1].filter(x=>m.includes(x)).length*2+((i*5+count('auto')*6)%PL.CMD.length)/PL.CMD.length})).sort((a,b)=>b.s-a.s).slice(0,n);l.forEach(x=>F.push({y:'cmd',c:x.c}))}
 else if(o.ty==='log')F.push({y:'log'});
 else if(o.tr==='proj'){const p=X().proj,a=p.steps[o.i];F.push({y:'step',t:a[0],b:'Nur dieser eine Schritt. Handy weg, Timer an, los.',l:a[1],sec:o.min*60})}
 else if(o.tr==='all'){const a=PL.MINI[o.ty]||PL.DO[o.ty]||PL.DO.lesen,d=diff('2026-01-01',o.id.split(':')[2]),g=a.k==='GELD'?PL.GELD[Math.floor(d/2)%PL.GELD.length]:null;const u=o.ty==='mut'&&PL.MUT[o.i];if(u)F.push({y:'step',t:u[0],b:u[1],l:u[2],sec:u[5]||0});else F.push({y:'step',t:g?g[0]:a.k==='REDE'?PL.REDE[d%PL.REDE.length]:a.t,b:g?g[1]+' '+a.b:a.b,l:a.l,url:a.url&&a.url[0],un:a.url&&a.url[1],rec:o.ty==='rede',sec:o.ty==='kalt'?cold():o.ty==='rede'?60:o.min*60})}
 else if(o.ty==='fall'){[0].concat(o.min>=25?[1]:[]).forEach(j=>{const f=PL.FALL[(o.i+j*5)%PL.FALL.length];F.push({y:'step',t:f[1],b:f[2]+' Löse es zuerst selbst, auf Papier oder am PC.',sec:600},{y:'step',t:'Vergleichen: '+f[1],b:'Was hattest du, was hat gefehlt?',l:f[3]})})}
 else if(o.tr==='bm'){/* Passt eine fertige Lektion zur Prüfung, kommt sie zuerst */const les=o.ex?LEK.bm().filter(l=>l.re.test(o.ex)).slice(0,2):[];if(les.length&&o.ty!=='letzt'){const all=DECK.bm();les.forEach(l=>{const m=all.filter(l.own).map(c=>Object.assign({},c,{r:'',n:l.t}));if(o.ty==='neu')F.push(...matur(l,m));else F.push(...m.map(crd),...(o.ty==='probe'?tasks(l):[]))})}const L=PL.LEARN[o.ty]||PL.LEARN.frei,m=Math.round(o.min/L.s.length);L.s.forEach((x,i)=>F.push({y:'step',t:x,b:i?'':o.ex?'Thema: '+o.ex:'Nimm das Fach, in dem als Nächstes eine Prüfung kommt.',sec:m*60,opt:1}))}
 else{const l=(cfg('geld').way==='job'?PL.JOB:PL.BIZ)[o.i||0];l[1].forEach((x,i)=>F.push({y:'step',t:x,b:'',copy:cfg('geld').way!=='job'&&i===0&&PL.TEXTE[o.i]}))}
 S={o,F,i:0,at:Date.now(),ok:0,all:0,ex:[0,0]};if(old){Object.assign(S,old,{at:Date.now()-old.ms});C.toast('Weiter, wo du aufgehört hast.')}const b=box();b.hidden=false;document.body.style.overflow='hidden';
 try{if(navigator.wakeLock)navigator.wakeLock.request('screen').then(w=>{if(S)wl=w;else w.release()}).catch(()=>{})}catch(e){}
 draw()}
/* Angefangene Lektion merken: Schliesst du die App mittendrin, geht es dort weiter */
const lpKey=o=>['lek','teil','verb'].includes(o.ty)?o.ty+':'+(o.lk||(o.ty==='teil'?o.i:o.n)):null;
const lpGet=o=>{try{const x=JSON.parse(localStorage.getItem('selbst-lp')||'null');return x&&lpKey(o)&&x.k===lpKey(o)&&diff(x.d,TODAY)<=7?x.s:null}catch(e){return null}};
const lpPut=()=>{try{const k=lpKey(S.o);if(k&&S.i&&S.F[S.i])localStorage.setItem('selbst-lp',JSON.stringify({k,d:TODAY,s:{F:S.F,i:S.F[S.i].ans?S.i+1:S.i,ok:S.ok,all:S.all,ex:S.ex,ms:Date.now()-S.at}}))}catch(e){}};
const lpDel=o=>{try{const x=JSON.parse(localStorage.getItem('selbst-lp')||'null');if(x&&x.k===lpKey(o))localStorage.removeItem('selbst-lp')}catch(e){}};
/* Englisch-Lektion: zuerst einstufen, dann nur üben, was fehlt, danach Aufgaben wie an der Prüfung */
const crd=c=>({y:'card',c});
/* Matura-Lektion: zuerst raten, dann der Stoff, dann schwierigere Fragen, am Schluss offene Aufgaben wie an der Prüfung */
const bml=l=>PL.BML.find(b=>b.id===l.k),tasks=l=>(bml(l).f2||[]).map((x,i,a)=>({y:'fall',t:l.t+', Aufgabe '+(i+1)+' von '+a.length,b:x[0],p:x[1]}));
function matur(l,mine){const hard=(bml(l).c2||[]).map(i=>'b.'+l.f+'.'+i),a=mine.filter(c=>!hard.includes(c.id)),b=mine.filter(c=>hard.includes(c.id)),h=Math.ceil(l.l.length/2);
 return [{y:'step',t:l.t,b:'Zuerst '+a.length+' Fragen ohne Vorbereitung. Raten ist okay: Wer zuerst selbst überlegt, merkt sich die Erklärung danach besser.'},...a.map(crd),
  {y:'step',t:'Das Wichtigste, Teil 1',b:'Lies es langsam und sag jeden Punkt in deinen Worten.',l:l.l.slice(0,h)},{y:'step',t:'Das Wichtigste, Teil 2',b:'Überleg bei jedem Punkt, wie er mit Teil 1 zusammenhängt.',l:l.l.slice(h)},
  {y:'step',t:'Jetzt ohne Nachschauen',b:'Sag laut oder schreib auf, was du von «'+l.t+'» noch weisst. Lücken sind normal. Danach kommen schwierigere Fragen.',sec:90},...b.map(crd),...tasks(l)]}
function kurs(k){const c=KC(k),K=PL.KURS[k];
 return [{y:'step',t:'Zuerst vier Fragen',b:'Sie sind so schwierig wie an der Prüfung. Raten ist okay. Danach überspringt die App alles, was du schon kannst.'},...c.p.map(crd),{y:'plan',k},
  {y:'step',t:'Part 4: Sätze umformen',b:'Acht Aufgaben wie an der Prüfung.',l:['Der zweite Satz muss dasselbe bedeuten wie der erste.','Benutze das Wort in Grossbuchstaben und verändere es nicht.','Schreib 2 bis 5 Wörter in die Lücke. Kurzformen wie don’t zählen als zwei.']},...c.k.map(crd),...part(K.c),
  ...(K.o?[{y:'own',b:K.o[0],x:K.o[1]}]:[])]}
/* Nach der Einstufung: Schritte einfügen, die gefehlt haben */
function planK(k){const K=PL.KURS[k],c=KC(k),bad=K.s.map((s,i)=>i).filter(i=>S.F.some(f=>f.c&&f.c.pre===i&&f.res===0)),F=[];
 bad.forEach(i=>{F.push({y:'teach',s:K.s[i]},...c.s[i].map(crd),crd(Object.assign({},c.p[i],{pre:null})))});
 if(bad.length)F.push(...c.u.map(crd));return {bad,F}}
/* ---------- Verben ---------- */
const vbT=n=>[PL.ZT[2*n%PL.ZT.length],PL.ZT[(2*n+1)%PL.ZT.length]];
const VR=v=>PL.IR.find(x=>x[0]===v),dbl=['swim','run','stop','plan'];
const v3=v=>/[^aeiou]y$/.test(v)?v.slice(0,-1)+'ies':/(s|sh|ch|x|o)$/.test(v)?v+'es':v+'s',vi=v=>v==='lie'?'lying':dbl.includes(v)?v+v.slice(-1)+'ing':/[^e]e$/.test(v)?v.slice(0,-1)+'ing':v+'ing';
const vp=(v,i)=>{const r=VR(v);return r?r[i].split('/'):[/[^aeiou]y$/.test(v)?v.slice(0,-1)+'ied':dbl.includes(v)?v+v.slice(-1)+'ed':/e$/.test(v)?v+'d':v+'ed']};
/* Alle Formen einer Zeit. p: Person, m: '+' Aussage, '-' Verneinung, '?' Frage */
function conj(z,v,p,m){
 const h=['He','She','Tom'].includes(p),be=p==='I'?'am':h?'is':'are',was=p==='I'||h?'was':'were',has=h?'has':'have',s=p==='I'?'I':p==='Tom'?'Tom':p.toLowerCase();
 const [a,r]={ps:['',[h?v3(v):v]],pa:['',vp(v,1)],pc:[be,[vi(v)]],pac:[was,[vi(v)]],pp:[has,vp(v,2)],ppc:[has,['been '+vi(v)]],pap:['had',vp(v,2)],papc:['had',['been '+vi(v)]],fu:['will',[v]],go:[be,['going to '+v]],fc:['will',['be '+vi(v)]],fp:['will',vp(v,2).map(x=>'have '+x)],co:['would',[v]],cp:['would',vp(v,2).map(x=>'have '+x)]}[z];
 if(!a){const d=z==='pa'?'did':h?'does':'do';return m==='+'?r:[m==='-'?d+' not '+v:d+' '+s+' '+v]}
 return r.map(x=>m==='+'?a+' '+x:m==='-'?a+' not '+x:a+' '+s+' '+x)}
const LONG=['write','drive','swim','build','study','wear','teach','run','carry','read','plan','sing'],DONEV=['write','build','read','do','plan','choose','sell','pay','bring'];
function zCards(z,n,cnt){const l=PL.TV.filter(v=>['ppc','papc','pac','fc'].includes(z.k)?LONG.includes(v[0]):['fp','pap'].includes(z.k)?DONEV.includes(v[0]):true),P=['She','They','I','Tom','We','He','You'],M=['+','-','?','+','?','-'];
 return Array.from({length:cnt},(_,i)=>{const v=l[(n*5+i*3+z.k.length)%l.length],p=P[(n+i)%P.length],m=M[i%6],a=conj(z.k,v[0],p,m),lo=p==='I'||p==='Tom'?p:p.toLowerCase();
  const txt=m==='?'?'___ ('+lo+' / '+v[0]+') '+v[1]+' '+z.z+'?':p+' ___ ('+(m==='-'?'not / ':'')+v[0]+') '+v[1]+' '+z.z+'.';
  return crd({g:'z',n:z.n+(m==='?'?', Frage':m==='-'?', Verneinung':''),r:'',q:['t',txt,a,z.n+': '+z.m+(/\.$/.test(z.m)?'':'.')]})})}
/* Fällige und neue Verbformen oder Sätze, nie zweimal in derselben Einheit */
function vPick(kind,n){const q=Q(),used=new Set((S&&S.F||[]).map(f=>f.c&&f.c.id)),all=(kind==='f'?PL.IR.map((v,i)=>({i:i*37%PL.IR.length,id:'v.'+v[0],g:'v',n:'Unregelmässige Verben',r:'',q:['t',v[0]+' ('+v[3]+'): 2. und 3. Form?',v[1].split('/').flatMap(a=>v[2].split('/').map(b=>a+', '+b)).concat(v[0]==='be'?['was were, been']:[]),v[0]+', '+v[1]+', '+v[2]+'.']})):PL.VS.map((s,i)=>({i:i*11%PL.VS.length,id:'v.s'+i,g:'vs',n:'Welche Zeit?',r:'',q:['t',s[0],s[1],s[2]]}))).filter(c=>!used.has(c.id));
 const o=c=>!q[c.id]?1e6+c.i:q[c.id][1]<=TODAY?q[c.id][0]:2e6+diff('2026-01-01',q[c.id][1]);return all.sort((a,b)=>o(a)-o(b)).slice(0,n).map(crd)}
function verbs(o){const F=vPick('f',o.short?5:8);vbT(o.n).slice(0,o.short?1:2).forEach(z=>F.push({y:'zeit',z,n:o.n},...zCards(z,o.n,o.short?5:6)));return F.concat(vPick('s',o.short?4:8))}
/* Ist die geplante Zeit noch nicht um, geht es mit passenden Aufgaben weiter */
const spent=()=>Math.round((Date.now()-S.at)/6e4),FILL=['lek','teil','q','verb','dict'];
function refill(){const o=S.o,used=new Set(S.F.map(f=>f.c&&f.c.id));if(o.ty==='verb'){const r=S.rd=(S.rd||0)+1,z=vbT(o.n+r)[r%2];return [{y:'zeit',z,n:o.n+r},...zCards(z,o.n+r,5),...vPick('f',5),...vPick('s',4)]}
 return pick(o.tr,used.size+12).filter(c=>!used.has(c.id)).slice(0,8).map(crd)}
/* Eine Lektion: erklären, aus dem Kopf wiederholen, dann kommen die Fragen */
/* Ein Prüfungsteil: Text lesen oder hören, dann Fragen dazu. Beim Lückentext steht jede Lücke in ihrem Satz, gelöste Lücken sind gefüllt */
const q0=e=>{e.q=e.q.map(q=>Array.isArray(q[1])?['m',...q]:q)};
function part(e){
 const F=[],card=(q,o)=>({y:'card',c:Object.assign({g:'x',n:e.t,r:'',ex:1,q:Array.isArray(q[1])?['m',...q]:q},o)});q0(e);
 if(e.y==='h'){F.push({y:'hear',e});e.q.forEach(q=>F.push(card(q,{hr:e.x})));F.push({y:'text',t:'Zum Nachlesen',b:'Das hast du gehört. Such die Stellen, die du nicht verstanden hast.',x:e.x});return F}
 if(e.y==='g'){/* Part 6: Jede Lücke steht in ihrem Abschnitt, gelöste Lücken sind gefüllt */
  F.push({y:'text',t:e.t,b:'Sechs Sätze fehlen, sieben stehen zur Auswahl, einer bleibt übrig. Lies zuerst den ganzen Text und überleg dir, was in jede Lücke passt.',x:e.x+'\n\n'+e.ops.map((s,i)=>'ABCDEFG'[i]+': '+s).join('\n\n')});
  let x=e.x;e.q.forEach((q,i)=>{F.push(card(q,{ctx:x.split('\n\n').find(p=>p.includes('('+(i+1)+') ___')),tx:x,ns:1}));x=x.replace('('+(i+1)+') ___',q[2][q[3]])});return F}
 F.push({y:'text',t:e.t,b:e.y==='z'?'Vier Personen erzählen. Überflieg die Texte, danach suchst du zu jeder Frage die richtige Person.':e.y==='c'?'Lies zuerst alles durch. Danach füllst du Lücke für Lücke.':'Lies den Text einmal ganz. Danach kommen Fragen, den Text kannst du dabei wieder öffnen.',x:e.x});
 let x=e.x;e.q.forEach((q,i)=>{if(e.y!=='c')return F.push(card(q,{tx:e.x,ns:e.y==='z'}));
  const g='('+(i+1)+') ___',s=(x.match(/[^.!?\n]+[.!?:]?[”"]?/g)||[x]).find(z=>z.includes(g))||g,q2=q.slice();q2[1]=s.trim();F.push(card(q2,{tx:x,n:e.t+', Lücke '+(i+1)}));
  const a=q[0]==='m'?q[2][q[3]]:q[2][0];x=x.replace(new RegExp('\\('+(i+1)+'\\) ___( \\([A-Z]+\\))?'),(m,w,at,all)=>/(^|[.!?]\s*|\n)$/.test(all.slice(0,at))?a[0].toUpperCase()+a.slice(1):a)});
 return F}
const paras=x=>'<div class="txt" lang="en">'+x.split('\n\n').map(p=>'<p>'+esc(p).replace(/\n/g,'<br>').replace(/___/g,'<u>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</u>')+'</p>').join('')+'</div>';
/* Längere Texte Satz für Satz vorlesen, sonst bricht das iPhone mitten im Text ab */
function readOut(x,r){try{speechSynthesis.cancel();const v=speechSynthesis.getVoices().find(v=>v.lang.replace('_','-')==='en-GB');x.split(/\n+/).forEach(z=>{const wer=/^(Interviewer|[A-Z][a-z]+): /.exec(z);(z.replace(/^(Interviewer|[A-Z][a-z]+): /,'').match(/[^.!?]+[.!?]*[”"]?/g)||[]).filter(s=>/\w/.test(s)).forEach(s=>{const u=new SpeechSynthesisUtterance(s.trim());u.lang='en-GB';u.rate=r;if(wer&&wer[1]==='Interviewer')u.pitch=.6;if(v)u.voice=v;speechSynthesis.speak(u)})})}catch(e){}}
const shuffled=(a,seed)=>a.map((x,i)=>[x,(i*7+seed*13)%11+i/10]).sort((x,y)=>x[1]-y[1]).map(x=>x[0]);
const shell=(body,foot)=>{box().innerHTML='<div class="ivin"><div class="ivbar"><button class="back" data-act="plX" aria-label="Schliessen">'+ic('x')+'</button><div class="ivtitle"><small>'+esc(TR[S.o.tr].n)+(FILL.includes(S.o.ty)?', '+Math.min(spent(),S.o.min)+' von '+S.o.min+' Min.':'')+'</small>'+esc(S.o.t)+'</div><span style="width:44px"></span></div><div class="ivprog"><i style="width:'+Math.round(S.i/S.F.length*100)+'%"></i></div><div class="ivbody" id="plB">'+body+(S.i===0&&S.o.tr!=='fit'&&PL.ERKL[eKey(S.o)]?'<details class="note why"><summary>Was ist gemeint, und warum?</summary>'+explain(S.o)+'</details>':'')+'</div><div class="ivfoot">'+foot+'</div></div>'};
const nxt=(l,a)=>'<button class="btn pri wide" data-act="'+(a||'plN')+'">'+(l||'Weiter')+'</button>';
function draw(){
 stopT();if(rec&&rec.state==='recording')rec.stop();let f=S.F[S.i];if(!(f&&f.c&&f.c.hr))try{speechSynthesis.cancel()}catch(e){} /* ein Hörtext läuft weiter, während du die Fragen beantwortest */
 if(!f){if(FILL.includes(S.o.ty)&&!S.stop&&S.o.tr!=='fit'&&spent()<S.o.min-2)f={y:'more'};else return end()}
 if(f.y==='more'){const n=S.o.min-spent();shell('<h2 class="plh">Du hast noch '+n+' Minuten.</h2><p class="plb">'+(S.ex[1]?'Bei den Prüfungsaufgaben hattest du '+S.ex[0]+' von '+S.ex[1]+' richtig. ':'')+'Jetzt kommen Aufgaben, die du noch nicht kannst oder die heute zum Wiederholen dran sind.</p>',nxt('Weiter üben','plMore')+'<button class="linkbtn" data-act="plStop">Für heute reicht es</button>');return}
 if(f.y==='plan'){const p=f.pk||(f.pk=planK(f.k)),K=PL.KURS[f.k],good=K.s.filter((s,i)=>!p.bad.includes(i));if(!f.ins){f.ins=1;S.F.splice(S.i+1,0,...p.F)}
  shell('<h2 class="plh">'+(p.bad.length?'Das üben wir jetzt':'Die Grundlagen sitzen')+'</h2><p class="plb">'+(p.bad.length?'Danach kommen Aufgaben wie an der Prüfung.':'Du gehst direkt zu den Aufgaben wie an der Prüfung.')+'</p>'+(p.bad.length?'<ol class="pll">'+p.bad.map(i=>'<li>'+esc(K.s[i].t)+'</li>').join('')+'</ol>':'')+(good.length?'<details class="note" style="margin-top:16px"><summary>Regeln, die du überspringst</summary>'+good.map(s=>'<p><b>'+esc(s.t)+'.</b> '+esc(s.e)+'</p>').join('')+'</details>':''),nxt());return}
 if(f.y==='teach'){shell('<h2 class="plh">'+esc(f.s.t)+'</h2><p class="plb ink">'+esc(f.s.e)+'</p><ul class="bsp">'+f.s.b.map(b=>'<li><b lang="en">'+esc(b[0])+'</b><small>'+esc(b[1])+'</small></li>').join('')+'</ul>',nxt('Üben'));return}
 if(f.y==='zeit'){const z=f.z,v=PL.TV[(f.n*7)%12][0];shell('<p class="ivpre">Zeit für heute</p><h2 class="plh">'+esc(z.n)+'</h2><p class="plb ink">'+esc(z.w)+'</p><ul class="bsp"><li><b>'+esc(z.m)+'</b><small>So wird sie gebildet</small></li><li><b lang="en">'+esc(z.s)+'</b><small>Daran erkennst du sie</small></li></ul><table class="ktab" lang="en"><caption>'+esc(v)+'</caption>'+['I','You','He','They'].map(p=>'<tr><td>'+p+' '+esc(conj(z.k,v,p,'+')[0])+'</td><td>'+p+' '+esc(conj(z.k,v,p,'-')[0])+'</td></tr>').join('')+'<tr><td colspan="2">'+esc(conj(z.k,v,'He','?')[0].replace(/^./,c=>c.toUpperCase()))+'?</td></tr></table>',nxt('Üben'));return}
 if(f.y==='own'){shell('<h2 class="plh">Jetzt über dich</h2><p class="plb">'+esc(f.b)+'</p><textarea class="ivin1" id="plOw" rows="6" lang="en" aria-label="Deine Sätze" placeholder="Schreib auf Englisch"></textarea><details class="note" style="margin-top:14px"><summary>Beispiel zum Vergleichen</summary><p lang="en">'+esc(f.x)+'</p></details>',nxt());return}
 if(f.y==='fall'){shell('<h2 class="plh k">'+esc(f.t)+'</h2><p class="plb ink">'+esc(f.b)+'</p>'+(f.open?(f.txt?'<div class="note"><b>Deine Antwort</b>'+paras(f.txt)+'</div>':'')+'<h2 class="plh k">Welche Punkte hattest du?</h2><p class="plb">Tippe an, was sinngemäss in deiner Antwort steht. Sei streng mit dir.</p><div class="ivopts">'+f.p.map((x,i)=>'<button class="opt'+(f.h[i]?' ri':'')+'" data-act="plT" data-i="'+i+'" aria-pressed="'+!!f.h[i]+'">'+esc(x)+'</button>').join('')+'</div>':'<textarea class="ivin1" id="plOw" rows="8" lang="de-CH" aria-label="Deine Antwort" placeholder="Schreib deine Antwort, Stichworte reichen">'+esc(f.txt||'')+'</textarea>'),f.open?nxt('Weiter','plTN'):nxt('Mit Lösung vergleichen','plTO'));return}
 if(f.y==='text'){shell('<h2 class="plh">'+esc(f.t)+'</h2><p class="plb">'+esc(f.b)+'</p>'+paras(f.x),nxt(S.i===S.F.length-1?'Fertig':'Weiter'));return}
 if(f.y==='hear'){shell('<h2 class="plh">'+esc(f.e.t)+'</h2><p class="plb">Lies zuerst die Fragen. Dann hör den Text zweimal, wie an der Prüfung. Er läuft weiter, wenn du zu den Fragen gehst. Am Schluss kannst du alles nachlesen.</p><ol class="pll" lang="en">'+f.e.q.map(q=>'<li>'+gap(q[1])+(q[0]==='m'?'<small class="mute" style="display:block">'+q[2].map(esc).join(' / ')+'</small>':'')+'</li>').join('')+'</ol><div class="row" style="margin-top:16px"><button class="btn sp" data-act="plH">'+ic('play')+' Abspielen</button><button class="btn sp" data-act="plH" data-r=".75">Langsam</button></div>',nxt('Zu den Fragen'));return}
 if(f.y==='step'){
  shell('<h2 class="plh">'+esc(f.t)+'</h2>'+(f.b?'<p class="plb">'+esc(f.b)+'</p>':'')+(f.l?'<ol class="pll">'+f.l.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>':'')
   +(f.copy?'<div class="note"><p>'+esc(f.copy)+'</p><button class="btn" data-act="plC">Text kopieren</button></div>':'')
   +(f.url?'<a class="btn wide" target="_blank" rel="noopener" href="'+f.url+'">'+(f.un||'Übungsprüfung öffnen')+' '+ic('arrow')+'</a>':'')
   +(f.sec?'<div class="num clock" id="plT">'+pace(f.sec)+'</div><button class="btn wide" data-act="plT">'+ic('play')+' Zeit starten</button>':'')
   +(f.rec&&window.MediaRecorder?'<button class="btn wide" data-act="plR" id="plRb" style="margin-top:8px">Mich aufnehmen</button><audio id="plA" controls hidden style="width:100%;margin-top:10px"></audio>':''),
   nxt(f.p?'Satz geschafft':S.i===S.F.length-1?'Fertig':'Weiter','plN'));return}
 if(f.y==='frei'){shell('<h2 class="plh">Deine Trainingszeit</h2><p class="plb">Mach, was du willst, im Gym oder zu Hause. Wärm dich zuerst 5 Minuten auf.</p><div class="num clock" id="plT">'+pace(f.sec)+'</div><button class="btn wide" data-act="plT">'+ic('play')+' Zeit starten</button><button class="linkbtn" data-act="plVor">Keine Idee? Vorschlag anschauen</button>',nxt('Training fertig'));return}
 if(f.y==='train'){
  const g=[];f.w.forEach(s=>{const h=g.find(z=>z.t===s.t);if(h)h.n++;else g.push({t:s.t,n:1,p:s.p,b:(s.b||'').replace(/\s*(Satz|Runde) \d+( von \d+)?[.:]?\s*/,' ').trim()})});
  shell('<p class="plb">Alles auf einen Blick. Mach es in deinem Tempo und tippe am Schluss einmal.</p><ol class="trn">'+g.map(s=>'<li><b>'+(s.n>1?s.n+' × ':'')+esc(s.t)+'</b><small>'+esc(s.b)+(s.n>1&&s.p?' Pause '+pace(s.p)+'.':'')+'</small></li>').join('')+'</ol><button class="btn wide" data-act="plW2">'+ic('clock')+' Lieber Schritt für Schritt mit Timer</button>',
   '<p class="small mute" style="text-align:center">Fertig? Wie war es?</p><div class="tri">'+[['2','Zu leicht'],['1','Passt'],['-1','Zu schwer']].map(x=>'<button class="btn'+(x[0]==='1'?' pri':'')+'" data-act="plE" data-v="'+x[0]+'">'+x[1]+'</button>').join('')+'</div>');return}
 if(f.y==='rest'){const n=S.F[S.i+1];shell('<p class="ivpre">Pause</p><div class="num clock" id="plT">'+pace(f.sec)+'</div><p class="plb">Als Nächstes: <b>'+esc(n?n.t:'Fertig')+'</b></p>',nxt('Pause überspringen'));timer(f.sec,()=>{S.i++;draw()});return}
 if(f.y==='card'&&(f.c.q[0]==='k'||f.c.q[0]==='s')){const c=f.c,q=c.q,k=q[0]==='k';
  shell('<p class="ivpre">'+esc(c.n)+(k?', Part 4':'')+(f.again?' · nochmals':'')+'</p>'+(k?'<p class="plb ink" lang="en">'+esc(q[1])+'</p><p class="key">'+esc(q[2])+'</p><h2 class="plh k" lang="en">'+gap(q[3])+'</h2>':'<h2 class="plh k">'+esc(q[1])+'</h2>')+'<form data-form="plW"><textarea class="ivin1" name="t" id="plI" rows="2" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="'+(k?'2 bis 5 Wörter für die Lücke':'Ganzer Satz auf Englisch')+'" aria-label="Deine Antwort"></textarea></form><div id="plF" role="status"></div>',nxt('Prüfen','plW')+'<button class="linkbtn" data-act="plNo">Weiss ich nicht</button>');return}
 if(f.y==='card'){const c=f.c,first=!S.F.slice(0,S.i).some(x=>x.c&&x.c.g===c.g),q=c.q,seed=S.i+count(S.o.tr);
  shell('<p class="ivpre">'+esc(c.n)+(f.again?' · nochmals':'')+'</p>'+(c.r&&first&&!f.again?'<details class="note"'+(Q()[c.id]?'':' open')+'><summary>Regel in Kürze</summary>'+esc(c.r)+'</details>':'')+(c.ctx?paras(c.ctx):'')+'<h2 class="plh'+(c.ctx?' k':'')+'">'+esc(q[1]).replace(/___/g,'<u>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</u>')+'</h2>'
   +(q[0]==='m'?'<div class="ivopts">'+(c.ns?q[2].map((x,i)=>[x,i]):shuffled(q[2].map((x,i)=>[x,i]),seed)).map(x=>'<button class="opt" data-act="plO" data-v="'+x[1]+'">'+esc(x[0])+'</button>').join('')+'</div>':'<form data-form="plW"><input class="ivin1" name="t" id="plI" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="'+(c.g==='v'?'zum Beispiel: went, gone':'Deine Antwort')+'" aria-label="Deine Antwort"></form>')+'<div id="plF" role="status"></div>'+(c.tx?'<details class="note" style="margin-top:14px"><summary>Text nochmals lesen</summary>'+paras(c.tx)+'</details>':'')+(c.hr?'<button class="linkbtn" data-act="plH">Nochmals hören</button>':''),
   q[0]==='m'?'<button class="linkbtn" data-act="plO" data-v="-1">Weiss ich nicht</button>':nxt('Prüfen','plW')+'<button class="linkbtn" data-act="plNo">Weiss ich nicht</button>');return}
 if(f.y==='dict'){shell('<h2 class="plh">Hör zu und schreib den Satz auf.</h2><div class="row" style="margin-bottom:12px"><button class="btn sp" data-act="plS" data-r="1">'+ic('play')+' Abspielen</button><button class="btn sp" data-act="plS" data-r=".7">Langsam</button></div><form data-form="plD"><textarea class="ivin1" name="t" id="plI" rows="3" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Dein Satz"></textarea></form><div id="plF" role="status"></div>',nxt('Prüfen','plD'));return}
 if(f.y==='write'){const t=(X().txt||{})[S.o.id]||'';shell('<h2 class="plh" style="font-size:19px">'+esc(f.w[1])+'</h2><textarea class="ivin1" id="plTx" rows="11" aria-label="Dein Text" placeholder="Schreib hier, 140 bis 190 Wörter">'+esc(t)+'</textarea><div class="row" style="margin-top:8px"><span class="sp mute" id="plWc">0 Wörter</span><b class="num" id="plT" style="font-size:24px">40:00</b></div><button class="btn wide" data-act="plK" style="margin-top:8px">Text für die Korrektur kopieren</button>',nxt());wc();timer(2400,beep);return}
 if(f.y==='cmd'){shell('<p class="ivpre">Der Experte sagt</p><h2 class="plh">«'+esc(f.c[0])+'»</h2><p class="plb">Stell dir die Strasse vor. Sag laut, was du der Reihe nach machst, und bewege Kopf und Hände mit.</p><button class="btn wide" data-act="plS">'+ic('play')+' Ansage hören</button>',nxt('Ablauf zeigen','plV'));say(f.c[0],'de-DE');return}
 if(f.y==='log')shell('<h2 class="plh">Was hat der Fahrlehrer bemängelt?</h2><p class="plb">Antippen, was vorkam. Der Coach übt genau das mit dir, bis es sitzt.</p><div class="chips" id="plG">'+PL.FEHLER.map(x=>'<button data-act="plG">'+esc(x)+'</button>').join('')+'</div><label class="fld">Was war der wichtigste Satz vom Fahrlehrer?<textarea id="plL" rows="2"></textarea></label>',nxt('Speichern','plL'))}
function timer(sec,fn){stopT();const e=Date.now()+sec*1000;tm=setInterval(()=>{const r=Math.max(0,Math.round((e-Date.now())/1000));if($('plT'))$('plT').textContent=pace(r);if(r<=0){stopT();beep();fn&&fn()}},250)}
const wc=()=>{const n=($('plTx').value.match(/\S+/g)||[]).length;$('plWc').textContent=pl(n,'Wort','Wörter')+(n>=140&&n<=190?', genau richtig':'')};
const gap=s=>esc(s).replace(/___/g,'<u>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</u>');
const norm=s=>String(s).toLowerCase().replace(/[’`´]/g,"'").replace(/[.,!?;"“”]/g,' ').replace(/\//g,' ').replace(/\s+/g,' ').trim();
/* Kurzform und Langform gelten gleich viel: don't = do not, 's = is oder has, 'd = had oder would */
const forms=s=>{let l=[norm(s).replace(/\bcan't\b|\bcannot\b/g,'can not').replace(/\bwon't\b/g,'will not').replace(/n't\b/g,' not').replace(/'ve\b/g,' have').replace(/'ll\b/g,' will').replace(/'re\b/g,' are').replace(/'m\b/g,' am')];[["'s",[' is',' has',"’s"]],["'d",[' had',' would']]].forEach(([a,b])=>{for(let i=0;i<3;i++)l=l.flatMap(x=>{const j=x.search(new RegExp(a+'\\b'));return j<0?[x]:b.map(y=>x.slice(0,j)+y+x.slice(j+2))})});return l.map(x=>x.replace(/\s+/g,' ').trim())};
const same=(v,A)=>{const f=forms(v);return A.some(a=>forms(a).some(x=>f.includes(x)))};
const ansOf=q=>q[0]==='k'?q[4]:q[2],whyOf=q=>q[0]==='k'?q[5]:q[0]==='m'?q[4]:q[3];
function answered(ok,html){const f=S.F[S.i];if(f.ans)return;f.ans=1;if(!f.again){S.all++;if(ok)S.ok++;if(f.c&&f.c.id)grade(f.c.id,ok);if(f.c&&f.c.ex){S.ex[1]++;if(ok)S.ex[0]++}}
 f.res=ok?1:0;/* Falsches kommt nach ein paar anderen Aufgaben nochmals, nicht erst ganz am Schluss */
 if(!ok&&!f.again&&!(f.c&&f.c.pre!=null)){f.rq=Object.assign({},f,{again:1,ans:0,rq:null});S.F.splice(Math.min(S.F.length,S.i+(f.c&&f.c.g==='x'?99:6)),0,f.rq)}
 $('plF').innerHTML='<div class="fb '+(ok?'ok':'no')+'"><b>'+(ok?'Richtig':'Noch nicht')+'</b>'+html+'</div>';document.querySelector('#plr .ivfoot').innerHTML=nxt()+(!ok&&f.c&&['k','s'].includes(f.c.q[0])?'<button class="linkbtn" data-act="plOk">Meine Lösung stimmt auch</button>':'');if(document.activeElement)document.activeElement.blur();$('plF').scrollIntoView({block:'nearest'});
 if(ok&&!['lek','teil'].includes(S.o.ty)){const s=S,i=S.i;setTimeout(()=>{if(S===s&&S.i===i){S.i++;draw()}},1300)}}
function end(){
 stopT();const o=S.o;
 lpDel(o);const res=(S.ex[1]>=5?'<p class="plb ink">Prüfungsaufgaben: '+S.ex[0]+' von '+S.ex[1]+(o.tr==='bm'?' Punkten':' richtig')+', das sind '+Math.round(S.ex[0]/S.ex[1]*100)+' Prozent.'+(o.tr==='eng'?' Zum Bestehen brauchst du an der Prüfung ungefähr 60 Prozent.':'')+'</p>':'')+(S.all?'<p class="plb">'+S.ok+' von '+S.all+' auf Anhieb richtig.'+(S.ok<S.all&&o.ty!=='teil'?' Die falschen kommen morgen wieder.':'')+(o.lk&&openL(o.tr).filter(l=>l.id!==o.lk).length?' Nächste Lektion: '+esc(openL(o.tr).filter(l=>l.id!==o.lk)[0].t)+'.':'')+'</p>':'');
 S.i=S.F.length;
 if(o.tr==='fit'&&S.vor)shell('<div class="ivbig ok">✓</div><h2 class="plh">Training geschafft.</h2><p class="plb">Wie war es? Danach richtet sich dein nächstes Training.</p><div class="ivopts">'+[['2','Zu leicht'],['1','Hat gepasst'],['-1','Zu schwer']].map(x=>'<button class="opt" data-act="plE" data-v="'+x[0]+'">'+x[1]+'</button>').join('')+'</div>','');
 else finish(0,res)}
function finish(v,res){const o=S.o,x=X();if(o.lk&&o.ty==='lek'){x.lek=x.lek||{};x.lek[o.lk]=TODAY}if(v){x.lv=x.lv||{};x.lv[o.ty]=(x.lv[o.ty]||0)+v}
 const m=clamp(Math.round((Date.now()-S.at)/6e4),1,o.min+30),r=C.day(TODAY);
 if(o.id.split(':')[2]!==TODAY){o.id='p:'+o.tr+':'+TODAY+':'+(o.ty==='verb'?'v':'')+Date.now().toString(36);o.xt=1}
 if(!(r.plan||[]).some(q=>q.id===o.id))(r.plan=r.plan||[]).push(o);
 r.fm=(r.fm||0)+m;r.fb=(r.fb||0)+1;(r.mi=r.mi||{})[o.id]=m;C.L().u=Date.now();C.setDone(o,TODAY,true);
 const n=next();shell('<div class="ivbig ok">✓</div><h2 class="plh">Erledigt. '+pl(m,'Minute','Minuten')+(o.tr==='all'?' für dich.':' in dein Ziel gesteckt.')+'</h2>'+(res||'')+'<p class="plb">'+(n?'Als Nächstes: <b>'+esc(n.t)+'</b>'+(n.time?' um '+n.time+' Uhr':''):'Dein Plan für heute ist komplett. Der Rest vom Tag gehört dir.')+'</p>',(n?'<button class="btn wide" data-act="plS2" data-id="'+esc(n.id)+'">Gleich weitermachen</button>':'')+nxt('Schliessen','plZ'))}
function close(){if(S&&S.F[S.i])lpPut();stopT();try{speechSynthesis.cancel()}catch(e){}if(rec&&rec.state==='recording')rec.stop();if(wl){wl.release().catch(()=>{});wl=null}S=null;box().hidden=true;box().innerHTML='';document.body.style.overflow='';C.render()}
const saveTx=()=>{if(S&&$('plTx')){const x=X();x.txt=x.txt||{};x.txt[S.o.id]=$('plTx').value;const ks=Object.keys(x.txt).sort((a,b)=>a.split(':')[2]<b.split(':')[2]?-1:1);while(ks.length>12)delete x.txt[ks.shift()];C.saveL()}};
const copy=async t=>{try{await navigator.clipboard.writeText(t);C.toast('Kopiert.')}catch(e){C.toast('Kopieren geht hier nicht. Markiere den Text von Hand.')}};
document.addEventListener('input',e=>{if(e.target.id==='plTx')wc()});

/* ---------- Ansichten ---------- */
const when=t=>{const d=t==='auto'?driveTest(TODAY):dateOf(t);if(!d)return '';const n=diff(TODAY,d);return n<0?'vorbei':n===0?'heute':'noch '+pl(n,'Tag','Tage')};
const money=()=>{const l=X().geld||[],s=l.reduce((a,x)=>a+x.f,0),h=l.reduce((a,x)=>a+(x.h||0),0),c=cfg('geld'),g=goalOf('geld'),by=c.by||g&&g.date;return {s,h,goal:c.goal,by,wk:c.goal&&by&&by>TODAY?Math.max(0,(c.goal-s)/Math.max(1,diff(TODAY,by)/7)):null}};
function status(t){
 if(t==='fit'){const c=fitLv();if(!(X().cfg||{}).fit)return 'Deinen Stand kenne ich hier noch nicht. Füg unten den Code ein, bis dahin rechne ich vorsichtig.';return pl(count('fit'),'Training','Trainings')+' erledigt. Stand: '+c.push+' Liegestütze am Stück, Intervalle '+c.int+' Mal 500 m mit Pace '+pace(c.fast)+'.'}
 if(t==='eng'){const s=safe('eng'),w=weak('eng');return s[0]+' von '+s[1]+' Aufgaben sitzen.'+(w?' Daran arbeiten wir: '+w+'.':'')}
 if(t==='auto'){const s=safe('auto'),m=missTop();return s[0]+' von '+s[1]+' Situationen sitzen.'+(m.length?' Oft vergessen: '+m.join(', ')+'.':'')+(cfg('auto').tries===2?' Für die dritte Prüfung brauchst du eine Bestätigung deiner Fahrschule, dass du fertig ausgebildet bist.':'')}
 if(t==='bm'){const s=safe('bm'),e=examFor(TODAY);return s[0]+' von '+s[1]+' Karten sitzen.'+(e?' Nächste Prüfung: '+e.t+'.':' Trag eine Prüfung als Termin ein, dann plant der Coach die sieben Tage davor.')}
 const m=money();return (m.s?m.s+' Franken verdient'+(m.h?', das sind '+Math.round(m.s/m.h)+' Franken pro Stunde':'')+'.':'Noch keine Einnahme eingetragen.')+(m.goal?' Ziel: '+m.goal+' Franken'+(m.wk!=null?', also '+Math.ceil(m.wk)+' pro Woche.':'.'):'')}
const share=t=>t==='fit'?clamp(count('fit')%24/24*100,3,100):t==='geld'?(money().goal?clamp(money().s/money().goal*100,0,100):clamp(count('geld')*10,0,100)):safe(t)[0]/safe(t)[1]*100;
/* Der Weg bis zum Ziel: was ist gemacht, was kommt, und reicht es bis zur Prüfung? */
function path(t){
 if(t==='geld'){const l=cfg('geld').way==='job'?PL.JOB:PL.BIZ,i=bizAt(count('geld')),n=count('geld')+(cfg('geld').st||0);return '<details class="path"><summary>Alle Schritte ansehen, '+Math.min(n,l.length)+' von '+l.length+' gemacht</summary><ol>'+l.map((x,j)=>'<li class="'+(j<n?'ok':j===i?'nx':'')+'"><span>'+(j<n?'✓':j+1)+'</span><p>'+esc(x[0])+'</p></li>').join('')+'</ol></details>'}
 if(!LEK[t])return '';
 const all=LEK[t](),op=openL(t),d=dateOf(t),end=wayEnd(t);
 const say2=!op.length?'Alle Lektionen sind gemacht. Jetzt wird wiederholt, was noch wackelt.':end?'So wie es geplant ist, bist du '+C.nice(end).replace(/^(Heute|Morgen)$|^/,x=>x?x.toLowerCase():'am ')+' mit allen Lektionen durch.'+(d&&d>end?' Danach bleiben '+pl(diff(end,d),'Tag','Tage')+' zum Wiederholen.':''):'';
 return '<details class="path"><summary>Dein Lernweg, '+(all.length-op.length)+' von '+all.length+' Lektionen</summary>'+(say2?'<p class="small mute">'+esc(say2)+'</p>':'')+'<ol>'+all.map((l,j)=>'<li class="'+(lekD(l.id)?'ok':op[0]&&op[0].id===l.id?'nx':'')+'"><button data-act="lekGo" data-id="'+l.id+'"><span>'+(lekD(l.id)?'✓':j+1)+'</span><p>'+(l.f?'<small>'+PL.BM[l.f].n+'</small>':'')+esc(l.t)+'</p></button></li>').join('')+'</ol></details>'}
/* Eine Woche pro Ziel: geplante und erledigte Blöcke, dazu die Minuten. r.mi sind gemessene Minuten, sonst zählt die geplante Dauer */
function week(m){const W={};TK.forEach(t=>W[t]={d:0,n:0,m:0});
 for(let i=0;i<7;i++){const k=add(m,i),r=C.rec(k),l={};(k<TODAY?r.list||[]:r.off?[]:planOn(k).map(o=>({id:o.id,m:o.min}))).forEach(x=>l[x.id]=x.m||30);
  const done=r.done||{},pm=Object.fromEntries((r.plan||[]).map(o=>[o.id,o.min]));
  for(const id of new Set([...Object.keys(l),...Object.keys(done)])){const w=isPlan(id)&&W[track(id)];if(!w)continue;w.n++;if(done[id]){w.d++;w.m+=(r.mi||{})[id]||l[id]||pm[id]||30}}}
  return W}
const dur=m=>m<60?m+' Min.':Math.floor(m/60)+' Std.'+(m%60?' '+m%60+' Min.':'');
function projCard(){const p=X().proj;if(!p||!p.steps||TODAY>p.due)return '';const n=projN(),l=p.steps.length;
 return C.card(p.t,'<span>'+(TODAY===p.due?'heute fällig':'noch '+pl(diff(TODAY,p.due),'Tag','Tage'))+'</span>','<h2>'+esc(n<l?p.steps[n][0]:'Alle Schritte gemacht')+'</h2><div class="bar" style="margin:12px 0 8px"><i style="width:'+Math.min(100,n/l*100)+'%"></i></div><p class="small mute">'+Math.min(n,l)+' von '+l+' Schritten gemacht. Fällig '+C.nice(p.due).replace(/\.$/,'')+'.</p><details class="path"><summary>Alle Schritte ansehen</summary><ol>'+p.steps.map((a,i)=>'<li class="'+(i<n?'ok':i===n?'nx':'')+'"><button disabled><span>'+(i<n?'✓':i+1)+'</span><p>'+esc(a[0])+'</p></button></li>').join('')+'</ol></details>')}
/* Eine Zeile pro Bereich, alles Weitere steht im Fenster dahinter */
const fu=t=>{for(let i=0;i<9;i++){const k=add(TODAY,i),o=planOn(k).find(x=>x.tr===t&&!C.rec(k).done[x.id]);if(o)return [k,o]}};
function track1(t){if(t==='proj')return projCard();const f=paused(t)?null:fu(t);return C.card('Als Nächstes','<span>'+(paused(t)?'pausiert':when(t))+'</span>',(f?'<div class="nw"><span class="ico">'+ic(TR[t].i)+'</span><div class="sp"><h2>'+esc(f[1].t)+'</h2><p class="mute small">'+C.nice(f[0])+(f[1].time?', '+f[1].time+' Uhr':'')+', '+f[1].min+' Min.</p></div></div>':'<p class="mute">'+(paused(t)?'Dieser Bereich ruht.':'Nichts geplant.')+'</p>')+'<div class="bar" style="margin:12px 0 8px"><i style="width:'+share(t)+'%"></i></div><p class="small mute">'+esc(status(t))+'</p>'+path(t)+'<div class="row" style="margin-top:12px">'+(paused(t)?'':'<button class="btn pri sp" data-act="plAny" data-t="'+t+'">Jetzt üben</button>')+(t==='geld'?'<button class="btn" data-act="cash">Einnahme</button>':t==='eng'&&!paused(t)?'<button class="btn" data-act="plVerb">Verben</button>':'')+'<button class="btn" data-act="pause" data-t="'+t+'">'+(paused(t)?'Weitermachen':'Pause')+'</button></div>')}
function schedSheet(){
 const hr=(X().hol||[]).concat([['','']]);
 C.openSheet(C.bh('Schule und Ferien')+'<p class="mute small">Wann bist du besetzt? In der restlichen Zeit plant der Coach. Leer heisst frei.</p><form data-form="sched">'+C.DL.map((d,i)=>{const u=usual(i),b=u?[hm(u[0][0]),hm(u[u.length-1][1])]:['',''];return '<div class="sc"><b>'+d+'</b><input type="time" name="a'+i+'" value="'+b[0]+'" aria-label="'+d+' von"><input type="time" name="b'+i+'" value="'+b[1]+'" aria-label="'+d+' bis"></div>'}).join('')+'<div class="fld">Ferien</div>'+hr.map((h,i)=>'<div class="sc h"><input type="date" name="f'+i+'" value="'+h[0]+'" aria-label="Ferien von"><input type="date" name="t'+i+'" value="'+h[1]+'" aria-label="Ferien bis"></div>').join('')+'<div class="stack2"><button class="btn pri wide">Speichern</button></div></form>')}
function load(code){let o;try{o=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(String(code).trim().replace(/^.*#plan=/,'').replace(/\s/g,'').replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))))}catch(e){return false}
 if(!o||o.v!==1)return false;const x=X();x.cfg=Object.assign({},x.cfg);Object.entries(o.cfg||{}).forEach(([t,v])=>x.cfg[t]=Object.assign({},x.cfg[t],v));if(o.proj)x.proj=Object.assign({from:TODAY},x.proj&&x.proj.t===o.proj.t?{from:x.proj.from}:{},o.proj);['way','lead','rt'].forEach(n=>{if(+o[n])x[n]=+o[n]});if(o.hol)x.hol=o.hol;if(o.sched)x.sched=o.sched;if(o.sleep)x.sleep=o.sleep;(o.fix||[]).forEach(f=>C.put(Object.assign({k:'fix',area:'koerper'},f,{del:0})));(o.ev||[]).forEach(f=>C.put(Object.assign({k:'event',area:'schule'},f,{del:0})));touch();return true}
/* Ist die App mitten in der Nacht offen, warst du noch wach: Das zählt, bis Polar es genauer weiss */
function awake(){const m=nowM();if(m>=240||m<0)return;const k=add(TODAY,-1),r=C.day(k),v=m+1440;if(v>(r.aw||0)+14){r.aw=v;C.saveDay(k)}}
function slpSheet(){
 const p=plan8(),a=X().sla||{};
 C.openSheet(C.bh('Schlaf')+'<p class="mute small">An freien Tagen stehst du um dieselbe Zeit auf, nur ein früher Termin weckt dich vorher. Geplant sind immer mindestens 8 Stunden: Schlaf ist die Zeit, in der Gelerntes und Training hängen bleiben.</p>'
  +'<p class="mute small">Warst du länger weg, merkt die App das selbst: am späten Termin im Kalender und am Ladekabel oder an Polar. Dann lässt sie dich 8 Stunden schlafen, plant den Tag leichter und schiebt alles nach hinten. Kommen die Daten der Uhr erst später, passt sie den Plan dann an.</p>'
  +'<form data-form="slp">'+[['school','Schultag'],['free','Freier Tag']].map(x=>'<div class="fld">'+x[1]+'</div><div class="pair"><label class="fld">Ins Bett<input type="time" required name="b_'+x[0]+'" value="'+p[x[0]][0]+'"></label><label class="fld">Aufstehen<input type="time" required name="w_'+x[0]+'" value="'+p[x[0]][1]+'"></label></div>').join('')
  +'<label class="fld">Schulweg in Minuten, von Tür zu Tür<input type="number" name="way" inputmode="numeric" min="5" max="120" value="'+way()+'"></label>'
  +'<div class="pair"><label class="fld">Aus dem Haus, Minuten vor Schulbeginn<input type="number" name="lead" inputmode="numeric" min="5" max="180" value="'+lead()+'"></label><label class="fld">Minuten vom Aufstehen, bis du bereit bist<input type="number" name="rt" inputmode="numeric" min="10" max="150" value="'+ready()+'"></label></div>'
  +'<p class="small mute">'+(a.v?'Polar zeigt im Schnitt '+String(a.v).replace('.',',')+' Stunden Schlaf. '+(a.m?'Deine Bettzeit liegt darum '+a.m+' Minuten früher.':'Deine Bettzeit passt.'):'Sobald Polar 10 Nächte gemessen hat, passt die App deine Bettzeit in Schritten von 15 Minuten an.')+'</p><div class="stack2"><button class="btn pri wide">Speichern</button><button type="button" class="btn wide" data-act="conPlug">Ladekabel meldet Schlafen und Aufstehen</button></div></form>')}
const touch=()=>{X().cfgu=Date.now();C.saveL()};
function extra(t,min,ty){const n=count(t),o=make(t,TODAY,n,min&&min<=15);if(ty)o.ty=ty;o.id='p:'+t+':'+TODAY+':'+Date.now().toString(36);o.xt=1;if(min)o.min=Math.min(o.min,min);if(min===5)o.cards=6;return o}

/* ---------- Knöpfe ---------- */
const clean=o=>Object.fromEntries(Object.entries(o||{}).filter(e=>e[0].split(':')[2]>=TODAY)); /* Vergangenes vergessen */
const go=o=>{const r=C.day(TODAY);r.plan=(r.plan||[]).filter(x=>x.id!==o.id).concat(o);start(o.id);r.plan=r.plan.filter(x=>x!==o)};
const ACT={
 plGo:d=>{beepInit();start(d.id)},plS2:d=>{const id=d.id;stopT();S=null;start(id)},
 plAny:d=>{C.closeSheet();beepInit();const n=today().find(o=>o.tr===d.t&&!C.rec(TODAY).done[o.id]);if(n)start(n.id);else{const o=extra(d.t);if(d.t==='proj'&&!deal([o],{}).length)return C.toast('Alle Schritte sind schon gemacht.');go(o)}},
 gap:d=>{beepInit();const m=+d.m,open=today().filter(o=>!C.rec(TODAY).done[o.id]),f=open.filter(o=>o.min<=m).sort((a,b)=>b.min-a.min)[0];if(f&&(m>5||f.min<=5))return start(f.id);
  const c=TK.filter(t=>!paused(t)&&t!=='fit'&&t!=='geld'),left=c.map(t=>[t,C.rec(TODAY).done['p:'+t+':'+TODAY]?1:0,count(t)]).sort((a,b)=>a[1]-b[1]||a[2]-b[2])[0];
  if(!left)return C.toast('Alle Bereiche sind pausiert.');go(extra(left[0],m,m<=15?(left[0]==='auto'&&m>5?'cmd':'q'):null))},
 skip:d=>{const x=X(),k=d.id.split(':')[2];x.sk=clean(x.sk);x.sk[d.id]=1;if(k===TODAY){const r=C.day(k);r.plan=(r.plan||[]).filter(o=>o.id!==d.id)}C.saveL();C.closeSheet();C.render();C.toast('Okay, fällt weg. Nichts stapelt sich.')},
 plN:()=>{const f=S.F[S.i];if(f.y==='write')saveTx();if(f.p&&S.F[S.i+1])S.F.splice(S.i+1,0,{y:'rest',sec:f.p});S.i++;draw()},
 plVor:()=>{S.F=[{y:'train',w:workout(S.o)}];S.i=0;S.vor=1;draw()},
 plW2:()=>{S.F=S.F[0].w.map(s=>Object.assign({y:'step'},s));S.i=0;draw()},
 plH:d=>{const f=S.F[S.i];readOut(f.e?f.e.x:f.c.hr,+d.r||.95)},
 lekGo:d=>{C.closeSheet();beepInit();const l=lekOf(d.id),t=l.id[0]==='e'?'eng':'bm',o={id:'p:'+t+':'+TODAY+':'+Date.now().toString(36),k:'plan',tr:t,area:TR[t].a,n:count(t),ty:'lek',min:30,xt:1};go(setLek(o,l))},
 plSheet:d=>{const o=find(d.id),k=d.id.split(':')[2],dn=C.rec(k).done[d.id];C.openSheet(C.bh(esc(o.t))+'<p class="mute">'+C.nice(k)+(o.time?', '+o.time+' Uhr':'')+', '+o.min+' Minuten für '+TR[o.tr].n+'.</p>'+explain(o,1)+(dn||k<TODAY?'':'<label class="fld">Andere Uhrzeit<input type="time" id="plMv" value="'+(o.time||'')+'"></label>')+'<div class="stack2">'+(k===TODAY&&!dn?'<button class="btn pri wide" data-act="plGo2" data-id="'+esc(o.id)+'">'+ic('play')+' Los</button>':'')+(dn||k<TODAY?'':'<button class="btn wide" data-act="plMvS" data-id="'+esc(o.id)+'">Uhrzeit speichern</button><button class="linkbtn" data-act="skip" data-id="'+esc(o.id)+'">'+(k===TODAY?'Heute':'An diesem Tag')+' weglassen</button>')+'</div>')},
 plGo2:d=>{C.closeSheet();ACT.plGo(d)},
 plMvS:d=>{const t=$('plMv').value,k=d.id.split(':')[2];if(!t)return;if(k===TODAY&&mins(t)<nowM())return C.toast('Diese Zeit ist schon vorbei.');const x=X();x.mv=clean(x.mv);x.mv[d.id]=t;if(k===TODAY)C.day(k).psig='';C.saveL();C.closeSheet();C.render();C.toast('Verschoben. Der Rest passt sich an.')},
 plX:()=>{saveTx();close()},plZ:()=>close(),
 plT:(d,b)=>{beepInit();b.hidden=true;timer(S.F[S.i].sec,()=>{if(S&&S.o.tr==='fit'&&/^500 m/.test(S.F[S.i].t)){S.i++;draw();const f=S.F[S.i];if(f&&f.sec&&/^500 m/.test(f.t))ACT.plT({},document.querySelector('#plr [data-act=plT]'))}})},
 plO:d=>{const c=S.F[S.i].c,ok=+d.v===c.q[3];if(S.F[S.i].ans)return;document.querySelectorAll('#plr .opt').forEach(b=>{b.disabled=true;if(+b.dataset.v===c.q[3])b.classList.add('ri');else if(b.dataset.v===d.v)b.classList.add('wr')});answered(ok,'<p>'+esc(c.q[4])+'</p>')},
 plTO:()=>{const f=S.F[S.i];f.txt=$('plOw').value.trim();f.open=1;f.h=f.p.map(()=>0);lpPut();draw();$('plB').scrollTop=0},plT:d=>{const f=S.F[S.i],y=$('plB').scrollTop;f.h[d.i]=f.h[d.i]?0:1;draw();$('plB').scrollTop=y},plTN:()=>{const f=S.F[S.i];S.ex[0]+=f.h.reduce((a,b)=>a+b,0);S.ex[1]+=f.p.length;ACT.plN()},
 plW:()=>{const c=S.F[S.i].c,v=$('plI').value,A=ansOf(c.q);if(!norm(v))return C.toast('Schreib zuerst eine Antwort. Raten ist okay.');let t=v;if(c.q[0]==='k'){/* Wer den ganzen Satz schreibt, wird nicht bestraft */const [a,b]=c.q[3].split('___').map(norm),n=norm(v);if(a&&n.startsWith(a+' ')&&(!b||n.endsWith(b)))t=n.slice(a.length,b?n.length-b.length:undefined)}answered(same(t,A),'<p>'+(same(t,A)&&norm(t)===norm(A[0])?'':'Lösung: <b lang="en">'+esc(A[0])+'</b>. ')+esc(whyOf(c.q))+'</p>')},
 plNo:()=>{const c=S.F[S.i].c;answered(false,'<p>Lösung: <b lang="en">'+esc(ansOf(c.q)[0])+'</b>. '+esc(whyOf(c.q))+'</p>')},
 plOk:()=>{const f=S.F[S.i];if(f.rq)S.F=S.F.filter(x=>x!==f.rq);if(!f.again){S.ok++;if(f.c.ex)S.ex[0]++}grade(f.c.id,true);f.res=1;S.i++;draw()},
 plMore:()=>{const l=refill();if(!l.length)S.stop=1;S.F.push(...l);draw()},plStop:()=>{S.stop=1;draw()},
 plVerb:()=>{beepInit();const n=today().find(o=>o.ty==='verb'&&!C.rec(TODAY).done[o.id]);if(n)return start(n.id);const o=make('eng:v',TODAY,0);o.n+=1+Object.keys(C.rec(TODAY).done).filter(i=>/^p:eng:[^:]+:v/.test(i)).length;o.id='p:eng:'+TODAY+':v'+Date.now().toString(36);o.xt=1;go(o)},
 plD:()=>{const f=S.F[S.i],v=norm($('plI').value).split(' '),w=f.s.split(' ');if(!v[0])return C.toast('Hör zu und schreib, was du verstehst.');
  /* längste gemeinsame Folge: ein fehlendes Wort macht nicht den ganzen Rest falsch */
  const a=w.map(norm),T=a.map(()=>[]),g=(i,j)=>i<0||j<0?0:T[i][j]!=null?T[i][j]:(T[i][j]=a[i]===v[j]?g(i-1,j-1)+1:Math.max(g(i-1,j),g(i,j-1)));let i=a.length-1,j=v.length-1;const hit={};while(i>=0&&j>=0){if(a[i]===v[j]){hit[i]=1;i--;j--}else if(g(i-1,j)>=g(i,j-1))i--;else j--}
  const n=Object.keys(hit).length,ok=n>=w.length-1;answered(ok,'<p>'+w.map((x,q)=>hit[q]?esc(x):'<mark>'+esc(x)+'</mark>').join(' ')+'</p>')},
 plS:d=>{const f=S.F[S.i];if(f.y==='cmd')say(f.c[0],'de-DE');else say(f.s,'en-GB',+d.r||1)},
 plV:()=>{const f=S.F[S.i];$('plB').innerHTML='<p class="ivpre">«'+esc(f.c[0])+'»</p><h2 class="plh" style="font-size:20px">Tippe an, was du vergessen hast.</h2><div class="ivopts">'+f.c[1].map((x,i)=>'<button class="opt" data-act="plM" data-x="'+esc(x)+'"><b>'+(i+1)+'.</b> '+esc(x)+'</button>').join('')+'</div><p class="small mute" style="margin-top:10px">Zeigt dir deine Fahrlehrerin oder dein Fahrlehrer eine andere Reihenfolge, gilt diese.</p>';document.querySelector('#plr .ivfoot').innerHTML=nxt('Weiter','plP')},
 plM:(d,b)=>b.classList.toggle('wr'),
 plP:()=>{const m=X().miss=X().miss||{};let bad=0;document.querySelectorAll('#plB .opt').forEach(b=>{const x=b.dataset.x;if(b.classList.contains('wr')){m[x]=(m[x]||0)+1;bad++}else if(m[x])m[x]=Math.max(0,m[x]-.5)});S.all++;if(!bad)S.ok++;S.i++;draw()},
 plG:(d,b)=>b.classList.toggle('on'),
 plL:()=>{const m=X().miss=X().miss||{},map={'Schulterblick vergessen':['Schulterblick rechts','Schulterblick links'],'Vortritt nicht gesehen':['Rechtsvortritt gewähren','Vortritt von links beachten'],'Tempo zu hoch':['Früh Tempo runter'],'Falsche Spur':['Tempo halten und wechseln'],'Parkieren':['Rundumblick']};document.querySelectorAll('#plG .on').forEach(b=>(map[b.textContent]||[]).forEach(x=>m[x]=(m[x]||0)+2));const t=$('plL').value.trim();if(t){const r=C.day(TODAY);r.j=r.j||{};r.j.good=[r.j.good,'Fahrstunde: '+t].filter(Boolean).join('\n')}S.i++;draw()},
 plC:()=>copy(S.F[S.i].copy),plK:()=>{saveTx();copy('Bitte korrigiere meinen B2-First-Text streng nach den vier Cambridge-Kriterien und erkläre mir jeden Grammatikfehler auf Deutsch.\n\nAufgabe: '+S.F[S.i].w[1]+'\n\nMein Text:\n'+$('plTx').value)},
 plR:async(d,b)=>{if(rec&&rec.state==='recording'){rec.stop();return}try{const st=await navigator.mediaDevices.getUserMedia({audio:true}),ch=[];if(!S)return st.getTracks().forEach(t=>t.stop());rec=new MediaRecorder(st);rec.ondataavailable=e=>ch.push(e.data);rec.onstop=()=>{st.getTracks().forEach(t=>t.stop());const a=$('plA');if(a){a.src=URL.createObjectURL(new Blob(ch,{type:rec.mimeType}));a.hidden=false}if($('plRb'))$('plRb').textContent='Nochmals aufnehmen'};rec.start();b.textContent='Aufnahme stoppen'}catch(e){C.toast('Das Mikrofon ist nicht erlaubt. Sprich einfach laut.')}},
 plE:d=>finish(+d.v),
 pause:d=>{const o=X().off=Object.assign({},X().off);if(o[d.t])delete o[d.t];else o[d.t]=1;touch();C.render()},
 sched:()=>schedSheet(),slpSheet:()=>slpSheet(),
 imp:()=>C.openSheet(C.bh('Code einfügen')+'<p class="mute small">Kopier den Code aus dem Chat und füg ihn hier ein. Danach kennt der Coach deinen Stand.</p><textarea class="in" id="impT" rows="4" aria-label="Code"></textarea><div class="stack2"><button class="btn wide" data-act="impP">Aus der Zwischenablage holen</button><button class="btn pri wide" data-act="impS">Übernehmen</button></div>'),
 impP:async()=>{try{$('impT').value=await navigator.clipboard.readText();ACT.impS()}catch(e){C.toast('Tippe lange ins Feld und wähle Einsetzen.')}},
 impS:()=>{if(!load($('impT').value))return C.toast('Das ist kein gültiger Code. Kopier ihn nochmals ganz.');C.closeSheet();C.render();C.toast('Übernommen. Dein Plan ist neu gerechnet.')},
 cash:()=>C.openSheet(C.bh('Einnahme')+'<form data-form="cash"><div class="pair"><label class="fld">Franken<input name="f" type="number" inputmode="decimal" step="any" required></label><label class="fld">Stunden dafür<input name="h" type="number" inputmode="decimal" step="any" min="0"></label></div><div class="stack2"><button class="btn pri wide">Speichern</button></div></form>')};
const beepInit=()=>{try{beep.a=beep.a||new (window.AudioContext||window.webkitAudioContext)();beep.a.resume()}catch(e){}};
const FORM={
 slp:f=>{const d=new FormData(f),x=X(),g=n=>[d.get('b_'+n),d.get('w_'+n)],len=v=>(mins(v[1])-mins(v[0])+1440)%1440,s=g('school'),e=g('free');
  if(len(s)<480||len(e)<480)return C.toast('Das wären unter 8 Stunden Schlaf. Geh früher ins Bett oder steh später auf.');
  x.sleep={school:s,free:e};if(+d.get('way'))x.way=clamp(+d.get('way'),5,120);if(+d.get('lead')!==lead())x.lead=+d.get('lead');if(+d.get('rt')!==ready())x.rt=+d.get('rt');touch();C.closeSheet();C.render();C.toast('Gespeichert. Dein Plan ist neu gerechnet.')},
 plW:()=>S&&(S.F[S.i].ans?ACT.plN():ACT.plW()),plD:()=>ACT.plD(),
 sched:f=>{const d=new FormData(f),x=X(),s={},h=[];for(let i=0;i<7;i++){const a=d.get('a'+i),b=d.get('b'+i);const o=(x.sched||{})[i];s[i]=a&&b&&a<b?(o&&o[0]===a&&o[o.length-1]===b?o:[a,b]):null}for(let i=0;d.has('f'+i);i++){const a=d.get('f'+i),b=d.get('t'+i);if(a&&b&&a<=b)h.push([a,b])}x.sched=s;x.hol=h.sort();touch();C.closeSheet();C.render();C.toast('Gespeichert. Dein Plan ist neu gerechnet.')},
 cash:f=>{const d=new FormData(f),v=+d.get('f');if(!v)return;const x=X();x.geld=(x.geld||[]).concat({d:TODAY,f:v,h:+d.get('h')||0});C.saveL();C.closeSheet();C.render()}};
return {agenda,learnMin,minBy,learnPlan,small,projT,targets,way1,urgent,weekSay,subject,nameOf,track1,names1,night,tune,awake,ACT,FORM,TR,isPlan,find,planOn,today,holiday,holNext,load,start,ext,findExt,lineHtml,brief,fixed,daySum,slots,touch,week,dur,names:()=>TK.map(t=>[t,TR[t].n]),open:()=>!!S}};
