/* Aufsatz-Werkstatt (Lernen › Englisch): frei schreiben oder ein Blatt fotografieren.
   Der Text liegt als Eintrag «ess» in learn.x.items und ist damit auf Handy und PC gleich.
   Fotos bleiben nur auf dem Gerät (IndexedDB), sie gehen weder auf den Server noch ins Repo.
   Die Korrektur macht nicht die App: Der Aufsatz geht erst weg, wenn er selbst auf «An Claude schicken» tippt. */
window.Essay=function(C){
const {$,esc,ic,TODAY,pl}=C;
/* Themen nur hinten ergänzen */
const TOPICS=[
 'Social media does more harm than good to young people. Do you agree?',
 'Is it better to have a few close friends or many friends?',
 'Describe a day that changed the way you think about something.',
 'Should young people work before they go to university?',
 'Can money make people happy?',
 'What would you change about your school if you were in charge for a year?',
 'Do sports teach us more about life than school does?',
 'Is it a good idea to live abroad for a while when you are young?',
 'Are people more stressed today than they were in the past?',
 'Write about a mistake that taught you something important.',
 'Should everyone learn to cook at school?',
 'What does success mean to you?',
 'Should public transport be free for everyone?',
 'Would you rather be your own boss or work for a big company?',
 'Describe a person who has influenced you and explain why.',
 'Will artificial intelligence make our lives better?',
 'Is it important to have a daily routine?',
 'Should shops be open on Sundays?',
 'What is the best way to learn a language?',
 'Is failure necessary to become good at something?',
 'Do we need to travel far to have a good holiday?'];
/* Jeden Tag ein anderes Thema, gezählt ab dem 27.12.2026 */
const dayN=Math.max(0,Math.round((Date.parse(TODAY+'T00:00:00Z')-Date.UTC(2026,11,27))/864e5));
const all=()=>C.items().filter(x=>x.k==='ess').sort((a,b)=>b.at-a.at);
const words=t=>(String(t||'').match(/\S+/g)||[]).length;
const used=x=>words(x.txt)||x.n;
const touch=matchMedia('(pointer:coarse)').matches;

/* ---------- Fotos, nur auf diesem Gerät ---------- */
let dbp;const idb=()=>dbp=dbp||new Promise((ok,no)=>{const r=indexedDB.open('selbst-fotos',1);r.onupgradeneeded=()=>r.result.createObjectStore('f');r.onsuccess=()=>ok(r.result);r.onerror=()=>{dbp=null;no(r.error)}});
const tx=async(m,f)=>{const d=await idb();return new Promise((ok,no)=>{const t=d.transaction('f',m),r=f(t.objectStore('f'));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error)})};
const loadP=async id=>{try{return await tx('readonly',s=>s.get(id))||[]}catch(e){return []}};
/* Kleiner rechnen, aber so, dass Handschrift lesbar bleibt. Dabei fällt auch der Aufnahmeort aus dem Bild */
const shrink=f=>new Promise((ok,no)=>{const u=URL.createObjectURL(f),i=new Image();i.onerror=()=>{URL.revokeObjectURL(u);no()};i.onload=()=>{const k=Math.min(1,2200/Math.max(i.naturalWidth,i.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(i.naturalWidth*k);c.height=Math.round(i.naturalHeight*k);c.getContext('2d').drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(b=>b?ok(b):no(),'image/jpeg',.85)};i.src=u});

/* ---------- Offener Aufsatz ---------- */
let E=null,ph=[],urls=[],st,sent=false,dirty=false;
const save=()=>{clearTimeout(st);if(!E||!dirty)return;dirty=false;const had=C.it(E.id);if(!had&&!used(E)&&!E.fb)return;C.put(E);C.saveL()};
const leave=()=>{save();urls.forEach(u=>URL.revokeObjectURL(u));urls=[];E=null;ph=[]};
const later=()=>{dirty=true;clearTimeout(st);st=setTimeout(save,500)};
const wt=n=>pl(n,'Wort','Wörter')+(n<140?', Ziel 140 bis 190':n<=190?', genau richtig':', etwas lang');
const ask=()=>'Bitte korrigiere meinen englischen Aufsatz. Ich lerne für Cambridge B2 First. Ich habe bewusst frei geschrieben, ohne den Aufbau zu planen.\n\n1. Zeig jeden Fehler: falsch, richtig, und kurz auf Deutsch warum.\n2. Sag ehrlich, wie nah der Text an B2 ist, nach den vier Cambridge-Kriterien (Content, Communicative Achievement, Organisation, Language).\n3. Nenn meine drei wichtigsten Punkte zum Üben.\n4. Gib mir fünf bessere Wörter oder Wendungen für genau diesen Text.\n\nThema: '+E.t+(words(E.txt)?'\n\nMein Text:\n'+E.txt.trim():'\n\nMein Text steht auf '+(ph.length>1?'den Fotos.':'dem Foto.')+' Schreib ihn zuerst genau so ab, wie er dasteht, mit allen Fehlern.');
const files=()=>ph.map((b,i)=>new File([b],'aufsatz-'+(i+1)+'.jpg',{type:'image/jpeg'}));

function draw(){
 urls.forEach(u=>URL.revokeObjectURL(u));urls=ph.map(b=>URL.createObjectURL(b));
 const w=E.mode!=='foto',other=E.n&&!ph.length,ready=w?words(E.txt):ph.length;
 C.openSheet(C.bh('Aufsatz')
 +(E.own?'<label class="fld" style="margin:0 0 14px">Dein Thema<input class="ivin1" id="esT" lang="en" maxlength="300" value="'+esc(E.t)+'" placeholder="Worüber willst du schreiben?"></label>'
  :'<p class="est" lang="en">'+esc(E.t)+'</p>'+(used(E)?'':'<div class="two lk esl"><button data-act="esNext">Anderes Thema</button><button data-act="esOwn">Eigenes Thema</button></div>'))
 +'<div class="seg es2" role="group" aria-label="Wie willst du üben?"><button data-act="esMode" data-m="txt" class="'+(w?'on':'')+'" aria-pressed="'+w+'">Schreiben</button><button data-act="esMode" data-m="foto" class="'+(w?'':'on')+'" aria-pressed="'+!w+'">Foto</button></div>'
 +(w?'<textarea class="ivin1" id="esTx" rows="12" lang="en" spellcheck="false" autocorrect="off" autocomplete="off" aria-label="Dein Aufsatz" placeholder="Schreib einfach los. Kein Aufbau nötig.">'+esc(E.txt||'')+'</textarea><p class="mu sm" id="esW" style="margin-top:8px">'+wt(words(E.txt))+'</p>'
  :(ph.length?'<div class="esp">'+urls.map((u,i)=>'<div><img src="'+u+'" alt="Foto '+(i+1)+' von deinem Aufsatz"><button data-act="esPd" data-i="'+i+'" aria-label="Foto '+(i+1)+' entfernen">'+ic('x')+'</button></div>').join('')+'</div>'
    :'<p class="mute" style="margin-bottom:12px">'+(other?'Das Foto liegt auf dem Gerät, mit dem du es hinzugefügt hast.':'Schreib auf Papier und fotografier das Blatt gerade von oben, bei gutem Licht.')+'</p>')
   +(ph.length<4?'<label class="btn wide">'+ic('plus')+(ph.length?'Noch eine Seite':'Foto machen oder auswählen')+'<input type="file" id="esF" accept="image/*" multiple class="esv"></label>':''))
 +'<div class="stack2"><button class="btn pri wide" id="esGo" data-act="esSend"'+(ready?'':' disabled')+'>An Claude schicken</button></div>'
 +(sent?'<div class="note esn" role="status"><b>So bekommst du die Korrektur</b><p>'+(sent==='pc'?'Der Auftrag'+(w?' mit deinem Text':'')+' ist kopiert. Öffne Claude und füg ihn mit Strg + V ein.'+(w?'':' Zieh dein Foto dazu in den Chat.'):'Claude antwortet dir in der Claude-App.'+(w?'':' Fehlt dort der Auftrag zum Foto? Er ist kopiert, füg ihn einfach ein.'))+'</p>'+(sent==='pc'?'<a class="btn wide" href="https://claude.ai/new" target="_blank" rel="noopener">Claude öffnen</a>':'')+'</div>'
  :'<p class="mu sm">Die App korrigiert nicht selbst. Claude macht das in einem Chat mit deinem Konto, die Antwort kommt dort.'+(touch?' Wähl nach dem Tippen «Claude» im Teilen-Menü.':'')+(w?'':' Das Foto bleibt sonst nur auf diesem Gerät.')+'</p>')
 +(used(E)?'<details class="note" style="margin-top:14px"'+(E.fb||sent?' open':'')+'><summary>Korrektur aufbewahren</summary><textarea class="ivin1" id="esK" rows="5" aria-label="Korrektur" placeholder="Antwort von Claude hier einfügen, dann findest du sie beim Aufsatz wieder.">'+esc(E.fb||'')+'</textarea></details>':'')
 +(C.it(E.id)?'<button class="linkbtn" data-act="esDel">Aufsatz löschen</button>':''))}
async function open(x,mode){leave();sent=false;E=x;if(mode)E.mode=mode;const id=x.id;const p=x.n?await loadP(id):[];if(E&&E.id===id){ph=p;draw()}}
const fresh=()=>{const n=all().filter(x=>x.date===TODAY).length;return {id:'ess-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),k:'ess',t:TOPICS[(dayN+n)%TOPICS.length],date:TODAY,at:Date.now(),txt:''}};
/* Ein angefangener Aufsatz von heute geht weiter, solange noch keine Korrektur dabei ist */
const start=mode=>{const x=all().find(x=>x.date===TODAY&&!x.sent&&!x.fb);open(x?Object.assign({},x):fresh(),mode)};
async function addP(fs){const id=E.id,list=[...fs].slice(0,4-ph.length),good=[];let bad=0;
 for(const f of list)try{good.push(await shrink(f))}catch(e){bad++}
 if(!E||E.id!==id)return;
 if(good.length){const next=ph.concat(good);try{await tx('readwrite',s=>s.put(next,id))}catch(e){C.toast('Das Foto liess sich nicht speichern. Du kannst es trotzdem jetzt schicken.')}
  if(!E||E.id!==id)return;ph=next;E.n=ph.length;sent=false;dirty=true;save()}
 if(bad)C.toast('Dieses Bild lässt sich nicht öffnen. Nimm ein JPG oder PNG.');draw()}

const ACT={
 esNew:d=>start(d.m),esOpen:d=>{const x=C.it(d.id);if(x)open(Object.assign({},x))},
 esMode:d=>{save();E.mode=d.m;sent=false;draw()},
 esNext:()=>{E.t=TOPICS[(TOPICS.indexOf(E.t)+1)%TOPICS.length];dirty=true;save();draw()},
 esOwn:()=>{E.own=1;E.t='';draw();$('esT').focus()},
 esPd:async d=>{const id=E.id,next=ph.filter((_,i)=>i!==+d.i);ph=next;E.n=next.length;dirty=true;save();draw();try{await tx('readwrite',s=>next.length?s.put(next,id):s.delete(id))}catch(e){}},
 /* Teilen muss direkt auf das Tippen folgen, darum hier nichts abwarten */
 esSend:async()=>{if(!E.t.trim()){C.toast('Schreib zuerst dein Thema auf.');$('esT').focus();return}
  const id=E.id,w=E.mode!=='foto',keep=E.txt;if(!w)E.txt='';const t=ask();E.txt=keep;const o=w?{text:t}:{files:files(),text:t};
  let c=null;try{c=navigator.clipboard.writeText(t).then(()=>true,()=>false)}catch(e){}
  const done=how=>{if(!E||E.id!==id)return;E.sent=Date.now();dirty=true;save();sent=how;draw()};
  if(touch&&navigator.share&&(w||navigator.canShare&&navigator.canShare(o))){try{await navigator.share(o);done('handy');return}catch(e){if(e.name==='AbortError')return}}
  if(c&&await c)done('pc');else C.toast('Kopieren geht hier nicht. Markiere den Text von Hand.')},
 esDel:(d,el)=>{if(!el.dataset.sure){el.dataset.sure=1;el.textContent='Wirklich löschen? Nochmals tippen.';return}
  const id=E.id,x=C.it(id);clearTimeout(st);dirty=false;C.put({id,k:'ess',del:1,c:x.c});C.saveL();tx('readwrite',s=>s.delete(id)).catch(()=>{});E=null;leave();C.closeSheet();C.render();C.toast('Gelöscht.')},
 esAll:()=>C.openSheet(C.bh('Deine Aufsätze')+list(all()))};
document.addEventListener('input',e=>{if(!E)return;const t=e.target;
 if(t.id==='esTx'){E.txt=t.value;const n=words(t.value);$('esW').textContent=wt(n);$('esGo').disabled=!n;later()}
 if(t.id==='esT'){E.t=t.value;later()}
 if(t.id==='esK'){E.fb=t.value;later()}});
document.addEventListener('change',e=>{if(e.target.id==='esF'&&E&&e.target.files.length)addP(e.target.files)});
addEventListener('pagehide',save);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')save()});

const list=l=>l.map(x=>'<button class="se" data-act="esOpen" data-id="'+esc(x.id)+'"><div><b lang="en">'+esc(x.t||'Ohne Thema')+'</b><small>'+esc(C.nice(x.date).replace(/\.$/,''))+', '+(words(x.txt)?pl(words(x.txt),'Wort','Wörter'):pl(x.n||0,'Foto','Fotos'))+'</small></div>'+(x.fb?'<em class="g">Korrigiert</em>':x.sent?'<em>Geschickt</em>':'<em>Entwurf</em>')+ic('right')+'</button>').join('');
/* Kasten auf der Seite «Lernen» */
const box=()=>{const l=all();return '<section class="box2 esb"><h2>Aufsatz schreiben</h2><p class="mu">Frei drauflos auf Englisch, ohne festen Aufbau.</p><div class="two"><button class="go2" data-act="esNew" data-m="txt">Schreiben</button><button class="esf" data-act="esNew" data-m="foto">Foto schicken</button></div>'+list(l.slice(0,2))+(l.length>2?'<button class="linkbtn" data-act="esAll">Alle '+l.length+' zeigen</button>':'')+'</section>'};
return {ACT,box,leave,isOpen:()=>!!E}};
