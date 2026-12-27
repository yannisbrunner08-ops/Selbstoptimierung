/* Selbstoptimierung 2.0
   Grundsatz: Die App plant selbst (coach.js) und alles gehört zu einem Ziel. Eigene Einträge kommen dazu.
   Daten: DB.days[datum] (abgehakt, Energie, Schlaf, Fokus, Journal), DB.learn.x.items (Aufgaben,
   Termine, Routinen, Wochenziele, Zähler, Sparziele), DB.profile (Interview, Ziele, Sätze).
   Der Server für die Mitteilungen liest days[..].list, learn.plans und learn.wp (siehe serverSnapshot). */
{
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const key=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const mid=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const add=(k,n)=>{const d=mid(k);d.setDate(d.getDate()+n);return key(d)};
const diff=(a,b)=>Math.round((mid(b)-mid(a))/864e5);
const wdOf=k=>(mid(k).getDay()+6)%7;
const monday=k=>add(k,-wdOf(k));
const TODAY=key(new Date()),WD=wdOf(TODAY),MON=monday(TODAY),YEAR=TODAY.slice(0,4);
const DN=['Mo','Di','Mi','Do','Fr','Sa','So'],DL=IV.WEEKDAYS;
const fmtD=(k,o)=>mid(k).toLocaleDateString('de-CH',o||{weekday:'short',day:'numeric',month:'short'});
const nice=k=>{const n=diff(TODAY,k);return n===0?'Heute':n===1?'Morgen':n===-1?'Gestern':fmtD(k)};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const pl=(n,a,b)=>n+' '+(n===1?a:b);
const store={get(k,f){try{const v=localStorage.getItem(k);return v?JSON.parse(v):f}catch(e){return f}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);

/* ---------- Symbole ---------- */
const IC={bell:'<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',rep:'<path d="M4 11a8 8 0 0 1 14-4l2 2M20 4v5h-5M20 13a8 8 0 0 1-14 4l-2-2M4 20v-5h5"/>',
goal:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',pen:'<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>',grid:'<rect x="3" y="3" width="8" height="10" rx="2"/><rect x="13" y="3" width="8" height="6" rx="2"/><rect x="3" y="15" width="8" height="6" rx="2"/><rect x="13" y="11" width="8" height="10" rx="2"/>',
plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',ok:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',star:'<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z"/>',
me:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 5-6 8-6s6.5 2 8 6"/>',play:'<path d="M8 5l11 7-11 7z"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',left:'<path d="M15 6l-6 6 6 6"/>',right:'<path d="M9 6l6 6-6 6"/>',
book:'<path d="M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14"/>',car:'<path d="M4 16v-4l2-6h12l2 6v4zM4 12h16M7 16v3M17 16v3M7.5 14h.01M16.5 14h.01"/>',gym:'<path d="M7 7v10M4 9v6M17 7v10M20 9v6M7 12h10"/>',drop:'<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>',moon:'<path d="M20 14A8.5 8.5 0 0 1 10 4a8.5 8.5 0 1 0 10 10z"/>',
phone:'<rect x="7" y="2" width="10" height="20" rx="3"/><path d="M11 18h2"/>',brain:'<path d="M3 9l9-5 9 5-9 5zM7 11.5V16c3 2.5 7 2.5 10 0v-4.5"/>',coin:'<circle cx="12" cy="12" r="9"/><path d="M15 9c-1-1.5-6-1.5-6 .7 0 2.6 6 1.8 6 4.6 0 2.3-5 2.2-6 .5M12 6v12"/>',people:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-4 3.500-6 6.500-6s6 2 6.500 6M16 5a3.500 3.500 0 0 1 0 6.500M18 14.500c2 .8 3.200 2.500 3.500 5"/>',leaf:'<path d="M5 19C5 9 11 5 20 4c0 9-4 15-13 15M5 19c2-5 5-8 9-10"/>',flag:'<path d="M5 21V4M5 4h13l-3 4.5 3 4.5H5"/>',bars:'<path d="M4 20h16M7 16v-5M12 16V5M17 16V9"/>',set:'<path d="M4 8h9M19 8h1M4 16h2M12 16h8"/><circle cx="16" cy="8" r="2.600"/><circle cx="9" cy="16" r="2.600"/>',pfeife:'<circle cx="8.5" cy="14" r="5.5"/><path d="M8.5 8.5H21v4h-7.2M13 5V3M9 5L8 3.4M17 5l1-1.6"/><circle cx="8.5" cy="14" r="1.500"/>',fire:'<path d="M12 2c1 4 5 5.500 5 11a5 5 0 0 1-10 0c0-2.500 1.200-4 2.500-5 .2 2 1 3 2 3.200C11 8.500 11.500 5 12 2z"/>'};
const ic=n=>'<svg class="i" viewBox="0 0 24 24" aria-hidden="true">'+(IC[n]||IC.ok)+'</svg>';

/* ---------- Lebensbereiche ---------- */
const AREAS={schule:{n:'Schule',i:'brain',c:'#7fa8f0'},koerper:{n:'Körper',i:'gym',c:'#ff9a4d'},kopf:{n:'Kopf',i:'leaf',c:'#8ecf97'},geld:{n:'Geld',i:'coin',c:'#e9cf5d'},leute:{n:'Leute',i:'people',c:'#f0809a'},frei:{n:'Freizeit',i:'sun',c:'#b79cf2'}};
const AK=Object.keys(AREAS);
const OLD={'Schule':'schule','Körper/Fitness':'koerper','Ernährung':'koerper','Schlaf':'koerper','Freunde':'leute','Familie':'leute','Geld':'geld','Hobbys':'frei','Innere Ruhe':'kopf','Selbstvertrauen':'kopf'};
const areaKey=n=>AREAS[n]?n:OLD[n]||AK.find(k=>AREAS[k].n===n)||'schule';
const GUESS=[['schule',/lern|mathe|deutsch|englisch|franz|vokab|prüfung|schule|vortrag|matura|hausaufg|b2|aufsatz|geschichte|rechnungswesen|test\b|abgabe|bm\b/i],['koerper',/sport|gym|training|jogg|lauf|fitness|dehn|wasser|schlaf|arzt|essen|kochen|spazier|velo|schwimm|fussball/i],['geld',/geld|sparen|bezahl|rechnung|konto|steuer|kauf|einkauf|business|kunde|verkauf|bewerb|arbeit|job/i],['leute',/mama|papa|freund|familie|anruf|treff|geburtstag|oma|opa|besuch|geschenk/i],['kopf',/lesen|buch|medit|journal|atmen|handy|dankbar|ruhe|planen/i],['frei',/film|game|musik|konzert|ferien|hobby|ausflug|party/i]];
const guess=t=>{for(const [k,r] of GUESS)if(r.test(t))return k;return 'frei'};
const icFor=t=>/wasser|trink/i.test(t)?'drop':/lesen|buch|seiten/i.test(t)?'book':/handy|bildschirm|scroll/i.test(t)?'phone':/schlaf|bett/i.test(t)?'moon':/plan|journal|schreib|dankbar/i.test(t)?'pen':AREAS[guess(t)].i;

/* ---------- Daten ---------- */
let DB=store.get('selbst-data',null)||{days:{},credits:{c:14,ice:0,u:0}};
function ensure(){
 const p=DB.profile=DB.profile||{};p.a=p.a||{};p.goals=p.goals||[];p.pos=p.pos||{};p.done=p.done||{};p.sentences=p.sentences||[];p.u=p.u||0;
 const l=DB.learn=DB.learn||{};for(const k of ['ev','wk','votes','iced','edits','plans','minis','wp','am'])l[k]=l[k]||{};l.jar=l.jar||[];l.u=l.u||0;
 l.x=l.x||{};l.x.items=l.x.items||{};
 DB.credits=DB.credits||{c:0,ice:0,u:0};DB.notify=DB.notify||{u:0};
 P=DB.profile;L=DB.learn;cr=DB.credits}
let P,L,cr;ensure();
const rec=k=>DB.days[k]||{done:{}};
const day=k=>{const r=DB.days[k]||(DB.days[k]={done:{},extra:[],off:false,u:0});r.done=r.done||{};return r};
let pushLater=()=>{};
/* base: der Stand, den dieses Gerät zuletzt mit dem Server geteilt hat. Immer zusammen mit DB speichern */
let base=store.get('selbst-base',null);
const keep=()=>{store.set('selbst-data',DB);store.set('selbst-base',base)};
const persist=()=>{keep();pushLater()};
const saveL=()=>{L.u=Date.now();serverSnapshot();persist()};
const saveP=()=>{P.u=Date.now();persist()};
const saveDay=k=>{const r=day(k);r.u=cr.u=Date.now();serverSnapshot();persist()};
const A=()=>P.a;
const items=()=>Object.values(L.x.items).filter(x=>!x.del);
const it=id=>coach.isPlan(id)?coach.find(id):/^c:/.test(id)?coach.findExt(id):L.x.items[id];
const put=o=>{o.u=Date.now();o.c=o.c||TODAY;L.x.items[o.id]=o;return o};
const goals=()=>P.goals.filter(g=>g.title);

const HUB={$,esc,key,pad,add,diff,wdOf,monday,TODAY,clamp,pl,ic,DL,nice:k=>nice(k),DB:()=>DB,L:()=>L,P:()=>P,rec,day,goals,items,eventsOn:k=>eventsOn(k),todosOn:k=>todosOn(k),energy:k=>energy(k),card:(...a)=>card(...a),bh:t=>bh(t),openSheet:h=>openSheet(h),closeSheet:()=>closeSheet(),setDone:(...a)=>setDone(...a),saveL,saveDay,render:()=>render(),toast:m=>toast(m),
 put:o=>put(o),it:id=>it(id),habitsOn:k=>habitsOn(k),isDone:(x,k)=>isDone(x,k),chk:(x,k)=>chk(x,k),row:(x,k)=>row(x,k),parse:t=>parse(t),saveNew:p=>saveNew(p),hour:()=>hour(),WD,MON,DN,url:'https://rnwhtelkqzdiolamfqsc.supabase.co',
 soft:()=>{if($('sheet').hidden&&!coach.open())render(true)},week:m=>{view='woche';wOff=Math.round(diff(MON,monday(m))/7);wSel=m>TODAY?m:TODAY;render();scrollTo(0,0)},online:()=>!!(sb&&user),fn:body=>sb.functions.invoke('push',{body})};
const coach=Coach(HUB),connect=Connect(HUB,coach),essay=Essay(HUB);

/* Übernahme aus der alten App: nur, was er selbst geschrieben hat (Muss-Aufgaben, Termine dieser Woche).
   Die automatisch erzeugten Aufgaben (Lippenlesen usw.) kommen nicht mehr vor. */
function migrate(){
 if(L.x.v===2)return;L.x.v=2;
 for(const m of [MON,add(MON,7)]){const w=L.wp[m];if(!w)continue;
  (w.must||[]).forEach((t,i)=>{const old='wm:'+m+':'+i,id='u-'+old;if(t&&!it(id)&&!Object.values(DB.days).some(d=>d.done&&d.done[old]))put({id,k:'todo',t,area:guess(t),date:m<TODAY?TODAY:m})});
  for(const d in w.ter||{})String(w.ter[d]).split(/\s*[;,\n]\s*(?=\d|[A-ZÄÖÜ])/).filter(Boolean).forEach((t,i)=>{const p=parse(t)[0],id='e-'+m+d+i,k=add(m,+d);if(p&&k>=TODAY&&!it(id))put({id,k:'event',t:p.t,area:p.area,date:k,time:p.time})})}
 serverSnapshot();persist()} /* ohne neuen Zeitstempel: ein frisches Gerät darf den Stand auf dem Server nie überschreiben */

/* Was steht an einem Tag an? */
const habitOn=(h,k)=>k>=h.c&&(!h.days||!h.days.length||h.days.includes(wdOf(k)));
const habits=()=>items().filter(x=>x.k==='habit').sort((a,b)=>(a.time||'99')<(b.time||'99')?-1:(a.time||'99')>(b.time||'99')?1:a.id<b.id?-1:1);
const habitsOn=k=>habits().filter(h=>habitOn(h,k));
const todosOn=k=>items().filter(x=>x.k==='todo'&&x.date===k).sort((a,b)=>(b.flag?1:0)-(a.flag?1:0)||((a.time||'99')<(b.time||'99')?-1:(a.time||'99')>(b.time||'99')?1:0)||(a.id<b.id?-1:1));
/* Termine: eigene, feste wie Fussball jeden Dienstag (fix) und die aus den verbundenen Kalendern */
const fixOn=k=>items().filter(x=>x.k==='fix'&&(x.wd||[]).includes(wdOf(k))&&!(x.from>k)&&!(x.until&&x.until<k)).map(x=>Object.assign({},x,{k:'event',date:k}));
const eventsOn=k=>items().filter(x=>x.k==='event'&&x.date===k).concat(fixOn(k),coach.ext(k)).sort((a,b)=>(a.time||'')<(b.time||'')?-1:1);
const isDone=(x,k)=>x.k==='todo'||x.k==='wg'?!!x.done:!!rec(k).done[x.id];
const late=()=>items().filter(x=>x.k==='todo'&&!x.done&&x.date&&x.date<TODAY);
function stat(k){
 const t=todosOn(k).concat(habitsOn(k),planOn(k));
 if(!t.length)return {d:0,n:0}; /* Tage aus der alten App: die automatischen Aufgaben zählen hier nicht */
 return {d:t.filter(x=>isDone(x,k)).length,n:t.length}}
const planOn=k=>coach.planOn(k);
const pct=s=>s.n?Math.round(s.d/s.n*100):0;
const count=k=>Object.keys(rec(k).done||{}).length;
const energy=k=>{const r=rec(k);return r.en!=null?r.en:L.ev[k]&&L.ev[k].energy?L.ev[k].energy*10:null};

/* Für die Mitteilungen: Der Server kennt nur days[..].list, learn.plans und learn.wp. */
function serverSnapshot(){
 const live=t=>coach.isPlan(t.id)||L.x.items[t.id]&&!L.x.items[t.id].del;
 for(const k in DB.days)if(k<TODAY&&DB.days[k].te){delete DB.days[k].te;delete DB.days[k].bz}
 for(const k in DB.days)if(k<TODAY&&DB.days[k].list){const l=DB.days[k].list;if(l.some(t=>!live(t)))DB.days[k].list=l.filter(live)}
 for(const id in L.plans)if(coach.isPlan(id))delete L.plans[id];
 for(let i=0;i<8;i++){const k=add(TODAY,i),l=todosOn(k).concat(habitsOn(k),planOn(k).filter(x=>!x.mini));
  if(!l.length&&!DB.days[k]&&!eventsOn(k).length)continue;
  const r=day(k);r.list=l.map(x=>({id:x.id,t:x.t,p:x.flag?3:x.k==='plan'?2:1,m:x.min||undefined,s:x.k==='plan'&&x.sub||undefined,g:x.flag||x.k==='plan'?'Ziele':AREAS[x.area]?AREAS[x.area].n:''}));
  if(i===0){const s=stat(k);r.g=s.d;r.m=s.n;r.n=s.d}
  const un=coach.fixed(k);r.te=un.te;r.bz=un.bz;
    r.tl=coach.brief(k);r.free=!coach.slots(k);const nt=coach.night(k);r.wk=nt.wake;r.bt=nt.out?0:nt.end;r.lt=nt.first<720?nt.first:null;r.fw=coach.slots(k)?null:nt.min;
  const top=l.find(x=>x.flag&&!isDone(x,k));r.one=top?top.id:null;
  l.forEach(x=>{if(x.time)L.plans[x.id]='es '+x.time+' ist';else delete L.plans[x.id]})}
 for(const m of [MON,add(MON,7)]){const w=L.wp[m]=L.wp[m]||{},ter={};
  for(let i=0;i<7;i++){const e=eventsOn(add(m,i)).filter(x=>x.time);if(e.length)ter[i]=e.map(x=>x.time+' '+x.t.replace(/[;,\n]/g,' ')).join('\n')}
  w.ter=ter;w.must=[];if(coach.holiday(add(m,2)))w.mode='Ferien'}}

/* ---------- «Kopf leeren»: einen Satz verstehen (Tag, Uhrzeit, Termin oder Routine) ---------- */
function parse(text){
 const out=[];
 for(const line of String(text||'').split(/\n|;/)){let ctx=null;
  for(let s of line.split(/,\s+(?!\d{1,2}(?:[:.]\d\d)?\s*uhr)|(?<=[^\d\s]{3})\.\s+/i)){
   s=s.trim().replace(/^[-•*]\s*/,'').replace(/[.!]+$/,'').replace(/\b(mon|diens|donners|frei|sams|sonn)tags\b|\bmittwochs\b/gi,m=>'jeden '+m.slice(0,-1));if(!s)continue;
   let date=null,time=null,to=null,from=null,until=null,per=null,days=null,also=[],k='todo';
   const eat=(re,f)=>{const m=s.match(re);if(!m)return false;if(f(m)===false)return false;s=(s.slice(0,m.index)+' '+s.slice(m.index+m[0].length)).replace(/\s+/g,' ').trim();return true};
   const dayRe='(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|mo|di|mi|do|fr|sa|so)';
   const di=x=>DN.findIndex(d=>d.toLowerCase()===x.toLowerCase().slice(0,2));
   if(eat(/(?:^|\s)(jeden tag|täglich|jeden abend|jeden morgen)(?=\s|$)/i,m=>{days=[];if(/abend/i.test(m[1]))per='a';if(/morgen/i.test(m[1]))per='m'}))k='habit';
   else if(eat(new RegExp('(?:^|\\s)jeden?\\s+'+dayRe+'((?:\\s*(?:,|und|\\s)\\s*(?:jeden\\s+)?'+dayRe+')*)(?=\\s|$)','i'),m=>{days=[...new Set((m[1]+' '+(m[2]||'')).split(/[\s,]+|und|jeden/i).filter(Boolean).map(di).filter(x=>x>=0))].sort()}))k='habit';
   const dat=(d,mo,y)=>{if(+mo>12||+mo<1||+d>31||+d<1)return null;const v=(y||YEAR)+'-'+pad(mo)+'-'+pad(d);return !y&&v<TODAY?(+YEAR+1)+v.slice(4):v},D8='(\\d{1,2})\\.\\s?(\\d{1,2})\\.?(\\d{4})?(?=\\s|$)(?!\\s*uhr)';
   if(k==='habit'){eat(new RegExp('(?:^|\\s)(?:ab|seit)\\s+(?:dem\\s+)?'+D8,'i'),m=>{from=dat(m[1],m[2],m[3]);return !!from});eat(new RegExp('(?:^|\\s)bis\\s+(?:zum\\s+)?'+D8,'i'),m=>{until=dat(m[1],m[2],m[3]);return !!until})}
   /* Von bis: 19 bis 20:30 Uhr, 19:00-20:30 */
   eat(/(?:^|\s)(?:von\s+|um\s+)?([01]?\d|2[0-3])(?:[:.]([0-5]\d))?(?:\s*uhr)?\s*(?:bis|-|–)\s*([01]?\d|2[0-3])(?:[:.]([0-5]\d))?(\s*uhr|\s*h)?(?=\s|$)/i,m=>{if(!m[2]&&!m[4]&&!m[5])return false;const a=pad(m[1])+':'+(m[2]||'00'),b=pad(m[3])+':'+(m[4]||'00');if(b<=a&&(b>'06:00'||a<'12:00'))return false;time=a;to=b}); /* 18 bis 1 Uhr geht über Mitternacht */
   if(k!=='habit'){
    eat(new RegExp('(?:^|\\s)(?:am\\s+)?'+dayRe+'\\s+und\\s+(?:am\\s+)?'+dayRe+'(?=\\s|$|:)','i'),m=>{const n=x=>add(TODAY,(di(x)-WD+7)%7||7);date=n(m[1]);also=[n(m[2])]})||
    eat(/(?:^|\s)übermorgen(?=\s|$|:)/i,()=>{date=add(TODAY,2)})||
    eat(/(?:^|\s)(?:am\s+)?(\d{1,2})\.\s?(\d{1,2})\.?(\d{4})?(?=\s|$)(?!\s*uhr)/i,m=>{if(+m[2]>12||+m[2]<1||+m[1]>31||+m[1]<1)return false;const v=(m[3]||YEAR)+'-'+pad(m[2])+'-'+pad(m[1]);date=!m[3]&&v<TODAY?(+YEAR+1)+v.slice(4):v})||
    eat(/(?:^|\s)(?:am\s+)?(\d{1,2})\.\s?(januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)(?=\s|$)/i,m=>{const mo=['jan','feb','mär','apr','mai','jun','jul','aug','sep','okt','nov','dez'].indexOf(m[2].slice(0,3).toLowerCase())+1,v=YEAR+'-'+pad(mo)+'-'+pad(m[1]);date=v<TODAY?(+YEAR+1)+v.slice(4):v})||
    eat(/(?:^|\s)heute(?=\s|$|:)/i,()=>{date=TODAY})||
    eat(/(?:^|\s)(?<!am )(?<!guten )morgen(?=\s|$|:)/i,()=>{date=add(TODAY,1)})||
    eat(/(?:^|\s)am wochenende(?=\s|$|:)/i,()=>{date=WD>=5?TODAY:add(TODAY,5-WD)})||
    eat(/(?:^|\s)nächste woche(?=\s|$|:)/i,()=>{date=add(MON,7)})||
    eat(new RegExp('(?:^|\\s)(?:(?:am|bis|diesen|nächsten)\\s+)?(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)(?=\\s|$|:)','i'),m=>{const n=(di(m[1])-WD+7)%7||7;date=add(TODAY,n)})}
   time||eat(/(?:^|\s)(?:um\s+|ab\s+)?([01]?\d|2[0-3])[:.]([0-5]\d)(?:\s*uhr)?(?=\s|$)/i,m=>{time=pad(m[1])+':'+m[2]})||eat(/(?:^|\s)(?:um\s+|ab\s+)?([01]?\d|2[0-3])\s*(?:uhr|h)(?=\s|$)/i,m=>{time=pad(m[1])+':00'});
   eat(/(?:^|\s)(?:am\s+)?(früh|morgens|vormittag)(?=\s|$)/i,()=>{per='m'})||eat(/(?:^|\s)am morgen(?=\s|$)/i,()=>{per='m'})||eat(/(?:^|\s)(?:am\s+)?(nachmittags?|mittags?)(?=\s|$)/i,()=>{per='n'})||eat(/(?:^|\s)(?:am\s+)?abends?(?=\s|$)/i,()=>{per='a'});
   s=s.replace(/^\s*[:,-]\s*/,'').replace(/^(ich muss|ich will|ich möchte|ich sollte|muss ich|ich habe|noch|und)\s+/i,'').trim();
   if(date)ctx=date;else if(k!=='habit')date=ctx||TODAY;
   if(!s)continue;
   if(k==='habit'&&time&&(to||from||/fuss?ball|training|kurs|schule|arbeit|fahrstunde|probe|verein|nachhilfe/i.test(s))){k='fix';if(!days.length)days=[0,1,2,3,4,5,6]}
   if(k==='todo'&&time&&(to||/termin|schicht|gastro|einsatz|fahrstunde|match|spiel|turnier|fuss?ball|arzt|coiffeur|treff|meeting|training|geburtstag|prüfung|essen mit|kino|konzert|besuch|schule|kurs|abendessen|weihnacht|silvester|familie|ausgang|party|hochzeit/i.test(s)))k='event';
   s=s.charAt(0).toUpperCase()+s.slice(1);
   const o={k,t:s.slice(0,120),area:guess(s),date:k==='habit'||k==='fix'?undefined:date,time:time||undefined,per:per||undefined};
   if(k==='fix')Object.assign(o,{wd:days,to:to||undefined,from:from||undefined,until:until||undefined});else{if(days)o.days=days;if(time&&to)o.to=to}
   out.push(o);also.forEach(d=>out.push(Object.assign({},o,{date:d})))}}
 return out}
const saveNew=p=>{const o=Object.assign({id:uid({todo:'u',event:'e',fix:'f'}[p.k]||'h')},p);if(o.k==='habit')o.icon=icFor(o.t);return put(o)};
const perOf=x=>x.time?(+x.time.slice(0,2)<12?'m':+x.time.slice(0,2)<18?'n':'a'):x.per||'x';

/* ---------- Streak: ein Tag zählt, sobald du etwas erledigt hast ---------- */
const first=()=>Object.keys(DB.days).filter(k=>k<=TODAY&&(count(k)||DB.days[k].off)).sort()[0]||TODAY;
function streak(){let n=count(TODAY)||rec(TODAY).off?1:0;const f=first();
 for(let k=add(TODAY,-1);k>=f;k=add(k,-1)){if(count(k)||rec(k).off||L.iced[k]){n++;continue}
  if(cr.ice>0&&n+cr.ice>0){let j=k,g=0;while(j>=f&&!count(j)&&!rec(j).off&&!L.iced[j]&&g<=cr.ice){g++;j=add(j,-1)}if(j>=f&&g<=cr.ice){for(let z=0;z<g;z++)L.iced[add(k,-z)]=1;cr.ice-=g;cr.u=L.u=Date.now();persist();n++;continue}}
  break}
 return n}
const hStreak=h=>{let n=rec(TODAY).done[h.id]?1:0;for(let k=add(TODAY,-1);k>=h.c;k=add(k,-1)){if(!habitOn(h,k)||rec(k).off)continue;if(rec(k).done[h.id])n++;else break}return n};

/* ---------- Sätze ---------- */
const SAMPLE=['Ich bin froh und dankbar, dass ich jeden Tag ein bisschen besser werde.','Ich bin froh und dankbar, dass ich müde sein darf und trotzdem eine kleine Sache erledige.','Ich bin froh und dankbar für alles, was ich heute geschafft habe.'];
let si=Math.floor(Date.now()/36e5);
function sentences(){let s=(P.sentences.length?P.sentences:SAMPLE).slice();const c=P.chief&&(goals().find(g=>g.title===P.chief.t));
 if(c)s.unshift('Ich bin froh und dankbar, dass ich '+c.title.replace(/[.!]+$/,'')+' geschafft habe.');
 const w=L.wk[MON]||L.wk[add(MON,-7)];if(w&&w.plan&&w.plan.w&&w.plan.d)s.push('Ich bin froh und dankbar, dass ich weiss: Wenn '+w.plan.w.replace(/[.!]+$/,'')+', dann '+w.plan.d.replace(/[.!]+$/,'')+'.');
 s=s.filter(x=>(L.votes[x]||0)>-2);return s.length?s:SAMPLE}

/* ---------- Bausteine ---------- */
const ring=(p,cls,txt)=>'<div class="ring '+(cls||'')+'"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="43"/><circle cx="50" cy="50" r="43" pathLength="100" stroke-dasharray="'+(p||0)+' 100" style="opacity:'+(p?1:0)+'"/></svg><b class="num">'+(txt==null?p+'%':txt)+'</b></div>';
const card=(title,right,body,cls,attr)=>'<section class="card '+(cls||'')+'"'+(attr||'')+'>'+(title?'<div class="ct"><b>'+title+'</b><span>'+(right||'')+'</span></div>':'')+body+'</section>';
const chk=(x,k,round)=>{const d=isDone(x,k);return '<button class="ck'+(round?' r':'')+(d?' on':'')+'" data-act="done" data-id="'+esc(x.id)+'" data-k="'+k+'" aria-pressed="'+d+'" aria-label="'+esc(x.t)+' abhaken">'+ic('ok')+'</button>'};
const meta=x=>[x.time?x.time+' Uhr':'',AREAS[x.area]?AREAS[x.area].n:''].filter(Boolean).join(' · ');
const row=(x,k)=>x.k==='plan'?'<div class="it pln'+(isDone(x,k)?' done':'')+'">'+chk(x,k)+'<button class="tx" data-act="edit" data-id="'+esc(x.id)+'">'+esc(x.t)+'<small>'+(x.time?x.time+' Uhr · ':'')+x.min+' Min. · '+coach.TR[x.tr].n+'</small></button><span class="ico">'+ic(coach.TR[x.tr].i)+'</span></div>':x.k==='event'?'<div class="it"><span class="clk">'+ic('clock')+'</span><button class="tx" data-act="edit" data-id="'+esc(x.id)+'">'+esc(x.t)+'<small>'+(x.time?x.time+' Uhr · ':'')+'Termin</small></button></div>'
 :'<div class="it'+(isDone(x,k)?' done':'')+'">'+chk(x,k)+'<button class="tx" data-act="edit" data-id="'+esc(x.id)+'">'+esc(x.t)+'<small>'+meta(x)+'</small></button>'+(x.k==='todo'?'<button class="star'+(x.flag?' on':'')+'" data-act="flag" data-id="'+esc(x.id)+'" aria-pressed="'+!!x.flag+'" aria-label="Wichtig: '+esc(x.t)+'">'+ic('star')+'</button>':'')+'</div>';
const headline=(sub,a,b)=>'<header class="head"><h1><span class="sub">'+esc(sub)+'</span>'+esc(a)+' <span>'+esc(b||'')+'</span></h1><button class="icb phone" data-act="go" data-v="mehr" aria-label="Einstellungen">'+ic('set')+'</button></header>';
const last7=()=>[6,5,4,3,2,1,0].map(i=>add(TODAY,-i));
const xl=ks=>'<div class="xl">'+ks.map(k=>'<span>'+DN[wdOf(k)]+'</span>').join('')+'</div>';
const sbar=(vals,max,ks,unit)=>'<div class="bars">'+vals.map((v,i)=>'<i class="'+(ks[i]===TODAY?'t':v?'on':'')+'" style="height:'+(v?clamp(v/max*100,8,100):5)+'%" title="'+DN[wdOf(ks[i])]+': '+(v==null?'–':v+unit)+'"></i>').join('')+'</div>'+xl(ks);

/* ---------- Heute ---------- */
const EN=[[0,'Fast leer. Mach nur das Wichtigste und geh früh schlafen.'],[25,'Wenig Energie. Eine Sache reicht heute.'],[45,'Geht so. Fang mit etwas Kleinem an.'],[65,'Gute Energie. Pack das Wichtige jetzt an.'],[85,'Voller Tank. Heute ist der Tag für das Schwierige.']];
const enText=v=>EN.filter(e=>v>=e[0]).pop()[1];
const hour=()=>new Date().getHours();
/* Heute: links der Trainer mit der einen Aufgabe von jetzt, rechts der ganze Plan mit einem Knopf «Abhaken» pro Zeile */
const hm2=m=>pad(Math.floor(m/60)%24)+':'+pad(m%60);
const tick=(id,t,on,cls,txt)=>'<button class="'+cls+(on?' on':'')+'" data-act="done" data-id="'+esc(id)+'" data-k="'+TODAY+'" aria-pressed="'+!!on+'" aria-label="'+esc(t)+(on?', erledigt. Antippen macht es rückgängig':' abhaken')+'">'+txt+'</button>';
function tiles(){
 const p=coach.projT(),dd=d=>d===0?'Heute':pl(d,'Tag','Tage'),l=[];
 if(p)l.push(['tr:proj',p.t,dd(p.d),p.n+' von '+p.of+' Schritten']);
 goals().filter(g=>g.date&&g.date>=TODAY&&!(p&&(g.short||g.title).toLowerCase().includes(p.t.toLowerCase()))).sort((a,b)=>a.date<b.date?-1:1).forEach(g=>l.push(['goal:'+P.goals.indexOf(g),g.short||g.title,dd(diff(TODAY,g.date)),(g.now||0)+'% geschafft']));
 return l.length?l.slice(0,4).map((x,i)=>'<button class="tile'+(i?'':' lila')+'" data-act="sh" data-v="'+x[0]+'"><span>'+esc(x[1])+'</span><b>'+x[2]+'</b><small>'+x[3]+'</small></button>').join('')
  :'<button class="tile lila" data-act="goal" data-i="-1"><span>Dein erstes Ziel</span><b>Ziel eintragen</b><small>Mit Datum, dann zählt die App die Tage.</small></button>'}
/* Gewohnheiten: deine Routinen und die kleinen Dinge von heute. Leer heisst: war an dem Tag nicht dran */
let habAll=false;
function habGrid(){
 const ks=[0,1,2,3,4,5,6].map(i=>add(MON,i)),H=habitsOn(TODAY).map(h=>({id:h.id,t:h.t,s:h.target?(rec(TODAY).cnt&&rec(TODAY).cnt[h.id]||0)+' von '+h.target+' '+(h.unit||''):'',on:isDone(h,TODAY),day:k=>rec(k).done[h.id]?'v':habitOn(h,k)?'o':''}))
  .concat(coach.small().map(o=>{const at=k=>o.id.replace(TODAY,k);return {id:o.id,t:o.t,s:'',on:isDone(o,TODAY),day:k=>(rec(k).done||{})[at(k)]?'v':(rec(k).plan||[]).some(x=>x.id===at(k))?'o':''}}));
 if(!H.length)return '';
 const row=h=>'<div class="hb"><button class="hn" data-act="edit" data-id="'+esc(h.id)+'">'+esc(h.t)+(h.s?'<small>'+esc(h.s)+'</small>':'')+'</button>'+ks.map(k=>k===TODAY?tick(h.id,h.t,h.on,'hc',ic('ok')):'<i class="'+(k<TODAY?h.day(k)||'n':'')+'"></i>').join('')+'</div>',more=H.length-4;
 return '<section class="hab sec2" style="--gc:1fr'+' 18px'.repeat(WD)+' 44px'+' 18px'.repeat(6-WD)+'"><div class="hh"><h2>Gewohnheiten</h2><span>'+H.filter(h=>h.on).length+' von '+H.length+'</span></div><div class="hb hd" aria-hidden="true"><span></span>'+ks.map(k=>'<b class="'+(k===TODAY?'t':'')+'">'+DN[wdOf(k)]+'</b>').join('')+'</div>'+(more>1&&!habAll?H.slice(0,4):H).map(row).join('')+(more>1?'<button class="linkbtn" data-act="habMore">'+(habAll?'Weniger zeigen':'Noch '+more+' zeigen')+'</button>':'')+'</section>'}
function learnCard(){
 const ks=[0,1,2,3,4,5,6].map(i=>add(MON,i)),v=ks.map(k=>k<=TODAY?coach.learnMin(k):0),pn=Math.max(coach.learnPlan(),v[WD]),mx=Math.max(60,pn,...v),sum=v.reduce((a,b)=>a+b,0);
 return '<section class="box2 lz"><div class="hh"><h2>Lernzeit diese Woche</h2><b>'+coach.dur(sum)+'</b></div><div class="lb">'+ks.map((k,i)=>{const t=k===TODAY,h=t?pn:v[i];return '<div class="'+(t?'t':'')+'"><span>'+(t?(pn?v[i]+'/'+pn:''):v[i]||'')+'</span><i style="height:'+(h?Math.max(6,h/mx*100):0)+'%">'+(t&&pn?'<u style="height:'+v[i]/pn*100+'%"></u>':'')+'</i><b>'+DN[wdOf(k)]+'</b></div>'}).join('')+'</div><small>Minuten pro Tag. Heute: gelernt von geplant.</small></section>'}
function vHeute(){
 const G=coach.agenda(),c=G.cur,T=G.L.filter(l=>l.task),n=T.filter(l=>l.done).length,lt=late(),h=hour(),st=streak(),off=rec(TODAY).off,stp=(rec(TODAY).stp||{})[c&&c.id]||{},left=T.length-n;
 const hi=(h<11?'Guten Morgen':h<18?'Hallo':'Guten Abend')+(A().name?', '+A().name:''),fire=l=>st?'<span class="fl">'+ic('fire')+pl(st,'Tag','Tage')+l+'</span>':'';
 const tr='<section class="tr"><div class="t1"><span>'+ic('pfeife')+'</span><div><b>Dein Trainer</b><p>'+esc(G.say)+'</p></div></div><div class="t2"><h2>'+(c?esc(c.t):off?'Heute ist Pause.':T.length?'Alles geschafft.'+(h>=17?' Feierabend.':''):'Heute ist frei.')+'</h2><div><span>'+(c?esc(c.s||'Aufgabe'):T.length?n+' von '+T.length+' erledigt':'')+'</span><span>'+(c&&c.a!=null?hm2(c.a)+(c.b?' bis '+hm2(c.b):''):'')+'</span></div></div></section>';
 const act=c?'<div class="stps">'+G.steps.slice(0,4).map((s,i)=>'<button data-act="stp" data-id="'+esc(c.id)+'" data-i="'+i+'" class="'+(stp[i]?'on':'')+'" aria-pressed="'+!!stp[i]+'"><i>'+ic('ok')+'</i><span>'+esc(s)+'</span></button>').join('')+'</div><div class="two"><button class="go2" data-act="'+(c.x.k==='plan'?'plGo':'focus')+'" data-id="'+esc(c.id)+'">Starten'+(c.min?'<span>'+c.min+' Min.</span>':'')+'</button>'+tick(c.id,c.t,false,'ok2',ic('ok')+'Abhaken')+'</div>'+(c.x.k==='plan'?'<div class="two lk"><button data-act="plSheet" data-id="'+esc(c.id)+'">Was, wie, warum?</button><button data-act="skip" data-id="'+esc(c.id)+'">Heute weglassen</button></div>':''):'';
 const hint=(t,b,a)=>'<div class="hint"><span>'+t+'</span><button data-act="'+a+'">'+b+'</button></div>';
 const hints=(repCard()?hint('Dein Wochenbericht ist da.','Anschauen','review'):'')+(connect.pill()?hint((WD===6?'Nächste':'Diese')+' Woche planen, dauert 2 Minuten.','Woche bauen','sun'):'')+(lt.length?hint(pl(lt.length,'Aufgabe','Aufgaben')+' von früher offen.','Ansehen','late'):'');
 const row=l=>'<li class="'+(l.cur?'cur':'')+(l.done||l.past?' past':'')+'"><time>'+(l.z||(l.a!=null?hm2(l.a):'offen'))+'</time>'+(l.tap?'<button class="tx" data-act="'+l.tap+'" data-id="'+esc(l.id)+'">':'<div class="tx">')+'<b>'+esc(l.t)+'</b>'+(l.s?'<small class="c-'+(l.tr||'ev')+'">'+esc(l.s)+'</small>':'')+(l.tap?'</button>':'</div>')+(l.task?tick(l.id,l.t,l.done,'pb',l.done?ic('ok')+'Erledigt':'Abhaken'):'')+'</li>';
 return '<div class="hl"><div class="ha"><header class="gt2"><div><h1>'+esc(hi)+'</h1><span>'+fmtD(TODAY,{weekday:'long',day:'numeric',month:'long'})+'</span></div><div class="phone"><button class="icb" data-act="go" data-v="mehr" aria-label="Einstellungen">'+ic('set')+'</button>'+fire('')+'</div></header>'+tr+act+learnCard()+'</div>'
  +'<div class="hr2"><div class="hh top pcf">'+(fire(' in Folge')||'<span></span>')+'<button class="ob" data-act="add">'+ic('plus')+'Termin eintragen</button></div>'+(hints?'<div class="hints">'+hints+'</div>':'')
  +'<section class="pl2"><div class="hh"><h2>Dein Plan heute</h2><span>'+(T.length?n+' von '+T.length+' erledigt':'')+'</span></div>'+(G.L.length?'<ol>'+G.L.map(row).join('')+'</ol>':'<p class="empty">'+(off?'Ausfalltag. Deine Serie bleibt.':'Noch nichts eingetragen.')+'</p>')+'<button class="linkbtn" data-act="sh" data-v="day:'+TODAY+'">Ganzer Ablauf mit Essen und Schlafen</button></section>'
  +'<div class="kc"><div class="ts">'+tiles()+'</div>'+(T.length?'<div class="dn2"><b>Heute geschafft</b><div><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="41"/>'+(n?'<circle class="f" cx="50" cy="50" r="41" pathLength="100" stroke-dasharray="'+n/T.length*100+' 100"/>':'')+'</svg><span>'+n+' von '+T.length+'</span></div></div>':'')+'</div>'+habGrid()+'</div></div>'}

/* ---------- Bausteine der anderen Seiten ---------- */
const head2=(t,s,r)=>'<header class="ph"><div><h1>'+esc(t)+'</h1><p>'+esc(s)+'</p></div>'+(view==='mehr'?'':'<button class="icb phone" data-act="go" data-v="mehr" aria-label="Einstellungen">'+ic('set')+'</button>')+(r?'<div class="hb2">'+r+'</div>':'')+'</header>';
const say=t=>t?'<div class="say">'+ic('pfeife')+'<p>'+esc(t)+'</p></div>':'';
const bar2=(p,c)=>'<div class="pr'+(c?' '+c:'')+'"><i style="width:'+clamp(p,0,100)+'%"></i></div>';
/* Weg als Liste: [Zustand, Text, rechts, Lektion, Fach] */
const wayL=l=>'<ol class="weg">'+l.map(x=>{const a='<i>'+(x[0]==='ok'?ic('ok'):'')+'</i><span>'+(x[4]?'<em>'+esc(x[4])+'</em>':'')+esc(x[1])+'</span><small>'+esc(x[2])+'</small>';return '<li class="'+x[0]+'">'+(x[3]?'<button data-act="lekGo" data-id="'+esc(x[3])+'">'+a+'</button>':'<div>'+a+'</div>')+'</li>'}).join('')+'</ol>';

/* ---------- Lernen: ein Fach nach dem anderen ---------- */
let lT='eng',lAll=false;
function vLernen(){
 const S=coach.subject(lT),d=S.way.filter(x=>x[0]==='ok'),o=S.way.filter(x=>x[0]!=='ok'),sh=lAll?S.way:d.slice(-3).concat(o.slice(0,5)),more=S.way.length-sh.length,rest=Math.max(0,o.length-5);
 const weak=S.miss.length?S.miss.map(m=>'<div class="we"><span>'+esc(m[0])+'</span><small>'+m[1]+' Mal vergessen</small></div>').join('')
  :S.bad.length?S.bad.map(b=>'<div class="we"><span>'+esc(b.t)+'</span>'+bar2(b.p,'w')+'<button data-act="lekGo" data-id="'+esc(b.id)+'" aria-label="'+esc(b.t)+' üben">Üben</button></div>').join(''):'<p class="mu">Nach den nächsten Aufgaben siehst du hier, was noch wackelt.</p>';
 return head2('Lernen','Wähl ein Fach. Alles ist vorbereitet.')+'<div class="tabs" role="group" aria-label="Fach">'+['eng','bm','auto'].map(t=>'<button data-act="lt1" data-t="'+t+'" class="'+(t===lT?'on':'')+'" aria-pressed="'+(t===lT)+'">'+coach.names1(t)+'</button>').join('')+'</div>'
  +'<div class="c2 l"><div class="ls"><section class="tr"><div class="t1"><span>'+ic('pfeife')+'</span><div><b>Dein Trainer</b><p>'+esc(S.say)+'</p></div></div><div class="t2"><h2>'+esc(S.h)+'</h2><div><span>'+esc(S.a)+'</span><span>'+esc(S.b)+'</span></div></div></section>'
  +'<div class="two"><button class="go2" data-act="'+S.act+'" data-id="'+esc(S.id)+'" data-t="'+lT+'">'+S.btn+'</button></div><div class="two lk">'+(lT==='eng'&&!S.off?'<button data-act="plVerb">Nur Verben üben</button>':'')+(S.off?'':'<button data-act="pause" data-t="'+lT+'">Fach pausieren</button>')+'</div>'
  +(lT==='eng'?essay.box():'')+'<section class="box2 wk2"><h2>'+(S.miss.length?'Das vergisst du oft':'Das sitzt noch nicht')+'</h2>'+weak+'</section></div>'
  +'<section class="box2 lw">'+(S.all?'<div class="hh"><h2>Dein Lernweg</h2><span>'+S.done+' von '+S.all+' Lektionen</span></div>'+wayL(sh)+(lAll?'':'<p class="mu">'+(rest?'Danach noch '+pl(rest,'Lektion','Lektionen')+'. ':'')+esc(S.end)+'</p>')+(more>0||lAll?'<button class="linkbtn" data-act="lAll">'+(lAll?'Weniger zeigen':'Alle Lektionen zeigen')+'</button>':'')
   :'<h2>Das kommt als Nächstes</h2>'+(S.next.length?wayL(S.next):'<p class="mu">Gerade ist nichts geplant.</p>')+'<p class="mu">'+esc(S.status)+'</p>')+'</section></div>'}

/* ---------- Einstellungen: rechts steht immer, was gerade gilt ---------- */
let ntNow=null;
const STY=[['hell','Hell'],['glut','Glut'],['aurora','Aurora'],['berge','Berge'],['violett','Violett']],style=()=>document.documentElement.dataset.style;
function vMehr(){
 const r=(i,t,s,a,v,c,x)=>'<button class="se'+(x||'')+'" data-act="'+a[0]+'"'+(a[1]?' data-v="'+a[1]+'"':'')+'><span>'+ic(i)+'</span><div><b>'+t+'</b><small>'+s+'</small></div>'+(v?'<em class="'+(c||'')+'">'+esc(v)+'</em>':'')+ic('right')+'</button>';
 const c=connect.state(),on=b=>b?['Verbunden','g']:['Einrichten','o'],n=coach.night(add(TODAY,1)),hn=coach.holNext(),hb=habits().length,hd=k=>fmtD(k,{day:'numeric',month:'long'}),box=(t,l)=>'<section class="box2"><h2>'+t+'</h2>'+l+'</section>';
 mySub().then(s=>{const v=!!s&&Notification.permission==='granted'&&N().on!==false;if(v!==ntNow){ntNow=v;if(view==='mehr')render(true)}}).catch(()=>{});
 return head2('Einstellungen','Einmal einrichten, dann läuft es von selbst.')+'<div class="c2 e"><div class="gg">'
  +box('Dein Alltag',r('bars','Fortschritt','Lernzeit, Serie und Kalender',['go','all'],'','',' phone')+r('clock','Termine','Alle ansehen oder als Liste einfügen',['sh','term'],c.n?c.n+' eingetragen':'')+r('brain','Schule und Ferien','Schulzeiten und freie Tage',['sched'],hn?'Ferien '+(hn[0]?'bis ':'ab ')+hd(hn[1]):'')+r('moon','Schlaf','Bettzeit, Aufstehen, Energie',['sh','schlaf'],hm2(coach.night(TODAY).end)+' bis '+hm2(n.wake))+r('star','Routinen','Was du jeden Tag willst',['go','routinen'],hb?hb+' aktiv':'')+r('cal','Woche planen','Festes kurz durchgehen, 2 Minuten',['sun']))
  +box('App',r('bell','Mitteilungen','Sätze, Erinnerungen, Antreiber',['notify'],ntNow?'An':'Aus',ntNow?'g':'')+r('sun','Aussehen',STY.map(x=>x[1]).join(', '),['sh','stil'],(STY.find(x=>x[0]===style())||STY[0])[1])+r('me','Konto',user?'Handy und PC haben den gleichen Stand':'Damit Handy und PC gleich sind',['me'],user?'Verbunden':'Anmelden',user?'g':'o'))
  +'</div><div class="gg">'+box('Verbindungen',r('cal','iPhone-Kalender','Termine kommen von selbst',['conCal'],...on(c.cal))+r('book','Stundenplan','Lektionen und Prüfungen',['conSchool'],...on(c.school))+r('gym','Polar','Training und Schlaf',['conPolar'],...on(c.polar))+r('moon','Ladekabel','Meldet, wann du schläfst',['conPlug'],...on(c.plug)))
  +box('Selten gebraucht',r('ok','Code einfügen','Einstellungen aus dem Chat',['imp'])+r('flag','Lebensrad','Wie zufrieden bist du?',['sh','rad'])+r('pen','Fragen über dich','Damit die App dich kennt',['iv'],IV.CH.filter(x=>P.done[x.id]).length+' von '+IV.CH.length)+r('leaf','Ausfalltag','Krank oder frei, deine Serie bleibt',['off'],rec(TODAY).off?'Heute an':'','g')+(connect.hiddenN()?r('cal','Ausgeblendete Termine','Antippen, dann zählen sie wieder',['unhide'],String(connect.hiddenN())):''))+'</div></div>'}
/* Fenster, die sich nach jeder Änderung selbst neu zeichnen */
let shv=null;
function schlafS(){const r=rec(TODAY),en=energy(TODAY),ks=last7(),sl=ks.map(k=>rec(k).sl||null);
 return card('Schlaf',r.slp?'von Polar':'','<div class="row" style="flex-wrap:nowrap;margin-bottom:12px"><span class="num big sp">'+(r.sl!=null?String(r.sl).replace('.',','):'–')+'<small> Std.</small></span><span class="step"><button data-act="sleep" data-d="-0.5" aria-label="Weniger Schlaf">'+ic('minus')+'</button><button class="p" data-act="sleep" data-d="0.5" aria-label="Mehr Schlaf">'+ic('plus')+'</button></span></div>'+sbar(sl,10,ks,' Std.')+'<button class="btn wide" style="margin-top:12px" data-act="slpSheet">Bettzeit, Aufstehen und Schulweg</button>')
 +card('Energie','<b class="num" style="font-size:26px" id="enN">'+(en==null?'–':en+'%')+'</b>','<p class="mute" id="enT">'+(r.enp?'Von Polar: ':'')+(en==null?'Wie viel steckt heute in dir?':enText(en))+'</p><input type="range" id="en" min="0" max="100" step="5" value="'+(en==null?50:en)+'" aria-label="Energie heute">')}
const SH={term:()=>[ 'Termine',connect.terms()],stil:()=>['Aussehen','<div class="sw">'+STY.map(([k,l])=>'<button data-act="style" data-v="'+k+'" class="'+(k===style()?'on':'')+'" aria-pressed="'+(k===style())+'"><i class="'+k+'"></i>'+l+'</button>').join('')+'</div>'],schlaf:()=>['Schlaf und Energie',schlafS()],rad:()=>['Lebensrad',wheel()],
 day:k=>[fmtD(k,{weekday:'long',day:'numeric',month:'long'}),coach.lineHtml(k)],tr:t=>[coach.names1(t),coach.track1(t)],goal:i=>P.goals[i]?[esc(P.goals[i].title),goalCard(P.goals[i])+(x=>x&&x.tr?coach.track1(x.tr):'')(coach.targets().find(x=>x.i===+i))]:['Ziel','']};
const shHtml=()=>{const i=shv.indexOf(':'),[t,h]=SH[i<0?shv:shv.slice(0,i)](shv.slice(i+1));return bh(t)+'<div class="grid shg">'+h+'</div>'};
const stepper=x=>'<span class="step"><button data-act="cnt" data-id="'+esc(x.id)+'" data-d="-1" aria-label="Eins weniger">'+ic('minus')+'</button><button class="p" data-act="cnt" data-id="'+esc(x.id)+'" data-d="1" aria-label="Eins mehr">'+ic('plus')+'</button></span>';
function habRow(x){const r=rec(TODAY),c=r.cnt&&r.cnt[x.id]||0,d=isDone(x,TODAY);
 return '<div class="it"><span class="ico">'+ic(x.icon||icFor(x.t))+'</span><button class="tx" data-act="edit" data-id="'+esc(x.id)+'">'+esc(x.t)+(x.target?'<small>'+c+' von '+x.target+' '+esc(x.unit||'')+'</small>':x.time?'<small>'+x.time+' Uhr</small>':'')+'<span class="dots" aria-hidden="true">'+last7().map(k=>'<i class="'+(rec(k).done&&rec(k).done[x.id]?'on':'')+'"></i>').join('')+'</span></button>'+(x.target&&!d?stepper(x):chk(x,TODAY,1))+'</div>'}

/* ---------- Woche ---------- */
let wOff=0,wSel=TODAY;
const wMon=()=>add(MON,wOff*7);
const min=t=>+t.slice(0,2)*60+ +t.slice(3);
/* Eine Spalte pro Tag (auf dem Handy ein Kasten), darin ein farbiger Block pro Aufgabe oder Termin */
function vWoche(){
 const m=wMon(),ks=[0,1,2,3,4,5,6].map(i=>add(m,i)),pr=coach.projT(),pd=(L.x.proj||{}).due,seen={};if(!ks.includes(wSel))wSel=ks.includes(TODAY)?TODAY:m;
 const blk=(x,k,mr)=>{const pn=x.k==='plan',ev=x.k==='event',w=coach.nameOf(x),dn=!ev&&isDone(x,k),t=pn?x.tr:ev?'ev':'todo';seen[t]=1;
  return '<button class="bl ev k-'+t+(dn?' dn':'')+(mr?' mr':'')+'" draggable="'+(!pn&&!!L.x.items[x.id]&&x.k!=='fix'&&L.x.items[x.id].k!=='fix')+'" data-act="edit" data-id="'+esc(x.id)+'"><small>'+(x.time||'')+'</small><b>'+esc(w[0])+'</b><small>'+(dn?'erledigt':pn?(x.tr==='fit'?x.min+' Min.':esc(coach.names1(x.tr))):x.to?'bis '+x.to:ev&&x.all?'ganzer Tag':'')+'</small></button>'};
 const col=(k,i)=>{const L1=eventsOn(k).concat(todosOn(k),planOn(k).filter(x=>x.tr!=='all')).sort((a,b)=>(a.time||'')<(b.time||'')?-1:(a.time||'')>(b.time||'')?1:0),s=coach.slots(k),ab=pd===k&&pr,ex=goals().filter(g=>g.date===k&&!(ab&&(g.short||g.title).toLowerCase().includes(pr.t.toLowerCase())));
  const sb=s?'<button class="bl k-sch" data-act="sched"><small>'+hm2(s[0][0])+'</small><b>Schule</b><small>bis '+hm2(s[s.length-1][1])+'</small></button>':'',at=s?L1.filter(x=>x.time&&min(x.time)<s[0][0]||!x.time).length:0,hid=L1.length>6?L1.filter(x=>x.k==='plan').slice(4-L1.length):[],B=L1.map(x=>blk(x,k,hid.includes(x)));if(s){B.splice(at,0,sb);seen.sch=1}
  return '<section class="dy'+(k===TODAY?' td':k<TODAY?' past':'')+(ab||ex.length?' k':'')+'" data-drop="'+k+'"><header><button data-act="sh" data-v="day:'+k+'" aria-label="'+DL[i]+', '+fmtD(k,{day:'numeric',month:'long'})+', ganzer Ablauf"><span>'+DN[i]+'</span><b>'+mid(k).getDate()+'</b></button></header>'+(ab?'<em>Abgabe</em>':'')+ex.map(g=>'<em>'+esc(g.short||g.title)+'</em>').join('')+(B.join('')||'<p class="fr">'+(k<TODAY?'Keine Einträge':diff(TODAY,k)>28?'Noch offen':'Frei')+'</p>')+(hid.length?'<button class="mb phone" data-act="sh" data-v="day:'+k+'">Noch '+hid.length+' zeigen</button>':'')+'</section>'};
 const wk='<div class="wk">'+ks.map(col).join('')+'</div>',LG=['proj','eng','bm','auto','geld','fit','sch','ev','todo'].filter(t=>seen[t]),nm={sch:'Schule',ev:'Termin',todo:'Aufgabe'};
 const wg=items().filter(x=>x.k==='wg'&&x.date===m),no=items().filter(x=>x.k==='todo'&&!x.date&&!x.done),t=['Letzte Woche','Diese Woche','Nächste Woche'][wOff+1]||(wOff<0?'Vor '+-wOff+' Wochen':'In '+wOff+' Wochen'),f=k=>fmtD(k,{day:'numeric',month:'long'});
 return head2(t,f(m)+' bis '+f(ks[6]),'<button class="icb" data-act="wk" data-d="-1" aria-label="Woche zurück">'+ic('left')+'</button><button class="icb" data-act="wk" data-d="1" aria-label="Woche vor">'+ic('right')+'</button><button class="ob" data-act="add">'+ic('plus')+'Termin eintragen</button>')+say(coach.weekSay(ks))+wk
  +'<div class="leg2">'+LG.map(t=>'<span><i class="k-'+t+'"></i>'+esc(nm[t]||coach.names1(t))+'</span>').join('')+'</div>'
  +(wg.length||no.length?'<div class="c2 e ex">'+(wg.length?'<section class="box2"><div class="hh"><h2>Ziele der Woche</h2><span>'+wg.filter(x=>x.done).length+' von '+wg.length+'</span></div>'+wg.map(x=>'<div class="it'+(x.done?' done':'')+'">'+chk(x,m)+'<button class="tx" data-act="edit" data-id="'+x.id+'">'+esc(x.t)+'</button></div>').join('')+'</section>':'')+(no.length?'<section class="box2"><h2>Aufgaben ohne Datum</h2>'+no.map(x=>row(x,TODAY)).join('')+'</section>':'')+'</div>':'')}

/* ---------- Routinen ---------- */
function suggestions(){const a=A(),have=new Set(items().filter(x=>x.k==='habit').map(x=>x.t.toLowerCase())),out=[];
 const s=(t,o)=>{if(t&&!have.has(t.toLowerCase())&&!out.some(x=>x.t.toLowerCase()===t.toLowerCase()))out.push(Object.assign({t,area:guess(t)},o))};
 goals().forEach(g=>{if(g.step)s(String(g.step).trim(),{area:areaKey(g.area)})});
 if(a.sport)s(a.sport,{area:'koerper',days:a.sportDays});
 (a.habits||[]).forEach(n=>{if(!/wasser/i.test(n))s(n+((a.habitAmt||{})[n]?': '+a.habitAmt[n]:''))});
 [['45 Minuten lernen ohne Handy',{area:'schule'}],['Training',{area:'koerper',days:[0,2,4]}],['Lesen',{area:'kopf',target:10,unit:'Seiten'}],['Wasser trinken',{area:'koerper',target:8,unit:'Gläser'}],['Handy ab 22 Uhr weg',{area:'kopf',time:'22:00'}],['Morgen planen',{area:'schule',time:'20:30'}],['An meinem Projekt arbeiten',{area:'geld'}]].forEach(([t,o])=>s(t,o));
 return out.slice(0,12)}
let sugg=[];
function vRoutinen(){
 const H=habits(),m=wMon(),ks=[0,1,2,3,4,5,6].map(i=>add(m,i)),Q=items().filter(x=>x.k==='quit');sugg=suggestions();
 let pos=0,ok=0;H.forEach(h=>ks.forEach(k=>{if(k<=TODAY&&habitOn(h,k)){pos++;if(isDone(h,k))ok++}}));
 const mx=H.length?'<div class="mx">'+H.map(h=>'<div class="mxr"><button class="mxn" data-act="edit" data-id="'+esc(h.id)+'"><i class="ico">'+ic(h.icon||icFor(h.t))+'</i><span>'+esc(h.t)+'<small>'+pl(hStreak(h),'Tag','Tage')+' in Folge'+(h.time?' · '+h.time+' Uhr':'')+'</small></span></button><div class="mxd">'+ks.map((k,i)=>habitOn(h,k)&&k<=TODAY?'<button class="'+(isDone(h,k)?'on':'')+'" data-act="done" data-id="'+esc(h.id)+'" data-k="'+k+'" aria-pressed="'+isDone(h,k)+'" aria-label="'+esc(h.t)+', '+DL[i]+'">'+DN[i]+'</button>':'<span>'+DN[i]+'</span>').join('')+'</div></div>').join('')+'</div>':'<p class="empty">Hier stehen nur Routinen, die du selbst auswählst. Starte mit zwei oder drei.</p>';
 return headline('Woche ab '+fmtD(m,{day:'numeric',month:'long'}),H.length?ok+' von '+pos+' Mal durchgezogen.':'Wenige Routinen.',H.length?'':'Dafür jeden Tag.')+'<div class="grid">'
  +card('Meine Routinen','<button class="btn" data-act="newHabit">'+ic('plus')+' Eigene</button>',mx)
  +'<div class="grid g2">'+card('Vorschläge','antippen zum Übernehmen','<div class="chips">'+sugg.map((s,i)=>'<button data-act="sugg" data-i="'+i+'">'+esc(s.t)+(s.target?' · '+s.target+' '+s.unit:'')+'</button>').join('')+'</div>')
  +card('Tage ohne','',Q.map(x=>'<div class="it"><span class="num big" style="min-width:58px">'+Math.max(0,diff(x.date,TODAY))+'</span><button class="tx" data-act="edit" data-id="'+x.id+'">'+esc(x.t)+'<small>'+(diff(x.date,TODAY)===1?'Tag':'Tage')+' ohne</small></button><button class="btn" data-act="reset" data-id="'+x.id+'">Rückfall</button></div>').join('')+'<form data-form="quit" class="row" style="margin-top:10px;flex-wrap:nowrap"><input class="in" name="t" placeholder="z.B. '+esc(A().quit||'Handy im Bett')+'" aria-label="Was willst du weglassen?" autocomplete="off"><button class="btn pri" aria-label="Hinzufügen">'+ic('plus')+'</button></form>')+'</div></div>'}

/* ---------- Ziele ---------- */
const rates=()=>{if(L.x.rates)return L.x.rates;const a=A(),v=i=>a['rate'+i],av=l=>{const x=l.map(v).filter(n=>n);return x.length?Math.round(x.reduce((s,n)=>s+n,0)/x.length):0};return {schule:av([0]),koerper:av([1,2,3]),leute:av([4,5]),geld:av([6]),frei:av([7]),kopf:av([8,9])}};
function goalCard(g){const i=P.goals.indexOf(g),c=P.chief&&P.chief.t===g.title,left=g.date?diff(TODAY,g.date):null,s0=g.start&&g.start<g.date?g.start:null,tp=s0?clamp(diff(s0,TODAY)/Math.max(1,diff(s0,g.date))*100,0,100):null;
  const ms=[1,2,3].map(n=>g.miles&&g.miles['m'+n]?{t:g.miles['m'+n],d:g.miles['d'+n]}:null).filter(x=>x&&(!x.d||x.d>=TODAY))[0];
  return card(AREAS[areaKey(g.area)].n+(c?' · Hauptziel':''),'<button class="btn" data-act="goal" data-i="'+i+'">Ändern</button>','<div class="num big">'+(left==null?'–':left<0?'vorbei':left)+(left!=null&&left>=0?'<small> '+(left===1?'Tag':'Tage')+'</small>':'')+'</div><h2>'+esc(g.title)+'</h2>'+(g.measure?'<p class="mute small">Geschafft, wenn: '+esc(g.measure)+'</p>':'')
   +'<div class="gl"><i style="width:'+(g.now||0)+'%"></i>'+(tp!=null?'<u style="left:'+tp+'%" title="Heute"></u>':'')+'<span>'+(g.now||0)+'% geschafft</span><span>'+(g.date?fmtD(g.date,{day:'numeric',month:'short',year:'numeric'}):'')+'</span></div>'+(tp!=null?'<p class="small mute">Der Strich zeigt, wie viel Zeit schon um ist'+(tp>(g.now||0)+10?'. Du liegst '+Math.round(tp-(g.now||0))+' Prozentpunkte dahinter.':'.')+'</p>':'')
   +(ms?'<p class="small" style="margin-top:8px"><b>Als Nächstes:</b> '+esc(ms.t)+(ms.d?' ('+fmtD(ms.d)+')':'')+'</p>':'')+'<div class="row" style="margin-top:14px"><button class="btn" data-act="prog" data-i="'+i+'" data-d="-5" aria-label="5 Prozent zurück">'+ic('minus')+'5%</button><button class="btn" data-act="prog" data-i="'+i+'" data-d="5" aria-label="5 Prozent weiter">'+ic('plus')+'5%</button><button class="btn pri sp" data-act="goalTask" data-i="'+i+'">Nächster Schritt</button></div>','goal')}
function wheel(){const R=rates(),low=AK.filter(k=>R[k]).sort((a,b)=>R[a]-R[b])[0];
 return card('','antippen: 1 bis 10','<div class="grid g2" style="align-items:center">'+radar(R)+'<div>'+AK.map(k=>'<div class="rate"><span>'+AREAS[k].n+'</span><div>'+[1,2,3,4,5,6,7,8,9,10].map(n=>'<button class="'+(n<=R[k]?'on':'')+'" data-act="rate" data-k="'+k+'" data-n="'+n+'" aria-label="'+AREAS[k].n+' '+n+'"></button>').join('')+'</div><b>'+(R[k]||'–')+'</b></div>').join('')+(low?'<p class="small mute" style="margin-top:8px">Am tiefsten ist gerade '+AREAS[low].n+'. Fang dort an.</p>':'')+'</div></div>');}
/* Zuoberst gross, was zuerst fällig ist, darunter eine Zeile pro Ziel mit dem nächsten Schritt */
function vZiele(){
 const T=coach.targets(),S=items().filter(x=>x.k==='save'),top=T[0]&&T[0].d!=null&&T[0].d>=0&&!T[0].off?T[0]:null,W=top?coach.way1(top):[],dd=d=>d===0?'Heute':pl(d,'Tag','Tage');
 const btn=(x,c,l)=>x.off?'<button class="'+c+'" data-act="pause" data-t="'+x.tr+'">Weitermachen</button>':x.tr?'<button class="'+c+'" data-act="plAny" data-t="'+x.tr+'" aria-label="'+esc(x.t)+' starten">'+l+'</button>':'<button class="'+c+'" data-act="goalTask" data-i="'+x.i+'">Schritt eintragen</button>';
 const big=top?'<section class="big1"><div class="l"><button data-act="sh" data-v="'+top.v+'"><span>'+esc(top.t)+'</span><b>'+dd(top.d)+'</b></button><p>'+esc(coach.urgent(top))+'</p>'+bar2(top.p,'d')+btn(top,'wb','Nächsten Schritt starten')+'</div><div class="r"><h3>Das kommt als Nächstes</h3>'+(W.length?wayL(W):'<p class="mu">Noch kein Schritt eingetragen.</p>')+'</div></section>'
  :goals().length?'':'<section class="big1 one"><div class="l"><span>Dein erstes Ziel</span><b>Was willst du erreichen?</b><p>Eine Prüfung, ein Projekt, ein Betrag. Mit einem Datum zählt die App die Tage und plant die Schritte.</p><button class="wb" data-act="goal" data-i="-1">Ziel eintragen</button></div></section>';
 const line=x=>'<section class="gz'+(x.off?' off':'')+'"><div class="gd">'+(x.d==null?'<i>'+ic(x.tr?coach.TR[x.tr].i:'goal')+'</i>':x.d<0?'<span>vorbei</span>':'<b>'+x.d+'</b><span>'+(x.d===1?'Tag':'Tage')+'</span>')+'</div><button class="gi" data-act="sh" data-v="'+x.v+'"><b>'+esc(x.t)+'</b>'+bar2(x.p)+'<small>'+esc(x.s)+'</small></button><div class="gn"><small>'+(x.off?'Ruht gerade':'Nächster Schritt'+(x.nx.when?', '+esc(x.nx.when):''))+'</small><b>'+esc(x.off?'':x.nx.t||'Noch offen')+'</b></div>'+btn(x,'pb','Starten')+'</section>';
 const jar=S.map(x=>{const p=Math.round((x.have||0)/x.target*100);return '<section class="gz jar"><div class="gd"><i>'+ic('coin')+'</i></div><button class="gi" data-act="edit" data-id="'+x.id+'"><b>'+esc(x.t)+'</b>'+bar2(p)+'<small>'+(x.have||0)+' von '+x.target+' Franken gespart</small></button><div class="gn mn">'+[-10,10,50].map(n=>'<button class="pb" data-act="save" data-id="'+x.id+'" data-d="'+n+'" aria-label="'+(n>0?n+' Franken dazu':-n+' Franken weg')+'">'+(n>0?'+':'−')+Math.abs(n)+'</button>').join('')+'</div></section>'}).join('');
 return head2('Deine Ziele',top?'Zuoberst steht, was zuerst fällig ist.':'Daran arbeitest du.','<button class="ob" data-act="goal" data-i="-1">'+ic('plus')+'Neues Ziel</button>')+big+T.filter(x=>x!==top).map(line).join('')+jar+'<button class="linkbtn" data-act="newSave">Sparziel eintragen</button>'}
function radar(R){const c=130,r=88,pt=(i,v)=>{const a=-Math.PI/2+i*Math.PI/3;return [c+Math.cos(a)*r*v/10,c+Math.sin(a)*r*v/10]},poly=v=>AK.map((_,i)=>pt(i,v).map(n=>n.toFixed(1)).join(',')).join(' ');
 return '<svg viewBox="-20 0 300 260" width="100%" style="max-width:330px;margin:0 auto;display:block" role="img" aria-label="Lebensrad">'+[2.5,5,7.5,10].map(v=>'<polygon points="'+poly(v)+'" fill="none" stroke="var(--line)"/>').join('')+AK.map((_,i)=>{const p=pt(i,10);return '<line x1="'+c+'" y1="'+c+'" x2="'+p[0]+'" y2="'+p[1]+'" stroke="var(--line)"/>'}).join('')+'<polygon points="'+AK.map((k,i)=>pt(i,R[k]||0).join(',')).join(' ')+'" fill="var(--a)" fill-opacity=".5" stroke="var(--a2)" stroke-width="2.5" stroke-linejoin="round"/>'+AK.map((k,i)=>{const p=pt(i,12.3);return '<text x="'+p[0]+'" y="'+(p[1]+4)+'" text-anchor="middle" fill="var(--ink)" font-size="13.5" font-weight="600">'+AREAS[k].n+'</text>'}).join('')+'</svg>'}

/* ---------- Journal ---------- */
function vJournal(){const j=rec(TODAY).j||{},old=Object.keys(DB.days).filter(k=>k<TODAY&&DB.days[k].j&&(DB.days[k].j.line||DB.days[k].j.good||DB.days[k].j.hard)).sort().reverse();
 const f=(k,l,p,r)=>'<label class="fld">'+l+'<textarea data-j="'+k+'" rows="'+(r||2)+'" placeholder="'+p+'">'+esc(j[k]||'')+'</textarea></label>';
 return headline(fmtD(TODAY,{weekday:'long',day:'numeric',month:'long'}),'Wie war dein Tag?','Zwei Minuten reichen.')+'<div class="grid g2">'+card('Heute','speichert automatisch',f('line','Ein Satz, der bleiben soll','Heute habe ich …')+f('good','Was lief gut?','Auch Kleinigkeiten zählen')+f('hard','Was hat dich gebremst?','Ehrlich, das siehst nur du')+f('next','Was ist morgen das Wichtigste?','Kommt automatisch mit Stern in deinen Tag',1))
  +'<div class="grid">'+card('Erfolgsglas',pl(L.jar.length,'Erfolg','Erfolge'),'<p class="mute small" style="margin-bottom:6px">Daran erinnern dich die Mitteilungen, wenn es hart wird.</p>'+L.jar.slice(-6).reverse().map(x=>'<div class="it"><span class="tx">'+esc(x.t)+'</span><button class="x" style="margin:0 -12px 0 0" data-act="jarDel" data-at="'+x.at+'" aria-label="Entfernen">'+ic('x')+'</button></div>').join('')+'<form data-form="jar" class="row" style="margin-top:10px;flex-wrap:nowrap"><input class="in" name="t" placeholder="Was hast du geschafft?" aria-label="Erfolg" autocomplete="off"><button class="btn pri" aria-label="Hinzufügen">'+ic('plus')+'</button></form>')
  +card('Frühere Tage','',old.slice(0,30).map(k=>{const o=DB.days[k].j;return '<div class="jl"><small>'+fmtD(k)+'</small>'+[o.line,o.good&&'Gut: '+o.good,o.hard&&'Gebremst: '+o.hard].filter(Boolean).map(esc).join('<br>')+'</div>'}).join('')||'<p class="empty">Ab morgen findest du hier deine Einträge.</p>')+'</div></div>'}

/* ---------- Überblick ---------- */
const count2=m=>Object.keys(DB.days).filter(k=>k.startsWith(m)).reduce((s,k)=>s+count(k),0);
let mOff=0;
const hmin=m=>Math.floor(m/60)+':'+pad(m%60);
/* Längste Serie bisher, mit den gleichen Regeln wie streak() */
const best=()=>{let n=0,b=0;for(let k=first();k<=TODAY;k=add(k,1)){if(count(k)||rec(k).off||L.iced[k])b=Math.max(b,++n);else if(k<TODAY)n=0}return b};
const kw=k=>{const t=add(monday(k),3),j=t.slice(0,4)+'-01-04';return 1+Math.round(diff(monday(j),monday(k))/7)};
function vAll(){
 const wks=[-21,-14,-7,0].map(i=>add(MON,i)),dy=m=>[0,1,2,3,4,5,6].map(i=>add(m,i)).filter(k=>k<=TODAY),lm=m=>dy(m).reduce((s,k)=>s+coach.learnMin(k),0),v=wks.map(lm),now=v[3],old=v[2],has=add(MON,-7)>=monday(first())||old>0;
 const R=weekRep(MON),O=has?weekRep(add(MON,-7)):null,st=streak(),by={};dy(MON).forEach(k=>Object.entries(coach.minBy(k)).forEach(([t,x])=>by[t]=(by[t]||0)+x));
 const B=Object.entries(by).sort((a,b)=>b[1]-a[1]),mx=Math.max(1,...B.map(x=>x[1])),vm=Math.max(1,...v),f0=first(),zero=dy(MON).filter(k=>k<TODAY&&k>=f0&&!coach.learnMin(k)&&!rec(k).off).map(k=>DL[wdOf(k)]);
 const zt=zero.length?'Am '+(zero.length>1?zero.slice(0,-1).join(', ')+' und ':'')+zero[zero.length-1]:'';
 const tx=!now&&WD<2?'Die Woche fängt gerade an. Der erste Block ist der wichtigste.':!now?'Diese Woche hast du noch nichts gelernt. Fang heute mit einem kurzen Block an.':(v.slice(0,3).filter(Boolean).length>1&&v.slice(0,3).every(x=>now>x)?'Deine stärkste Woche seit einem Monat. ':O&&now>=old?'Mehr als letzte Woche. ':'')+(zero.length>4?'Lieber jeden Tag ein kurzer Block als alles auf einmal.':zero.length?zt+' hast du nicht gelernt, dort hilft ein kurzer Block am Morgen.':'Du hast jeden Tag gelernt. Bleib dran.');
 const d1=now-old,m0=mid(TODAY.slice(0,8)+'01');m0.setMonth(m0.getMonth()+mOff);const a=key(m0),nx=new Date(m0);nx.setMonth(nx.getMonth()+1);const len=diff(a,key(nx)),q=k=>{const c=count(k);return c>=6?3:c>=3?2:c?1:0};
 const tile=(t,b,s,c)=>'<section class="tile'+(c||'')+'"><span>'+t+'</span><b>'+b+'</b><small>'+s+'</small></section>',bs=best();
 return head2('Fortschritt','So lief deine Woche.','<button class="ob" data-act="review">Wochenbericht</button>')+say(tx)+'<div class="f3">'+tile('Lernzeit diese Woche',coach.dur(now),!has?'deine erste Woche':Math.abs(d1)<10?'etwa gleich viel wie letzte Woche':coach.dur(Math.abs(d1))+(d1>0?' mehr':' weniger')+' als letzte Woche',' lila')+tile('Aufgaben erledigt',R.d+' von '+R.n,O?'letzte Woche '+O.d+' von '+O.n:'diese Woche')+tile('In Folge',pl(st,'Tag','Tage'),bs>st?'dein Rekord sind '+bs:st?'das ist dein Rekord':'Ein Haken heute, und es geht los')+'</div>'
  +'<div class="c2 e"><section class="box2"><h2>Wohin deine Zeit ging</h2>'+(B.map(([t,x])=>'<div class="su"><span>'+esc(coach.names1(t))+'</span><div><i class="s-'+t+'" style="width:'+x/mx*100+'%"></i></div><b>'+hmin(x)+'</b></div>').join('')||'<p class="mu">Sobald du einen Block abhakst, siehst du hier die Zeit pro Fach.</p>')
  +'<h2 class="h4w">Lernzeit der letzten 4 Wochen</h2><div class="lb w4">'+wks.map((k,i)=>'<div class="'+(i===3?'t':'')+'"><span>'+(v[i]?hmin(v[i]):'')+'</span><i style="height:'+(v[i]?Math.max(4,v[i]/vm*72):0)+'%"></i><b>KW '+kw(k)+'</b></div>').join('')+'</div><p class="mu sm">Stunden und Minuten</p></section>'
  +'<section class="box2"><div class="hh mh"><h2>'+m0.toLocaleDateString('de-CH',{month:'long'})+(key(m0).slice(0,4)!==YEAR?' '+m0.getFullYear():'')+'</h2><div><button class="icb" data-act="mo" data-d="-1" aria-label="Monat zurück">'+ic('left')+'</button><button class="icb" data-act="mo" data-d="1" aria-label="Monat vor"'+(mOff>=0?' disabled':'')+'>'+ic('right')+'</button></div></div><div class="mo">'+DN.map(d=>'<b>'+d+'</b>').join('')+'<u></u>'.repeat(wdOf(a))+Array.from({length:len},(_,i)=>{const k=add(a,i);return '<i class="q'+(k>TODAY?9:q(k))+(k===TODAY?' n':'')+'" title="'+fmtD(k)+': '+count(k)+' erledigt">'+(i+1)+'</i>'}).join('')+'</div><p class="mu sm">Je kräftiger, desto mehr hast du an dem Tag erledigt.</p></section></div>'}

/* ---------- Zeichnen ---------- */
const V={heute:['Heute','sun',vHeute],woche:['Woche','cal',vWoche],routinen:['Routinen','rep',vRoutinen],ziele:['Ziele','flag',vZiele],lernen:['Lernen','book',vLernen],journal:['Journal','pen',vJournal],all:['Fortschritt','bars',vAll],mehr:['Einstellungen','set',vMehr]};
const NAV=['heute','woche','ziele','lernen','all','mehr'],tab=()=>NAV.includes(view)?view:'mehr';
let view='heute',later=false;
function render(soft){
 const f=document.activeElement;
 if(soft===true&&f&&$('app').contains(f)&&/INPUT|TEXTAREA/.test(f.tagName)){later=true;return}
 later=false;const dump=$('dump')&&$('dump').value,y=scrollY;
 $('app').className='v-'+view;$('app').innerHTML=V[view][2]();if(dump&&$('dump'))$('dump').value=dump;scrollTo(0,y);if(shv&&!$('sheet').hidden){const t=$('box').scrollTop,od=[...$('box').querySelectorAll('details')].map(d=>d.open);$('box').innerHTML=shHtml();$('box').querySelectorAll('details').forEach((d,i)=>{d.open=!!od[i]});$('box').scrollTop=t}
 $('nav').innerHTML='<strong>Selbstoptimierung</strong>'+NAV.map((k,i)=>(i===2?'<button class="mid" data-act="add" aria-label="Hinzufügen"><i>'+ic('plus')+'</i></button>':'')+'<button data-act="go" data-v="'+k+'" class="'+(k===tab()?'on':'')+(i>3?' pc':'')+'"'+(k===tab()?' aria-current="page"':'')+'>'+ic(V[k][1])+V[k][0]+'</button>').join('')}
$('app').addEventListener('focusout',()=>setTimeout(()=>{if(later)render(true)},150));
/* Am Sonntag ist die Woche fast vorbei, dann zählt die nächste */
function go(v){flushText();view=v;if(v!=='routinen'){wOff=v==='woche'&&WD===6?1:0;wSel=''}mOff=0;if(v==='routinen')wOff=Math.min(0,wOff);render();scrollTo(0,0)}
function rebuild(soft){ensure();migrate();serverSnapshot();keep();render(soft)}
let tt;function toast(m){const t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),2800)}
function sparks(el){if(!el||matchMedia('(prefers-reduced-motion:reduce)').matches)return;const b=el.getBoundingClientRect();for(let i=0;i<16;i++){const s=document.createElement('i'),a=Math.random()*6.28,d=30+Math.random()*60;s.className='spark';s.style.cssText='left:'+(b.left+b.width/2)+'px;top:'+(b.top+b.height/2)+'px;--x:'+Math.cos(a)*d+'px;--y:'+Math.sin(a)*d+'px';document.body.appendChild(s);setTimeout(()=>s.remove(),720)}}

/* ---------- Handlungen ---------- */
let undo=null;
function setDone(x,k,on){const r=day(k);
 if(on)r.done[x.id]=Date.now();else delete r.done[x.id];
 if(x.k==='todo'){x.done=on?Date.now():0;if(on&&x.date!==k)x.date=k;put(x);L.u=Date.now()}
 if(x.target){r.cnt=r.cnt||{};r.cnt[x.id]=on?Math.max(x.target,r.cnt[x.id]||0):0}
 cr.c=Math.max(0,cr.c+(on?1:-1));const s=stat(k);r.g=s.d;r.m=s.n;r.n=s.d;saveDay(k)}
const openSheet=h=>{shv=null;$('box').innerHTML=h;$('sheet').hidden=false;$('box').scrollTop=0;document.body.style.overflow='hidden'};
function closeSheet(){const es=essay.isOpen();essay.leave();shv=null;$('sheet').hidden=true;$('box').innerHTML='';document.body.style.overflow='';if(es)render(true)}
const bh=t=>'<div class="bh"><h2>'+t+'</h2><button class="x" data-act="close" aria-label="Schliessen">'+ic('x')+'</button></div>';
let ed=null,pend=[];
const chips=(name,opts,cur)=>'<div class="chips">'+opts.map(([v,l])=>'<button type="button" data-act="chip" data-n="'+name+'" data-v="'+esc(v)+'" class="'+(String(cur==null?'':cur)===String(v)?'on':'')+'">'+esc(l)+'</button>').join('')+'</div>';
/* Eintragen und ändern. Neu ist zuerst immer ein Termin: Name, Tag, von, bis. Seltenes steckt unter «Mehr Angaben» */
function editor(o){ed=o;const T={todo:'Aufgabe',event:'Termin',fix:'Jede Woche',habit:'Routine',wg:'Wochenziel',quit:'Tage ohne',save:'Sparglas'},neu=!it(o.id),tri=['todo','event','fix'].includes(o.k);
 const inp=(id,l,t,v,x)=>'<label class="fld">'+l+'<input id="'+id+'" type="'+t+'" value="'+esc(v==null?'':v)+'"'+(x||'')+'></label>',pair=(a,b)=>'<div class="pair">'+a+b+'</div>',more=(h,on)=>'<details class="path"'+(on?' open':'')+'><summary>Mehr Angaben</summary>'+h+'</details>';
 let h=bh(neu?(tri?'Eintragen':'Neu: '+T[o.k]):T[o.k]);
 if(tri)h+='<div class="seg">'+[['event','Termin'],['fix','Jede Woche'],['todo','Aufgabe']].map(([v,l])=>'<button type="button" data-act="chip" data-n="k" data-v="'+v+'" class="'+(o.k===v?'on':'')+'" aria-pressed="'+(o.k===v)+'">'+l+'</button>').join('')+'</div>';
 h+='<input class="in" id="edT" value="'+esc(o.t||'')+'" placeholder="'+({event:'Was? Zum Beispiel Arbeiten',fix:'Was? Zum Beispiel Fussballtraining',todo:'Was musst du machen?'}[o.k]||'Name')+'" aria-label="Name" maxlength="120" autocomplete="off">';
 const area='<div class="fld">Bereich'+chips('area',AK.map(k=>[k,AREAS[k].n]),o.area)+'</div>';
 const wdc='<div class="fld">An welchen Tagen?<div class="chips d7">'+DN.map((d,i)=>'<button type="button" data-act="wd" data-i="'+i+'" class="'+(o.k==='fix'?((o.wd||[]).includes(i)?'on':''):!o.days||!o.days.length||o.days.includes(i)?'on':'')+'">'+d+'</button>').join('')+'</div></div>';
 if(o.k==='todo'||o.k==='event'){const d=o.date||'';h+='<div class="fld">Tag'+chips('date',[[TODAY,'Heute'],[add(TODAY,1),'Morgen']].concat(o.k==='todo'?[['','Egal wann']]:[]),d)+'<input type="date" id="edD" value="'+d+'" aria-label="Datum"></div>'}
 if(o.k==='fix')h+=wdc;
 if(o.k==='fix'||o.k==='event')h+=(o.all?'':pair(inp('edH','Von','time',o.time),inp('edE','Bis','time',o.to)))+(o.k==='event'?'<div class="chips" style="margin-top:10px"><button type="button" data-act="allDay" class="'+(o.all?'on':'')+'" aria-pressed="'+!!o.all+'">Ganzer Tag</button></div>':'');
 if(o.k==='fix')h+=more(pair(inp('edF','Ab wann?','date',o.from),inp('edB','Bis wann?','date',o.until)),o.from||o.until);
 if(o.k==='todo')h+=more(inp('edH','Uhrzeit','time',o.time)+'<div class="fld">Oder ungefähr'+chips('per',[['','Egal'],['m','Morgen'],['n','Nachmittag'],['a','Abend']],o.per)+'</div>'+area,o.time||o.per);
 if(o.k==='habit')h+=wdc+pair(inp('edN','Zählen bis (freiwillig)','number',o.target,' inputmode="numeric" min="0" max="999" placeholder="z.B. 8"'),inp('edU','Einheit','text',o.unit,' placeholder="Gläser" maxlength="14"'))+inp('edH','Uhrzeit (dann erinnert dich die App)','time',o.time)+area;
 if(o.k==='save')h+=inp('edN','Ziel in Franken','number',o.target,' inputmode="numeric" min="1" placeholder="500"');
 h+='<p class="msg err" id="edM" role="alert"></p><div class="stack2"><button class="btn pri wide" data-act="edSave">'+(neu?'Eintragen':'Speichern')+'</button>'+(neu?(tri?'<button class="linkbtn" data-act="many">Mehrere auf einmal aufschreiben</button>':''):'<button class="linkbtn" data-act="del">Löschen</button>')+'</div>';
 openSheet(h);if(neu&&!o.t)$('edT').focus()}
/* Stimmt etwas nicht, steht hier der Grund. Sonst wird aufgeräumt, was nicht zur Art passt */
function edCheck(){const o=ed;if(!o.t)return 'Gib einen Namen ein.';
 if(o.k==='save')return o.target?'':'Wie viel willst du sparen?';
 if(o.k==='event'||o.k==='fix'){
  if(o.k==='event'&&!o.date)return 'An welchem Tag?';if(o.k==='fix'&&!(o.wd||[]).length)return 'An welchen Tagen?';
  if(!o.all&&!o.time&&(o.to||!/prüfung|\btest\b|klausur|geburtstag|abgabe/i.test(o.t)))return o.k==='event'?'Wann fängt es an? Oder tippe auf «Ganzer Tag».':'Wann fängt es an?';
  if(o.time&&o.to&&o.to<=o.time&&(o.to>'06:00'||o.time<'12:00'))return 'Das Ende liegt vor dem Anfang.'}
 if(o.all||!o.time){delete o.to;if(o.all)delete o.time}
 const drop={event:['wd','from','until','per','flag','days','done'],fix:['date','all','per','flag','days','done'],todo:['wd','from','until','to','all'],habit:['date']}[o.k]||[];drop.forEach(f=>delete o[f]);return ''}
function edRead(){if(!ed||!$('edT'))return;ed.t=$('edT').value.trim();if($('edD'))ed.date=$('edD').value||undefined;if($('edH'))ed.time=$('edH').value||undefined;if($('edE'))ed.to=$('edE').value||undefined;if($('edF')){ed.from=$('edF').value||undefined;ed.until=$('edB').value||undefined}if($('edN'))ed.target=+$('edN').value||undefined;if($('edU'))ed.unit=$('edU').value.trim()||undefined}
function goalEd(i){const g=P.goals[i]||{};openSheet(bh(P.goals[i]?'Ziel ändern':'Neues Ziel')+'<form data-form="goal" data-i="'+i+'"><label class="fld">Was willst du erreichen?<input name="title" required value="'+esc(g.title||'')+'" placeholder="z.B. B2 First bestehen" maxlength="120"></label><label class="fld">Kurzer Name<input name="short" value="'+esc(g.short||'')+'" placeholder="z.B. B2" maxlength="14"></label><div class="pair"><label class="fld">Start<input type="date" name="start" value="'+esc(g.start||(P.goals[i]?'':TODAY))+'"></label><label class="fld">Bis wann?<input type="date" name="date" value="'+esc(g.date||'')+'"></label></div><label class="fld">Woran merkst du, dass du es geschafft hast?<input name="measure" value="'+esc(g.measure||'')+'" placeholder="z.B. Note 5 oder besser"></label><label class="fld">Bereich<select class="in" name="area">'+AK.map(k=>'<option value="'+k+'"'+(areaKey(g.area)===k?' selected':'')+'>'+AREAS[k].n+'</option>').join('')+'</select></label><label class="tg"><input type="checkbox" name="chief"'+(P.chief&&P.chief.t===g.title&&g.title?' checked':'')+'><span>Das ist mein Hauptziel<small>Kommt jeden Morgen als erste Mitteilung.</small></span></label><div class="stack2"><button class="btn pri wide">Speichern</button>'+(P.goals[i]?'<button type="button" class="linkbtn" data-act="goalDel" data-i="'+i+'">Ziel löschen</button>':'')+'</div></form>')}
function profile(){
 openSheet(bh('Konto')+'<p class="mute small">'+esc(user?'Angemeldet als '+user.email+(syncText?' · '+syncText:''):'Nicht angemeldet. Deine Daten sind nur auf diesem Gerät.')+'</p><div class="stack2">'+(user?'<button class="btn wide" data-act="sync">Jetzt synchronisieren</button>':'')+'<button class="btn wide" data-act="ice">Serie auf Eis: '+cr.ice+' bereit, '+cr.c+' Credits (kostet 10)</button><button class="linkbtn" data-act="out">'+(user?'Abmelden':'Anmelden')+'</button></div>')}
function sorter(text){pend=parse(text);if(!pend.length){toast('Schreib zuerst etwas rein.');return}drawPend()}
function drawPend(){openSheet(bh('Stimmt das so?')+'<p class="mute small" style="margin-bottom:8px">'+pl(pend.length,'Eintrag','Einträge')+' erkannt. Tippe auf die Art, um sie zu ändern.</p>'+pend.map((p,i)=>'<div class="it"><span class="tx">'+esc(p.t)+'<small>'+(p.k==='fix'?p.wd.map(d=>DN[d]).join(', '):p.k==='habit'?(p.days&&p.days.length?p.days.map(d=>DN[d]).join(', '):'Jeden Tag'):p.date?nice(p.date):'Ohne Datum')+(p.time?' · '+p.time+(p.to?' bis '+p.to:'')+' Uhr':p.per?' · '+({m:'Morgen',n:'Nachmittag',a:'Abend'})[p.per]:'')+' · '+AREAS[p.area].n+'</small></span><button class="btn" data-act="pk" data-i="'+i+'">'+({todo:'Aufgabe',event:'Termin',habit:'Routine',fix:'Fester Termin'})[p.k]+'</button><button class="x" style="margin:0 -12px 0 -4px" data-act="pd" data-i="'+i+'" aria-label="Weglassen">'+ic('x')+'</button></div>').join('')+'<div class="stack2"><button class="btn pri wide" data-act="pAll">Übernehmen</button></div>')}
function lateSheet(){const l=late();if(!l.length){closeSheet();return}openSheet(bh('Von früher offen')+l.map(x=>'<div class="it"><span class="tx">'+esc(x.t)+'<small>'+nice(x.date)+'</small></span><button class="btn" data-act="lt" data-id="'+x.id+'" data-v="h">Heute</button><button class="btn" data-act="lt" data-id="'+x.id+'" data-v="x">Weg</button></div>').join('')+'<div class="stack2"><button class="btn pri wide" data-act="ltAll">Alle auf heute</button></div>')}

/* ---------- Rückblicke ---------- */
const reviewKey=()=>{const k=WD===6&&hour()>=12?MON:WD===0?add(MON,-7):null;return k&&k>=monday(first())&&!L.wk[k]?k:null};
/* Vorsätze für die nächste Woche zum Antippen. w und d werden zum Satz der Woche in den Mitteilungen */
const NEXTW=[
 {l:'Den ersten Block gleich am Morgen machen',w:'ich gefrühstückt habe',d:'mache ich sofort den ersten Block'},
 {l:'Handy weg, bevor ich anfange',w:'ich mit Lernen anfange',d:'lege ich das Handy in ein anderes Zimmer'},
 {l:'An schlechten Tagen wenigstens einen kleinen Block',w:'ich keine Lust habe',d:'mache ich trotzdem fünf Minuten'},
 {l:'Pünktlich ins Bett gehen',w:'die Erinnerung fürs Bett kommt',d:'lege ich das Handy weg und gehe schlafen'},
 {l:'Nichts ändern, es läuft',w:'die Woche gut gelaufen ist',d:'mache ich genau so weiter'}];
function weekRep(wk){const days=m=>[0,1,2,3,4,5,6].map(i=>add(m,i)).filter(k=>k<=TODAY),ks=days(wk),dayN=k=>{if(k===TODAY)return stat(k);const d=Object.keys(rec(k).done||{}),l=(rec(k).list||[]).map(x=>x.id);return {d:d.length,n:new Set(d.concat(l)).size}},S=ks.map(dayN),n=S.reduce((a,s)=>a+s.n,0),d=S.reduce((a,s)=>a+s.d,0),sum=W=>Object.values(W).reduce((a,w)=>a+w.m,0);
 const W=coach.week(wk),nm=Object.fromEntries(coach.names()),T=Object.keys(W).filter(t=>W[t].n),min=sum(W),old=add(wk,-7)>=monday(first())?sum(coach.week(add(wk,-7))):null;
 const best=ks.slice().sort((a,b)=>count(b)-count(a))[0],zero=ks.filter(k=>!count(k)&&!rec(k).off).length;
 const top=T.filter(t=>W[t].d).sort((a,b)=>W[b].m-W[a].m)[0],low=T.filter(t=>t!==top).sort((a,b)=>W[b].n-W[b].d-W[a].n+W[a].d)[0],p=n?Math.round(d/n*100):0;
 const say=(top?'Am meisten Zeit ging in '+nm[top]+'. ':'')+(low&&W[low].d<W[low].n*.6?nm[low]+' kam zu kurz: '+W[low].d+' von '+W[low].n+' Blöcken. Dort lohnt sich nächste Woche der erste Block am Tag.':p>=80?'Fast alles erledigt. Genau so weiter.':zero?'Am meisten bringt es, an jedem Tag wenigstens etwas Kleines zu machen.':'Solide Woche. Bleib dran.');
 return {W,T,nm,min,old,best,zero,p,n,d,say,sug:zero?2:p>=85?4:low&&W[low].d<W[low].n*.6?0:1}}
function review(){const wk=reviewKey()||MON,R=weekRep(wk),dif=R.old==null?null:R.min-R.old;
 const o=[R.sug].concat(NEXTW.map((_,i)=>i).filter(i=>i!==R.sug)).map(i=>NEXTW[i].l);
 const list=[{t:'info',q:'Dein Wochenbericht',html:'<div class="wr"><div class="num big">'+coach.dur(R.min)+'</div><p class="mute">für deine Ziele'+(dif==null?'':Math.abs(dif)<10?', etwa gleich viel wie letzte Woche':', '+coach.dur(Math.abs(dif))+(dif>0?' mehr':' weniger')+' als letzte Woche')+'</p>'+R.T.map(t=>'<div class="wl"><span>'+esc(R.nm[t])+'</span><div class="bar"><i style="width:'+Math.round(R.W[t].d/R.W[t].n*100)+'%"></i></div><b>'+R.W[t].d+' von '+R.W[t].n+'</b></div>').join('')+'<ul class="ivsum"><li>'+R.d+' von '+R.n+' Sachen erledigt ('+R.p+'%)</li>'+(count(R.best)?'<li>Bester Tag: '+fmtD(R.best,{weekday:'long'})+' mit '+pl(count(R.best),'Haken','Haken')+'</li>':'')+'</ul><p class="wsay">'+esc(R.say)+'</p></div>',btn:'Weiter'},
  {id:'fix',t:'choice',q:'Was nimmst du dir für nächste Woche vor?',h:'Das Erste passt am besten zu deiner Woche. Es wird dein Satz der Woche.',o,other:1},
  {id:'best',t:'text',q:'Was war dein bester Moment?',h:'Freiwillig. Er kommt in dein Erfolgsglas.'}];
 closeSheet();IV.flow('Wochenbericht',list,a=>{const f=NEXTW.find(x=>x.l===a.fix);L.wk[wk]=Object.assign({},a,{pct:R.p,min:R.min,at:Date.now()},f?{plan:{w:f.w,d:f.d}}:{});
  if(a.best)L.jar.push({t:a.best,at:Date.now()});saveL();render();scrollTo(0,0);toast('Gespeichert.')},{sub:'Woche ab '+fmtD(wk,{day:'numeric',month:'long'})})}
/* Sonntag ab Mittag und Montag: zuerst der Bericht, danach die neue Woche */
const repCard=()=>{const k=reviewKey();if(!k)return '';const R=weekRep(k);return R.d?'<section class="card nowc"><h2>Dein Wochenbericht ist da</h2><p class="mute" style="margin:6px 0 12px">'+coach.dur(R.min)+' für deine Ziele. Anschauen dauert eine Minute.</p><button class="btn pri wide" data-act="review">Anschauen</button>'+(connect.pill()?'<button class="linkbtn" data-act="sun">Direkt die neue Woche bauen</button>':'')+'</section>':''};
function wrap(){const l=add(TODAY.slice(0,8)+'01',-1),m=l.slice(0,7),ks=Object.keys(DB.days).filter(k=>k.startsWith(m)),b=ks.sort((x,y)=>count(y)-count(x))[0];
 openSheet(bh('Dein '+mid(l).toLocaleDateString('de-CH',{month:'long'}))+'<div class="nums">'+[[count2(m),'erledigt'],[ks.filter(count).length,'aktive Tage'],[(ks.reduce((s,k)=>s+(DB.days[k].fm||0),0)/60).toFixed(1).replace('.',','),'Std. Fokus']].map(x=>'<div><b class="num">'+x[0]+'</b><span>'+x[1]+'</span></div>').join('')+'</div>'+(b?'<p style="margin-top:14px">Dein stärkster Tag war '+fmtD(b,{weekday:'long',day:'numeric',month:'long'})+' mit '+count(b)+' erledigten Sachen.</p>':''))}

/* ---------- Fokus-Timer ---------- */
let fxT;const fxS=()=>rec(TODAY).focus;
function fxSetup(id){const o=todosOn(TODAY).concat(late()).filter(x=>!x.done);
 openSheet(bh('Fokus')+'<p class="mute">Eine Sache. Handy in einen anderen Raum oder umgedreht hinlegen.</p><label class="fld">Woran arbeitest du?<select class="in" id="fxTask">'+o.map(x=>'<option value="'+x.id+'"'+(x.id===id?' selected':'')+'>'+esc(x.t)+'</option>').join('')+'<option value="">Etwas anderes</option></select></label><div class="fld">Wie lange?</div><div class="row" style="margin-top:6px">'+[25,50,90].map(m=>'<button class="btn sp'+(m===25?' pri':'')+'" data-act="fxGo" data-m="'+m+'">'+m+' Min.</button>').join('')+'</div>')}
function fxTick(){clearTimeout(fxT);const f=fxS();if(!f||!f.start){$('fx').hidden=true;return}const rem=f.start+f.min*6e4-Date.now();
 if(rem<=0){const r=day(TODAY);r.fm=(r.fm||0)+f.min;r.fb=(r.fb||0)+1;r.focus=null;saveDay(TODAY);render(true);const x=f.task&&it(f.task);
  $('fx').hidden=false;$('fx').innerHTML='<p>Geschafft</p><div class="num clock">'+f.min+' Min.</div><p>Steh kurz auf und trink etwas.</p>'+(x&&!x.done?'<button class="btn" data-act="fxDone" data-id="'+x.id+'">«'+esc(x.t)+'» abhaken</button>':'')+'<button class="btn" data-act="fxClose">Fertig</button>';return}
 const s=Math.ceil(rem/1000),c=pad(Math.floor(s/60))+':'+pad(s%60);
 if($('fxC'))$('fxC').textContent=c;else $('fx').innerHTML='<p>'+esc(f.label||'Fokus')+'</p><div class="num clock" id="fxC">'+c+'</div><p>Nur diese eine Sache.</p><button class="btn" data-act="fxStop">Abbrechen</button>';
 $('fx').hidden=false;fxT=setTimeout(fxTick,1000)}

/* ---------- Texte automatisch speichern ---------- */
let jt;function saveText(){clearTimeout(jt);jt=null;const r=day(TODAY),j=r.j=r.j||{};let ch=0;
 const set=(k,v)=>{if((j[k]||'')!==v){j[k]=v;ch=1}};if($('line'))set('line',$('line').value);document.querySelectorAll('[data-j]').forEach(t=>set(t.dataset.j,t.value));
 if(!ch)return;const id='u-next-'+TODAY,x=it(id),nx=(j.next||'').trim();
 if(nx&&(!x||x.t!==nx)&&!(x&&x.done)){put({id,k:'todo',t:nx,area:guess(nx),date:add(TODAY,1),flag:1});L.u=Date.now()}else if(!nx&&x&&!x.done&&!x.del){x.del=1;put(x);L.u=Date.now()}
 saveDay(TODAY)}
const flushText=()=>{if(jt)saveText()};
document.addEventListener('input',e=>{const t=e.target;if(t.id==='line'||t.dataset.j){clearTimeout(jt);jt=setTimeout(saveText,700)}
 if(t.id==='en'){$('enN').textContent=t.value+'%';$('enT').textContent=enText(+t.value)}});
document.addEventListener('change',e=>{if(e.target.id==='edH'&&$('edE')&&!$('edE').value&&e.target.value){const m=min(e.target.value)+60;if(m<1440)$('edE').value=pad(Math.floor(m/60))+':'+pad(m%60)}
 if(e.target.id==='en'){day(TODAY).en=+e.target.value;delete day(TODAY).enp;saveDay(TODAY)}
 if(e.target.id==='edD')document.querySelectorAll('[data-n=date]').forEach(b=>b.classList.toggle('on',b.dataset.v===e.target.value))});
addEventListener('pagehide',flushText);

const ACT={
 sh:d=>{shv=d.v;const h=shHtml();openSheet(h);shv=d.v},go:d=>{closeSheet();go(d.v)},me:()=>profile(),close:()=>closeSheet(),
 add:()=>editor({id:uid('e'),k:'event',date:view==='woche'&&wSel>=TODAY?wSel:TODAY}),
 many:()=>{openSheet(bh('Was steht an?')+'<textarea id="dump2" rows="5" aria-label="Was steht an?" placeholder="Einfach alles aufschreiben oder diktieren, ein Gedanke pro Zeile.&#10;Mathe lernen morgen 16 Uhr&#10;Training jeden Montag 18 Uhr"></textarea><div class="stack2"><button class="btn pri wide" data-act="sort2">Sortieren</button><button class="linkbtn" data-act="add">Lieber einzeln eintragen</button></div>');$('dump2').focus()},
 sort:()=>sorter($('dump').value),sort2:()=>sorter($('dump2').value),
 pk:d=>{if(pend[d.i].k==='fix')return;const p=pend[d.i],o=['todo','event','habit'];p.k=o[(o.indexOf(p.k)+1)%3];if(p.k!=='habit'&&!p.date)p.date=TODAY;drawPend()},pd:d=>{pend.splice(+d.i,1);pend.length?drawPend():closeSheet()},
 pAll:()=>{const n=pend.length;pend.forEach(p=>{if(p.k==='habit')delete p.date;saveNew(p)});pend=[];if($('dump'))$('dump').value='';saveL();closeSheet();render();toast(pl(n,'Eintrag','Einträge')+' übernommen.')},
 newTodo:()=>editor({id:uid('u'),k:'todo',date:TODAY,area:'schule'}),newHabit:()=>editor({id:uid('h'),k:'habit',area:'schule'}),newSave:()=>editor({id:uid('s'),k:'save',have:0}),
 edit:d=>{if(/^c:/.test(d.id)){connect.extSheet(d.id);return}const x=it(d.id);if(x&&x.k==='plan'){coach.ACT.plSheet({id:x.id});return}if(x)editor(Object.assign({},x))},
 chip:d=>{edRead();const v=d.v||undefined;if(d.n==='k'){ed.k=d.v;if(!it(ed.id))ed.id=uid({todo:'u',event:'e',fix:'f'}[d.v]||'h');if(d.v==='event'&&!ed.date)ed.date=TODAY;if(d.v==='fix'&&!(ed.wd||[]).length)ed.wd=[wdOf(ed.date||TODAY)]}else if(d.n==='area'){ed.area=v;ed.ar=1}else ed[d.n]=v;editor(ed)},
 wd:d=>{edRead();const i=+d.i;if(ed.k==='fix'){const w=ed.wd||[];ed.wd=(w.includes(i)?w.filter(x=>x!==i):w.concat(i)).sort();editor(ed);return}let a=ed.days&&ed.days.length?ed.days.slice():[0,1,2,3,4,5,6];a=a.includes(i)?a.filter(x=>x!==i):a.concat(i).sort();ed.days=a.length===7||!a.length?undefined:a;editor(ed)},
 allDay:()=>{edRead();ed.all=ed.all?0:1;editor(ed)},
 edSave:()=>{edRead();const e=edCheck();if(e){$('edM').textContent=e;return}
  if(ed.k==='habit')ed.icon=icFor(ed.t);if(!it(ed.id)&&!ed.ar&&['todo','event','fix'].includes(ed.k))ed.area=guess(ed.t);delete ed.ar;
  const k=ed.k==='event'?ed.date:ed.k==='fix'?[0,1,2,3,4,5,6].map(i=>add(TODAY,i)).find(d=>ed.wd.includes(wdOf(d))):null,open=()=>k&&k>=TODAY?planOn(k).filter(x=>x.tr!=='all'&&x.time&&!isDone(x,k)).length:0,was=open();
  const span=x=>x.time?[min(x.time),x.to?(x.to<=x.time?1440:min(x.to)):min(x.time)+60]:null,a=span(ed),tw=a&&k&&eventsOn(k).find(x=>{const b=x.id!==ed.id&&span(x);return b&&a[0]<b[1]&&b[0]<a[1]});
  put(ed);saveL();closeSheet();render();if(!k){toast('Gespeichert.');return}
  const w=was-open();toast((ed.k==='fix'?'Jede Woche eingetragen.':'Eingetragen: '+nice(k).replace(/\.$/,'')+(ed.time?', '+ed.time+(ed.to?' bis '+ed.to:'')+' Uhr.':'.'))+(tw?' Achtung, gleichzeitig ist «'+tw.t+'».':w>0?' '+pl(w,'Block fällt','Blöcke fallen')+' dafür weg.':''))},
 del:()=>{const x=it(ed.id);x.del=1;put(x);saveL();closeSheet();render();toast('Gelöscht.')},
 done:(d,el)=>{const x=it(d.id);if(!x)return;if(d.k>TODAY&&x.k!=='wg'){toast('Das kommt erst noch.');return}const k=d.k,on=!isDone(x,k);if(on)sparks(el);
  if(x.k==='wg'){x.done=on?Date.now():0;put(x);saveL()}else{const s0=count(TODAY);setDone(x,k,on);if(on&&k===TODAY){const s=stat(TODAY);if(s.n===s.d&&s.n>2)toast('Alles geschafft. Stark.');else if(!s0)toast('Serie gesichert: '+pl(streak(),'Tag','Tage')+' in Folge.')}}render()},
 stp:d=>{const r=day(TODAY);r.stp=r.stp&&r.stp[d.id]?r.stp:{[d.id]:{}};const o=r.stp[d.id];o[d.i]=o[d.i]?0:1;saveDay(TODAY);render()},habMore:()=>{habAll=!habAll;render()},
 flag:d=>{const x=it(d.id);if(!x.flag&&todosOn(x.date||TODAY).filter(y=>y.flag&&!y.done).length>=3){toast('Drei wichtige Sachen reichen für einen Tag.');return}x.flag=x.flag?0:1;put(x);saveL();render()},
 cnt:(d,el)=>{const x=it(d.id),r=day(TODAY);r.cnt=r.cnt||{};const c=r.cnt[x.id]=clamp((r.cnt[x.id]||0)+ +d.d,0,999),dn=!!r.done[x.id];if(c>=x.target&&!dn){sparks(el);setDone(x,TODAY,true)}else if(c<x.target&&dn){setDone(x,TODAY,false);r.cnt[x.id]=c;saveDay(TODAY)}else saveDay(TODAY);render()},
 sleep:d=>{const r=day(TODAY);delete r.slp;r.sl=r.sl==null?8:clamp(r.sl+ +d.d,0,14);saveDay(TODAY);render()},
 nextS:()=>{si++;render()},noS:d=>{L.votes[d.s]=-2;saveL();render();toast('Diesen Satz zeige ich nicht mehr.')},
 late:()=>lateSheet(),lt1:d=>{lT=d.t;lAll=false;render()},lAll:()=>{lAll=!lAll;render()},mo:d=>{mOff=Math.min(0,mOff+ +d.d);render()},lt:d=>{const x=it(d.id);if(d.v==='h')x.date=TODAY;else x.del=1;put(x);saveL();render();lateSheet()},ltAll:()=>{late().forEach(x=>{x.date=TODAY;put(x)});saveL();closeSheet();render()},
 sel2:d=>HUB.week(d.k),wk:d=>{wOff+= +d.d;wSel='';render()},sel:d=>{wSel=d.k;render()},
 sugg:(d,el)=>{const s=sugg[d.i];if(!s)return;sparks(el);saveNew(Object.assign({k:'habit'},s));saveL();render()},
 reset:d=>{const x=it(d.id);x.date=TODAY;put(x);saveL();render();toast('Ab jetzt zählt es neu. Weitermachen.')},
 goal:d=>goalEd(+d.i),goalDel:(d,el)=>{if(el.dataset.sure){const g=P.goals.splice(+d.i,1)[0];if(P.chief&&P.chief.t===g.title)P.chief=null;fixMore();saveP();closeSheet();render()}else{el.dataset.sure=1;el.textContent='Wirklich löschen? Nochmals tippen.'}},
 prog:(d,el)=>{const g=P.goals[d.i];g.now=clamp((g.now||0)+ +d.d,0,100);if(g.now===100)sparks(el);saveP();render()},
 goalTask:d=>{const g=P.goals[d.i];editor({id:uid('u'),k:'todo',t:'',date:TODAY,area:areaKey(g.area),flag:1})},
 rate:d=>{L.x.rates=Object.assign({},rates(),{[d.k]:+d.n});saveL();render()},
 save:(d,el)=>{const x=it(d.id),was=(x.have||0)>=x.target;x.have=Math.max(0,(x.have||0)+ +d.d);put(x);saveL();if(+d.d>0)sparks(el);render();if(!was&&x.have>=x.target)toast('Sparziel erreicht!')},
 jarDel:d=>{L.jar=L.jar.filter(x=>String(x.at)!==d.at);saveL();render()},
 focus:d=>{if(fxS()&&fxS().start)fxTick();else fxSetup(d.id)},
 fxGo:d=>{const x=it($('fxTask').value);day(TODAY).focus={start:Date.now(),min:+d.m,task:x?x.id:'',label:x?x.t:'Fokus'};saveDay(TODAY);closeSheet();$('fx').innerHTML='';fxTick()},
 fxStop:()=>{const r=day(TODAY),m=Math.floor((Date.now()-r.focus.start)/6e4);r.fm=(r.fm||0)+m;r.focus=null;saveDay(TODAY);clearTimeout(fxT);$('fx').hidden=true;render();toast(m?m+' Minuten zählen trotzdem.':'Abgebrochen.')},
 fxDone:d=>{setDone(it(d.id),TODAY,true);$('fx').hidden=true;render()},fxClose:()=>{$('fx').hidden=true;render()},
 style:d=>{document.documentElement.dataset.style=d.v;store.set('selbst-style',d.v);themeCol();render()},
 notify:()=>openNotify(),iv:()=>{closeSheet();IV.hub()},review:()=>review(),wrap:()=>wrap(),
 off:()=>{const r=day(TODAY);r.off=!r.off;saveDay(TODAY);closeSheet();render();toast(r.off?'Ausfalltag. Deine Serie bleibt, der Antreiber schweigt.':'Ausfalltag aufgehoben.')},
 ice:()=>{if(cr.c<10){toast('Du brauchst 10 Credits. Jede erledigte Sache gibt einen.');return}if(cr.ice>=2){toast('Mehr als 2 gehen nicht.');return}cr.c-=10;cr.ice++;saveDay(TODAY);profile()},
 sync:async()=>{await pull();profile();toast('Synchronisiert.')},out:()=>signOut()};
document.addEventListener('click',e=>{if(e.target===$('sheet')){closeSheet();return}const b=e.target.closest('[data-act]');if(!b){const c=e.target.closest('.dy');if(c&&c.dataset.drop>=TODAY)editor({id:uid('e'),k:'event',date:c.dataset.drop});return}if(b.tagName==='BUTTON')e.preventDefault();flushText();(ACT[b.dataset.act]||coach.ACT[b.dataset.act]||connect.ACT[b.dataset.act]||essay.ACT[b.dataset.act])(b.dataset,b)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden)closeSheet();if(e.key==='Enter'&&e.target.id==='edT'){e.preventDefault();ACT.edSave()}});
const fixMore=()=>P.goals.forEach((g,i)=>{g.more=i<P.goals.length-1?'Ja, noch ein Ziel':'Nein, das sind alle'});
document.addEventListener('submit',e=>{const f=e.target,n=f.dataset.form;if(!n)return;e.preventDefault();{const h=coach.FORM[n]||connect.FORM[n];if(h){h(f);return}}const v=(new FormData(f).get('t')||'').trim();
 if(n==='goal'){const o=Object.fromEntries(new FormData(f)),i=+f.dataset.i,g=P.goals[i]||{},was=g.title;if(!P.goals[i]){P.goals=P.goals.filter(x=>x.title);P.goals.push(g)}
  for(const k of ['title','short','start','date','measure','area'])g[k]=(o[k]||'').trim()||undefined;if(!g.short)g.short=g.title.slice(0,14);
  if(o.chief)P.chief=Object.assign({price:''},P.chief,{gi:P.goals.indexOf(g),t:g.title,at:Date.now()});else if(P.chief&&P.chief.t===was)P.chief=null;
  fixMore();saveP();closeSheet();render();return}
 if(!v)return;
 if(n==='quick'){const k=f.dataset.k;parse(v).forEach(p=>{if(k&&p.k!=='habit'&&p.k!=='fix'&&p.date===TODAY)p.date=k;saveNew(p)})}
 if(n==='wg')put({id:uid('w'),k:'wg',t:v,date:wMon()});
 if(n==='quit')put({id:uid('q'),k:'quit',t:v,date:TODAY});
 if(n==='jar')L.jar.push({t:v,at:Date.now()});
 saveL();render();const i=document.querySelector('[data-form="'+n+'"] input');if(i)i.focus({preventScroll:true})});
/* PC: Aufgaben in der Woche mit der Maus verschieben */
let drag=null;
document.addEventListener('dragstart',e=>{const b=e.target.closest&&e.target.closest('.ev');if(b){drag=b.dataset.id;e.dataTransfer.setData('text/plain',drag)}});
document.addEventListener('dragover',e=>{const z=e.target.closest&&e.target.closest('[data-drop]');document.querySelectorAll('.drop').forEach(x=>x!==z&&x.classList.remove('drop'));if(z&&drag){e.preventDefault();z.classList.add('drop')}});
document.addEventListener('drop',e=>{const z=e.target.closest&&e.target.closest('[data-drop]');if(!z||!drag)return;e.preventDefault();const x=it(drag);drag=null;if(!x||x.k==='fix'||!L.x.items[x.id])return;x.date=z.dataset.drop;
 put(x);saveL();render()});
const themeCol=()=>{document.querySelector('meta[name=theme-color]').content=getComputedStyle(document.documentElement).getPropertyValue('--base').trim()};

/* ---------- Start ---------- */
IV.init({getP:()=>P,save:()=>saveP(),tasks:()=>habits(),onDone:()=>{fixMore();render()}});
themeCol();migrate();serverSnapshot();store.set('selbst-data',DB);
if(/^#plan=/.test(location.hash)){if(coach.load(location.hash))setTimeout(()=>toast('Dein Plan ist übernommen.'),400);history.replaceState(null,'',location.pathname)}
if(/^#polar=/.test(location.hash)){const h=location.hash.slice(7);history.replaceState(null,'',location.pathname);setTimeout(()=>connect.back(h),400)}
/* Verpasstes rückt nach, auch wenn die App offen bleibt */
setInterval(()=>{if(document.visibilityState==='visible'&&$('sheet').hidden&&!coach.open()){coach.awake();connect.refresh();render(true)}},3e5);
coach.awake();coach.tune();
/* Neuer Tag, während die App offen war: neu laden */
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flushText();else if(key(new Date())!==TODAY)location.reload();else{coach.awake();connect.refresh()}});
if(fxS()&&fxS().start)setTimeout(fxTick,0);

/* ---------- Konto und Sync mit Supabase ---------- */
const SB_URL=HUB.url;
const SB_KEY='sb_publishable_nxyCGz9A4gVq0-fJG6YgOQ_mg0EtB8n'; /* öffentlicher Schlüssel, darf im Code stehen */
let sb=null,user=null,ready=false,pt;
try{sb=window.supabase.createClient(SB_URL,SB_KEY)}catch(e){}
let syncText='';
const setSync=t=>{syncText=t||''};
function merge(r){if(!r||!r.days)return;
 for(const d in r.days){const a=DB.days[d],b=r.days[d];if(!a||(b.u||0)>(a.u||0))DB.days[d]=b}
 if(r.credits&&(r.credits.u||0)>(DB.credits.u||0))DB.credits=r.credits;
 if(r.profile&&((r.profile.u||0)>(DB.profile.u||0)||(!Object.keys(DB.profile.a||{}).length&&!(DB.profile.goals||[]).length)))DB.profile=r.profile;
 /* Aufgaben einzeln zusammenführen, damit auf Handy und PC nichts verloren geht */
 const before=DB.learn,mine=DB.learn.x&&DB.learn.x.items||{};
 if(r.learn&&(r.learn.u||0)>(DB.learn.u||0))DB.learn=r.learn;
 /* Was nur im älteren Stand steht, geht nicht verloren */
 {const lose=DB.learn===before?r.learn||{}:before;for(const k of ['ev','wk','votes','iced','edits','minis','wp'])DB.learn[k]=Object.assign({},lose[k],DB.learn[k]);if(!(DB.learn.jar||[]).length&&lose.jar)DB.learn.jar=lose.jar}
 const x=DB.learn.x=DB.learn.x||{},all=x.items=x.items||{};
 for(const src of [mine,r.learn&&r.learn.x&&r.learn.x.items||{}])for(const id in src)if(!all[id]||(src[id].u||0)>(all[id].u||0))all[id]=src[id];
 if(r.notify&&(r.notify.u||0)>((DB.notify&&DB.notify.u)||0))DB.notify=r.notify;
 ensure()}
/* Drei Stände vergleichen: base (zuletzt geteilt), m (hier), t (Server). Was nur auf einer Seite geändert wurde, gilt.
   Nur wenn beide dasselbe geändert haben, zählt die Uhrzeit. Eine Uhr, die vorgeht, gewinnt so nicht ewig. */
const isO=x=>!!x&&typeof x==='object'&&!Array.isArray(x),norm=x=>JSON.parse(JSON.stringify(x));
const eq=(a,b)=>{if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;const k=Object.keys(a);return k.length===Object.keys(b).length&&k.every(x=>x in b&&eq(a[x],b[x]))};
const stamp=(o,u)=>typeof o.u==='number'?Math.min(o.u,Date.now()+6e4):u;
function merge3(b,m,t,um=0,ut=0){
 if(eq(m,t)||eq(t,b))return m;if(eq(m,b))return t;
 if(!isO(m)||!isO(t))return um>=ut?m:t;
 um=stamp(m,um);ut=stamp(t,ut);const o={};
 for(const k of new Set([...Object.keys(m),...Object.keys(t)])){const v=merge3(isO(b)?b[k]:undefined,m[k],t[k],um,ut);if(v!==undefined)o[k]=v}
 if(typeof m.u==='number'&&typeof t.u==='number')o.u=Math.max(m.u,t.u);
 return o}
function take(r,old){
 const before=norm(DB);
 if(old){DB=merge3(old,before,r);const c=x=>(x.credits||{}).c||0;if(DB.credits)DB.credits.c=Math.max(0,c(before)+c(r)-c(old));ensure()}else merge(r);
 if(eq(before,norm(DB)))return;
 const a=document.activeElement;
 if(!$('sheet').hidden||coach.open()||a&&/^(INPUT|TEXTAREA)$/.test(a.tagName)){migrate();serverSnapshot()}else rebuild(true)}
/* Speichern nur, wenn der Server noch den Stand hat, den wir kennen. Sonst zuerst holen und zusammenführen. */
let busy=false,again=false;
async function sync(fresh){if(!sb||!user)return;if(busy){again=again||(fresh?'f':'p');return}
 busy=true;const uid=user.id,tab=()=>sb.from('app_state'),fail=()=>setSync(navigator.onLine?'nicht synchronisiert':'offline');
 try{for(let n=0;n<6;n++){
  if(fresh||!base||base.uid!==uid){
   const {data,error}=await tab().select('data,updated_at').eq('user_id',uid).maybeSingle();
   if(error)return fail();if(!user||user.id!==uid)return;
   const old=base&&base.uid===uid?base.d:null;
   const raw=data&&norm(data.data); /* eigene Kopie, sonst ändert jedes Häkchen auch den Vergleichsstand */
   if(data&&data.data&&data.data.days)take(data.data,old);
   base={uid,at:data?data.updated_at:null,d:data?raw:null};keep();ready=true;fresh=false}
  const sent=norm(DB);if(base.d&&eq(sent,base.d))return setSync('synchronisiert');
  const row={data:sent,updated_at:new Date().toISOString()};
  const {data,error}=base.at?await tab().update(row).eq('user_id',uid).eq('updated_at',base.at).select('updated_at'):await tab().insert(Object.assign({user_id:uid},row)).select('updated_at');
  if(error&&error.code!=='23505')return fail();
  if(data&&data.length){base={uid,at:data[0].updated_at,d:sent};keep();return setSync('synchronisiert')}
  fresh=true}
  fail()}catch(e){fail()}
 finally{busy=false;if(again){const f=again==='f';again=false;f?pull():pushLater()}}}
const pushNow=()=>{pt=0;return ready?sync(false):undefined};
async function pull(){if(!sb||!user)return;setSync('lädt…');await sync(true);connect.refresh()}
pushLater=()=>{clearTimeout(pt);pt=setTimeout(pushNow,800)};
const showAuth=v=>{$('auth').hidden=!v};
const aMsg=(t,err)=>{$('aMsg').textContent=t;$('aMsg').classList.toggle('err',!!err)};
const deErr=e=>{const m=(e&&e.message||'').toLowerCase();
 if(m.includes('invalid login'))return 'E-Mail oder Passwort stimmt nicht.';
 if(m.includes('not confirmed'))return 'Bitte bestätige zuerst deine E-Mail (Link im Postfach).';
 if(m.includes('already registered'))return 'Für diese E-Mail gibt es schon ein Konto. Melde dich an.';
 if(m.includes('password'))return 'Das Passwort ist zu kurz oder zu einfach.';
 if(m.includes('rate limit'))return 'Zu viele Versuche. Warte ein paar Minuten.';
 return 'Das hat nicht geklappt: '+(e&&e.message||'unbekannter Fehler')};
$('authForm').addEventListener('submit',async e=>{e.preventDefault();if(!sb)return aMsg('Keine Verbindung zum Server.',1);aMsg('Anmelden…');
 const {error}=await sb.auth.signInWithPassword({email:$('aMail').value.trim(),password:$('aPw').value});
 if(error)aMsg(deErr(error),1);else aMsg('')});
$('aSignup').addEventListener('click',async()=>{if(!sb)return aMsg('Keine Verbindung zum Server.',1);
 const email=$('aMail').value.trim(),password=$('aPw').value;
 if(!email||password.length<8)return aMsg('Gib eine E-Mail und ein Passwort mit mindestens 8 Zeichen ein.',1);
 aMsg('Konto wird erstellt…');
 const {data,error}=await sb.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname}});
 if(error)return aMsg(deErr(error),1);
 aMsg(data.session?'Konto erstellt!':'Fast fertig: Öffne die E-Mail von Supabase und tippe auf den Link. Danach meldest du dich hier an.')});
$('aSkip').addEventListener('click',()=>{store.set('selbst-skip',1);showAuth(false);setSync('nur auf diesem Gerät')});
async function signOut(){if(user&&sb){await sb.auth.signOut();toast('Abgemeldet. Deine Daten bleiben gespeichert.')}
 store.set('selbst-skip',0);closeSheet();showAuth(true)}
if(sb){sb.auth.onAuthStateChange((ev,session)=>{user=session?session.user:null;
  if(user){showAuth(false);setTimeout(pull,0)}
  else{ready=false;setSync(store.get('selbst-skip',0)?'nur auf diesem Gerät':'');if(!store.get('selbst-skip',0))showAuth(true)}});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){if(pt){clearTimeout(pt);pushNow()}}else if(key(new Date())===TODAY)pull()});
 addEventListener('online',pull)}
else setSync('offline');

if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').catch(()=>{})}

/* ---------- Mitteilungen ---------- */
/* Bist du in der App, sind alte Mitteilungen auf dem Sperrbildschirm überholt */
async function clearNotes(){try{const r=await navigator.serviceWorker.getRegistration();(await r.getNotifications()).forEach(n=>n.close())}catch(e){}}
clearNotes();document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')clearNotes()});
const NDEF={times:['07:30','10:00','12:30','15:00','17:30','20:00'],weStart:'09:30',strict:true,extra:true};
const N=()=>Object.assign({},NDEF,DB.notify);
const nMsg=(t,err)=>{$('ntMsg').textContent=t;$('ntMsg').classList.toggle('err',!!err)};
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const canPush=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
async function mySub(){if(!canPush())return null;try{const r=await navigator.serviceWorker.ready;return await r.pushManager.getSubscription()}catch(e){return null}}
async function ntRender(){
 const n=N();
 $('ntTimes').innerHTML=n.times.map((t,i)=>'<input type="time" aria-label="Zeit '+(i+1)+'" data-i="'+i+'" value="'+esc(t)+'">').join('');
 $('ntWe').value=n.weStart;$('ntStrict').checked=n.strict!==false;$('ntExtra').checked=n.extra!==false;
 const sub=await mySub(),on=!!sub&&Notification.permission==='granted'&&n.on!==false;
 let state=on?'An auf diesem Gerät':'Aus auf diesem Gerät',hint='';
 if(!canPush())hint=/iPhone|iPad/.test(navigator.userAgent)&&!standalone()?'Auf dem iPhone gehen Mitteilungen nur, wenn du die App über das Symbol auf dem Home-Bildschirm öffnest (nicht in Safari). Und du brauchst iOS 16.4 oder neuer.':'Dieser Browser kann keine Mitteilungen empfangen.';
 else if(typeof Notification!=='undefined'&&Notification.permission==='denied')hint='Mitteilungen sind blockiert. iPhone: Einstellungen › Mitteilungen › Selbstoptimierung › Mitteilungen erlauben.';
 else if(!user)hint='Melde dich zuerst an (Einstellungen › Konto). Der Server braucht dein Konto, um zu wissen, wem er schreibt.';
 $('ntState').textContent=state;$('ntOn').hidden=on;$('ntOff').hidden=!on;$('ntTest').disabled=$('ntTest2').disabled=!on;
 nMsg(hint,!!hint)}
function ntCollect(){const t=[...$('ntTimes').querySelectorAll('input')].map(x=>x.value).filter(Boolean).sort();
 return {times:t.length?t:NDEF.times,weStart:$('ntWe').value||NDEF.weStart,strict:$('ntStrict').checked,extra:$('ntExtra').checked}}
function ntSave(extra){DB.notify=Object.assign({},DB.notify,ntCollect(),extra||{},{tz:Intl.DateTimeFormat().resolvedOptions().timeZone||'Europe/Zurich',u:Date.now()});persist()}
const b64u=s=>{const p='='.repeat((4-s.length%4)%4),b=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(b,c=>c.charCodeAt(0))};
async function ntOn(){
 if(!canPush()){ntRender();return}
 if(!user||!sb){nMsg('Melde dich zuerst an (Einstellungen › Konto).',1);return}
 nMsg('Einen Moment…');
 try{
  const perm=await Notification.requestPermission();
  if(perm!=='granted'){nMsg('Du hast Mitteilungen nicht erlaubt. iPhone: Einstellungen › Mitteilungen › Selbstoptimierung.',1);return}
  const {data,error}=await sb.functions.invoke('push',{body:{action:'key'}});
  if(error||!data||!data.key){let d='';try{d=(await error.context.json()).error||''}catch(_){}
   throw new Error('Server nicht erreichbar. Ist die Funktion «push» in Supabase eingerichtet?'+(d?' (Fehler: '+d+')':''))}
  const reg=await navigator.serviceWorker.ready;
  let sub=await reg.pushManager.getSubscription();
  if(sub&&sub.options&&sub.options.applicationServerKey){const k=new Uint8Array(sub.options.applicationServerKey),w=b64u(data.key);if(k.length!==w.length||k.some((x,i)=>x!==w[i])){await sub.unsubscribe();sub=null}}
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(data.key)});
  const {error:e2}=await sb.from('push_subs').upsert({endpoint:sub.endpoint,user_id:user.id,sub:sub.toJSON()});
  if(e2)throw new Error('Speichern hat nicht geklappt. Ist das SQL für Mitteilungen ausgeführt?');
  ntSave({on:true});await ntRender();nMsg('Eingeschaltet! Tippe auf «Test», um es auszuprobieren.')
 }catch(e){nMsg(e.message||'Das hat nicht geklappt.',1)}}
async function ntOff(){const sub=await mySub();
 if(sub){if(sb&&user)await sb.from('push_subs').delete().eq('endpoint',sub.endpoint);await sub.unsubscribe().catch(()=>{})}
 await ntRender();nMsg('Ausgeschaltet. Auf deinen anderen Geräten bleibt es, wie es ist.')}
async function ntTest(kind){nMsg('Schicke Test…');
 const {data,error}=await sb.functions.invoke('push',{body:{action:'test',kind}});
 nMsg(error||!data||!data.sent?'Der Test hat nicht geklappt. Schalte die Mitteilungen aus und wieder ein.':'Geschickt! Die Mitteilung kommt in ein paar Sekunden.',!!(error||!data||!data.sent))}
function openNotify(){closeSheet();$('nt').hidden=false;ntRender()}
$('ntOn').addEventListener('click',ntOn);
$('ntOff').addEventListener('click',ntOff);
$('ntSave').addEventListener('click',()=>{ntSave();nMsg('Gespeichert. Gilt ab der nächsten Viertelstunde.')});
$('ntTest').addEventListener('click',()=>ntTest('fix'));
$('ntTest2').addEventListener('click',()=>ntTest('check'));
$('ntClose').addEventListener('click',()=>{$('nt').hidden=true});
render();
}
