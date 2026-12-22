/* Kalender lesen: macht aus einer .ics-Datei (iPhone, schulNetz) eine einfache Liste von Terminen.
   Hier steht nur Rechnen, keine Links und keine persönlichen Daten. */
window.Cal=(()=>{
const pad=n=>String(n).padStart(2,'0'),key=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const day=k=>{const [y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)},add=(k,n)=>{const d=day(k);d.setDate(d.getDate()+n);return key(d)};
const mins=t=>+t.slice(0,2)*60+ +t.slice(3,5),hm=m=>pad(Math.floor(m/60))+':'+pad(m%60);
const text=s=>s.replace(/\\n/gi,' ').replace(/\\([,;\\])/g,'$1').replace(/\s+/g,' ').trim();
/* 20270106T170000Z oder 20270106 in Datum und Uhrzeit dieses Geräts */
function when(v){const m=String(v||'').trim().match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?$/);if(!m)return null;
 if(!m[4])return {d:m[1]+'-'+m[2]+'-'+m[3]};
 if(!m[7])return {d:m[1]+'-'+m[2]+'-'+m[3],t:m[4]+':'+m[5]};
 const x=new Date(Date.UTC(+m[1],m[2]-1,+m[3],+m[4],+m[5]));return {d:key(x),t:pad(x.getHours())+':'+pad(x.getMinutes())}}
const dur=v=>{const m=String(v||'').match(/^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/);return m?(+m[1]||0)*10080+(+m[2]||0)*1440+(+m[3]||0)*60+(+m[4]||0):0};
const span=(a,b)=>Math.round((day(b.d)-day(a.d))/864e5)*1440+(b.t?mins(b.t):0)-(a.t?mins(a.t):0);
const WD=['SU','MO','TU','WE','TH','FR','SA'];
/* Alle Tage einer Wiederholung zwischen from und to */
function repeat(start,rule,from,to){
 const r=Object.fromEntries(rule.split(';').map(x=>x.split('='))),n=Math.max(1,+r.INTERVAL||1),until=r.UNTIL&&when(r.UNTIL),max=+r.COUNT||Infinity,out=[];
 const end=until&&until.d<to?until.d:to,by=(r.BYDAY||'').split(',').filter(Boolean).map(x=>{const m=x.match(/^([+-]?\d+)?(\w\w)$/);return m?[+m[1]||0,WD.indexOf(m[2])]:null}).filter(Boolean);
 let c=0,go=true;const put=k=>{if(k<start||!go)return;if(k>end||c>=max){go=false;return}c++;if(k>=from)out.push(k)};
 const s=day(start),wd=s.getDay();
 for(let i=0;go&&i<9000;i++){
  if(r.FREQ==='DAILY'){const k=add(start,i*n);if(!by.length||by.some(b=>b[1]===day(k).getDay()))put(k);else if(k>end)go=false}
  else if(r.FREQ==='WEEKLY'){const mo=add(start,-((wd+6)%7)+i*n*7);(by.length?by.map(b=>(b[1]+6)%7).sort((a,b)=>a-b):[(wd+6)%7]).forEach(o=>put(add(mo,o)))}
  else if(r.FREQ==='MONTHLY'||r.FREQ==='YEARLY'){
   const step=r.FREQ==='YEARLY'?12*n:n,m=new Date(s.getFullYear(),s.getMonth()+i*step,1),y=m.getFullYear(),mm=m.getMonth(),len=new Date(y,mm+1,0).getDate(),ks=[];
   if(key(m)>end)break;
   if(by.length&&!r.BYMONTHDAY){by.forEach(([p,w])=>{const all=[];for(let d=1;d<=len;d++)if(new Date(y,mm,d).getDay()===w)all.push(d);const pos=p||+r.BYSETPOS||0;if(!pos)ks.push(...all);else{const d=all[pos>0?pos-1:all.length+pos];if(d)ks.push(d)}})}
   else (r.BYMONTHDAY?r.BYMONTHDAY.split(',').map(Number):[s.getDate()]).forEach(d=>{const x=d<0?len+1+d:d;if(x>=1&&x<=len)ks.push(x)});
   ks.sort((a,b)=>a-b).forEach(d=>put(y+'-'+pad(mm+1)+'-'+pad(d)))}
  else{put(start);break}}
 return out}
/* Gibt [{d,time,to,t,n}] zurück. n: der wievielte Tag eines mehrtägigen Eintrags */
function parse(ics,from,to){
 const L=String(ics||'').replace(/\r\n?/g,'\n').replace(/\n[ \t]/g,'').split('\n'),ev=[];let e=null,skip=0;
 for(const l of L){
  if(l==='BEGIN:VEVENT'){e={ex:[]};skip=0;continue}
  if(l==='END:VEVENT'){if(e&&e.s)ev.push(e);e=null;continue}
  if(!e)continue;if(/^BEGIN:/.test(l)){skip++;continue}if(/^END:/.test(l)){skip--;continue}if(skip)continue;
  const m=l.match(/^([A-Z-]+)((?:;(?:[^:"]|"[^"]*")*)?):(.*)$/);if(!m)continue;const v=m[3];
  if(m[1]==='SUMMARY')e.t=text(v);else if(m[1]==='DTSTART')e.s=when(v);else if(m[1]==='DTEND')e.e=when(v);else if(m[1]==='DURATION')e.m=dur(v);
  else if(m[1]==='RRULE')e.r=v;else if(m[1]==='UID')e.u=v;else if(m[1]==='STATUS')e.x=/CANCELLED/i.test(v);else if(m[1]==='EXDATE')v.split(',').forEach(x=>{const w=when(x);if(w)e.ex.push(w.d)});
  else if(m[1]==='RECURRENCE-ID')e.rid=(when(v)||{}).d}
 const moved={};ev.forEach(x=>{if(x.rid)(moved[x.u]=moved[x.u]||new Set()).add(x.rid)});
 const out=[];
 ev.forEach(x=>{if(x.x)return;
  const len=x.e?span(x.s,x.e):x.m||(x.s.t?60:1440),days=x.s.t?1:Math.min(60,Math.max(1,Math.round(len/1440)));
  const ks=x.r&&!x.rid?repeat(x.s.d,x.r,add(from,-days),to).filter(k=>!x.ex.includes(k)&&!(moved[x.u]&&moved[x.u].has(k))):[x.s.d];
  ks.forEach(k=>{for(let i=0;i<days;i++){const d=add(k,i);if(d<from||d>to)continue;const o={d,t:(x.t||'Termin').slice(0,90)};
   if(x.s.t){o.time=x.s.t;o.to=hm(Math.min(1439,mins(x.s.t)+Math.max(5,len)));if(mins(x.s.t)+len>1439)o.over=mins(x.s.t)+len}if(days>1)o.n=i+1;out.push(o)}})});
 return out.sort((a,b)=>a.d+(a.time||'')<b.d+(b.time||'')?-1:1)}
/* Stundenplan: Lektionen werden zu besetzter Zeit, Prüfungen und Ferien einzeln. Nachprüfungen zählen nicht. */
const FACH={DE:'Deutsch',FR:'Französisch',EN:'Englisch',MT:'Mathematik',WR:'Wirtschaft und Recht'};
const nice=t=>t.replace(/\b([A-ZÄÖÜ]{1,6}\d?)-[A-Za-z]{1,4}\d{2}\w{0,4}(?:-[a-zäöü]{2,4})?\b/g,(_,f)=>FACH[f]||f).trim();
function school(ics,from,to){
 const d={},ev=[],hol=[];
 parse(ics,from,to).forEach(x=>{
  if(/nachpr[üu]f/i.test(x.t))return;
  if(x.time>='17:00')return; /* Der Unterricht endet um 17 Uhr. Danach stehen im Stundenplan nur Nachprüfungen, oft ohne das Wort im Titel */
  if(!x.time&&/ferien|feiertag|unterrichtsfrei|schulfrei/i.test(x.t)){hol.push([x.d,x.d]);return}
  const ex=/pr[üu]fung|klausur|\btest\b/i.test(x.t);
  if(ex||!x.time)ev.push(Object.assign({},x,{t:nice(x.t)},ex?{ex:1}:{}));
  if(x.time)(d[x.d]=d[x.d]||[]).push([mins(x.time),mins(x.to)])});
 /* Eine Pause unter 45 Minuten ist keine freie Zeit */
 for(const k in d)d[k]=d[k].sort((a,b)=>a[0]-b[0]).reduce((r,p)=>{const l=r[r.length-1];if(l&&p[0]-l[1]<45)l[1]=Math.max(l[1],p[1]);else r.push(p.slice());return r},[]);
 return {d,ev,hol}}
const name=ics=>{const m=String(ics||'').replace(/\r\n?/g,'\n').replace(/\n[ \t]/g,'').match(/^X-WR-CALNAME(?:;[^:\n]*)?:(.+)$/m);return m?text(m[1]).slice(0,40):''};
return {parse,school,nice,name}})();
