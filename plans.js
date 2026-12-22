/* Fachwissen für die Pläne: Training, Englisch (B2 First), Führerausweis, Berufsmatura, Einkommen.
   Hier stehen nur allgemeine Inhalte. Der persönliche Stand liegt nur in den Daten der App, nie im Code.
   Quellen: Schoenfeld 2016 (jede Muskelgruppe 2x pro Woche), Iversen 2021 (Übungsauswahl, 6-15 Wdh., Pausen),
   cambridgeenglish.org (Prüfungsformat), comparis.ch (Ablauf der praktischen Prüfung, häufige Fehler), OR und ZGB. */
(function(){
/* ---------- Training: Körpergewicht, Klimmzugstange, Kettlebell und Hantel, keine Maschinen ----------
   v = Varianten von leicht nach schwer, r = [von, bis, Schritt], s = Sätze, p = Pause in Sekunden, b = Startstufe je nach Stand */
const WORK={
 A:{t:'Oberkörper: Kraft',w:'2 Minuten Arme kreisen, 10 Schulterblatt-Klimmzüge, 15 lockere Liegestütze.',x:[
  {v:['Klimmzüge','Klimmzüge, 3 Sekunden ablassen','Klimmzüge mit Zusatzgewicht'],r:[5,9,1],s:5,p:150,b:c=>c.pull>=10?5:0,h:'Voll aushängen, Brust zur Stange. Zusatzgewicht: Kettlebell am Gurt oder Hantel zwischen den Füssen.'},
  {v:['Liegestütze','Liegestütze mit erhöhten Füssen','Archer-Liegestütze (Gewicht auf einen Arm)','Liegestütze mit schwerem Rucksack'],r:[8,16,2],s:4,p:120,b:c=>c.push>=60?10:c.push>=30?5:0,h:'Langsam runter, Körper bleibt gerade.'},
  {v:['Rudern einarmig mit Kettlebell','Rudern einarmig, 2 Sekunden oben halten'],r:[8,12,1],s:3,p:75,e:'pro Seite',h:'Ellbogen zur Hüfte. Zu Hause: Rudern waagrecht an einer tiefen Stange oder unter dem Tisch.'},
  {v:['Schulterdrücken mit Kettlebell oder Hantel'],r:[6,12,1],s:3,p:90,e:'pro Seite',h:'Bauch fest. Zu Hause: Pike-Liegestütze, Hüfte hoch.'},
  {v:['Dips','Dips, 3 Sekunden ablassen'],r:[8,16,2],s:3,p:90,b:c=>c.push>=60?2:0,h:'Schultern unten lassen. Zu Hause am Stuhl.'},
  {v:['Hollow Hold'],r:[30,60,10],s:3,p:45,sec:1,h:'Rücken flach am Boden, Arme und Beine lang.'}]},
 B:{t:'Beine und Rumpf',w:'2 Minuten locker traben, 15 Kniebeugen, 10 Ausfallschritte pro Seite.',x:[
  {v:['Goblet Squat mit Kettlebell','Goblet Squat, unten 2 Sekunden halten'],r:[10,15,1],s:4,p:105,h:'Brust raus, tief gehen. Zu Hause ohne Gewicht: einbeinig auf eine Bank absitzen.'},
  {v:['Bulgarian Split Squat','Bulgarian Split Squat mit Gewicht'],r:[8,12,1],s:3,p:90,e:'pro Seite',h:'Hinterer Fuss auf Bank oder Stuhl, gerade runter.'},
  {v:['Kettlebell Swings'],r:[15,25,5],s:4,p:75,h:'Kraft kommt aus der Hüfte, Rücken gerade. Ohne Kettlebell: Sprungkniebeugen.'},
  {v:['Rumänisches Kreuzheben einbeinig'],r:[8,12,1],s:3,p:75,e:'pro Seite',h:'Hüfte nach hinten, Rücken lang.'},
  {v:['Wadenheben einbeinig'],r:[12,20,2],s:3,p:45,e:'pro Seite',h:'Auf einer Stufe, ganz runter und ganz hoch.'},
  {v:['Beinheben hängend','Beinheben hängend mit gestreckten Beinen'],r:[8,14,2],s:3,p:75,h:'Ohne Schwung.'}]},
 C:{t:'Laufen'},D:{t:'Runden: Klimmzüge und Liegestütze'}};
const FITSEQ=['A','C','B','D'];

/* ---------- Englisch: Regeln und Aufgaben im Stil von Use of English ----------
   m = Auswahl [Satz, Antworten, richtige Nummer, warum], t = selbst schreiben [Satz, richtige Antworten, warum] */
const EN={
 tense:{n:'Present Perfect oder Past Simple',r:'Fester Zeitpunkt in der Vergangenheit (yesterday, in 2020, ago): Past Simple. Verbindung zu jetzt (since, for, yet, already, ever): Present Perfect.',q:[
  ['m','I ___ my driving test last week.',['have passed','passed','had passed'],1,'last week ist vorbei, also Past Simple.'],
  ['m','She ___ in Lucerne since 2019.',['lives','lived','has lived'],2,'since + bis heute = Present Perfect.'],
  ['m','___ you ever ___ sushi?',['Did / eat','Have / eaten','Had / eat'],1,'ever fragt nach Erfahrung bis jetzt.'],
  ['t','We haven’t finished the project ___ . (noch nicht)',['yet'],'yet steht am Satzende bei Verneinung.'],
  ['t','I have known him ___ ten years. (seit)',['for'],'for + Zeitraum, since + Zeitpunkt.'],
  ['m','When ___ you ___ this phone?',['have / bought','did / buy','had / buy'],1,'When fragt nach einem Zeitpunkt: Past Simple.']]},
 past:{n:'Past Perfect und Past Continuous',r:'Past Perfect (had + 3. Form) für das, was vorher war. Past Continuous (was/were + -ing) für das, was gerade lief.',q:[
  ['m','When I arrived, the film ___ already ___ .',['has / started','had / started','was / started'],1,'Der Film begann vor der Ankunft.'],
  ['m','I ___ TV when the phone rang.',['watched','was watching','had watched'],1,'Lange Handlung läuft, kurze unterbricht.'],
  ['t','She was tired because she had been ___ (work) all day.',['working'],'had been + -ing für die Dauer davor.'],
  ['m','By the time we got there, everyone ___ .',['left','had left','has left'],1,'by the time + Vergangenheit: Past Perfect.'],
  ['t','While I was ___ (walk) home, it started to rain.',['walking'],'while + Past Continuous.'],
  ['m','He realised he ___ his keys at home.',['has left','left','had left'],2,'Das Vergessen war vor dem Merken.']]},
 cond:{n:'Bedingungssätze',r:'Typ 1: if + Present, will. Typ 2 (unwahrscheinlich): if + Past, would. Typ 3 (vorbei): if + had + 3. Form, would have + 3. Form. Nach if nie would.',q:[
  ['m','If I ___ you, I would study every day.',['am','were','would be'],1,'If I were you: feste Wendung, Typ 2.'],
  ['m','If it rains tomorrow, we ___ at home.',['stay','will stay','would stay'],1,'Typ 1: echte Möglichkeit.'],
  ['m','If she had left earlier, she ___ the train.',['would catch','would have caught','had caught'],1,'Typ 3: vorbei, nicht mehr zu ändern.'],
  ['t','I won’t go ___ you come with me. (ausser wenn)',['unless'],'unless = if not.'],
  ['t','If I had known, I would have ___ (tell) you.',['told'],'would have + 3. Form.'],
  ['m','You can borrow my bike as ___ as you bring it back.',['long','far','soon'],0,'as long as = solange, unter der Bedingung.']]},
 wish:{n:'wish und if only',r:'Wunsch für jetzt: wish + Past. Bedauern über früher: wish + Past Perfect. Ärger über andere: wish + would.',q:[
  ['m','I wish I ___ more time. (jetzt)',['have','had','had had'],1,'Wunsch für jetzt: Past.'],
  ['m','I wish I ___ harder last year.',['studied','had studied','would study'],1,'Bedauern über früher: Past Perfect.'],
  ['m','I wish you ___ shouting at me!',['stop','stopped','would stop'],2,'Ärger über Verhalten: would.'],
  ['t','If ___ I had listened to her! (wenn doch nur)',['only'],'If only = stärker als I wish.'],
  ['m','It’s time we ___ home.',['go','went','had gone'],1,'It’s time + Past, meint aber jetzt.'],
  ['m','I’d rather you ___ tell anyone.',['don’t','didn’t','won’t'],1,'would rather + andere Person + Past.']]},
 pass:{n:'Passiv und have something done',r:'Passiv: be + 3. Form. Wenn jemand etwas für dich macht: have/get + Sache + 3. Form.',q:[
  ['m','The bridge ___ in 1998.',['built','was built','has been built'],1,'Fester Zeitpunkt, Passiv.'],
  ['m','I’m going to have my hair ___ .',['cut','cutting','to cut'],0,'have something done.'],
  ['t','The results will ___ announced tomorrow.',['be'],'will + be + 3. Form.'],
  ['m','He is said ___ very rich.',['being','to be','be'],1,'is said to + Grundform.'],
  ['t','My car is ___ repaired at the moment.',['being'],'Passiv in der Verlaufsform: is being + 3. Form.'],
  ['m','We had our bikes ___ last night.',['steal','stole','stolen'],2,'have + Sache + 3. Form, hier etwas Negatives.']]},
 rep:{n:'Indirekte Rede',r:'Zeit eine Stufe zurück: is wird was, will wird would, did wird had done. Fragen ohne do: He asked where I lived.',q:[
  ['m','She said she ___ tired.',['is','was','has been'],1,'Eine Zeitstufe zurück.'],
  ['m','He asked me where I ___ .',['do live','did live','lived'],2,'Indirekte Frage: normale Wortstellung, kein do.'],
  ['m','She told me ___ late.',['to not be','not to be','don’t be'],1,'tell somebody not to do.'],
  ['t','He asked ___ I liked football. (ob)',['if','whether'],'if oder whether bei Ja-Nein-Fragen.'],
  ['m','He suggested ___ to the cinema.',['to go','going','go'],1,'suggest + -ing.'],
  ['m','They said they ___ us the next day.',['will call','would call','call'],1,'will wird would.']]},
 ger:{n:'-ing oder to',r:'-ing nach: enjoy, avoid, suggest, mind, finish, look forward to und nach jeder Präposition. to nach: want, decide, hope, manage, refuse, promise.',q:[
  ['m','I look forward to ___ from you.',['hear','hearing','heard'],1,'to ist hier Präposition: -ing.'],
  ['m','She managed ___ the exam.',['passing','to pass','pass'],1,'manage + to.'],
  ['m','Would you mind ___ the window?',['to open','open','opening'],2,'mind + -ing.'],
  ['m','I stopped ___ because it’s unhealthy.',['to smoke','smoking','smoke'],1,'stop -ing = aufhören. stop to do = anhalten, um zu.'],
  ['t','He is good at ___ (cook).',['cooking'],'Nach Präposition immer -ing.'],
  ['m','I’m used to ___ up early.',['get','getting','got'],1,'be used to = gewohnt sein, + -ing.']]},
 modal:{n:'Modalverben',r:'must have + 3. Form = war sicher so. can’t have = war sicher nicht. should have = wäre besser gewesen. don’t have to = nicht nötig, mustn’t = verboten.',q:[
  ['m','The lights are off. They ___ out.',['must be','can’t be','should be'],0,'Sichere Vermutung: must.'],
  ['m','You ___ come if you’re busy. It’s optional.',['mustn’t','don’t have to','can’t'],1,'Nicht nötig, aber erlaubt.'],
  ['m','I ___ have studied more. Now it’s too late.',['must','should','can'],1,'should have = Bedauern.'],
  ['m','She ___ have seen me. She was in Paris!',['must','can’t','should'],1,'can’t have = unmöglich.'],
  ['t','You ___ better see a doctor. (solltest)',['had','’d',"'d"],'had better + Grundform = dringender Rat.'],
  ['m','We ___ to wear a uniform at my old school.',['must','had','should'],1,'have to in der Vergangenheit: had to.']]},
 rel:{n:'Relativsätze',r:'who für Personen, which für Dinge, whose = dessen/deren, where für Orte. In Sätzen mit Kommas nie that.',q:[
  ['m','That’s the girl ___ brother plays in my team.',['who','whose','which'],1,'whose = deren.'],
  ['m','My phone, ___ is only a year old, is broken.',['that','which','what'],1,'Mit Komma: which, nie that.'],
  ['m','This is the town ___ I grew up.',['which','where','that'],1,'Ort: where.'],
  ['m','He passed the exam, ___ surprised everyone.',['what','which','that'],1,'which bezieht sich auf den ganzen Satz.'],
  ['t','The person to ___ I spoke was very kind.',['whom'],'Nach Präposition: whom.'],
  ['m','I didn’t understand ___ she said.',['that','what','which'],1,'what = das, was.']]},
 comp:{n:'Vergleiche',r:'as … as = so … wie. the more …, the more … = je …, desto … . Verstärken mit much, far, a lot, nie mit very.',q:[
  ['m','This book is ___ better than the film.',['very','much','more'],1,'much/far + Komparativ.'],
  ['t','He isn’t as tall ___ his brother.',['as'],'as … as.'],
  ['m','The more you practise, ___ you get.',['the better','better','the best'],0,'the … the = je … desto.'],
  ['m','It was the ___ film I’ve ever seen.',['worse','worst','baddest'],1,'bad, worse, worst.'],
  ['t','She’s by ___ the best player in the team. (mit Abstand)',['far'],'by far = mit Abstand.'],
  ['m','There were ___ people than last year.',['less','fewer','little'],1,'Zählbar: fewer. Nicht zählbar: less.']]},
 prep:{n:'Präpositionen und feste Verbindungen',r:'Diese lernst du als Paket: depend on, interested in, good at, afraid of, responsible for, succeed in.',q:[
  ['t','It depends ___ the weather.',['on','upon'],'depend on.'],
  ['t','She succeeded ___ passing the exam.',['in'],'succeed in + -ing.'],
  ['t','Who is responsible ___ this project?',['for'],'responsible for.'],
  ['m','I apologised ___ being late.',['of','for','about'],1,'apologise for.'],
  ['t','He was accused ___ stealing a bike.',['of'],'accuse somebody of.'],
  ['m','I’ve been thinking ___ changing jobs.',['on','at','about'],2,'think about/of + -ing.']]},
 phr:{n:'Phrasal Verbs',r:'Verb + kleines Wort = neue Bedeutung. Lerne sie im Satz, nicht als Liste.',q:[
  ['m','We ran ___ of milk.',['off','out','away'],1,'run out of = ausgehen.'],
  ['m','The meeting was put ___ until Friday.',['off','out','up'],0,'put off = verschieben.'],
  ['m','I can’t put up ___ this noise.',['to','with','for'],1,'put up with = aushalten.'],
  ['m','She takes ___ her mother.',['after','over','on'],0,'take after = ähnlich sein.'],
  ['m','He gave ___ smoking last year.',['in','off','up'],2,'give up = aufhören.'],
  ['m','I came ___ an old photo yesterday.',['across','over','up'],0,'come across = zufällig finden.']]},
 word:{n:'Wortbildung (Part 3)',r:'Frag zuerst: Welche Wortart fehlt? Dann prüfen: negativ? Mehrzahl? Im Test zählt auch die Rechtschreibung.',q:[
  ['t','It was a very ___ evening. (ENJOY)',['enjoyable'],'Adjektiv: -able.'],
  ['t','There is no ___ between the two. (DIFFERENT)',['difference'],'Nomen: -ence.'],
  ['t','He drove very ___ and had an accident. (CARE)',['carelessly'],'Unfall, also negativ: care-less-ly.'],
  ['t','She has a lot of ___ . (CONFIDENT)',['confidence'],'Nomen: -ence.'],
  ['t','It’s ___ to finish this in one day. (POSSIBLE)',['impossible'],'Vor p: im-.'],
  ['t','We need to find a ___ to the problem. (SOLVE)',['solution'],'Nomen: solution.']]},
 cloze:{n:'Lückentext (Part 2)',r:'Hier fehlen fast immer kleine Wörter: Artikel, Präpositionen, Hilfsverben, Bindewörter. Genau ein Wort pro Lücke.',q:[
  ['t','He went to work in ___ of being ill. (trotz)',['spite'],'in spite of = despite.'],
  ['t','I’d like to thank you on ___ of the whole class. (im Namen)',['behalf'],'on behalf of.'],
  ['t','She spoke so quietly ___ nobody heard her.',['that'],'so + Adjektiv/Adverb + that.'],
  ['t','It took us two hours ___ get there.',['to'],'it takes + Zeit + to.'],
  ['t','There’s no point ___ waiting any longer.',['in'],'no point in + -ing.'],
  ['t','Neither my brother ___ my sister can drive.',['nor'],'neither … nor.']]},
 kwt:{n:'Sätze umformen (Part 4)',r:'2 bis 5 Wörter, das vorgegebene Wort darf nicht verändert werden, die Bedeutung bleibt gleich.',q:[
  ['t','I haven’t seen her for two years. (LAST) → The ___ her was two years ago.',['last time i saw'],'The last time I saw her was …'],
  ['t','It was too cold to swim. (ENOUGH) → It ___ to swim.',["wasn't warm enough","was not warm enough"],'not + Adjektiv + enough.'],
  ['t','He started learning French five years ago. (BEEN) → He ___ French for five years.',['has been learning'],'Dauer bis jetzt: has been + -ing.'],
  ['t','“Don’t touch the wire,” he said to me. (WARNED) → He ___ touch the wire.',['warned me not to'],'warn somebody not to do.'],
  ['t','I regret not going to the party. (WISH) → I ___ to the party.',['wish i had gone',"wish i'd gone"],'Bedauern über früher: wish + Past Perfect.'],
  ['t','They cancelled the match because of the rain. (OFF) → The match ___ because of the rain.',['was called off'],'call off = absagen, hier Passiv.']]}};
const WRITE=[
 ['Essay','Some people think that every student should have a part-time job. Do you agree? Write about: 1. money, 2. time for studying, 3. your own idea.'],
 ['Review','You see this notice: “Reviews wanted! Tell us about an app you use every day. What is it good for, and who would you recommend it to?”'],
 ['Essay','Is it better to live in a city or in the countryside? Write about: 1. transport, 2. free time, 3. your own idea.'],
 ['E-Mail','Your English friend Sam wants to visit Switzerland for a week next summer. Sam asks what to see, how to travel and what to bring. Write your email.'],
 ['Article','“The best decision I ever made.” Write an article for a student magazine: What did you decide, and why was it the right choice?'],
 ['Essay','Young people spend too much time on their phones. Do you agree? Write about: 1. friendships, 2. health, 3. your own idea.'],
 ['Report','Your teacher wants to improve sports facilities at your school. Write a report: describe the current situation and suggest two improvements.']];
const SPEAK=[
 ['Interview (Part 1)','Where do you live, and what do you like about it? What are your plans for next year? How do you usually spend your weekends?'],
 ['Lange Rede (Part 2)','Such dir zwei Fotos auf deinem Handy mit Menschen. Vergleiche sie genau 1 Minute auf Englisch: What are the people doing? How might they be feeling?'],
 ['Diskussion (Part 3)','How can a school help students stay healthy? Talk about: sports lessons, food, sleep, free time, stress. Decide which is most important.'],
 ['Meinung (Part 4)','Do you think people work too much nowadays? Is it important to learn to drive? Should university be free for everyone?']];

/* ---------- Führerausweis: eigene Fragen zum Grundwissen (nicht die offiziellen Prüfungsfragen) ---------- */
const AUTO={n:'Regeln und Situationen',r:'An der praktischen Prüfung musst du das sofort wissen, ohne nachzudenken.',q:[
 ['m','Wie schnell darfst du innerorts höchstens fahren, wenn nichts anderes steht?',['40 km/h','50 km/h','60 km/h'],1,'Allgemeine Höchstgeschwindigkeit innerorts: 50 km/h.'],
 ['m','Und ausserorts?',['80 km/h','100 km/h','70 km/h'],0,'Ausserorts 80 km/h, Autostrasse 100, Autobahn 120.'],
 ['m','Höchstgeschwindigkeit auf der Autostrasse?',['80 km/h','100 km/h','120 km/h'],1,'Autostrasse 100, Autobahn 120.'],
 ['m','Kreuzung ohne Schilder und Markierung: Wer hat Vortritt?',['Wer von links kommt','Wer von rechts kommt','Wer schneller ist'],1,'Rechtsvortritt.'],
 ['m','Du willst in den Kreisel fahren. Wem gibst du Vortritt?',['Fahrzeugen von links im Kreisel','Fahrzeugen von rechts','Niemandem'],0,'Wer im Kreisel fährt, kommt von links und hat Vortritt.'],
 ['m','Wie rechnest du den Reaktionsweg grob aus?',['Tempo durch 10, mal 3','Tempo durch 2','Tempo mal 2'],0,'Bei 50 km/h: 5 mal 3 = 15 Meter.'],
 ['m','Wie rechnest du den Bremsweg grob aus (trocken)?',['Tempo durch 10, mal sich selbst','Tempo durch 5','Tempo durch 10, mal 3'],0,'Bei 50 km/h: 5 mal 5 = 25 Meter.'],
 ['m','Wie viele Meter Anhalteweg sind das bei 50 km/h?',['25 Meter','40 Meter','60 Meter'],1,'15 Meter Reaktion + 25 Meter Bremsen.'],
 ['m','Welcher Abstand passt als Faustregel beim Hintereinanderfahren?',['1 Sekunde','2 Sekunden','5 Meter'],1,'Zwei-Sekunden-Regel, bei schlechten Bedingungen mehr.'],
 ['m','Doppelt so schnell: Was passiert mit dem Bremsweg?',['doppelt so lang','viermal so lang','gleich lang'],1,'Der Bremsweg wächst im Quadrat.'],
 ['m','Welche Nummer hat die Sanität in der Schweiz?',['117','118','144'],2,'144 Sanität, 117 Polizei, 118 Feuerwehr, 112 allgemein.'],
 ['m','Stau auf der Autobahn mit zwei Spuren: Wo bildest du die Rettungsgasse?',['ganz links','in der Mitte zwischen den Spuren','ganz rechts'],1,'Linke Spur weicht nach links aus, rechte nach rechts.'],
 ['m','Mindestprofil deiner Reifen laut Gesetz?',['1,0 mm','1,6 mm','3,0 mm'],1,'Gesetzlich 1,6 mm. Für Winterreifen werden 4 mm empfohlen.'],
 ['m','Eine Person will über den Fussgängerstreifen. Was machst du?',['Anhalten und durchlassen','Hupen und weiterfahren','Schneller fahren'],0,'Wer erkennbar queren will, hat Vortritt.'],
 ['m','Was bedeutet eine durchgezogene Sicherheitslinie?',['Überfahren verboten','Überholen empfohlen','Nur nachts gültig'],0,'Sicherheitslinie nie überfahren.'],
 ['m','Du und das Tram kommen gleichzeitig. Wer hat grundsätzlich Vortritt?',['Du','Das Tram','Wer rechts ist'],1,'Schienenfahrzeuge haben grundsätzlich Vortritt.'],
 ['m','Darfst du am Steuer das Handy in der Hand halten?',['Ja, kurz','Nur im Stau','Nein'],2,'Telefonieren ohne Freisprechanlage ist verboten.'],
 ['m','Müssen die Lichter am Auto auch am Tag an sein?',['Nur bei Regen','Ja','Nein'],1,'Licht am Tag ist Pflicht.']]};
/* Mehr Situationen aus der Praxis */
AUTO.q.push(
 ['m','Stoppschild, niemand ist zu sehen. Was machst du?',['Langsam durchrollen','Ganz anhalten, dann schauen und fahren','Hupen und fahren'],1,'Die Räder müssen vollständig stehen.'],
 ['m','Du verlässt den Kreisel. Was machst du?',['Rechts blinken und Schulterblick rechts','Nichts','Links blinken'],0,'Velos und Fussgänger beim Ausfahren beachten.'],
 ['m','Innerorts blinkt ein Bus an der Haltestelle, weil er losfahren will.',['Ich fahre schnell vorbei','Ich lasse ihn einfahren','Ich hupe'],1,'Innerorts musst du dem Bus das Wegfahren ermöglichen.'],
 ['m','Du fährst auf die Autobahn ein. Wer hat Vortritt?',['Ich','Die Fahrzeuge auf der Autobahn','Wer schneller ist'],1,'Auf dem Beschleunigungsstreifen auf Autobahntempo kommen und eine Lücke suchen.'],
 ['m','Begegnungszone: Höchsttempo und Vortritt?',['30 km/h, Autos zuerst','20 km/h, Fussgänger haben Vortritt','20 km/h, Autos zuerst'],1,'Fussgänger haben Vortritt, dürfen dich aber nicht unnötig behindern.'],
 ['m','Tempo-30-Zone, Kreuzung ohne Schilder. Was gilt?',['Rechtsvortritt','Wer geradeaus fährt','Die breitere Strasse'],0,'In Tempo-30-Zonen gilt in der Regel Rechtsvortritt. Darum bremsbereit sein und früh nach rechts schauen.'],
 ['m','Du willst rechts abbiegen, rechts von dir ist ein Velostreifen.',['Nur Spiegel reicht','Spiegel und Schulterblick rechts, Velo durchlassen','Schnell vor dem Velo abbiegen'],1,'Der vergessene Schulterblick ist einer der häufigsten Fehler.'],
 ['m','Du willst links abbiegen, Gegenverkehr kommt.',['Gegenverkehr durchlassen','Zügig noch durch','Blinken gibt mir Vortritt'],0,'Beim Linksabbiegen hat der Gegenverkehr Vortritt.'],
 ['m','Kinder spielen am Strassenrand.',['Tempo halten','Tempo runter, bremsbereit, Abstand','Hupen und weiter'],1,'Kinder haben besonderen Schutz. Der Experte will sehen, dass du es früh erkennst.'],
 ['m','Du merkst an der Prüfung, dass du einen Fehler gemacht hast.',['Aufgeben','Mich entschuldigen und grübeln','Ruhig weiterfahren, nächste Situation'],2,'Ein kleiner Fehler heisst nicht durchgefallen. Grübeln macht den nächsten.']);
/* Ansagen wie an der Prüfung. s = was du laut sagst und machst, in dieser Reihenfolge */
const CMD=[
 ['Biegen Sie an der nächsten Kreuzung rechts ab.',['Innenspiegel','Aussenspiegel rechts','Blinker rechts','Rechts einordnen, Tempo runter','Vortritt klären','Schulterblick rechts (Velos)','Fussgänger auf der Querstrasse beachten']],
 ['Biegen Sie an der nächsten Kreuzung links ab.',['Innenspiegel','Aussenspiegel links','Blinker links','Schulterblick links','Zur Mitte einordnen, Tempo runter','Gegenverkehr durchlassen','Fussgänger auf der Querstrasse beachten']],
 ['Wechseln Sie auf den linken Fahrstreifen.',['Innenspiegel','Aussenspiegel links','Blinker links','Schulterblick links','Tempo halten und wechseln','Blinker aus']],
 ['Wechseln Sie auf den rechten Fahrstreifen.',['Innenspiegel','Aussenspiegel rechts','Blinker rechts','Schulterblick rechts','Tempo halten und wechseln','Blinker aus']],
 ['Nehmen Sie im Kreisel die zweite Ausfahrt.',['Tempo runter, Übersicht','Fussgänger und Velos vor dem Kreisel','Vortritt von links beachten','Einfahren, Spur halten','Nach der ersten Ausfahrt rechts blinken','Schulterblick rechts','Fussgänger bei der Ausfahrt beachten']],
 ['Fahren Sie hier vorne auf die Autobahn.',['Blinker links','Zügig beschleunigen','Innenspiegel','Aussenspiegel links','Lücke suchen','Schulterblick links','Einfahren, Abstand herstellen']],
 ['Verlassen Sie die Autobahn bei der nächsten Ausfahrt.',['Innenspiegel','Aussenspiegel rechts','Blinker rechts','Schulterblick rechts','Erst auf der Ausfahrt bremsen','Tacho kontrollieren']],
 ['Parkieren Sie bitte rückwärts in dieses Feld.',['Innenspiegel','Blinker setzen','Rundumblick','Schritttempo','Nach hinten schauen, nicht nur Kamera','Bei Fussgängern sofort anhalten','Fahrzeug sichern']],
 ['Parkieren Sie bitte seitwärts hinter diesem Auto.',['Innenspiegel','Blinker rechts','Neben das vordere Auto stellen','Rundumblick','Rückwärts einlenken, Front schwenkt aus: Schulterblick links','Gerade stellen','Fahrzeug sichern']],
 ['Halten Sie hier rechts an und fahren Sie danach wieder los.',['Innenspiegel','Aussenspiegel rechts','Blinker rechts','Anhalten und sichern','Vor dem Losfahren: Innenspiegel und Aussenspiegel links','Blinker links','Schulterblick links','Losfahren']],
 ['Wenden Sie bei der nächsten Gelegenheit.',['Geeignete, übersichtliche Stelle suchen','Innenspiegel und Aussenspiegel','Blinker','Schulterblick','Verkehr von beiden Seiten durchlassen','Langsam mit Rundumblick wenden']],
 ['Machen Sie bitte eine Vollbremsung, sobald ich es sage.',['Innenspiegel: niemand dicht hinter mir','Auf das Zeichen: voll auf die Bremse (und Kupplung)','Lenkrad gerade halten','Bis zum Stillstand auf der Bremse bleiben','Rundumblick vor dem Weiterfahren']],
 ['Fahren Sie geradeaus. Vorne kommt eine Kreuzung ohne Schilder.',['Früh Tempo runter','Bremsbereit','Blick nach rechts, dann links, dann nochmals rechts','Rechtsvortritt gewähren','Zügig weiterfahren, wenn frei']],
 ['Überholen Sie das Velo vor Ihnen.',['Innenspiegel','Aussenspiegel links','Gegenverkehr prüfen','Blinker links','Schulterblick links','Mindestens 1,5 Meter Abstand','Aussenspiegel rechts, dann einordnen']]];
const FEHLER=['Schulterblick vergessen','Vortritt nicht gesehen','Tempo zu hoch','Zu zögerlich','Falsche Spur','Parkieren','Zu wenig Abstand','Nervosität'];

/* ---------- Berufsmatura: Karteikarten ---------- */
const BM={
 wr:{n:'Wirtschaft und Recht',r:'Fall lösen: Sachverhalt, Rechtsfrage, Artikel, Anwendung, Ergebnis.',q:[
  ['m','Wer ist handlungsfähig (ZGB 13)?',['Jeder Mensch','Wer volljährig und urteilsfähig ist','Wer 16 ist'],1,'Volljährig ab 18 (ZGB 14) und urteilsfähig (ZGB 16).'],
  ['m','Wie kommt ein Vertrag zustande (OR 1)?',['Durch Unterschrift','Durch übereinstimmende gegenseitige Willensäusserung','Durch Bezahlung'],1,'Angebot und Annahme müssen übereinstimmen.'],
  ['m','Ist ein mündlicher Kaufvertrag über ein Velo gültig?',['Ja','Nein','Nur mit Zeugen'],0,'Formfreiheit (OR 11), ausser das Gesetz verlangt eine Form.'],
  ['m','Welche Form braucht der Kauf eines Grundstücks?',['Mündlich','Einfach schriftlich','Öffentlich beurkundet'],2,'OR 216.'],
  ['m','Wie lange ist die normale Verjährungsfrist (OR 127)?',['1 Jahr','5 Jahre','10 Jahre'],2,'10 Jahre. Für Miete, Lohn und andere periodische Leistungen 5 Jahre (OR 128).'],
  ['m','Wie lange dauert die Probezeit im Arbeitsvertrag ohne Abmachung?',['1 Monat','3 Monate','6 Monate'],0,'OR 335b: 1 Monat, höchstens 3 Monate.'],
  ['m','Kündigungsfrist im ersten Dienstjahr nach der Probezeit?',['7 Tage','1 Monat','3 Monate'],1,'OR 335c: 1 Monat, dann 2 Monate, ab dem 10. Jahr 3 Monate.'],
  ['m','Mindestens wie viele Ferien haben Angestellte ab 20?',['3 Wochen','4 Wochen','5 Wochen'],1,'OR 329a: 4 Wochen, bis zum 20. Geburtstag 5 Wochen.'],
  ['m','Mindestkapital einer GmbH?',['20’000 Franken','50’000 Franken','100’000 Franken'],0,'GmbH 20’000 (OR 773), AG 100’000 (OR 621).'],
  ['m','Das Angebot steigt, die Nachfrage bleibt gleich. Was macht der Preis?',['steigt','sinkt','bleibt'],1,'Die Angebotskurve verschiebt sich nach rechts.'],
  ['m','Die Nationalbank erhöht den Leitzins. Was soll passieren?',['Die Teuerung nimmt ab','Die Teuerung nimmt zu','Nichts'],0,'Kredite werden teurer, es wird weniger ausgegeben.'],
  ['m','Was misst das BIP?',['Alle Schulden des Staates','Den Wert aller Güter und Dienstleistungen, die in einem Jahr im Land für den Endverbrauch produziert werden','Den Export'],1,'Real = um die Teuerung bereinigt.'],
  ['m','Wo steht «Forderungen aus Lieferungen» in der Bilanz?',['Aktiven, Umlaufvermögen','Aktiven, Anlagevermögen','Passiven, Fremdkapital'],0,'Geld, das Kunden uns schulden, kommt bald.'],
  ['m','Wie rechnest du den Reingewinn?',['Ertrag minus Aufwand','Aktiven minus Umlaufvermögen','Umsatz minus Steuern'],0,'Erfolgsrechnung: Ertrag minus Aufwand.']]},
 ge:{n:'Geschichte',r:'Immer in drei Schritten: Ursachen, Verlauf, Folgen.',q:[
  ['m','Wann wurde der moderne Schweizer Bundesstaat gegründet?',['1291','1848','1874'],1,'Nach dem Sonderbundskrieg von 1847.'],
  ['m','Was wurde 1815 am Wiener Kongress für die Schweiz wichtig?',['Der EU-Beitritt','Die Anerkennung der Neutralität','Das Frauenstimmrecht'],1,'Die Grossmächte anerkannten die immerwährende Neutralität.'],
  ['m','Was löste 1914 die Julikrise aus?',['Das Attentat von Sarajevo','Der Börsencrash','Die Oktoberrevolution'],0,'Anlass, nicht Ursache. Ursachen: Bündnisse, Nationalismus, Wettrüsten, Imperialismus.'],
  ['m','Was geschah im November 1918 in der Schweiz?',['Landesstreik','Generalmobilmachung','UNO-Beitritt'],0,'Folgen waren unter anderem der Weg zur 48-Stunden-Woche.'],
  ['m','Welcher Vertrag gab Deutschland 1919 die Verantwortung für den Krieg?',['Westfälischer Friede','Versailler Vertrag','Vertrag von Rom'],1,'Kriegsschuldartikel 231.'],
  ['m','Was begann mit dem Börsencrash im Oktober 1929?',['Die Weltwirtschaftskrise','Der Kalte Krieg','Die Industrialisierung'],0,'Massenarbeitslosigkeit stärkte radikale Parteien.'],
  ['m','Wann wurde Hitler Reichskanzler?',['1923','1933','1939'],1,'30. Januar 1933.'],
  ['m','Womit begann der Zweite Weltkrieg in Europa?',['Angriff auf Polen 1939','Angriff auf Frankreich 1940','Pearl Harbor 1941'],0,'1. September 1939.'],
  ['m','Was war die Kubakrise 1962?',['Ein Bürgerkrieg','Streit zwischen USA und Sowjetunion um Atomraketen auf Kuba','Eine Wirtschaftskrise'],1,'Näher war die Welt einem Atomkrieg kaum je.'],
  ['m','Seit wann dürfen Frauen in der Schweiz national abstimmen?',['1919','1945','1971'],2,'In Appenzell Innerrhoden kantonal erst ab 1990.'],
  ['m','Wann fiel die Berliner Mauer?',['1961','1989','1991'],1,'9. November 1989. Gebaut wurde sie 1961.'],
  ['m','Wann trat die Schweiz der UNO bei?',['1945','1986','2002'],2,'Nach einer Volksabstimmung.']]},
 de:{n:'Deutsch',r:'Deutung immer belegen: Behauptung, Textstelle, Erklärung.',q:[
  ['m','Wer hat «Der Sandmann» geschrieben?',['E. T. A. Hoffmann','Goethe','Kafka'],0,'Erschienen 1816, Schwarze Romantik.'],
  ['m','Was ist Olimpia im «Sandmann»?',['Nathanaels Schwester','Ein Automat','Eine Sängerin'],1,'Nathanael verliebt sich in eine Puppe.'],
  ['m','Welches Motiv zieht sich durch den «Sandmann»?',['Augen','Wasser','Geld'],0,'Augen stehen für Wahrnehmung, Wahn und Angst.'],
  ['m','Ein Erzähler, der alles weiss, auch die Gedanken aller Figuren?',['personal','auktorial','neutral'],1,'Auktorial = allwissend.'],
  ['m','«Der Wind flüstert.» Welches Stilmittel?',['Alliteration','Personifikation','Ironie'],1,'Etwas Nichtmenschliches handelt wie ein Mensch.'],
  ['m','«Du bist ein Löwe.» Welches Stilmittel?',['Vergleich','Metapher','Hyperbel'],1,'Ohne «wie», darum Metapher.'],
  ['m','Ich weiss, ___ du kommst.',['das','dass'],1,'Lässt sich nicht durch «welches» ersetzen: dass.'],
  ['m','Das Buch, ___ ich lese, ist gut.',['das','dass'],0,'Ersetzbar durch «welches»: das.'],
  ['m','Indirekte Rede: Er sagt, er ___ krank.',['ist','sei','war'],1,'Konjunktiv I.'],
  ['m','Zu welcher Epoche gehört «Sapere aude», hab Mut, deinen Verstand zu brauchen?',['Romantik','Aufklärung','Expressionismus'],1,'Kant, 1784.'],
  ['m','«Die Leiden des jungen Werther» gehört zu …',['Sturm und Drang','Realismus','Barock'],0,'Goethe, 1774.'],
  ['m','Was gehört in die Einleitung einer Erörterung?',['Deine stärksten Argumente','Thema, Anlass und Fragestellung','Dein Fazit'],1,'Argumente in den Hauptteil, Fazit an den Schluss.']]}};

/* ---------- Berufsmatura: Lernmethoden ---------- */
const LEARN={
 neu:{t:'Stoff verstehen',s:['Lies das Kapitel einmal zügig durch, ohne zu markieren (10 Min.).','Mach das Buch zu. Schreib aus dem Kopf auf, was du noch weisst.','Vergleich mit dem Buch und ergänze in einer anderen Farbe, was gefehlt hat.','Schreib 5 Fragen auf, die an der Prüfung kommen könnten.']},
 abruf:{t:'Dich selbst abfragen',s:['Beantworte deine Fragen vom letzten Mal, ohne nachzuschauen.','Kontrollieren: Was war falsch oder unsicher?','Nur die falschen nochmals lesen, dann sofort nochmals beantworten.','Mach 3 neue Fragen zu den schwierigen Stellen.']},
 probe:{t:'Probeprüfung machen',s:['Stell den Timer und leg alles weg.','Löse alte Prüfungsaufgaben oder deine Fragen wie an der echten Prüfung.','Korrigiere streng und notier Punkte.','Schreib deine 3 grössten Lücken auf. Die kommen morgen dran.']},
 letzt:{t:'Letzter Durchgang',s:['Geh nur deine falschen Antworten nochmals durch.','Erklär das schwierigste Thema laut, als würdest du es jemandem beibringen.','Pack alles für morgen und geh pünktlich schlafen.']},
 frei:{t:'Stoff der Woche festigen',s:['Nimm, was ihr diese Woche gelernt habt. Schreib 5 Minuten aus dem Kopf auf, was du noch weisst.','Schau nach, was gefehlt hat.','Löse 2 Aufgaben dazu oder erklär das Thema laut.']}};

/* ---------- Einkommen: Schritt für Schritt ---------- */
const JOB=[
 ['Deinen Wert aufschreiben',['Schreib 5 Dinge auf, die du kannst oder schon gemacht hast.','Schreib dazu, was du pro Woche an Zeit hast.','Such 3 Jobs in deiner Nähe, die dazu passen.']],
 ['Lebenslauf fertig machen',['Eine Seite: Kontakt, Ausbildung, Erfahrung, Sprachen.','Lass eine Person drüberlesen.','Speicher ihn als PDF auf dem Handy.']],
 ['Drei Bewerbungen abschicken',['Wähl 3 Stellen aus.','Schreib pro Stelle 5 Sätze: warum du, warum dort, wann du kannst.','Abschicken und Datum notieren.']],
 ['Persönlich nachfragen',['Geh bei 2 Betrieben vorbei oder ruf an.','Satz zum Start: «Ich suche einen Nebenjob und kann ab sofort. Wen kann ich fragen?»','Notier Namen und Antwort.']],
 ['Nachfassen und nächste Runde',['Melde dich bei allen, die nach einer Woche nicht geantwortet haben.','Schick 3 neue Bewerbungen ab.']]];
const BIZ=[
 ['Drei Ideen sammeln',['Wofür haben dich Leute schon um Hilfe gebeten? Schreib 5 Dinge auf.','Womit würden sie dafür bezahlen? Streich alles, wofür niemand zahlt.','Wähl die Idee, die du diese Woche testen kannst.']],
 ['Angebot in einem Satz',['Füll aus: Ich helfe [wem], [Ergebnis] zu bekommen, für [Preis].','Lies den Satz einer Person vor. Versteht sie ihn sofort?','Mach ihn kürzer.']],
 ['Zehn mögliche Kunden auflisten',['Schreib 10 echte Namen oder Betriebe auf.','Notier zu jedem, wie du sie erreichst.']],
 ['Fünf Leute anfragen',['Schreib oder ruf 5 von deiner Liste an.','Nicht verkaufen, sondern fragen: «Hättest du Interesse, wenn …?»','Notier jede Antwort wörtlich.']],
 ['Preis festlegen',['Schau 3 ähnliche Angebote an.','Rechne: Preis minus Kosten, geteilt durch deine Stunden. Lohnt es sich?','Setz einen Preis und schreib ihn auf.']],
 ['Ersten Auftrag abmachen',['Frag die Person mit dem grössten Interesse direkt: «Wann soll ich anfangen?»','Mach Datum und Preis fix.','Trag den Termin in die App ein.']],
 ['Auftrag liefern und Bewertung holen',['Liefere etwas mehr als versprochen.','Frag danach: «Was war gut, was würdest du ändern?»','Bitte um einen Satz, den du zeigen darfst.']],
 ['Weiterempfehlung holen',['Frag deinen Kunden nach 2 Leuten, die das auch brauchen.','Schreib beide heute an.']],
 ['Fünf neue Anfragen',['Schreib 5 neue mögliche Kunden an und zeig deine Bewertung.','Notier, welche Nachricht am besten ankam.']],
 ['Zahlen anschauen',['Wie viel hast du eingenommen, wie viele Stunden gebraucht?','Was hat am meisten gebracht? Davon machst du nächste Woche doppelt so viel.','Was streichst du?']]];

const TEXTE={3:'Hallo [Name]. Ich biete neu [Angebot] an. Hättest du Interesse, wenn ich das für [Preis] Franken bis [Datum] mache? Eine ehrliche Antwort hilft mir, auch wenn sie Nein ist.',5:'Hallo [Name]. Danke für dein Interesse. Passt dir [Datum]? Der Preis ist [Preis] Franken, du bezahlst erst, wenn du zufrieden bist.',6:'Hallo [Name]. Danke für den Auftrag. Was war gut, und was würdest du ändern? Darf ich einen Satz von dir als Empfehlung zeigen?',7:'Hallo [Name]. Schön, dass du zufrieden warst. Kennst du zwei Leute, die das auch brauchen könnten?'};

/* ---------- Englisch hören und schreiben: Diktat ---------- */
const DICT=['If I had known about the meeting, I would have come earlier.','She has been working here since she left school.','Despite the heavy rain, they decided to go hiking.','I wish I had spent more time preparing for the exam.','The report has to be handed in by Friday at the latest.','He suggested going to the cinema instead of staying at home.','Not only did she win the race, but she also broke the record.','I am looking forward to hearing from you as soon as possible.','You had better leave now if you don’t want to miss the train.','The more you practise, the more confident you will become.','By the time we arrived, the concert had already started.','My brother, who lives in London, is coming to visit us.','I would rather stay in tonight than go out with them.','We ran out of money, so we had to come home early.','She is used to getting up early because of her job.','The new sports centre is being built next to our school.','He asked me whether I had ever been to Scotland.','There is no point in worrying about things you cannot change.','I can’t get used to driving on the left side of the road.','They have put off the match because the weather is terrible.','Would you mind turning the music down a little?','He must have forgotten about our appointment.','Although he was tired, he managed to finish the whole project.','It was such a boring film that we left before the end.'];

/* ---------- Alltag: was die Lücken sinnvoll füllt. at = frühestens, s0 = Dauer an Schultagen ---------- */
const DO={
 lesen:{t:'Lesen',min:30,s0:20,b:'Ein Buch auf Papier, das Handy liegt in einem anderen Zimmer. So kommst du zur Ruhe.',l:['Lies ohne Unterbruch, etwa 10 bis 20 Seiten.','Such eine Idee, die du morgen brauchen kannst.','Sag sie dir in einem Satz.']},
 serie:{t:'Englisch hören: Serie oder Podcast',min:45,s0:30,at:1155,free:1215,b:'So lernst du weiter, auch wenn der Kopf müde ist. Ton und Untertitel auf Englisch.',url:['https://www.bbc.co.uk/learningenglish/english/features/6-minute-english','Podcast öffnen (6 Minute English)'],l:['Nimm etwas, das dich wirklich interessiert.','Schreib fünf neue Ausdrücke auf.','Sag am Schluss in drei englischen Sätzen, worum es ging.']},
 raus:{t:'Rausgehen und locker laufen',min:30,at:795,b:'Tageslicht und Bewegung machen den Kopf frei für den zweiten Teil vom Tag.',l:['Lauf zügig, aber locker.','Lass das Handy in der Tasche.','Geh im Kopf durch, was du am Morgen gelernt hast.']},
 ordnung:{t:'Zimmer und Sachen in Ordnung bringen',min:30,at:1005,b:'Ein freier Tisch macht das Anfangen leichter.',l:['Alles vom Boden und vom Tisch.','Wäsche und Sportsachen.','Schultasche ausmisten und neu packen.']},
 dehnen:{t:'Dehnen und Beweglichkeit',min:15,at:1020,b:'Heute ist kein Training, darum tust du etwas für die Erholung.',l:['Vorne an der Hüfte: Ein Knie am Boden, das andere vorne, Becken nach vorne schieben. 60 Sekunden pro Seite.','Hinten am Oberschenkel: Ferse auf einen Stuhl, mit geradem Rücken nach vorne lehnen. 60 Sekunden pro Seite.','Waden: Hände an die Wand, hinteres Bein gestreckt, Ferse am Boden. 60 Sekunden pro Seite.','Brust: Unterarm an den Türrahmen, Körper wegdrehen. 60 Sekunden pro Seite.','Aushängen an der Stange, 3 Mal 30 Sekunden.']},
 woche:{t:'Neue Woche kurz anschauen',min:15,at:1020,b:'Sag der App, was fest ist. Den Rest plant sie.',l:['Tippe unter «Heute» auf die neue Woche.','Trag Match, Prüfungen und Termine ein.','Leg Kleider und Tasche für Montag bereit.']}};

/* ---------- Mehr Aufgaben, damit sich nichts zu schnell wiederholt ---------- */
const plus=(D,o)=>Object.keys(o).forEach(k=>D[k].q.push(...o[k]));
plus(EN,{
 tense:[['m','This is the first time I ___ sushi.',['eat','have eaten','ate'],1,'Nach «the first time» kommt Present Perfect.'],['m','I ___ breakfast an hour ago.',['had','have had','have'],0,'ago verlangt Past Simple.'],['t','She has ___ finished her homework. (schon)',['already'],'already steht zwischen have und dem Verb.'],['m','How long ___ you ___ your best friend?',['do / know','have / known','did / know'],1,'Es gilt bis heute, also Present Perfect.']],
 past:[['m','At 8 o’clock last night I ___ for the exam.',['studied','was studying','have studied'],1,'Es war gerade im Gang: Past Continuous.'],['m','He couldn’t pay because he ___ his wallet.',['forgot','had forgotten','has forgotten'],1,'Das Vergessen war vorher: Past Perfect.'],['t','They were ___ (wait) for the bus when it started to snow.',['waiting'],'were + -ing für den Hintergrund.'],['m','After she ___ the letter, she cried.',['had read','has read','was reading'],0,'Zuerst gelesen, dann geweint.']],
 cond:[['m','If you heat ice, it ___ .',['melts','would melt','will have melted'],0,'Was immer gilt: zweimal Present Simple.'],['m','What would you do if you ___ a million francs?',['win','won','had won'],1,'Unwirklich jetzt: if + Past Simple.'],['m','If I hadn’t missed the bus, I ___ late.',['wouldn’t be','wouldn’t have been','won’t be'],1,'Unwirklich in der Vergangenheit: would have + 3. Form.'],['t','Take an umbrella in ___ it rains. (für den Fall, dass)',['case'],'in case = für den Fall, dass.']],
 wish:[['m','I wish I ___ speak Italian.',['can','could','will'],1,'can wird nach wish zu could.'],['m','She wishes she ___ that message yesterday.',['didn’t send','hadn’t sent','doesn’t send'],1,'Vergangenheit bereuen: had + 3. Form.'],['m','If only it ___ raining!',['would stop','stops','will stop'],0,'would für etwas, das sich ändern soll.'],['t','I ___ I lived closer to the lake. (ich wünschte)',['wish'],'wish + Past Simple für jetzt.']],
 pass:[['m','English ___ all over the world.',['speaks','is spoken','is speaking'],1,'Passiv: is + 3. Form.'],['m','The thief ___ by the police yesterday.',['was caught','caught','has caught'],0,'was + 3. Form.'],['m','You should ___ your eyes tested.',['have','be','make'],0,'have something done: etwas machen lassen.'],['t','The new school has ___ built already.',['been'],'has been + 3. Form.']],
 rep:[['m','«I will help you.» He said he ___ help me.',['will','would','can'],1,'will wird zu would.'],['m','She asked me ___ I had been.',['where','that','what'],0,'Frageworte bleiben: where I had been.'],['m','He advised me ___ more water.',['drinking','to drink','drink'],1,'advise somebody to do.'],['t','She ___ me that she was leaving. (sagte)',['told'],'tell + Person, say ohne Person.']],
 ger:[['m','I can’t afford ___ a car.',['buying','to buy','buy'],1,'afford + to.'],['m','He admitted ___ the window.',['breaking','to break','break'],0,'admit + -ing.'],['m','Don’t forget ___ the door when you leave.',['locking','to lock','lock'],1,'forget to do: nicht vergessen, es zu tun.'],['t','She avoided ___ (answer) my question.',['answering'],'avoid + -ing.']],
 modal:[['m','You ___ use your phone during the exam. It’s forbidden.',['mustn’t','don’t have to','needn’t'],0,'mustn’t = verboten, don’t have to = nicht nötig.'],['m','He ___ be at home. I can see the light.',['must','can’t','should'],0,'must für eine sichere Vermutung.'],['m','You ___ told me earlier!',['should have','should','must'],0,'should have + 3. Form: Vorwurf.'],['t','When I was five, I ___ already swim. (konnte)',['could'],'could = Fähigkeit in der Vergangenheit.']],
 rel:[['m','The man ___ lives next door is a doctor.',['which','who','whose'],1,'who für Personen.'],['m','I’ll never forget the day ___ we met.',['when','which','what'],0,'when für Zeiten.'],['m','Lucerne, ___ lies on a lake, is beautiful.',['that','which','where'],1,'Nach Komma nie that.'],['t','The reason ___ I’m calling is simple. (warum)',['why'],'the reason why.']],
 comp:[['m','My new phone is much ___ than the old one.',['good','better','best'],1,'good, better, best.'],['m','This exercise is ___ difficult as the last one.',['so','as','more'],1,'as + Adjektiv + as.'],['m','The ___ you start, the sooner you finish.',['early','earlier','earliest'],1,'the + Komparativ, the + Komparativ.'],['t','It’s the ___ (bad) weather this year.',['worst'],'bad, worse, worst.']],
 prep:[['m','I’m really interested ___ history.',['on','in','for'],1,'interested in.'],['m','She is afraid ___ dogs.',['of','from','for'],0,'afraid of.'],['m','He insisted ___ paying the bill.',['in','at','on'],2,'insist on + -ing.'],['t','Congratulations ___ your exam results!',['on'],'congratulations on.']],
 phr:[['m','Could you turn ___ the music? It’s too loud.',['down','off of','up'],0,'turn down = leiser machen.'],['m','I’m looking ___ to the holidays.',['after','forward','up'],1,'look forward to.'],['m','They called ___ the match because of the snow.',['off','up','out'],0,'call off = absagen.'],['t','I need to look ___ this word in the dictionary. (nachschlagen)',['up'],'look up = nachschlagen.']],
 word:[['t','His ___ of the problem was very clear. (EXPLAIN)',['explanation'],'explain wird zu explanation, ohne i.'],['t','Smoking is ___ for your health. (HARM)',['harmful'],'harm + -ful = schädlich.'],['t','They made an important ___ . (DECIDE)',['decision'],'decide wird zu decision.'],['t','He is one of the most ___ players in the team. (SUCCESS)',['successful'],'success + -ful, mit doppeltem c und s.']],
 cloze:[['t','I’d rather stay at home ___ go out tonight.',['than'],'would rather ... than.'],['t','As ___ as I know, the shop is closed. (soviel)',['far'],'as far as I know.'],['t','We had to walk ___ there were no buses. (weil)',['because','since','as'],'Ein Grund: because, since oder as.'],['t','He is used ___ working at night.',['to'],'be used to + -ing.']],
 kwt:[['t','It isn’t necessary to book. (HAVE) → You ___ to book.',['don’t have','do not have'],'don’t have to = nicht nötig.'],['t','I’ve never seen such a good film. (BEST) → It’s ___ film I’ve ever seen.',['the best'],'Superlativ mit the.'],['t','“I’m sorry I’m late,” he said. (APOLOGISED) → He ___ being late.',['apologised for','apologized for'],'apologise for + -ing.'],['t','She is too young to drive. (OLD) → She isn’t ___ to drive.',['old enough'],'Adjektiv + enough.']]});
plus(BM,{
 wr:[
  ['m','Was ist der Unterschied zwischen Besitz und Eigentum?',['Es gibt keinen','Besitz ist die tatsächliche Gewalt, Eigentum das Recht an der Sache','Besitz gilt nur für Häuser'],1,'Wer ein Velo mietet, besitzt es. Es gehört aber dem Eigentümer (ZGB 641, 919).'],
  ['m','Der Lieferant liefert nicht rechtzeitig, ohne dass ein fester Tag abgemacht war. Was machst du zuerst?',['Mahnen','Sofort klagen','Nichts'],0,'Die Mahnung setzt ihn in Verzug (OR 102).'],
  ['m','Gekaufte Ware hat einen Mangel. Was musst du sofort tun?',['Den Mangel melden','Ein Jahr warten','Die Ware wegwerfen'],0,'Prüfen und sofort rügen (OR 201), sonst gilt sie als angenommen.'],
  ['m','Welche drei Rechte hast du grundsätzlich bei einem Mangel?',['Wandelung, Minderung, Ersatzlieferung','Nur Reparatur','Nur Geld zurück'],0,'OR 205 und 206. Der Vertrag kann das ändern.'],
  ['m','Was ist zwingendes Recht?',['Recht, das man im Vertrag ändern darf','Recht, das trotz anderer Abmachung gilt','Recht nur für Firmen'],1,'Zum Beispiel die Mindestferien im Arbeitsvertrag.'],
  ['m','Was gehört zum öffentlichen Recht?',['Kaufvertrag','Strafrecht','Mietvertrag'],1,'Staat gegen Bürger: öffentliches Recht. Bürger unter sich: Privatrecht.'],
  ['m','Mindestkapital einer Aktiengesellschaft?',['20 000 Franken','50 000 Franken','100 000 Franken'],2,'100 000 Franken, davon mindestens 50 000 einbezahlt (OR 621, 632).'],
  ['m','Wie haftet der Inhaber einer Einzelunternehmung?',['Gar nicht','Mit seinem ganzen Vermögen','Nur mit dem Geschäftskonto'],1,'Unbeschränkt, auch mit dem privaten Vermögen.'],
  ['m','Wer haftet bei einer GmbH für die Schulden?',['Das Gesellschaftsvermögen','Alle Angestellten','Der Staat'],0,'Darum heisst sie «mit beschränkter Haftung» (OR 794).'],
  ['m','Kündigung zur Unzeit: Wann darf dir der Arbeitgeber nach der Probezeit nicht kündigen?',['Während der Ferien','Für eine gewisse Zeit, wenn du krank bist','Am Montag'],1,'OR 336c: im ersten Dienstjahr 30 Tage Sperrfrist.'],
  ['m','Was ist Inflation?',['Die Preise steigen allgemein','Die Löhne sinken','Die Aktien fallen'],0,'Das Geld verliert an Kaufkraft.'],
  ['m','Welches ist das Hauptziel der Schweizerischen Nationalbank?',['Hohe Aktienkurse','Preisstabilität','Tiefe Steuern'],1,'Als stabil gilt eine Teuerung von unter 2 Prozent im Jahr.'],
  ['m','Der Preis für Butter steigt stark. Was passiert mit der Nachfrage nach Margarine?',['Sie steigt','Sie sinkt','Nichts'],0,'Margarine ist ein Ersatzgut (Substitut).'],
  ['m','Der Franken wird stärker. Wer hat ein Problem?',['Importeure','Exporteure','Niemand'],1,'Schweizer Waren werden im Ausland teurer.'],
  ['m','Was ist eine Rezession?',['Die Wirtschaft schrumpft','Die Wirtschaft wächst schnell','Die Preise bleiben gleich'],0,'Oft gerechnet als zwei Quartale hintereinander mit weniger BIP.'],
  ['m','Der Staat gibt in der Krise mehr Geld aus. Wie heisst das?',['Geldpolitik','Antizyklische Fiskalpolitik','Protektionismus'],1,'Der Staat steuert gegen die Konjunktur. Geldpolitik macht die Nationalbank.'],
  ['m','Wo steht ein Bankdarlehen, das in 5 Jahren zurückbezahlt wird?',['Umlaufvermögen','Langfristiges Fremdkapital','Eigenkapital'],1,'Schulden sind Passiven, über ein Jahr heisst langfristig.'],
  ['m','Was ist eine Abschreibung?',['Der Wertverlust einer Anlage als Aufwand','Eine Rechnung an Kunden','Ein Steuerrabatt'],0,'Die Maschine verliert Wert, der Gewinn sinkt.'],
  ['m','Buchungssatz: Du zahlst die Miete vom Bankkonto.',['Bank / Mietaufwand','Mietaufwand / Bank','Miete / Kasse'],1,'Aufwand nimmt zu (Soll), Bank nimmt ab (Haben).'],
  ['m','Buchungssatz: Verkauf von Ware auf Rechnung.',['Forderungen / Warenertrag','Warenertrag / Forderungen','Bank / Warenertrag'],0,'Du hast Geld zugut: Forderungen im Soll.'],
  ['m','Ab welchem Umsatz pro Jahr ist eine Firma mehrwertsteuerpflichtig?',['50 000 Franken','100 000 Franken','250 000 Franken'],1,'Ab 100 000 Franken Umsatz.'],
  ['m','Fixkosten sind Kosten, die …',['mit jeder Menge steigen','gleich bleiben, egal wie viel du produzierst','nur im Winter anfallen'],1,'Zum Beispiel die Miete. Material ist variabel.']],
 ge:[
  ['m','Was geschah im Sonderbundskrieg 1847?',['Kantone kämpften gegen Kantone','Die Schweiz kämpfte gegen Frankreich','Bauern gegen den Kaiser'],0,'Katholisch-konservative gegen liberale Kantone. Luzern gehörte zum Sonderbund.'],
  ['m','Womit begann die Französische Revolution am 14. Juli 1789?',['Hinrichtung des Königs','Sturm auf die Bastille','Schlacht bei Waterloo'],1,'Darum ist das heute der Nationalfeiertag.'],
  ['m','Was brachte Napoleon 1798 der Schweiz?',['Die Helvetische Republik','Den Bundesstaat','Das Frauenstimmrecht'],0,'Französische Truppen beendeten die Alte Eidgenossenschaft.'],
  ['m','Wo begann die Industrialisierung?',['Deutschland','Grossbritannien','USA'],1,'Im 18. Jahrhundert mit Textilien, Kohle und Dampfmaschine.'],
  ['m','Was heisst Imperialismus?',['Staaten erobern und beherrschen andere Gebiete','Könige geben Macht ab','Firmen teilen Gewinn'],0,'Höhepunkt vor 1914, zum Beispiel in Afrika.'],
  ['m','Welche Länder waren 1914 in der Triple Entente?',['Deutschland, Österreich-Ungarn, Italien','Frankreich, Grossbritannien, Russland','USA, Japan, China'],1,'Auf der anderen Seite stand der Dreibund.'],
  ['m','Was geschah 1917 in Russland?',['Eine Revolution, die Bolschewiki kamen an die Macht','Der Zar gewann den Krieg','Die Sowjetunion zerfiel'],0,'Lenin führte die Oktoberrevolution an.'],
  ['m','Wie hiess die deutsche Republik von 1919 bis 1933?',['Bonner Republik','Weimarer Republik','DDR'],1,'Sie litt unter Krisen, Inflation und schwachen Regierungen.'],
  ['m','Was machte das Ermächtigungsgesetz von 1933?',['Es gab dem Parlament mehr Macht','Die Regierung konnte Gesetze ohne Parlament machen','Es verbot die NSDAP'],1,'Damit war die Demokratie am Ende.'],
  ['m','Was war das Réduit?',['Ein Friedensvertrag','Der Plan, sich in den Alpen zu verteidigen','Eine Partei'],1,'General Guisan verkündete ihn 1940 auf dem Rütli.'],
  ['m','Was geschah am 6. Juni 1944?',['Landung der Alliierten in der Normandie','Ende des Kriegs in Europa','Angriff auf Pearl Harbor'],0,'Der D-Day. Das Kriegsende in Europa war im Mai 1945.'],
  ['m','Was war der Holocaust?',['Eine Hungersnot','Der Völkermord an rund 6 Millionen Juden','Ein Luftkrieg'],1,'Von den Nationalsozialisten geplant und durchgeführt.'],
  ['m','Was war der Marshallplan?',['US-Wirtschaftshilfe für Europa nach 1945','Ein Angriffsplan','Der Plan für die Mauer'],0,'Ziel: Wiederaufbau und weniger Einfluss des Kommunismus.'],
  ['m','Wann wurde die Berliner Mauer gebaut?',['1949','1961','1989'],1,'Zu viele Menschen flohen aus der DDR in den Westen.'],
  ['m','Was ist mit «Kalter Krieg» gemeint?',['Krieg im Winter','Spannung zwischen USA und Sowjetunion ohne direkten Krieg','Krieg in Skandinavien'],1,'Mit Wettrüsten und Stellvertreterkriegen, etwa 1947 bis 1991.'],
  ['m','Wer führte in der Sowjetunion Glasnost und Perestroika ein?',['Stalin','Chruschtschow','Gorbatschow'],2,'Offenheit und Umbau ab Mitte der 1980er-Jahre.'],
  ['m','Wie entschied das Schweizer Volk 1992 über den EWR?',['Ja','Nein, sehr knapp','Es gab keine Abstimmung'],1,'50,3 Prozent sagten Nein. Danach kamen die bilateralen Verträge.'],
  ['m','Was ist die Gewaltenteilung?',['Regierung, Parlament und Gerichte sind getrennt','Armee und Polizei sind getrennt','Kantone haben keine Macht'],0,'Exekutive, Legislative, Judikative.'],
  ['m','Wie viele Unterschriften braucht ein fakultatives Referendum?',['50 000 in 100 Tagen','100 000 in 18 Monaten','10 000 in 30 Tagen'],0,'100 000 in 18 Monaten braucht die Volksinitiative.'],
  ['m','Wer wählt den Bundesrat?',['Das Volk','Die Vereinigte Bundesversammlung','Die Kantone'],1,'National- und Ständerat zusammen, alle vier Jahre.']],
 de:[
  ['m','«Tausendmal hab ich dir das gesagt.» Welches Stilmittel?',['Hyperbel','Ironie','Alliteration'],0,'Eine starke Übertreibung.'],
  ['m','«Milch macht müde Männer munter.» Welches Stilmittel?',['Metapher','Alliteration','Vergleich'],1,'Gleicher Anfangslaut mehrerer Wörter.'],
  ['m','«Er kämpft wie ein Löwe.» Welches Stilmittel?',['Vergleich','Metapher','Personifikation'],0,'Mit «wie» ist es ein Vergleich.'],
  ['m','Welche drei Gattungen gibt es in der Literatur?',['Roman, Brief, Zeitung','Epik, Lyrik, Dramatik','Komödie, Tragödie, Satire'],1,'Erzählen, Gedicht, Theater.'],
  ['m','Ein Erzähler, der nur weiss, was eine Figur weiss?',['Auktorial','Personal','Neutral'],1,'Du siehst die Welt durch diese Figur.'],
  ['m','Was ist ein innerer Monolog?',['Gedanken einer Figur direkt in der Ich-Form','Ein Gespräch zu zweit','Eine Einleitung'],0,'Ohne «er dachte» davor.'],
  ['m','Zu welcher Epoche passt: Gefühl, Natur, Nacht, Sehnsucht?',['Aufklärung','Romantik','Realismus'],1,'«Der Sandmann» gehört dazu, mit der dunklen Seite.'],
  ['m','Von wem ist «Faust»?',['Schiller','Goethe','Kafka'],1,'Goethe arbeitete fast sein ganzes Leben daran.'],
  ['m','Was passiert mit Gregor Samsa in «Die Verwandlung»?',['Er wird reich','Er erwacht als Ungeziefer','Er wandert aus'],1,'Von Franz Kafka, erschienen 1915.'],
  ['m','Wer schrieb «Der Besuch der alten Dame»?',['Friedrich Dürrenmatt','Max Frisch','Gottfried Keller'],0,'Eine Frau bietet einer Stadt Geld für einen Mord.'],
  ['m','Von wem ist «Homo faber»?',['Max Frisch','Friedrich Dürrenmatt','Thomas Mann'],0,'Ein Ingenieur glaubt nur an die Technik, bis der Zufall kommt.'],
  ['m','Was ist richtig?',['wegen dem schlechtem Wetter','wegen des schlechten Wetters','wegen das schlechte Wetter'],1,'wegen verlangt im geschriebenen Deutsch den Genitiv.'],
  ['m','Wo fehlt das Komma? «Ich hoffe dass du kommst.»',['nach Ich','nach hoffe','nirgends'],1,'Vor dem Nebensatz mit dass.'],
  ['m','Was ist richtig?',['Das Lesen macht Spass.','Das lesen macht Spass.','das Lesen macht spass.'],0,'Verben mit Artikel werden zu Nomen und gross geschrieben.'],
  ['m','Indirekte Rede: Sie sagt, sie ___ keine Zeit.',['hat','habe','hätte gehabt'],1,'Konjunktiv I: sie habe.'],
  ['m','Was gehört zu einem guten Argument?',['Behauptung, Begründung, Beispiel','Nur eine Meinung','Ein Zitat und fertig'],0,'Merk dir die drei B.'],
  ['m','Was unterscheidet Zusammenfassung und Interpretation?',['Nichts','Die Zusammenfassung gibt wieder, die Interpretation deutet','Die Interpretation ist kürzer'],1,'In der Zusammenfassung steht nie deine Meinung.'],
  ['m','In welcher Zeit schreibst du eine Inhaltsangabe?',['Präsens','Präteritum','Futur'],0,'Präsens, Vorzeitiges im Perfekt.'],
  ['m','Was ist ein Leitmotiv?',['Ein Bild oder Thema, das immer wiederkehrt','Der Titel','Die Moral am Schluss'],0,'Zum Beispiel die Augen im «Sandmann».'],
  ['m','Was ist richtig?',['Er ist grösser wie ich.','Er ist grösser als ich.','Er ist grösser als wie ich.'],1,'Nach dem Komparativ steht als.']]});
SPEAK.push(
 ['Interview (Part 1)','Tell me about a teacher you will never forget. What do you do to stay fit? What would you like to learn in the next few years?'],
 ['Lange Rede (Part 2)','Such dir ein Foto aus den Ferien und eines aus der Schule. Vergleiche sie 1 Minute: Which situation is more relaxing? Why might these people be there?'],
 ['Diskussion (Part 3)','Your town wants to do more for young people. Talk about: a sports hall, a café, free concerts, cheaper buses, a workshop. Decide which two are best.'],
 ['Meinung (Part 4)','Is it better to work first or to study first? Do phones make friendships better or worse? Should everyone learn how to manage money at school?'],
 ['Interview (Part 1)','How important is music in your life? Describe your perfect Saturday. What kind of job would you never want to do?'],
 ['Meinung (Part 4)','Some people say failure is the best teacher. Do you agree? Is it good to have a strict daily plan? Why do some people give up their goals?']);
/* Fälle für die Berufsmatura: zuerst selbst lösen, dann vergleichen. [Fach, Titel, Aufgabe, Lösung] */
const FALL=[
 ['WR','Das kaputte Occasion-Velo','Lea kauft von einem Händler ein Velo für 900 Franken. Nach einer Woche bricht der Rahmen wegen eines alten Risses. Im Vertrag steht nichts dazu. Was kann Lea verlangen?',['Rechtsfrage: Haftet der Verkäufer für den Mangel?','Artikel: OR 197 (Gewährleistung), OR 201 (prüfen und sofort melden), OR 205 (Wandelung oder Minderung).','Anwendung: Der Riss war schon beim Kauf da und macht das Velo unbrauchbar. Lea konnte ihn nicht sehen und meldet ihn sofort.','Ergebnis: Sie kann das Velo zurückgeben und das Geld verlangen oder den Preis mindern.']],
 ['WR','Der 17-Jährige und das Töffli','Tim ist 17 und kauft ohne Wissen der Eltern für 2500 Franken auf Rechnung ein Töffli. Die Eltern sind dagegen. Gilt der Vertrag?',['Rechtsfrage: Konnte Tim den Vertrag allein abschliessen?','Artikel: ZGB 13 und 14 (volljährig ab 18), ZGB 19 (Zustimmung der gesetzlichen Vertreter), ZGB 323 (eigener Lohn).','Anwendung: Tim ist urteilsfähig, aber nicht volljährig. Er braucht die Zustimmung, ausser er bezahlt mit seinem eigenen Arbeitserwerb.','Ergebnis: Ohne Zustimmung und ohne eigenes Geld gilt der Vertrag nicht. Beide geben zurück, was sie erhalten haben.']],
 ['WR','Gekündigt im Krankenstand','Nina arbeitet seit 8 Monaten in einer Firma. Sie ist zwei Wochen krank, am dritten Tag kommt die Kündigung. Ist sie gültig?',['Rechtsfrage: Ist das eine Kündigung zur Unzeit?','Artikel: OR 336c.','Anwendung: Die Probezeit ist vorbei. Im ersten Dienstjahr gilt bei Krankheit eine Sperrfrist von 30 Tagen, Nina ist noch in dieser Frist.','Ergebnis: Die Kündigung ist nichtig. Die Firma muss nach der Sperrfrist neu kündigen.']],
 ['WR','Zu spät geliefert','Ein Restaurant bestellt 80 Stühle, Lieferung «am 1. Juni, pünktlich zur Eröffnung». Am 1. Juni kommt nichts. Muss das Restaurant zuerst mahnen?',['Rechtsfrage: Ist der Lieferant ohne Mahnung in Verzug?','Artikel: OR 102 Absatz 2 (bestimmter Tag), OR 107 und 108 (Nachfrist und wann sie nicht nötig ist).','Anwendung: Der Tag war fest abgemacht, also ist er sofort in Verzug. War die Lieferung nur zu diesem Termin sinnvoll, braucht es auch keine Nachfrist.','Ergebnis: Keine Mahnung nötig. Das Restaurant kann verzichten und Schadenersatz verlangen.']],
 ['WR','Preis für dein eigenes Angebot','Du verkaufst T-Shirts für 25 Franken. Ein Shirt kostet dich 13 Franken, Stand und Werbung kosten fix 360 Franken. Ab wie vielen Shirts machst du Gewinn?',['Deckungsbeitrag pro Stück: 25 minus 13 = 12 Franken.','Gewinnschwelle: 360 geteilt durch 12 = 30 Shirts.','Ab dem 31. Shirt verdienst du 12 Franken pro Stück.','Bei 50 verkauften Shirts: 20 mal 12 = 240 Franken Gewinn.']],
 ['WR','Vier Buchungssätze','Bilde die Buchungssätze: a) Kauf eines Computers für 1800 Franken, bezahlt über die Bank. b) Ein Kunde zahlt seine Rechnung von 600 Franken auf die Bank. c) Abschreibung der Maschine, direkt, 500 Franken. d) Lohnzahlung 4000 Franken über die Bank.',['a) Informatik (Anlage) / Bank 1800','b) Bank / Forderungen aus Lieferungen und Leistungen 600','c) Abschreibungen / Maschinen 500','d) Lohnaufwand / Bank 4000','Merksatz: Aktiven und Aufwand nehmen im Soll zu.']],
 ['WR','Was macht die Nationalbank?','Die Teuerung ist auf 3,5 Prozent gestiegen. Erklär in 6 Sätzen, was die Nationalbank tun kann und wie das bis zu den Preisen im Laden wirkt.',['Sie erhöht den Leitzins.','Kredite werden teurer, Sparen lohnt sich mehr.','Haushalte und Firmen geben weniger aus, die Nachfrage sinkt.','Mit weniger Nachfrage steigen die Preise weniger stark.','Der Franken wird eher stärker, Importe werden billiger.','Nachteil: Die Wirtschaft wächst langsamer, die Arbeitslosigkeit kann steigen.']],
 ['Geschichte','Warum begann der Erste Weltkrieg?','Schreib je zwei bis drei Sätze: Was waren die Ursachen, was war der Auslöser? Verlauf und Folgen in je einem Satz.',['Ursachen: Bündnisse, Wettrüsten, Imperialismus, Nationalismus.','Auslöser: Attentat von Sarajevo am 28. Juni 1914, danach die Julikrise.','Verlauf: Stellungskrieg im Westen, 1917 Kriegseintritt der USA.','Folgen: rund 17 Millionen Tote, Ende mehrerer Kaiserreiche, Versailler Vertrag.']],
 ['Geschichte','Wie kam Hitler an die Macht?','Erklär in 8 Sätzen, warum die Weimarer Republik scheiterte. Nimm Wirtschaft, Politik und Gesellschaft.',['Wirtschaft: Inflation 1923, Weltwirtschaftskrise ab 1929, etwa 6 Millionen Arbeitslose.','Politik: viele Parteien, schwache Regierungen, Notverordnungen des Präsidenten.','Gesellschaft: Wut über Versailles, wenig Vertrauen in die Demokratie, Propaganda.','30. Januar 1933: Hindenburg ernennt Hitler zum Reichskanzler.','Danach Reichstagsbrand und Ermächtigungsgesetz: Die Demokratie ist am Ende.']],
 ['Geschichte','Schweiz 1848','Was war vor 1848, was brachte die Bundesverfassung, und was gilt davon noch heute? Schreib einen Zeitstrahl mit mindestens fünf Daten.',['1798 Helvetische Republik, 1803 Mediation, 1815 Bundesvertrag und Neutralität.','1847 Sonderbundskrieg, 1848 Bundesverfassung.','Neu: Bundesstaat, zwei Kammern, Bundesrat, eine Währung, gemeinsamer Markt.','Später: 1874 Referendum, 1891 Volksinitiative, 1971 Frauenstimmrecht.','Bis heute: National- und Ständerat, sieben Bundesräte.']],
 ['Geschichte','Eine Quelle untersuchen','Such ein altes Plakat oder Foto aus deinen Unterlagen. Beantworte: Wer hat es gemacht, wann, für wen, mit welcher Absicht? Was zeigt es nicht?',['Du hast Urheber, Datum und Zielpublikum genannt.','Du unterscheidest, was man sieht und was es bedeutet.','Du nennst die Absicht, zum Beispiel Werbung oder Propaganda.','Du sagst, warum man der Quelle nur zum Teil trauen kann.']],
 ['Deutsch','Einleitung einer Erörterung','Thema: «Soll das Handy an Berufsschulen verboten werden?» Schreib nur die Einleitung, 5 bis 7 Sätze, und danach drei Argumente dafür und drei dagegen in Stichworten.',['Die Einleitung holt ab: Beispiel, Zahl oder aktuelles Ereignis.','Das Thema ist als Frage formuliert, deine Meinung steht noch nicht drin.','Jedes Argument hat Behauptung, Begründung und Beispiel.','Das stärkste Argument deiner Seite steht am Schluss.']],
 ['Deutsch','Der Sandmann kurz erklärt','Erklär ohne Buch in 8 Sätzen: Wer ist Nathanael, was hat er als Kind erlebt, was ist mit Olimpia, und wofür stehen die Augen?',['Nathanael ist Student und hat ein Trauma aus der Kindheit: den Advokaten Coppelius.','Er hält den Wetterglashändler Coppola für denselben Mann.','Er verliebt sich in Olimpia, die ein Automat ist, und verfällt dem Wahnsinn.','Clara steht für Vernunft, Nathanael für Fantasie und Angst.','Augen stehen für Wahrnehmung: Was ist wahr, was ist Einbildung?']],
 ['Deutsch','Eine Kurzgeschichte deuten','Nimm eine Kurzgeschichte aus dem Unterricht oder such eine von Wolfgang Borchert. Schreib: Inhalt in 3 Sätzen, Erzähler, zwei Stilmittel mit Wirkung, deine Deutung.',['Der Inhalt steht im Präsens und ohne Meinung.','Du nennst die Erzählperspektive und was sie bewirkt.','Zu jedem Stilmittel steht ein Beispiel aus dem Text.','Die Deutung hat eine Begründung aus dem Text.']]];
/* Realistische Dauer pro Schritt in Minuten */
const BIZM=[25,20,25,30,30,20,60,20,30,30],JOBM=[25,45,45,45,30];

window.PL={FALL,BIZM,JOBM,DO,WORK,FITSEQ,EN,WRITE,SPEAK,DICT,AUTO,CMD,FEHLER,BM,LEARN,BIZ,JOB,TEXTE};
})();
