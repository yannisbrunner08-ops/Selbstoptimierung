/* Interview, Abendfragen und Wochen-Check-in.
   Alle Fragen stehen hier als Liste. Die App zeigt eine Frage pro Bildschirm.
   Antworten landen in DB.profile (Interview) und DB.learn (Abend + Woche),
   so dass später auch eine KI sie lesen kann. */
(function(){
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DAYS=['Mo','Di','Mi','Do','Fr','Sa','So'];
const WEEKDAYS=['Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag','Sonntag'];
const AREAS=['Schule','Körper/Fitness','Ernährung','Schlaf','Freunde','Familie','Geld','Hobbys','Innere Ruhe','Selbstvertrauen'];
const TIMES=['Früh am Morgen','Am Vormittag','Am Nachmittag','Am Abend','Spät in der Nacht'];
const HABITS=[
 {n:'Wasser trinken',d:'2 Liter'},{n:'Genug schlafen',d:'ab 22:30 im Bett'},{n:'Bett machen',d:'gleich nach dem Aufstehen'},
 {n:'Lesen',d:'10 Seiten'},{n:'Draussen gehen',d:'20 Minuten'},{n:'Handy-Zeit begrenzen',d:'unter 3 Stunden'},
 {n:'Gesund essen',d:'1 Portion Gemüse'},{n:'Dehnen',d:'5 Minuten'},{n:'Dankbarkeit aufschreiben',d:'3 Dinge'},
 {n:'Atmen / Meditation',d:'5 Minuten'},{n:'Zimmer aufräumen',d:'5 Minuten'},{n:'Vokabeln',d:'15 Wörter'}];
const g=(G,k,f)=>(G&&G[k])||f;
const gname=G=>'«'+g(G,'short',g(G,'title','dein Ziel'))+'»';

/* ---------- Die Fragen ----------
   t = Typ, q = Frage, h = Hilfe, l = kurzer Name für die Zusammenfassung,
   if = nur zeigen, wenn …, o = Antwortmöglichkeiten, other = eigenes Feld erlaubt */
const CH=[
{id:'alltag',n:'Über dich und deinen Alltag',min:6,intro:'Zuerst lerne ich dich und deinen normalen Tag kennen. Je genauer du antwortest, desto besser passt die App von Anfang an.',qs:[
 {id:'name',t:'text',q:'Wie soll dich die App nennen?',l:'Name',ph:'Dein Vorname'},
 {id:'age',t:'num',q:'Wie alt bist du?',l:'Alter',min:10,max:99,unit:'Jahre'},
 {id:'doing',t:'choice',q:'Was machst du gerade?',l:'Ausbildung',o:['BM während der Lehre (BM 1)','BM nach der Lehre (BM 2)','Lehre ohne BM','Gymnasium','Job'],other:1},
 {id:'doingDetail',t:'text',q:'Welche Richtung oder welcher Betrieb?',l:'Richtung',ph:'z.B. Wirtschaft, KV'},
 {id:'schoolDays',t:'days',q:'An welchen Tagen hast du Schule?',l:'Schultage'},
 {id:'workDays',t:'days',q:'An welchen Tagen arbeitest du?',l:'Arbeitstage',h:'Lass leer, wenn du nicht arbeitest.'},
 {id:'commute',t:'num',q:'Wie lange ist dein Weg zur Schule oder Arbeit (eine Richtung)?',l:'Arbeitsweg',min:0,max:240,unit:'Minuten'},
 {id:'wake',t:'form',q:'Wann stehst du normalerweise auf?',l:'Aufstehen',f:[{k:'school',l:'Schultag',t:'time'},{k:'we',l:'Wochenende',t:'time'}]},
 {id:'bed',t:'form',q:'Wann gehst du normalerweise ins Bett?',l:'Bettzeit',f:[{k:'school',l:'Vor einem Schultag',t:'time'},{k:'we',l:'Am Wochenende',t:'time'}]},
 {id:'sleepQ',t:'scale',q:'Wie gut schläfst du?',l:'Schlaf',lo:'sehr schlecht',hi:'sehr gut'},
 {id:'sleepWhy',t:'multi',q:'Was ist beim Schlafen schwierig?',l:'Schlafproblem',if:A=>A.sleepQ&&A.sleepQ<=6,o:['Ich schlafe schlecht ein','Ich wache nachts auf','Ich schlafe zu kurz','Ich bin morgens trotzdem müde','Ich bin lange am Handy im Bett'],other:1},
 {id:'awake',t:'choice',q:'Wann am Tag bist du am wachsten?',l:'Wach',o:TIMES},
 {id:'tired',t:'choice',q:'Und wann bist du am müdesten?',l:'Müde',o:TIMES},
 {id:'learnPlace',t:'multi',q:'Wo kannst du am besten lernen?',l:'Lernort',o:['Mein Zimmer','Bibliothek','Im Zug oder Bus','In der Schule','Café','Bei Freunden'],other:1},
 {id:'screen',t:'num',q:'Wie viele Stunden bist du pro Tag am Handy?',l:'Bildschirmzeit',min:0,max:16,unit:'Stunden',h:'Steht im iPhone unter Einstellungen › Bildschirmzeit.'},
 {id:'apps',t:'text',q:'Welche 3 Apps fressen am meisten Zeit?',l:'Zeitfresser',ph:'z.B. TikTok, Instagram, YouTube'},
 {id:'breakfast',t:'choice',q:'Frühstückst du?',l:'Frühstück',o:['Jeden Tag','Manchmal','Nie']},
 {id:'fastfood',t:'num',q:'Wie oft isst du Fast Food pro Woche?',l:'Fast Food',min:0,max:21,unit:'mal'},
 {id:'drink',t:'choice',q:'Wie viel trinkst du ungefähr pro Tag?',l:'Trinken',o:['Unter 1 Liter','1 bis 1,5 Liter','1,5 bis 2 Liter','Über 2 Liter']},
 {id:'free',t:'long',q:'Was machst du in deiner Freizeit am liebsten?',l:'Freizeit'},
 {id:'extra',t:'long',q:'Gibt es noch etwas Wichtiges in deinem Alltag, das die App wissen sollte?',l:'Sonst noch',h:'Alles ist erlaubt. Zum Beispiel ein Nebenjob, eine Verletzung oder ein grosses Ereignis.'}]},

{id:'stand',n:'Wo du heute stehst',min:5,intro:'Jetzt schauen wir, wie zufrieden du gerade mit den wichtigsten Bereichen deines Lebens bist. Sei ehrlich, niemand ausser dir sieht das.',qs:[
 ...AREAS.map((a,i)=>({id:'rate'+i,t:'scale',q:'Wie zufrieden bist du gerade mit: '+a+'?',l:a,lo:'gar nicht',hi:'total'})),
 {id:'focusArea',t:'choice',q:'Welcher Bereich soll sich in einem Jahr am meisten verändert haben?',l:'Fokus-Bereich',o:AREAS},
 {id:'goodYear',t:'long',q:'Was lief im letzten Jahr richtig gut?',l:'Lief gut'},
 {id:'badYear',t:'long',q:'Was lief nicht gut?',l:'Lief nicht gut'},
 {id:'quitOften',t:'long',q:'Was hast du schon oft angefangen und wieder aufgegeben?',l:'Oft aufgegeben'},
 {id:'quitWhy',t:'multi',q:'Warum hast du jeweils aufgehört?',l:'Grund',if:A=>A.quitOften,o:['Keine Zeit','Keine Lust mehr','Zu schwer','Vergessen','Kein Ergebnis gesehen','Zu viel auf einmal'],other:1},
 {id:'helped',t:'long',q:'Was hat dir früher geholfen, dranzubleiben?',l:'Hilft dir'}]},

{id:'ziele',n:'Deine Langzeitziele',min:10,goals:1,intro:'Jetzt kommen deine grossen Ziele, zum Beispiel Prüfungen oder Projekte. Für jedes Ziel stelle ich dir genaue Fragen. Daraus entstehen deine Countdowns, deine Tagesliste und deine Sätze.',qs:[
 {id:'title',t:'text',q:(A,G,i)=>i?'Wie heisst dein nächstes Ziel?':'Wie heisst dein wichtigstes Ziel?',l:'Ziel',ph:'z.B. Englisch B2 First'},
 {id:'short',t:'text',q:'Kurzer Name für die Startseite',h:'Höchstens 12 Zeichen, damit er auf die Kachel passt.',max:12,ph:'z.B. B2'},
 {id:'area',t:'choice',q:G=>'Zu welchem Bereich gehört '+gname(G)+'?',o:AREAS},
 {id:'date',t:'date',q:G=>'Bis wann willst du '+gname(G)+' erreichen?',l:'Datum',h:'Das echte Datum, z.B. der Prüfungstag.'},
 {id:'start',t:'date',q:'Seit wann arbeitest du daran?',h:'Daraus rechnet die App deinen Fortschrittsbalken.'},
 {id:'measure',t:'text',q:'Woran merkst du genau, dass du es geschafft hast?',l:'Geschafft, wenn',ph:'z.B. Note 5 oder besser'},
 {id:'why',t:'long',q:G=>'Warum willst du '+gname(G)+'?'},
 {id:'why2',t:'long',q:'Und warum ist dir das wichtig?',h:'Geh eine Ebene tiefer. Hier steckt meistens der echte Grund.'},
 {id:'feel',t:'text',q:'Wie fühlst du dich, wenn du es geschafft hast?',h:'1 bis 3 Wörter.',ph:'z.B. stolz, frei, erleichtert'},
 {id:'fail',t:'long',q:'Was passiert, wenn du es nicht schaffst?'},
 {id:'now',t:'slider',q:'Wie weit bist du heute?',min:0,max:100,step:5,unit:'%',def:0},
 {id:'did',t:'long',q:'Was hast du dafür schon gemacht?'},
 {id:'miles',t:'form',q:'Gibt es Zwischenziele auf dem Weg?',h:'Bis zu 3, mit Datum. Zum Beispiel eine Probeprüfung.',f:[{k:'m1',l:'Zwischenziel 1'},{k:'d1',l:'Datum',t:'date'},{k:'m2',l:'Zwischenziel 2'},{k:'d2',l:'Datum',t:'date'},{k:'m3',l:'Zwischenziel 3'},{k:'d3',l:'Datum',t:'date'}]},
 {id:'step',t:'text',q:'Was ist der kleinste Schritt, den du an einem normalen Tag machen kannst?',l:'Tagesschritt',h:'Dieser Schritt kommt in deine Tagesliste.',ph:'z.B. 15 Minuten Reading üben'},
 {id:'hours',t:'num',q:'Wie viele Stunden pro Woche willst du investieren?',min:0,max:60,unit:'Std./Woche'},
 {id:'when',t:'choice',q:'Zu welcher Tageszeit arbeitest du am besten daran?',o:TIMES},
 {id:'inner',t:'text',q:'Was in dir könnte dich aufhalten?',ph:'z.B. Aufschieben, Zweifel, Müdigkeit'},
 {id:'outer',t:'text',q:'Was von aussen könnte dich aufhalten?',ph:'z.B. Arbeit, Termine, Freunde'},
 {id:'ifthen',t:'form',q:'Dein Plan für diesen Moment:',h:'Ein Wenn-dann-Plan hilft nachweislich, dranzubleiben.',f:[{k:'w',l:'Wenn …',ph:'ich nach der Schule müde bin'},{k:'d',l:'dann …',ph:'mache ich nur 10 Minuten'}]},
 {id:'more',t:'choice',q:'Hast du noch ein Ziel?',if:(A,G,i)=>i<4,o:['Ja, noch ein Ziel','Nein, das sind alle'],keep:1}]},

{id:'gewohnheiten',n:'Gewohnheiten und Tagesliste',min:7,intro:'Jetzt bauen wir deine Tagesliste: kleine Dinge, die du jeden Tag abhakst, und dein Minimum für schlechte Tage.',qs:[
 {id:'habits',t:'multi',q:'Welche kleinen Dinge willst du jeden Tag abhaken?',l:'Tägliche Dinge',o:HABITS.map(h=>h.n),other:1,h:'Wähle lieber wenige, die du wirklich machst.'},
 {id:'habitAmt',t:'amounts',q:'Wie viel genau?',h:'So weisst du jeden Tag, wann es zählt.',if:A=>A.habits&&A.habits.length},
 {id:'quit',t:'text',q:'Was willst du dir abgewöhnen?',l:'Abgewöhnen',ph:'z.B. Handy im Bett'},
 {id:'quitWhen',t:'long',q:A=>'In welchen Momenten passiert «'+A.quit+'» meistens?',if:A=>A.quit},
 {id:'quitInstead',t:'text',q:'Was könntest du in diesem Moment stattdessen tun?',if:A=>A.quit},
 {id:'sport',t:'text',q:'Welchen Sport machst du oder willst du machen?',l:'Sport',ph:'z.B. Fitness, Joggen, Fussball'},
 {id:'sportFreq',t:'form',q:'Wie oft und wie lange?',if:A=>A.sport,f:[{k:'n',l:'Mal pro Woche',t:'num'},{k:'min',l:'Minuten pro Mal',t:'num'}]},
 {id:'sportDays',t:'days',q:'An welchen Tagen?',l:'Sporttage',if:A=>A.sport},
 {id:'sportInt',t:'choice',q:'Wie anstrengend soll es sein?',if:A=>A.sport,o:['Locker','Mittel','Hart']},
 {id:'morningNow',t:'long',q:'Wie sieht deine Morgenroutine heute aus?'},
 {id:'morningWant',t:'long',q:'Wie soll sie aussehen?'},
 {id:'eveningNow',t:'long',q:'Wie sieht deine Abendroutine heute aus?'},
 {id:'eveningWant',t:'long',q:'Wie soll sie aussehen?'},
 {id:'cap',t:'slider',q:'Wie viele Aufgaben pro Tag sind für dich realistisch?',l:'Aufgaben pro Tag',min:3,max:15,step:1,def:8,h:'Die App lernt später selbst, wie viel du wirklich schaffst.'},
 {id:'minimum',t:'multi',q:'Was ist dein Minimum an einem schlechten Tag?',l:'Minimum',h:'1 bis 2 Aufgaben, die immer gehen. Am Minimaltag zeigt die App nur diese.',o:'tasks'},
 {id:'weight',t:'choice',q:'Was soll am meisten Punkte geben?',l:'Mehr Punkte für',o:['Schritte für meine Ziele','Sport','Gewohnheiten','Alles gleich']}]},

{id:'woche',n:'Woche und Belastung',min:7,intro:'Hier geht es um deine Woche: wie voll sie ist, was dich stresst und was dir Energie gibt. Daraus berechnet die App deine Belastungsanzeige.',qs:[
 {id:'weekHours',t:'form',q:'Wie viele Stunden Schule oder Arbeit hast du an jedem Tag?',l:'Stunden pro Tag',f:DAYS.map((d,i)=>({k:'d'+i,l:WEEKDAYS[i],t:'num'}))},
 {id:'activities',t:'form',q:'Hast du noch einen Nebenjob, Verein oder Training?',f:[{k:'what',l:'Was?'},{k:'h',l:'Stunden pro Woche',t:'num'}]},
 {id:'exams',t:'long',q:'Gibt es Prüfungsphasen, die du schon kennst?',l:'Prüfungsphasen',h:'Mit ungefährem Datum.'},
 {id:'holidays',t:'long',q:'Wann hast du Ferien?',l:'Ferien'},
 {id:'lazy',t:'choice',q:'Welcher Tag soll dein lockerer Tag sein?',l:'Lockerer Tag',h:'An diesem Tag schlägt die App nur dein Minimum vor.',o:WEEKDAYS.concat(['Keiner'])},
 {id:'exhaust',t:'scale',q:'Wie erschöpft bist du nach einer normalen Woche?',l:'Erschöpfung',lo:'gar nicht',hi:'total kaputt'},
 {id:'pressure',t:'scale',q:'Wie viel Druck spürst du gerade?',l:'Druck',lo:'kein Druck',hi:'extrem'},
 {id:'signals',t:'multi',q:'Woran merkst du zuerst, dass es zu viel wird?',l:'Stress-Signale',o:['Ich schlafe schlecht','Ich bin gereizt','Kopfweh','Ich schiebe alles auf','Ich esse ungesund','Ich ziehe mich zurück'],other:1},
 {id:'calm',t:'long',q:'Was hilft dir, runterzukommen?',l:'Runterkommen'},
 {id:'recharge',t:'long',q:'Was lädt deine Batterie auf?',l:'Lädt auf'},
 {id:'drain',t:'long',q:'Was raubt dir am meisten Energie?',l:'Raubt Energie'},
 {id:'planTime',t:'time',q:'Um wie viel Uhr willst du am Sonntag deinen Wochen-Check-in machen?',l:'Check-in',def:'18:00'},
 {id:'lock',t:'choice',q:'Soll die App am Sonntagabend gesperrt sein, bis der Check-in gemacht ist?',o:['Ja, sperren bis erledigt','Nein, nur erinnern']},
 {id:'freeEvenings',t:'num',q:'Wie viele freie Abende pro Woche brauchst du?',l:'Freie Abende',min:0,max:7,unit:'Abende'}]},

{id:'ticken',n:'Wie du tickst',min:6,intro:'Jetzt geht es darum, wie du funktionierst. So kann die App richtig mit dir reden und dich motivieren.',qs:[
 {id:'chrono',t:'choice',q:'Bist du eher Morgen- oder Abendmensch?',l:'Typ',o:['Morgenmensch','Abendmensch','Weiss nicht']},
 {id:'motivate',t:'multi',q:'Was motiviert dich am meisten?',l:'Motiviert dich',o:['Punkte','Streak','Fortschrittsbalken','Lob','Belohnungen','Die Sätze']},
 {id:'setback',t:'choice',q:'Was machst du nach einem schlechten Tag?',l:'Nach Rückschlag',o:['Ich gebe schnell auf','Ich ärgere mich, mache aber weiter','Ich mache am nächsten Tag einfach weiter']},
 {id:'tone',t:'choice',q:'Wie soll die App mit dir reden?',l:'Tonfall',o:['Streng wie ein Coach','Locker wie ein Kollege','Neutral und sachlich']},
 {id:'reward',t:'text',q:'Womit belohnst du dich nach einer guten Woche?',l:'Belohnung',ph:'z.B. Kino, Lieblingsessen'},
 {id:'idols',t:'long',q:'Hast du Vorbilder? Wen und warum?',l:'Vorbilder'},
 {id:'strengths',t:'form',q:'Deine 3 grössten Stärken?',l:'Stärken',f:[{k:'a',l:'1.'},{k:'b',l:'2.'},{k:'c',l:'3.'}]},
 {id:'weak',t:'form',q:'Deine 3 grössten Schwächen?',l:'Schwächen',f:[{k:'a',l:'1.'},{k:'b',l:'2.'},{k:'c',l:'3.'}]},
 {id:'procrast',t:'text',q:'Was schiebst du am meisten auf?',l:'Schiebst du auf'},
 {id:'procrastWhy',t:'multi',q:'Warum, glaubst du, schiebst du das auf?',if:A=>A.procrast,o:['Es ist langweilig','Ich weiss nicht, wo anfangen','Angst, es schlecht zu machen','Das Handy lenkt ab','Ich bin zu müde'],other:1},
 {id:'learnStyle',t:'multi',q:'Wie lernst du am liebsten?',l:'Lernstil',o:['Lesen','Hören','Schreiben','Jemandem erklären','Karteikarten','Videos']},
 {id:'focus',t:'choice',q:'Wie lange kannst du am Stück konzentriert arbeiten?',l:'Konzentration',o:['Unter 15 Minuten','15 bis 30 Minuten','30 bis 60 Minuten','Über eine Stunde']},
 {id:'together',t:'choice',q:'Arbeitest du lieber allein oder mit anderen?',o:['Allein','Mit anderen','Beides']}]},

{id:'selbstbild',n:'Selbstbild und Sätze',min:8,intro:'Zum Schluss geht es um dich selbst. Aus deinen Antworten schreibt die App deine Sätze «Ich bin froh und dankbar …», die du über den Tag siehst.',qs:[
 {id:'words',t:'form',q:'Wie willst du in einem Jahr sein? 3 Wörter.',l:'In einem Jahr',f:[{k:'a',l:'1.',ph:'z.B. ruhig'},{k:'b',l:'2.',ph:'z.B. diszipliniert'},{k:'c',l:'3.',ph:'z.B. fit'}]},
 {id:'five',t:'long',q:'Wer willst du in 5 Jahren sein?',l:'In 5 Jahren'},
 {id:'perfectDay',t:'long',q:'Beschreib einen perfekten normalen Tag in einem Jahr.',l:'Perfekter Tag'},
 {id:'grateful',t:'form',q:'Für welche 3 Dinge bist du jetzt schon dankbar?',l:'Dankbar für',f:[{k:'a',l:'1.',ph:'z.B. meine Familie'},{k:'b',l:'2.'},{k:'c',l:'3.'}]},
 {id:'proud',t:'text',q:'Worauf bist du stolz, das du schon geschafft hast?',l:'Stolz auf',ph:'z.B. die Aufnahmeprüfung'},
 {id:'belief',t:'text',q:'Welcher Gedanke über dich bremst dich am meisten?',ph:'z.B. Ich bin nicht diszipliniert'},
 {id:'beliefNew',t:'text',q:'Was wäre ein glaubwürdiger Gegensatz dazu?',if:A=>A.belief,h:'Nicht übertreiben, er muss sich echt anfühlen. Zum Beispiel: «Ich werde jeden Tag ein bisschen disziplinierter.»'},
 {id:'sentPick',t:'pick',q:'Wähle deine 6 Sätze aus',h:'Die App hat sie aus deinen Antworten geschrieben. 6 sind schon gewählt: Tippe einen an, um ihn abzuwählen, und dann einen anderen, um zu tauschen.'},
 {id:'sentEdit',t:'sentEdit',q:'Passe deine Sätze an',h:'Ändere jedes Wort, bis der Satz für dich echt klingt.',if:A=>A.sentPick&&A.sentPick.length}]},

{id:'skills',n:'Skills',min:2,intro:'Jede Woche zieht die App einen zufälligen Skill. Hier sagst du, was dich interessiert.',qs:[
 {id:'skillAreas',t:'multi',q:'Welche Bereiche interessieren dich?',l:'Skill-Bereiche',o:['Körper','Kopf und Lernen','Menschen','Praktisches','Kreatives','Geld']},
 {id:'skillWant',t:'text',q:'Was wolltest du schon lange mal lernen?',l:'Willst lernen'},
 {id:'skillNo',t:'text',q:'Was auf keinen Fall?',l:'Auf keinen Fall'},
 {id:'skillMin',t:'slider',q:'Wie viele Minuten pro Tag darf der Skill brauchen?',l:'Skill-Zeit',min:5,max:30,step:5,unit:'Min.',def:10}]}
];

/* ---------- Satz-Vorschläge aus den Antworten ---------- */
const S='Ich bin froh und dankbar, dass ';
const trimDot=s=>String(s||'').trim().replace(/[.!]+$/,'');
const lc=s=>{s=trimDot(s);return s.charAt(0).toLowerCase()+s.slice(1)};
function gen(P){
 const A=P.a||{},out=[];
 (P.goals||[]).forEach(G=>{
  if(!G.title)return;
  const fw=trimDot(G.feel).split(/\s*(?:,|\bund\b)\s*/).filter(Boolean),f=fw.length>1?fw.slice(0,-1).join(', ')+' und '+fw[fw.length-1]:fw[0];
  out.push(S+'ich '+trimDot(G.title)+' geschafft habe'+(f?' und mich '+f+' fühle':'')+'.');
  if(G.step)out.push(S+'ich jeden Tag für '+g(G,'short',G.title)+' dranbleibe: '+lc(G.step)+'.');
  if(G.step)out.push(S+'ich ein Mensch bin, der jeden Tag liefert: '+lc(G.step)+'. Jedes Mal ist ein Beweis.');
  if(G.measure)out.push(S+'ich bei '+g(G,'short',G.title)+' mein Ziel erreiche: '+trimDot(G.measure)+'.');
  if(G.ifthen&&G.ifthen.w&&G.ifthen.d)out.push('Ich bin froh und dankbar, dass ich weiss: Wenn '+lc(G.ifthen.w)+', dann '+lc(G.ifthen.d)+'.');
 });
 const w=A.words?[A.words.a,A.words.b,A.words.c].filter(Boolean).map(lc):[];
 if(w.length)out.push(S+'ich jeden Tag ein Stück '+(w.length>1?w.slice(0,-1).join(', ')+' und '+w[w.length-1]:w[0])+' werde.');
 if(A.beliefNew)out.push('Ich bin froh und dankbar: '+trimDot(A.beliefNew)+'.');
 if(A.proud)out.push(S+'ich schon '+lc(A.proud)+' geschafft habe. Ich kann das wieder.');
 if(A.grateful)[A.grateful.a,A.grateful.b,A.grateful.c].filter(Boolean).slice(0,2).forEach(x=>out.push('Ich bin froh und dankbar für '+lc(x)+'.'));
 out.push(S+'ich jeden Tag ein bisschen besser werde.');
 out.push(S+'ich müde sein darf und trotzdem eine kleine Sache erledige.');
 out.push('Ich bin froh und dankbar für alles, was ich heute geschafft habe.');
 return [...new Set(out)].slice(0,12);
}

/* ---------- Anzeige ---------- */
let ctx=null; /* {getP,getL,save,onDone,tasks} */
let run=null; /* laufender Ablauf */
const $=id=>document.getElementById(id);
function shell(){
 if($('iv'))return;
 const d=document.createElement('div');d.id='iv';d.className='iv';d.hidden=true;
 d.innerHTML='<div class="ivin"><div class="ivbar"><button class="back" id="ivBack" aria-label="Zurück"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button><div class="ivtitle" id="ivTitle"></div><button class="back" id="ivClose" aria-label="Pausieren und schliessen"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="ivprog"><i id="ivProg"></i></div><div class="ivbody" id="ivBody"></div><div class="ivfoot" id="ivFoot"><button class="btn pri wide" id="ivNext">Weiter</button><button class="linkbtn" id="ivSkip">Überspringen</button></div></div>';
 document.body.appendChild(d);
 $('ivBack').onclick=()=>run&&run.back();
 $('ivClose').onclick=()=>{if(run&&run.close)run.close();else hide()};
 $('ivNext').onclick=()=>run&&run.next(false);
 $('ivSkip').onclick=()=>run&&run.next(true);
 $('ivBody').addEventListener('click',e=>{
  const o=e.target.closest('.opt');if(!o||!run)return;
  const box=o.parentElement,multi=box.dataset.multi==='1',max=+box.dataset.max||0;
  if(multi){if(!o.classList.contains('on')&&max&&box.querySelectorAll('.opt.on').length>=max){toast2('Höchstens '+max+'.');return}o.classList.toggle('on')}
  else{box.querySelectorAll('.opt').forEach(x=>x.classList.toggle('on',x===o));
   if(box.dataset.auto==='1'&&!o.dataset.other)setTimeout(()=>run&&run.next(false),180)}
  const oth=box.parentElement.querySelector('.othin');if(oth&&o.dataset.other){oth.hidden=!o.classList.contains('on');if(!oth.hidden)oth.focus()}
 });
 $('ivBody').addEventListener('input',e=>{if(e.target.type==='range'){const o=e.target.parentElement.querySelector('output');if(o)o.textContent=e.target.value+(e.target.dataset.unit?' '+e.target.dataset.unit:'')}});
 $('ivBody').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'&&run){e.preventDefault();run.next(false)}});
}
const toast2=m=>{const t=document.getElementById('toast');if(!t)return;t.textContent=m;t.classList.add('on');clearTimeout(toast2.t);toast2.t=setTimeout(()=>t.classList.remove('on'),2200)};
function show(){shell();$('iv').hidden=false;document.body.style.overflow='hidden'}
function hide(){if($('iv'))$('iv').hidden=true;document.body.style.overflow='';run=null}
const val=(q,A,G,i)=>typeof q==='function'?q(A,G,i):q;

/* Eingabefeld für eine Frage bauen */
function field(q,v,A,G,i){
 const opts=o=>o.map(x=>typeof x==='string'?{v:x,l:x}:x);
 switch(q.t){
 case 'text':return '<input class="ivin1" id="ivF" maxlength="'+(q.max||120)+'" placeholder="'+esc(q.ph||'')+'" value="'+esc(v||'')+'">';
 case 'long':return '<textarea class="ivin1" id="ivF" rows="4" placeholder="'+esc(q.ph||'Schreib so viel du willst')+'">'+esc(v||'')+'</textarea>';
 case 'num':return '<div class="ivnum"><input class="ivin1" id="ivF" type="number" inputmode="numeric" min="'+(q.min||0)+'" max="'+(q.max||999)+'" value="'+(v==null?'':esc(v))+'"><span>'+esc(q.unit||'')+'</span></div>';
 case 'date':return '<input class="ivin1" id="ivF" type="date" value="'+esc(v||'')+'">';
 case 'time':return '<input class="ivin1" id="ivF" type="time" value="'+esc(v||q.def||'')+'">';
 case 'slider':{const x=v==null?q.def:v;return '<div class="ivslide"><output>'+x+(q.unit?' '+esc(q.unit):'')+'</output><input id="ivF" type="range" min="'+q.min+'" max="'+q.max+'" step="'+(q.step||1)+'" value="'+x+'" data-unit="'+esc(q.unit||'')+'"></div>'}
 case 'scale':return '<div class="ivscale" data-auto="1">'+[1,2,3,4,5,6,7,8,9,10].map(n=>'<button class="opt'+(v===n?' on':'')+'" data-v="'+n+'">'+n+'</button>').join('')+'</div><div class="ivlohi"><span>'+esc(q.lo||'')+'</span><span>'+esc(q.hi||'')+'</span></div>';
 case 'days':{const a=v||[];return '<div class="ivdays" data-multi="1">'+DAYS.map((d,n)=>'<button class="opt'+(a.includes(n)?' on':'')+'" data-v="'+n+'">'+d+'</button>').join('')+'</div>'}
 case 'choice':case 'multi':case 'pick':{
  let o=q.t==='pick'?gen(ctx.getP()).map(x=>({v:x,l:x})):q.o==='tasks'?ctx.tasks().map(t=>({v:t.id,l:t.t})):opts(val(q.o,A,G,i));
  const multi=q.t!=='choice',sel=multi?(v||[]):[v];
  const known=o.map(x=>x.v),otherV=multi?(sel.find(x=>!known.includes(x))||''):(v&&!known.includes(v)?v:'');
  if(q.t==='pick'&&!v){sel.length=0;o.slice(0,6).forEach(x=>sel.push(x.v))}
  let h='<div class="ivopts'+(q.t==='pick'?' long':'')+'" data-multi="'+(multi?1:0)+'" data-auto="'+(multi?0:1)+'"'+(q.t==='pick'?' data-max="6"':'')+'>'+o.map(x=>'<button class="opt'+(sel.includes(x.v)?' on':'')+'" data-v="'+esc(x.v)+'">'+esc(x.l)+'</button>').join('');
  if(q.other)h+='<button class="opt'+(otherV?' on':'')+'" data-other="1">Anderes …</button>';
  h+='</div>';if(q.other)h+='<input class="ivin1 othin" placeholder="Schreib es hier hin" value="'+esc(otherV)+'"'+(otherV?'':' hidden')+'>';
  if(q.o==='tasks'&&!o.length)h='<p class="ivh">Noch keine Aufgaben. Überspring diese Frage, du kannst sie später ergänzen.</p>';
  return h}
 case 'form':{const o=v||{};return '<div class="ivform">'+q.f.map(f=>'<label>'+esc(f.l)+'<input data-k="'+f.k+'" '+(f.t==='num'?'type="number" inputmode="numeric"':f.t==='date'?'type="date"':f.t==='time'?'type="time"':'')+' placeholder="'+esc(f.ph||'')+'" value="'+esc(o[f.k]==null?'':o[f.k])+'"></label>').join('')+'</div>'}
 case 'amounts':{const o=v||{};return '<div class="ivform">'+(A.habits||[]).map(n=>{const d=(HABITS.find(h=>h.n===n)||{}).d||'';return '<label>'+esc(n)+'<input data-k="'+esc(n)+'" placeholder="'+esc(d)+'" value="'+esc(o[n]==null?d:o[n])+'"></label>'}).join('')+'</div>'}
 case 'sentEdit':{const a=(ctx.getP().sentences&&ctx.getP().sentences.length?ctx.getP().sentences:A.sentPick)||[];return '<div class="ivform">'+a.map((s,n)=>'<label>Satz '+(n+1)+'<textarea data-k="'+n+'" rows="2">'+esc(s)+'</textarea></label>').join('')+'</div>'}
 }return ''}

/* Antwort aus dem Feld lesen */
function read(q){
 const b=$('ivBody'),F=$('ivF');
 switch(q.t){
 case 'text':case 'long':case 'date':case 'time':return F.value.trim()||undefined;
 case 'num':return F.value===''?undefined:+F.value;
 case 'slider':return +F.value;
 case 'scale':{const o=b.querySelector('.opt.on');return o?+o.dataset.v:undefined}
 case 'days':{const a=[...b.querySelectorAll('.opt.on')].map(o=>+o.dataset.v);return a.length?a:undefined}
 case 'choice':case 'multi':case 'pick':{
  const on=[...b.querySelectorAll('.opt.on')],oth=b.querySelector('.othin');
  const a=on.filter(o=>!o.dataset.other).map(o=>o.dataset.v);
  if(on.some(o=>o.dataset.other)&&oth&&oth.value.trim())a.push(oth.value.trim());
  if(q.t==='choice')return a[0];return a.length?a:undefined}
 case 'form':case 'amounts':{const o={};let any=0;b.querySelectorAll('[data-k]').forEach(x=>{const v=x.value.trim();if(v!==''){o[x.dataset.k]=x.type==='number'?+v:v;any=1}});return any?o:undefined}
 case 'sentEdit':return [...b.querySelectorAll('[data-k]')].map(x=>x.value.trim()).filter(Boolean);
 }}

const fmt=v=>v==null?'':Array.isArray(v)?v.map(x=>typeof x==='number'?DAYS[x]:x).join(', '):typeof v==='object'?Object.values(v).filter(x=>x!==''&&x!=null).join(', '):String(v);

/* ---------- Ein Interview-Kapitel durchgehen ---------- */
function steps(ch,P){
 const A=P.a,out=[{k:'intro'}];
 if(ch.goals){
  if(!P.goals.length)P.goals.push({});
  for(let i=0;i<P.goals.length;i++){
   const G=P.goals[i];
   ch.qs.forEach(q=>{if(!q.if||q.if(A,G,i))out.push({q,gi:i})});
   if(G.more!=='Ja, noch ein Ziel')break;
  }
 }else ch.qs.forEach(q=>{if(!q.if||q.if(A))out.push({q})});
 out.push({k:'end'});return out}

function openChapter(ci,startAt){
 const P=ctx.getP(),ch=CH[ci];
 let pos=startAt!=null?startAt:(P.pos[ch.id]||0);
 const getV=s=>s.gi!=null?P.goals[s.gi][s.q.id]:P.a[s.q.id];
 const setV=(s,v)=>{const o=s.gi!=null?P.goals[s.gi]:P.a;if(v===undefined)delete o[s.q.id];else o[s.q.id]=v;
  if(s.q.id==='sentEdit'&&v)P.sentences=v;
  if(s.q.id==='sentPick'&&v&&!(P.sentences&&P.sentences.length===v.length&&P.sentences.every((x,n)=>x===v[n])))P.sentences=v.slice()};
 function render(){
  const st=steps(ch,P);if(pos>=st.length)pos=st.length-1;if(pos<0)pos=0;
  const s=st[pos],A=P.a;show();
  $('ivTitle').innerHTML='<small>Kapitel '+(ci+1)+' von '+CH.length+'</small>'+esc(ch.n);
  $('ivProg').style.width=(pos/(st.length-1)*100).toFixed(0)+'%';
  $('ivBack').style.visibility=pos?'visible':'hidden';
  $('ivSkip').hidden=!s.q;
  if(s.k==='intro'){
   $('ivBody').innerHTML='<div class="ivbig">'+(ci+1)+'</div><h2>'+esc(ch.n)+'</h2><p class="ivh">'+esc(ch.intro)+'</p><p class="ivh">Dauer: etwa '+ch.min+' Minuten. Du kannst jederzeit mit × pausieren, die App merkt sich, wo du warst.</p>';
   $('ivNext').textContent=P.done[ch.id]?'Antworten ansehen und ändern':'Los geht’s';
  }else if(s.k==='end'){
   const lines=[];
   if(ch.goals)P.goals.filter(G=>G.title).forEach(G=>lines.push(esc(G.title)+(G.date?' · bis '+new Date(G.date).toLocaleDateString('de-CH'):'')+(G.step?'<br><small>Jeden Tag: '+esc(G.step)+'</small>':'')));
   else ch.qs.forEach(q=>{const v=A[q.id];if(q.l&&v!=null&&fmt(v))lines.push('<b>'+esc(q.l)+':</b> '+esc(fmt(v)))});
   if(ch.id==='selbstbild'&&P.sentences&&P.sentences.length)lines.length=0,P.sentences.forEach(x=>lines.push(esc(x)));
   $('ivBody').innerHTML='<div class="ivbig ok">✓</div><h2>Kapitel geschafft!</h2><p class="ivh">Das habe ich über dich gelernt:</p><ul class="ivsum">'+(lines.slice(0,10).map(x=>'<li>'+x+'</li>').join('')||'<li>Du hast alles übersprungen. Kein Problem, du kannst es später ergänzen.</li>')+'</ul>';
   $('ivNext').textContent=ci<CH.length-1?'Weiter zu Kapitel '+(ci+2):'Fertig';
  }else{
   const G=s.gi!=null?P.goals[s.gi]:null,q=s.q;
   const pre=ch.goals?'<p class="ivpre">Ziel '+(s.gi+1)+(G.title&&q.id!=='title'?' · '+esc(G.title):'')+'</p>':'';
   $('ivBody').innerHTML=pre+'<h2>'+esc(val(q.q,A,G,s.gi))+'</h2>'+(q.h?'<p class="ivh">'+esc(q.h)+'</p>':'')+field(q,getV(s),A,G,s.gi);
   $('ivNext').textContent='Weiter';
   const f=$('ivBody').querySelector('input:not([type=range]):not([hidden]),textarea');if(f&&matchMedia('(pointer:fine)').matches)f.focus();
  }
  $('ivBody').scrollTop=0;
 }
 run={
  next(skip){const st=steps(ch,P),s=st[pos];
   if(s.q){let v=skip?undefined:read(s.q);
    if(s.q.id==='start'&&v===undefined&&!skip)v=undefined;
    if(skip&&s.q.keep)v='Nein, das sind alle';
    setV(s,v)}
   if(s.k==='end'){P.done[ch.id]=Date.now();P.pos[ch.id]=0;ctx.save();
    if(ci<CH.length-1){openChapter(ci+1,0);return}
    hide();ctx.onDone&&ctx.onDone('fertig');return}
   if(ch.goals&&s.q&&s.q.id==='more'){/* leeres Zusatzziel anlegen */
    const G=P.goals[s.gi];if(G.more==='Ja, noch ein Ziel'&&!P.goals[s.gi+1])P.goals.push({});
    if(G.more!=='Ja, noch ein Ziel')P.goals=P.goals.slice(0,s.gi+1)}
   pos++;P.pos[ch.id]=pos;ctx.save();render()},
  back(){if(pos>0){pos--;P.pos[ch.id]=pos;render()}},
  close(){const st=steps(ch,P);P.pos[ch.id]=pos;
   P.goals=P.goals.filter((G,i)=>i===0||Object.keys(G).length);ctx.save();hide();ctx.onDone&&ctx.onDone('pause')}
 };
 render()}

/* ---------- Übersicht der Kapitel ---------- */
function hub(welcome){
 const P=ctx.getP();show();run={back(){},next(){},close(){hide();ctx.onDone&&ctx.onDone('hub')}};
 $('ivTitle').innerHTML='<small>'+(welcome?'Willkommen':'Dein Profil')+'</small>Interview';
 const nDone=CH.filter(c=>P.done[c.id]).length;
 $('ivProg').style.width=(nDone/CH.length*100)+'%';$('ivBack').style.visibility='hidden';
 $('ivBody').innerHTML=(welcome?'<h2>Hallo! Damit die App dich wirklich kennt, stelle ich dir ein paar Fragen.</h2><p class="ivh">Es sind 8 Kapitel. Du musst nicht alles heute machen. Nach Kapitel 1 und 3 ist deine Startseite schon gefüllt. Danach fragt dich die App jeden Abend 1 bis 2 Kleinigkeiten und am Sonntag kommt dein Wochen-Check-in.</p>':'<p class="ivh">'+nDone+' von '+CH.length+' Kapiteln fertig. Tippe ein Kapitel an, um weiterzumachen oder Antworten zu ändern.</p>')+
  '<div class="ivch">'+CH.map((c,i)=>{const d=P.done[c.id],p=P.pos[c.id];
   return '<button data-ch="'+i+'" class="'+(d?'done':'')+'"><b>'+(d?'✓':i+1)+'</b><span>'+esc(c.n)+'<small>'+(d?'Fertig · ändern':p?'Angefangen · weitermachen':'ca. '+c.min+' Min.')+'</small></span></button>'}).join('')+'</div>';
 const first=CH.findIndex(c=>!P.done[c.id]);
 $('ivNext').textContent=first<0?'Schliessen':(P.pos[CH[first].id]?'Weitermachen: Kapitel '+(first+1):'Starten mit Kapitel '+(first+1));
 $('ivSkip').hidden=!welcome;$('ivSkip').textContent='Später';
 run.next=skip=>{$('ivSkip').textContent='Überspringen';if(skip||first<0){run.close();return}openChapter(first)};
 $('ivBody').querySelector('.ivch').onclick=e=>{const b=e.target.closest('[data-ch]');if(b){$('ivSkip').textContent='Überspringen';openChapter(+b.dataset.ch,P.done[CH[+b.dataset.ch].id]?0:undefined)}};
}

/* ---------- Kurzer Ablauf (Abendfragen, Wochen-Check-in, eine einzelne Frage) ----------
   list = [{id,t,q,h,…, intro/end als Text}]; done(antworten) */
function flow(title,list,done,opts){
 opts=opts||{};const ans=Object.assign({},opts.start||{});let pos=0;
 const vis=()=>list.filter(q=>!q.if||q.if(ans));
 function render(){const L=vis();const q=L[pos];show();
  $('ivTitle').innerHTML='<small>'+esc(opts.sub||'')+'</small>'+esc(title);
  $('ivProg').style.width=(pos/Math.max(1,L.length-1)*100).toFixed(0)+'%';
  $('ivBack').style.visibility=pos?'visible':'hidden';
  const info=q.t==='info';$('ivSkip').hidden=info;$('ivSkip').textContent='Überspringen';
  $('ivBody').innerHTML=(q.big?'<div class="ivbig'+(q.bigc?' '+q.bigc:'')+'">'+esc(q.big)+'</div>':'')+'<h2>'+esc(val(q.q,ans))+'</h2>'+(q.h?'<p class="ivh">'+esc(val(q.h,ans))+'</p>':'')+(q.html?val(q.html,ans):'')+(info?'':field(q,ans[q.id],ans,null,0));
  $('ivNext').textContent=q.btn||(pos===L.length-1?'Fertig':'Weiter');$('ivBody').scrollTop=0}
 run={next(skip){const L=vis(),q=L[pos];if(q.t!=='info'){const v=skip?undefined:read(q);if(v===undefined)delete ans[q.id];else ans[q.id]=v}
   if(q.onNext)q.onNext(ans);
   if(pos>=vis().length-1){hide();done(ans);return}pos++;render()},
  back(){if(pos>0){pos--;render()}},close(){hide();if(opts.onClose)opts.onClose(ans)}};
 render()}

window.IV={CH,gen,HABITS,DAYS,WEEKDAYS,init(c){ctx=c},hub,openChapter,flow,fmt};
})();
