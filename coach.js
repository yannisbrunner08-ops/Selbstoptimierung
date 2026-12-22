/* Der Coach: plant jeden Tag selbst und führt durch jede Einheit.
   Er liest Interview, Ziele, Termine, Energie und was zuletzt geklappt hat, sucht die freie Zeit und füllt sie.
   Eine Einheit hat die Id «p:<Bereich>:<Datum>». Erledigt steht wie alles andere in days[datum].done.
   Persönliche Angaben stehen nur in den Daten (learn.x.cfg), nie hier im Code. */
window.Coach=function(C){
const {$,esc,pad,add,diff,wdOf,monday,TODAY,clamp,pl,ic}=C,PL=window.PL;
const TR={fit:{n:'Training',i:'gym',a:'koerper'},eng:{n:'Englisch',i:'book',a:'schule'},auto:{n:'Fahrprüfung',i:'car',a:'frei'},bm:{n:'Berufsmatura',i:'brain',a:'schule'},geld:{n:'Einkommen',i:'coin',a:'geld'}};
const TK=Object.keys(TR);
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
const holiday=k=>(X().hol||[]).some(h=>k>=h[0]&&k<=h[1])||/ferien/i.test((C.L().wp[monday(k)]||{}).mode||'');
const festive=k=>['12-24','12-25','12-26','12-31','01-01'].includes(k.slice(5));
function block(k){ /* Schule oder Arbeit an diesem Tag: [von, bis] in Minuten */
 return holiday(k)||festive(k)||C.rec(k).off?null:usual(wdOf(k))}
function usual(w){ /* normale Woche: zuerst dein Eintrag, dann das Interview, sonst Montag bis Freitag 8 bis 17 Uhr */
 const s=(X().sched||{})[w];if(s!==undefined)return s?[mins(s[0]),mins(s[1])]:null;
 const a=A(),h=a.weekHours&&a.weekHours['d'+w],way=Math.min(90,a.commute||0),on=(a.schoolDays||[]).concat(a.workDays||[]);
 if(h!=null)return h>0?[480-way,Math.round(480+(h+(h>5?1:0))*60+way)]:null;
 if(on.length)return on.includes(w)?[480-way,1020+way]:null;
 return w<5?[480,1020]:null}
const done7=()=>{let n=0,d=0;for(let i=1;i<=7;i++){const k=add(TODAY,-i),r=C.rec(k);if(r.off)continue;(r.plan||[]).forEach(p=>{n++;if(r.done[p.id])d++})}return {n,d}};
const form=()=>{const x=done7();return x.n<6?0:x.d/x.n<.5?-1:x.d/x.n>=.9?1:0};
const low=k=>k===TODAY&&C.energy(k)!=null&&C.energy(k)<35;

/* Prüfung oder Fahrstunde im Kalender? Dann richtet sich der Plan danach. */
const EXAM=/prüfung|\btest\b|klausur|probe\b|vortrag/i,NOEX=/fahr|führer|theorie|probeprüf|arzt/i,LESSON=/fahrstunde|fahrlehr/i;
const own=()=>C.items().filter(x=>(x.k==='event'||x.k==='todo')&&x.date&&!x.done);
const examFor=k=>own().filter(x=>EXAM.test(x.t)&&!NOEX.test(x.t)&&diff(k,x.date)>=1&&diff(k,x.date)<=7).sort((a,b)=>a.date<b.date?-1:1)[0];
const driveTest=k=>{const e=own().filter(x=>/fahrprüf|führerprüf|praktische prüf/i.test(x.t)&&x.date>=k).sort((a,b)=>a.date<b.date?-1:1)[0];return e?e.date:dateOf('auto')};

/* ---------- Welche Einheiten passen an diesen Tag? ---------- */
function want(k){
 const w=wdOf(k),b=block(k),free=!b,ev=C.eventsOn(k),out=[],on=t=>!paused(t);
 if(C.rec(k).off)return [];
 const until=(t,d)=>d?diff(k,d):null,eE=until('eng',dateOf('eng')),eB=until('bm',dateOf('bm')),dt=driveTest(k),eA=dt?diff(k,dt):null;
 const sd=A().sportDays,sn=+(A().sportFreq&&A().sportFreq.n)||4,pref=sd&&sd.length>=sn?sd:{1:[3],2:[1,5],3:[0,2,5],4:[0,1,3,5],5:[0,1,3,4,5]}[clamp(cfg('fit').n||Math.max(4,sn),1,5)];
 /* Fällt ein Trainingstag auf einen Feiertag, rückt er auf einen anderen Tag der Woche */
 const mo=monday(k),fe=i=>festive(add(mo,i)),fd=pref.filter(i=>!fe(i));[2,6,4,0,1,3,5].forEach(i=>{if(fd.length<pref.length&&!fe(i)&&!fd.includes(i))fd.push(i)});
 const ex=examFor(k);
 if(on('bm')&&ex)out.push('bm');
 if(on('eng')&&(eE==null||eE>0)&&(eE!=null&&eE<=45||[0,1,2,3,5].includes(w)))out.push('eng');
 if(on('fit')&&fd.includes(w)&&!festive(k)&&!ev.some(x=>/training|gym|fussball|match/i.test(x.t))&&!(eE===1||eA===1))out.push('fit');
 if(on('auto')&&(eA==null||eA>0)&&(ev.some(x=>LESSON.test(x.t))||(eA!=null&&eA<=21?true:[1,4,5].includes(w))))out.push('auto');
 if(on('bm')&&!ex&&(eB==null||eB>0)&&([0,2,3,6].includes(w)||(eB!=null&&eB<=60)))out.push('bm');
 if(on('geld')&&[2,5].includes(w))out.push('geld');
 if(on('bm')&&free&&out.length<3&&!out.includes('bm')&&w!==5)out.push('bm');
 const max=festive(k)?1:w===6?2:clamp((free?4:3)+form(),2,5);
 return out.slice(0,low(k)?Math.min(2,max):max)}

/* Welche Einheit kommt als Nächstes? n zählt, wie oft du den Bereich schon gemacht hast. */
const count=t=>Object.values(C.DB().days).reduce((s,r)=>s+Object.keys(r.done||{}).filter(i=>i.startsWith('p:'+t+':')).length,0);
const lv=t=>(X().lv||{})[t]||0;
function make(t,k,n,short){
 const o={id:'p:'+t+':'+k,k:'plan',tr:t,area:TR[t].a,n},s=short||low(k)||festive(k)?1:0;if(s)o.short=1;
 if(t==='fit'){const w=PL.FITSEQ[n%4],easy=Math.floor(n/4)%6===5;o.ty=w;o.min=s?25:60;
  const C2=Math.floor(n/4);if(w==='C')o.ty=C2%2?'E':'C';
  o.t=o.ty==='C'?'Intervalle laufen':o.ty==='E'?'Locker laufen':PL.WORK[w].t;if(o.ty==='E')o.min=s?25:45;
  if(easy){o.easy=1;o.sub='leichte Woche, bewusst weniger'}}
 if(t==='eng'){const d=dateOf('eng'),near=d&&diff(k,d)<=45,seq=near?['q','mock','dict','q','write','q','speak','q','dict','mock']:['q','q','dict','q','write','q','speak','q','q','mock'];
  o.ty=s?'q':seq[n%seq.length];o.min=s?10:{q:20,dict:15,write:45,speak:15,mock:45}[o.ty];
  o.t={q:'Englisch: Grammatik',dict:'Englisch: Hören und schreiben',write:'Englisch: '+PL.WRITE[Math.floor(n/seq.length)%PL.WRITE.length][0]+' schreiben',speak:'Englisch: Sprechen üben',mock:'Englisch: Probeprüfung, ein Teil'}[o.ty]}
 if(t==='auto'){const les=C.eventsOn(k).some(x=>LESSON.test(x.t));o.ty=les?'log':s?'cmd':['cmd','q','cmd'][n%3];o.min=les?5:15;o.t={log:'Fahrstunde auswerten',cmd:'Fahrprüfung im Kopf durchfahren',q:'Fahrprüfung: schwierige Situationen'}[o.ty]}
 if(t==='bm'){const e=examFor(k);if(e){const d=diff(k,e.date);o.ty=d===1?'letzt':d===2?'probe':d>=5?'neu':'abruf';o.ex=e.t.slice(0,60);o.min=s?20:d===2?45:35;o.t=o.ex+': '+PL.LEARN[o.ty].t;o.sub='in '+pl(d,'Tag','Tagen')}
  else{o.ty=s?'q':['q','frei','q','probe'][n%4];o.min=s?10:{q:15,frei:30,probe:45}[o.ty];o.t={q:'Matura-Karten: WR, Geschichte, Deutsch',frei:'Matura: '+PL.LEARN.frei.t,probe:'Matura: alte Prüfung lösen'}[o.ty]}}
 if(t==='geld'){const l=cfg('geld').way==='job'?PL.JOB:PL.BIZ,i=bizAt(n);o.ty='biz';o.i=i;o.min=s?15:30;o.t='Einkommen: '+l[i][0]}
 return o}
const bizAt=n=>{const l=cfg('geld').way==='job'?PL.JOB:PL.BIZ,m=n+(cfg('geld').st||0);return m<l.length?m:l.length-3+(m-l.length)%3};

/* ---------- Freie Zeit suchen und Uhrzeiten setzen ---------- */
/* trim: was neu geplant ist und nicht mehr passt, kommt gekürzt oder gar nicht */
function layout(k,list,from,trim){
 const b=block(k),a=A(),w=wdOf(k),wake=a.wake&&(w<5&&b?a.wake.school:a.wake.we)||(b?'07:00':'09:00'),bed=a.bed&&(w<4||w===6?a.bed.school:a.bed.we)||'22:30';
 let bd=mins(bed);if(bd<900)bd=1440;const end=Math.min(bd-45,1320),busy=[[1110,1155]];
 if(b)busy.push([0,b[1]+30]);else busy.push([750,810]);
 C.eventsOn(k).filter(x=>x.time).forEach(x=>{const m=mins(x.time);busy.push([m-30,m+90])});
 C.todosOn(k).filter(x=>x.time&&!x.done).forEach(x=>{const m=mins(x.time);busy.push([m,m+45])});
 const start=Math.max(b?0:clamp(mins(wake)+60,480,660),from||0),gap=b?15:30,ord=b?['fit','auto','eng','bm','geld']:['eng','fit','bm','auto','geld'],rank=o=>o.ex&&o.ty!=='neu'?-1:ord.indexOf(o.tr);
 const taken=busy.slice();
 list.slice().sort((x,y)=>rank(x)-rank(y)).forEach(o=>{
  const after=o.ty==='log'?C.eventsOn(k).filter(x=>LESSON.test(x.t)&&x.time).map(x=>mins(x.time)+60)[0]||0:0;
  const own=o.ty==='log'?taken.filter(z=>z[0]!==after-90):o.tr==='fit'&&!b?taken.concat([[750,900]]):taken;
  const slot=()=>{let m=Math.ceil(Math.max(start,after)/15)*15,g=0;while(g++<90){const c=own.find(z=>m<z[1]&&m+o.min>z[0]);if(!c)break;m=Math.ceil(c[1]/15)*15}return m};
  const last=o.tr==='fit'?Math.min(end,1275):end; /* nach 21:15 kein Training mehr, sonst leidet der Schlaf */
  let m=slot();if(m+o.min>last&&trim&&!o.short){Object.assign(o,make(o.tr,k,o.n,1));m=slot()}
  if(m+o.min<=last){o.time=hm(m);taken.push([m-gap,m+o.min+gap])}else delete o.time});
 return (trim?list.filter(o=>o.time):list).sort((x,y)=>(x.time||'99')<(y.time||'99')?-1:1)}

/* Heute steht fest, Verpasstes rückt am selben Tag nach hinten. Alte Tage bleiben, wie sie waren: nichts stapelt sich. */
const sig=k=>JSON.stringify([C.eventsOn(k).map(x=>x.t+x.time),C.todosOn(k).filter(x=>x.time).map(x=>x.time),low(k),X().cfgu||0,block(k),X().off||{}]);
function today(){
 const r=C.day(TODAY);if(r.off)return [];
 const s=sig(TODAY),old=r.plan||[];
 if(!r.plan||r.psig!==s){
  const keep=old.filter(o=>r.done[o.id]||o.xt),doneT=keep.filter(o=>!o.xt).map(o=>o.tr),skip=r.skip||{};
  const fresh=want(TODAY).filter(t=>!doneT.includes(t)&&!skip['p:'+t+':'+TODAY]).map(t=>make(t,TODAY,count(t)-Object.keys(r.done).filter(i=>i.startsWith('p:'+t+':'+TODAY)).length));
  r.plan=keep.concat(layout(TODAY,fresh,nowM()>540?nowM()+10:0,!old.length));r.psig=s}
 const open=r.plan.filter(o=>!r.done[o.id]);
 if(open.some(o=>o.time&&mins(o.time)+45<nowM())){const o=layout(TODAY,open,nowM()+5);r.plan=r.plan.filter(x=>r.done[x.id]).concat(o)}
 return r.plan}
let cache={},ck='';
function planOn(k){
 if(k<TODAY)return (C.rec(k).plan||[]).map(o=>Object.assign({k:'plan'},o));
 const t=today();if(k===TODAY)return t;
 if(diff(TODAY,k)>28)return [];
 const s=JSON.stringify([C.DB().learn.u,C.DB().profile.u,(C.rec(TODAY)||{}).u,X().cfgu]);if(s!==ck){ck=s;cache={}}
 if(!cache.n){cache.n={};TK.forEach(t2=>{const td=C.rec(TODAY),dn=Object.keys(td.done).filter(i=>i.startsWith('p:'+t2+':'+TODAY)).length;cache.n[t2]=count(t2)+(t.some(o=>o.tr===t2&&!td.done[o.id])&&!dn?1:0)});cache.to=TODAY}
 while(cache.to<k){const d=cache.to=add(cache.to,1);cache[d]=layout(d,want(d).map(t2=>make(t2,d,cache.n[t2]++)),0,1)}
 return cache[k]||[]}
const find=id=>{const p=String(id).split(':'),o=(C.rec(p[2]).plan||[]).find(x=>x.id===id)||(p[2]>TODAY?planOn(p[2]).find(x=>x.id===id):null);return o?Object.assign({k:'plan'},o):TR[p[1]]?{id,k:'plan',tr:p[1],t:TR[p[1]].n,area:TR[p[1]].a,min:20,ty:'q',n:0}:null};
const next=()=>today().filter(o=>!C.rec(TODAY).done[o.id])[0];

/* ---------- Karten: was falsch war, kommt morgen wieder, was sitzt, nach 3, 7 und 21 Tagen ---------- */
const DECK={eng:()=>Object.entries(PL.EN).flatMap(([k,t])=>t.q.map((q,i)=>({id:'e.'+k+'.'+i,q,g:k,n:t.n,r:t.r}))),auto:()=>PL.AUTO.q.map((q,i)=>({id:'a.'+i,q,g:'a',n:PL.AUTO.n,r:PL.AUTO.r})),bm:()=>Object.entries(PL.BM).flatMap(([k,t])=>t.q.map((q,i)=>({id:'b.'+k+'.'+i,q,g:k,n:t.n,r:t.r})))};
const Q=()=>X().q=X().q||{};
function pick(t,n){const all=DECK[t](),q=Q(),due=all.filter(c=>q[c.id]&&q[c.id][1]<=TODAY).sort((a,b)=>q[a.id][0]-q[b.id][0]).slice(0,Math.ceil(n*.6)),out=due.slice();
 const nu=all.filter(c=>!q[c.id]);if(t==='bm'){const g=Object.keys(PL.BM),st=count('bm')%g.length;nu.sort((a,b)=>(g.indexOf(a.g)-st+9)%3-(g.indexOf(b.g)-st+9)%3)}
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

/* ---------- Durch eine Einheit führen ---------- */
let S=null,tm=null,wl=null,rec=null;
const box=()=>{let b=$('plr');if(!b){b=document.createElement('div');b.id='plr';b.className='iv plr';b.hidden=true;document.body.appendChild(b)}return b};
const stopT=()=>{clearInterval(tm);tm=null};
function beep(){try{const a=beep.a=beep.a||new (window.AudioContext||window.webkitAudioContext)();[0,.22].forEach(t=>{const o=a.createOscillator(),g=a.createGain();o.frequency.value=880;g.gain.value=.15;o.connect(g).connect(a.destination);o.start(a.currentTime+t);o.stop(a.currentTime+t+.14)})}catch(e){}if(navigator.vibrate)navigator.vibrate([200,100,200])}
function say(t,l,r){try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang=l;u.rate=r||1;const v=speechSynthesis.getVoices().find(x=>x.lang.replace('_','-')===l);if(v)u.voice=v;speechSynthesis.speak(u)}catch(e){}}
function start(id){
 const o=find(id);if(!o)return;const F=[];
 if(o.tr==='fit')workout(o).forEach(s=>F.push(Object.assign({y:'step'},s)));
 else if(o.ty==='q'){const n=o.cards||(o.short?8:o.tr==='eng'?14:10);pick(o.tr,n).forEach(c=>F.push({y:'card',c}))}
 else if(o.ty==='dict'){const c=count('eng')*6;for(let i=0;i<(o.short?3:6);i++)F.push({y:'dict',s:PL.DICT[(c+i)%PL.DICT.length]})}
 else if(o.ty==='write'){const w=PL.WRITE[Math.floor(o.n/10)%PL.WRITE.length];F.push({y:'write',w},{y:'step',t:'Selber kontrollieren',b:'',l:['Stimmt die Zeit bei jedem Verb? (yesterday = Past Simple, since = Present Perfect)','Hat jedes he, she, it ein -s?','Hast du mindestens einen Satz mit If und einen im Passiv?','Hast du drei Bindewörter wie however, although, therefore?','Sind es 140 bis 190 Wörter?']})}
 else if(o.ty==='speak'){const i=Math.floor(o.n/3);[0,1].forEach(j=>{const p=PL.SPEAK[(i+j)%PL.SPEAK.length];F.push({y:'step',t:p[0],b:p[1],rec:1,sec:60})});F.push({y:'step',t:'Anhören und verbessern',b:'',l:['Was hast du zweimal gleich gesagt? Finde ein anderes Wort.','Welcher Satz war falsch? Sag ihn dreimal richtig.','Hast du begründet? Mit because, that’s why, for example.']})}
 else if(o.ty==='mock'){const p=[['Reading and Use of English','Mach zwei Teile daraus in 25 Minuten. Rate, wenn du etwas nicht weisst: Falsche Antworten geben keinen Abzug.'],['Listening','Mach zwei Teile. Hör jede Aufnahme zweimal, wie an der Prüfung.'],['Writing','Schreib einen der Texte in 40 Minuten mit 140 bis 190 Wörtern.']][Math.floor(o.n/5)%3];F.push({y:'step',t:'Offizielle Übungsprüfung: '+p[0],b:p[1],url:'https://www.cambridgeenglish.org/exams-and-tests/qualifications/first/preparation/',sec:p[0]==='Writing'?2400:1500},{y:'step',t:'Korrigieren',b:'Vergleich mit den Lösungen.',l:['Was war falsch, und welche Regel steckt dahinter?','War es Grammatik, Wortschatz oder Zeitdruck?','Schreib drei Sätze richtig auf.']})}
 else if(o.ty==='cmd'){const m=missTop(),n=o.short?3:6,l=PL.CMD.map((c,i)=>({c,s:c[1].filter(x=>m.includes(x)).length*2+((i*5+count('auto')*6)%PL.CMD.length)/PL.CMD.length})).sort((a,b)=>b.s-a.s).slice(0,n);l.forEach(x=>F.push({y:'cmd',c:x.c}))}
 else if(o.ty==='log')F.push({y:'log'});
 else if(o.tr==='bm'){const L=PL.LEARN[o.ty]||PL.LEARN.frei,m=Math.round(o.min/L.s.length);L.s.forEach((x,i)=>F.push({y:'step',t:x,b:i?'':o.ex?'Thema: '+o.ex:'Nimm das Fach, in dem als Nächstes eine Prüfung kommt.',sec:m*60,opt:1}))}
 else{const l=(cfg('geld').way==='job'?PL.JOB:PL.BIZ)[o.i||0];l[1].forEach((x,i)=>F.push({y:'step',t:x,b:'',copy:cfg('geld').way!=='job'&&i===0&&PL.TEXTE[o.i]}))}
 S={o,F,i:0,at:Date.now(),ok:0,all:0};const b=box();b.hidden=false;document.body.style.overflow='hidden';
 try{if(navigator.wakeLock)navigator.wakeLock.request('screen').then(w=>{if(S)wl=w;else w.release()}).catch(()=>{})}catch(e){}
 draw()}
const shuffled=(a,seed)=>a.map((x,i)=>[x,(i*7+seed*13)%11+i/10]).sort((x,y)=>x[1]-y[1]).map(x=>x[0]);
const shell=(body,foot)=>{box().innerHTML='<div class="ivin"><div class="ivbar"><button class="back" data-act="plX" aria-label="Schliessen">'+ic('x')+'</button><div class="ivtitle"><small>'+esc(TR[S.o.tr].n)+'</small>'+esc(S.o.t)+'</div><span style="width:44px"></span></div><div class="ivprog"><i style="width:'+Math.round(S.i/S.F.length*100)+'%"></i></div><div class="ivbody" id="plB">'+body+'</div><div class="ivfoot">'+foot+'</div></div>'};
const nxt=(l,a)=>'<button class="btn pri wide" data-act="'+(a||'plN')+'">'+(l||'Weiter')+'</button>';
function draw(){
 stopT();if(rec&&rec.state==='recording')rec.stop();const f=S.F[S.i];if(!f)return end();
 if(f.y==='step'){
  shell('<h2 class="plh">'+esc(f.t)+'</h2>'+(f.b?'<p class="plb">'+esc(f.b)+'</p>':'')+(f.l?'<ol class="pll">'+f.l.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>':'')
   +(f.copy?'<div class="note"><p>'+esc(f.copy)+'</p><button class="btn" data-act="plC">Text kopieren</button></div>':'')
   +(f.url?'<a class="btn wide" target="_blank" rel="noopener" href="'+f.url+'">Übungsprüfung öffnen '+ic('arrow')+'</a>':'')
   +(f.sec?'<div class="num clock" id="plT">'+pace(f.sec)+'</div><button class="btn wide" data-act="plT">'+ic('play')+' Zeit starten</button>':'')
   +(f.rec&&window.MediaRecorder?'<button class="btn wide" data-act="plR" id="plRb" style="margin-top:8px">Mich aufnehmen</button><audio id="plA" controls hidden style="width:100%;margin-top:10px"></audio>':''),
   nxt(f.p?'Satz geschafft':S.i===S.F.length-1?'Fertig':'Weiter','plN'));return}
 if(f.y==='rest'){const n=S.F[S.i+1];shell('<p class="ivpre">Pause</p><div class="num clock" id="plT">'+pace(f.sec)+'</div><p class="plb">Als Nächstes: <b>'+esc(n?n.t:'Fertig')+'</b></p>',nxt('Pause überspringen'));timer(f.sec,()=>{S.i++;draw()});return}
 if(f.y==='card'){const c=f.c,first=!S.F.slice(0,S.i).some(x=>x.c&&x.c.g===c.g),q=c.q,seed=S.i+count(S.o.tr);
  shell('<p class="ivpre">'+esc(c.n)+(f.again?' · nochmals':'')+'</p>'+(first&&!f.again?'<details class="note"'+(Q()[c.id]?'':' open')+'><summary>Regel in Kürze</summary>'+esc(c.r)+'</details>':'')+'<h2 class="plh">'+esc(q[1]).replace(/___/g,'<u>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</u>')+'</h2>'
   +(q[0]==='m'?'<div class="ivopts">'+shuffled(q[2].map((x,i)=>[x,i]),seed).map(x=>'<button class="opt" data-act="plO" data-v="'+x[1]+'">'+esc(x[0])+'</button>').join('')+'</div>':'<form data-form="plW"><input class="ivin1" name="t" id="plI" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Fehlendes Wort" aria-label="Fehlendes Wort"></form>')+'<div id="plF" role="status"></div>',
   q[0]==='m'?'<button class="linkbtn" data-act="plO" data-v="-1">Weiss ich nicht</button>':nxt('Prüfen','plW'));return}
 if(f.y==='dict'){shell('<h2 class="plh">Hör zu und schreib den Satz auf.</h2><div class="row" style="margin-bottom:12px"><button class="btn sp" data-act="plS" data-r="1">'+ic('play')+' Abspielen</button><button class="btn sp" data-act="plS" data-r=".7">Langsam</button></div><form data-form="plD"><textarea class="ivin1" name="t" id="plI" rows="3" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Dein Satz"></textarea></form><div id="plF" role="status"></div>',nxt('Prüfen','plD'));return}
 if(f.y==='write'){const t=(X().txt||{})[S.o.id]||'';shell('<h2 class="plh" style="font-size:19px">'+esc(f.w[1])+'</h2><textarea class="ivin1" id="plTx" rows="11" aria-label="Dein Text" placeholder="Schreib hier, 140 bis 190 Wörter">'+esc(t)+'</textarea><div class="row" style="margin-top:8px"><span class="sp mute" id="plWc">0 Wörter</span><b class="num" id="plT" style="font-size:24px">40:00</b></div><button class="btn wide" data-act="plK" style="margin-top:8px">Text für die Korrektur kopieren</button>',nxt());wc();timer(2400,beep);return}
 if(f.y==='cmd'){shell('<p class="ivpre">Der Experte sagt</p><h2 class="plh">«'+esc(f.c[0])+'»</h2><p class="plb">Stell dir die Strasse vor. Sag laut, was du der Reihe nach machst, und bewege Kopf und Hände mit.</p><button class="btn wide" data-act="plS">'+ic('play')+' Ansage hören</button>',nxt('Ablauf zeigen','plV'));say(f.c[0],'de-DE');return}
 if(f.y==='log')shell('<h2 class="plh">Was hat der Fahrlehrer bemängelt?</h2><p class="plb">Antippen, was vorkam. Der Coach übt genau das mit dir, bis es sitzt.</p><div class="chips" id="plG">'+PL.FEHLER.map(x=>'<button data-act="plG">'+esc(x)+'</button>').join('')+'</div><label class="fld">Was war der wichtigste Satz vom Fahrlehrer?<textarea id="plL" rows="2"></textarea></label>',nxt('Speichern','plL'))}
function timer(sec,fn){stopT();const e=Date.now()+sec*1000;tm=setInterval(()=>{const r=Math.max(0,Math.round((e-Date.now())/1000));if($('plT'))$('plT').textContent=pace(r);if(r<=0){stopT();beep();fn&&fn()}},250)}
const wc=()=>{const n=($('plTx').value.match(/\S+/g)||[]).length;$('plWc').textContent=pl(n,'Wort','Wörter')+(n>=140&&n<=190?', genau richtig':'')};
const norm=s=>String(s).toLowerCase().replace(/[’`´]/g,"'").replace(/[.,!?"“”]/g,'').replace(/\s+/g,' ').trim();
function answered(ok,html){const f=S.F[S.i];if(f.ans)return;f.ans=1;if(!f.again){S.all++;if(ok)S.ok++;if(f.c)grade(f.c.id,ok)}
 if(!ok&&!f.again)S.F.push(Object.assign({},f,{again:1,ans:0}));
 $('plF').innerHTML='<div class="fb '+(ok?'ok':'no')+'"><b>'+(ok?'Richtig':'Noch nicht')+'</b>'+html+'</div>';document.querySelector('#plr .ivfoot').innerHTML=nxt();if(document.activeElement)document.activeElement.blur();$('plF').scrollIntoView({block:'nearest'})}
function end(){
 stopT();const o=S.o;
 const res=S.all?'<p class="plb">'+S.ok+' von '+S.all+' auf Anhieb richtig.'+(S.ok<S.all?' Die falschen kommen morgen wieder.':'')+'</p>':'';
 S.i=S.F.length;
 if(o.tr==='fit')shell('<div class="ivbig ok">✓</div><h2 class="plh">Training geschafft.</h2><p class="plb">Wie war es? Danach richtet sich dein nächstes Training.</p><div class="ivopts">'+[['2','Zu leicht'],['1','Hat gepasst'],['-1','Zu schwer']].map(x=>'<button class="opt" data-act="plE" data-v="'+x[0]+'">'+x[1]+'</button>').join('')+'</div>','');
 else finish(0,res)}
function finish(v,res){const o=S.o,x=X();if(v){x.lv=x.lv||{};x.lv[o.ty]=(x.lv[o.ty]||0)+v}
 const m=clamp(Math.round((Date.now()-S.at)/6e4),1,o.min+30),r=C.day(TODAY);
 if(o.id.split(':')[2]!==TODAY){o.id='p:'+o.tr+':'+TODAY+':'+Date.now().toString(36);o.xt=1}
 if(!(r.plan||[]).some(q=>q.id===o.id))(r.plan=r.plan||[]).push(o);
 r.fm=(r.fm||0)+m;r.fb=(r.fb||0)+1;C.L().u=Date.now();C.setDone(o,TODAY,true);
 const n=next();shell('<div class="ivbig ok">✓</div><h2 class="plh">Erledigt. '+pl(m,'Minute','Minuten')+' in dein Ziel gesteckt.</h2>'+(res||'')+'<p class="plb">'+(n?'Als Nächstes: <b>'+esc(n.t)+'</b>'+(n.time?' um '+n.time+' Uhr':''):'Dein Plan für heute ist komplett. Der Rest vom Tag gehört dir.')+'</p>',(n?'<button class="btn wide" data-act="plS2" data-id="'+esc(n.id)+'">Gleich weitermachen</button>':'')+nxt('Schliessen','plZ'))}
function close(){stopT();try{speechSynthesis.cancel()}catch(e){}if(rec&&rec.state==='recording')rec.stop();if(wl){wl.release().catch(()=>{});wl=null}S=null;box().hidden=true;box().innerHTML='';document.body.style.overflow='';C.render()}
const saveTx=()=>{if(S&&$('plTx')){const x=X();x.txt=x.txt||{};x.txt[S.o.id]=$('plTx').value;const ks=Object.keys(x.txt).sort((a,b)=>a.split(':')[2]<b.split(':')[2]?-1:1);while(ks.length>12)delete x.txt[ks.shift()];C.saveL()}};
const copy=async t=>{try{await navigator.clipboard.writeText(t);C.toast('Kopiert.')}catch(e){C.toast('Kopieren geht hier nicht. Markiere den Text von Hand.')}};
document.addEventListener('input',e=>{if(e.target.id==='plTx')wc()});

/* ---------- Ansichten ---------- */
const when=t=>{const d=t==='auto'?driveTest(TODAY):dateOf(t);if(!d)return '';const n=diff(TODAY,d);return n<0?'vorbei':n===0?'heute':'noch '+pl(n,'Tag','Tage')};
function why(){const k=TODAY,b=block(k),e=examFor(k),f=form(),x=[];
 if(low(k))return 'Wenig Energie: Ich habe heute alles gekürzt.';
 if(e)x.push('«'+e.t+'» ist in '+pl(diff(k,e.date),'Tag','Tagen')+', das geht vor.');
 else x.push(b?'Dein Plan beginnt nach der Schule oder Arbeit um '+hm(b[1])+'.':holiday(k)?'Du hast Ferien, darum ist mehr Platz.':festive(k)?'Feiertag: eine kurze Sache reicht.':'Du hast heute frei, darum ist mehr Platz.');
 if(f<0)x.push('Letzte Woche war es zu viel, darum weniger pro Tag.');if(f>0)x.push('Letzte Woche lief stark, darum kommt etwas dazu.');return x.join(' ')}
function now(){
 const r=C.rec(TODAY);if(r.off)return C.card('Heute frei','','<p class="mute">Ausfalltag. Der Plan wartet, nichts stapelt sich.</p>','nowc');
 const t=today(),n=next(),d=t.filter(o=>r.done[o.id]).length;
 const gap='<div class="gap"><span class="small mute">Ich habe gerade Zeit:</span>'+[5,15,30,60].map(m=>'<button class="btn" data-act="gap" data-m="'+m+'">'+m+' Min.</button>').join('')+'</div>';
 if(!n)return C.card(t.length?'Plan geschafft':'Heute kein Plan','',(t.length?'<h2>Alles für deine Ziele erledigt.</h2><p class="mute">'+pl(d,'Einheit','Einheiten')+' heute. Wenn du noch willst, tippe auf eine Zeit.</p>':'<p class="mute">Wenn du trotzdem etwas tun willst, tippe auf eine Zeit.</p>')+gap,'nowc');
 return C.card('Jetzt für dich',d+' von '+t.length+' erledigt','<div class="nw"><span class="ico">'+ic(TR[n.tr].i)+'</span><div class="sp"><h2>'+esc(n.t)+'</h2><p class="mute">'+(n.time?n.time+' Uhr, ':'')+n.min+' Minuten'+(n.sub?', '+esc(n.sub):'')+'</p></div></div><button class="btn pri wide go1" data-act="plGo" data-id="'+esc(n.id)+'">'+ic('play')+' Los</button>'+gap+'<p class="small mute" style="margin-top:12px">'+esc(why())+' <button class="tl" data-act="skip" data-id="'+esc(n.id)+'">Heute nicht</button></p>','nowc')}
const money=()=>{const l=X().geld||[],s=l.reduce((a,x)=>a+x.f,0),h=l.reduce((a,x)=>a+(x.h||0),0),c=cfg('geld'),g=goalOf('geld'),by=c.by||g&&g.date;return {s,h,goal:c.goal,by,wk:c.goal&&by&&by>TODAY?Math.max(0,(c.goal-s)/Math.max(1,diff(TODAY,by)/7)):null}};
function status(t){
 if(t==='fit'){const c=fitLv();if(!(X().cfg||{}).fit)return 'Deinen Stand kenne ich hier noch nicht. Füg unten den Code ein, bis dahin rechne ich vorsichtig.';return pl(count('fit'),'Training','Trainings')+' erledigt. Stand: '+c.push+' Liegestütze am Stück, Intervalle '+c.int+' Mal 500 m mit Pace '+pace(c.fast)+'.'}
 if(t==='eng'){const s=safe('eng'),w=weak('eng');return s[0]+' von '+s[1]+' Grammatik-Aufgaben sitzen.'+(w?' Daran arbeiten wir: '+w+'.':'')}
 if(t==='auto'){const s=safe('auto'),m=missTop();return s[0]+' von '+s[1]+' Situationen sitzen.'+(m.length?' Oft vergessen: '+m.join(', ')+'.':'')+(cfg('auto').tries===2?' Für die dritte Prüfung brauchst du eine Bestätigung deiner Fahrschule, dass du fertig ausgebildet bist.':'')}
 if(t==='bm'){const s=safe('bm'),e=examFor(TODAY);return s[0]+' von '+s[1]+' Karten sitzen.'+(e?' Nächste Prüfung: '+e.t+'.':' Trag eine Prüfung als Termin ein, dann plant der Coach die sieben Tage davor.')}
 const m=money();return (m.s?m.s+' Franken verdient'+(m.h?', das sind '+Math.round(m.s/m.h)+' Franken pro Stunde':'')+'.':'Noch keine Einnahme eingetragen.')+(m.goal?' Ziel: '+m.goal+' Franken'+(m.wk!=null?', also '+Math.ceil(m.wk)+' pro Woche.':'.'):'')}
const share=t=>t==='fit'?clamp(count('fit')%24/24*100,3,100):t==='geld'?(money().goal?clamp(money().s/money().goal*100,0,100):clamp(count('geld')*10,0,100)):safe(t)[0]/safe(t)[1]*100;
function tracks(){
 const fu=t=>{for(let i=0;i<9;i++){const k=add(TODAY,i),o=planOn(k).find(x=>x.tr===t&&!C.rec(k).done[x.id]);if(o)return [k,o]}};
 return '<div class="grid gt">'+TK.map(t=>{const f=paused(t)?null:fu(t);return C.card(TR[t].n,'<span>'+(paused(t)?'pausiert':when(t))+'</span>',(f?'<div class="nw"><span class="ico">'+ic(TR[t].i)+'</span><div class="sp"><h2>'+esc(f[1].t)+'</h2><p class="mute small">'+C.nice(f[0])+(f[1].time?', '+f[1].time+' Uhr':'')+', '+f[1].min+' Min.</p></div></div>':'<p class="mute">'+(paused(t)?'Dieser Bereich ruht.':'Nichts geplant.')+'</p>')+'<div class="bar" style="margin:12px 0 8px"><i style="width:'+share(t)+'%"></i></div><p class="small mute">'+esc(status(t))+'</p><div class="row" style="margin-top:12px">'+(paused(t)?'':'<button class="btn pri sp" data-act="plAny" data-t="'+t+'">Jetzt üben</button>')+(t==='geld'?'<button class="btn" data-act="cash">Einnahme</button>':'')+'<button class="btn" data-act="pause" data-t="'+t+'">'+(paused(t)?'Weitermachen':'Pause')+'</button></div>')}).join('')+C.card('Was der Coach weiss','','<p class="small mute">Schulzeiten, Ferien und dein Stand. Alles freiwillig, der Plan läuft auch so.</p><div class="stack2"><button class="btn wide" data-act="sched">Schule und Ferien</button><button class="btn wide" data-act="imp">Code einfügen</button></div>')+'</div>'}
function schedSheet(){
 const hr=(X().hol||[]).concat([['','']]);
 C.openSheet(C.bh('Schule und Ferien')+'<p class="mute small">Wann bist du besetzt? In der restlichen Zeit plant der Coach. Leer heisst frei.</p><form data-form="sched">'+C.DL.map((d,i)=>{const u=usual(i),b=u?[hm(u[0]),hm(u[1])]:['',''];return '<div class="sc"><b>'+d+'</b><input type="time" name="a'+i+'" value="'+b[0]+'" aria-label="'+d+' von"><input type="time" name="b'+i+'" value="'+b[1]+'" aria-label="'+d+' bis"></div>'}).join('')+'<div class="fld">Ferien</div>'+hr.map((h,i)=>'<div class="sc h"><input type="date" name="f'+i+'" value="'+h[0]+'" aria-label="Ferien von"><input type="date" name="t'+i+'" value="'+h[1]+'" aria-label="Ferien bis"></div>').join('')+'<div class="stack2"><button class="btn pri wide">Speichern</button></div></form>')}
function load(code){let o;try{o=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(String(code).trim().replace(/^.*#plan=/,'').replace(/\s/g,'').replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))))}catch(e){return false}
 if(!o||o.v!==1)return false;const x=X();x.cfg=Object.assign({},x.cfg,o.cfg);if(o.hol)x.hol=o.hol;if(o.sched)x.sched=o.sched;touch();return true}
const touch=()=>{X().cfgu=Date.now();C.saveL()};
function extra(t,min,ty){const n=count(t),o=make(t,TODAY,n,min&&min<=15);if(ty)o.ty=ty;o.id='p:'+t+':'+TODAY+':'+Date.now().toString(36);o.xt=1;if(min)o.min=Math.min(o.min,min);if(min===5)o.cards=6;return o}

/* ---------- Knöpfe ---------- */
const go=o=>{const r=C.day(TODAY);r.plan=(r.plan||[]).filter(x=>x.id!==o.id).concat(o);start(o.id);r.plan=r.plan.filter(x=>x!==o)};
const ACT={
 plGo:d=>{beepInit();start(d.id)},plS2:d=>{const id=d.id;stopT();S=null;start(id)},
 plAny:d=>{beepInit();const n=today().find(o=>o.tr===d.t&&!C.rec(TODAY).done[o.id]);if(n)start(n.id);else go(extra(d.t))},
 gap:d=>{beepInit();const m=+d.m,open=today().filter(o=>!C.rec(TODAY).done[o.id]),f=open.filter(o=>o.min<=m).sort((a,b)=>b.min-a.min)[0];if(f&&(m>5||f.min<=5))return start(f.id);
  const c=TK.filter(t=>!paused(t)&&t!=='fit'&&t!=='geld'),left=c.map(t=>[t,C.rec(TODAY).done['p:'+t+':'+TODAY]?1:0,count(t)]).sort((a,b)=>a[1]-b[1]||a[2]-b[2])[0];
  if(!left)return C.toast('Alle Bereiche sind pausiert.');go(extra(left[0],m,m<=15?(left[0]==='auto'&&m>5?'cmd':'q'):null))},
 skip:d=>{const r=C.day(TODAY);r.skip=r.skip||{};r.skip[d.id]=1;r.plan=r.plan.filter(o=>o.id!==d.id);C.saveDay(TODAY);C.render();C.toast('Okay, heute nicht. Nichts stapelt sich.')},
 plN:()=>{const f=S.F[S.i];if(f.y==='write')saveTx();if(f.p&&S.F[S.i+1])S.F.splice(S.i+1,0,{y:'rest',sec:f.p});S.i++;draw()},
 plX:()=>{saveTx();close()},plZ:()=>close(),
 plT:(d,b)=>{beepInit();b.hidden=true;timer(S.F[S.i].sec,()=>{if(S&&S.o.tr==='fit'&&/^500 m/.test(S.F[S.i].t)){S.i++;draw();const f=S.F[S.i];if(f&&f.sec&&/^500 m/.test(f.t))ACT.plT({},document.querySelector('#plr [data-act=plT]'))}})},
 plO:d=>{const c=S.F[S.i].c,ok=+d.v===c.q[3];if(S.F[S.i].ans)return;document.querySelectorAll('#plr .opt').forEach(b=>{b.disabled=true;if(+b.dataset.v===c.q[3])b.classList.add('ri');else if(b.dataset.v===d.v)b.classList.add('wr')});answered(ok,'<p>'+esc(c.q[4])+'</p>')},
 plW:()=>{const c=S.F[S.i].c,v=norm($('plI').value);if(!v)return C.toast('Schreib zuerst eine Antwort. Raten ist okay.');const ok=c.q[2].some(x=>norm(x)===v);answered(ok,'<p>'+(ok?'':'Richtig: <b>'+esc(c.q[2][0])+'</b>. ')+esc(c.q[3])+'</p>')},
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
 sched:()=>schedSheet(),
 imp:()=>C.openSheet(C.bh('Code einfügen')+'<p class="mute small">Kopier den Code aus dem Chat und füg ihn hier ein. Danach kennt der Coach deinen Stand.</p><textarea class="in" id="impT" rows="4" aria-label="Code"></textarea><div class="stack2"><button class="btn wide" data-act="impP">Aus der Zwischenablage holen</button><button class="btn pri wide" data-act="impS">Übernehmen</button></div>'),
 impP:async()=>{try{$('impT').value=await navigator.clipboard.readText();ACT.impS()}catch(e){C.toast('Tippe lange ins Feld und wähle Einsetzen.')}},
 impS:()=>{if(!load($('impT').value))return C.toast('Das ist kein gültiger Code. Kopier ihn nochmals ganz.');C.closeSheet();C.render();C.toast('Übernommen. Dein Plan ist neu gerechnet.')},
 cash:()=>C.openSheet(C.bh('Einnahme')+'<form data-form="cash"><div class="pair"><label class="fld">Franken<input name="f" type="number" inputmode="decimal" step="any" required></label><label class="fld">Stunden dafür<input name="h" type="number" inputmode="decimal" step="any" min="0"></label></div><div class="stack2"><button class="btn pri wide">Speichern</button></div></form>')};
const beepInit=()=>{try{beep.a=beep.a||new (window.AudioContext||window.webkitAudioContext)();beep.a.resume()}catch(e){}};
const FORM={plW:()=>S&&(S.F[S.i].ans?ACT.plN():ACT.plW()),plD:()=>ACT.plD(),
 sched:f=>{const d=new FormData(f),x=X(),s={},h=[];for(let i=0;i<7;i++){const a=d.get('a'+i),b=d.get('b'+i);s[i]=a&&b&&a<b?[a,b]:null}for(let i=0;d.has('f'+i);i++){const a=d.get('f'+i),b=d.get('t'+i);if(a&&b&&a<=b)h.push([a,b])}x.sched=s;x.hol=h.sort();touch();C.closeSheet();C.render();C.toast('Gespeichert. Dein Plan ist neu gerechnet.')},
 cash:f=>{const d=new FormData(f),v=+d.get('f');if(!v)return;const x=X();x.geld=(x.geld||[]).concat({d:TODAY,f:v,h:+d.get('h')||0});C.saveL();C.closeSheet();C.render()}};
return {ACT,FORM,TR,isPlan,find,planOn,today,now,tracks,holiday,load,start,why,open:()=>!!S}};
