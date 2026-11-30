# Talentkatalog – Patch 0.2

Planungsdokument für den neuen Talentbaum (Patch 0.2). Noch nicht im Spiel umgesetzt.

- Mechanik inspiriert von den alten LoL-Masteries (2016/17) und den Wahl-Knoten in WoW-Talentbäumen – alle Namen, Texte und Optik sind eigene.
- Alle Zahlen sind **Startwerte** für den Balance-Durchgang.
- Pro Klasse 3 Bäume mit je 6 Ebenen. Max. 18 Punkte pro Baum, insgesamt 30.
- Freischaltung: Ebene 2 ab 5 Punkten im Baum, 3 ab 6, 4 ab 11, 5 ab 12, 6 ab 17.

**Format**

- **E1 / E3 / E5** = `A / B` – zwei Talente, 5 Punkte frei auf beide verteilbar (Wert pro Punkt = „/P“)
- **E2 / E4** = `X | Y | Z` – genau eines wählen (1 Punkt), grob Angriff / Schutz / Nutzen
- **E6** = Schlüsselstein, `X | Y | Z` – genau einen wählen, verändert eine Spielregel

---

## Magier

### Feuer
- **E1:** Glut (+2 % Feuerschaden/P) / Zunder (+5 % Brenndauer/P)
- **E2:** Flächenbrand (brennende Gegner explodieren beim Tod klein) | Hitzeschild (−8 % erlittener Schaden, solange ein Gegner in 200 px brennt) | Flammenspur (Feuerball hinterlässt 2 s brennenden Boden)
- **E3:** Sengende Hitze (+3 % Krit-Chance gegen Brennende/P) / Feuersbrunst (+4 % Explosionsradius/P)
- **E4:** Phönixfeder (1× pro Welle: tödlicher Treffer → Wiederbelebung mit 30 % Leben + Feuernova) | Lodernde Wut (+1 % Schaden je brennendem Gegner, max. +15 %) | Sternenfall (Meteor −2 s Abklingzeit, Einschlag hinterlässt 3 s Lava)
- **E5:** Inferno (+3 % Brennschaden/P) / Asche zu Asche (+2 % Schaden gegen Gegner unter 50 %/P)
- **E6:** Splitterfeuer (Feuerball teilt sich beim Aufprall in 3 Splitter) | Glutkern (Brennen stapelt bis 5×, bei 5 Stapeln explodiert das Ziel) | Sonnenherz (alle 10 s: nächster Zauber kostet kein Mana und macht doppelten Schaden)

### Frost
- **E1:** Klirrende Kälte (+4 % Verlangsamungsdauer/P) / Eishaut (+1 Rüstung/P)
- **E2:** Splitterfrost (eingefrorene Gegner nehmen +20 % Schaden) | Frostpanzer (Nahkampf-Angreifer werden 2 s verlangsamt) | Eisgrab (unter 25 % Leben: 2 s unverwundbar eingefroren, 60 s Abklingzeit)
- **E3:** Permafrost (+3 % Schaden gegen Verlangsamte/P) / Klarheit (+3 % max. Mana/P)
- **E4:** Gletscherpfad (Eisnova hinterlässt 3 s Eisfläche) | Frostbiss (Normalangriff verlangsamt 1 s um 20 %) | Eissplitter (eingefrorene Gegner zersplittern beim Tod und treffen Umstehende)
- **E5:** Winterkern (−2 % Abklingzeiten/P) / Frostblut (+3 % Leben/P)
- **E6:** Frostecho (jeder 4. Treffer löst eine kleine Eisnova aus) | Nullpunkt (3× verlangsamt in 4 s → 1,5 s eingefroren) | Wintersturm (dauerhafter Frostwirbel um dich, Radius 120, schadet und verlangsamt, kostet 3 Mana/s, an-/ausschaltbar)

### Arkan
- **E1:** Arkane Macht (+2 % Magieschaden/P) / Manafluss (+4 % Manaregeneration/P)
- **E2:** Arkanes Echo (15 % Chance, eine Fähigkeit wird kostenlos mit 50 % Schaden wiederholt) | Manaschild (20 % des erlittenen Schadens wird vom Mana abgezogen) | Zeitriss (jeder Krit verringert alle Abklingzeiten um 0,3 s)
- **E3:** Fokus (+2 % Krit-Chance/P) / Weite (+4 % Reichweite und Geschossgeschwindigkeit/P)
- **E4:** Phasensprung (neue aktive Fähigkeit: Teleport 220 px, 8 s Abklingzeit) | Schwerkraftbrunnen (Schwarzes Loch +30 % Radius und Zugkraft) | Überladung (+20 % Schaden bei über 80 % Mana)
- **E5:** Arkane Präzision (+5 % Krit-Schaden/P) / Ruhe (−2 % Manakosten/P)
- **E6:** Arkane Kaskade (jede 5. Fähigkeit feuert 5 zielsuchende Arkangeschosse) | Manabrand (Zauber kosten doppelt Mana, Schaden steigt mit Mana-Füllstand bis +60 %) | Zeitkrümmung (alle 20 s: alle Gegner 2 s um 70 % verlangsamt, deine Abklingzeiten laufen doppelt so schnell)

---

## Krieger

### Waffen
- **E1:** Schwertkunst (+2 % Schaden/P) / Schnelle Klinge (+2 % Angriffsgeschwindigkeit/P)
- **E2:** Tiefe Wunden (Krits verursachen Blutung) | Parade (alle 6 s wird ein Treffer abgewehrt und mit Gegenschlag beantwortet) | Schwungmasse (jeder Treffer in Folge +5 % Schaden, bis +25 %, endet nach 2 s ohne Treffer)
- **E3:** Präzision (+2 % Krit-Chance/P) / Lange Klinge (+4 % Schlagreichweite/P)
- **E4:** Henker (Hinrichtung wirkt 10 % früher) | Klingensturm (Wirbelwind zieht Gegner leicht an) | Kettenhieb (Doppelschlag +1 Schlag)
- **E5:** Kriegskunst (+4 % Krit-Schaden/P) / Waffenmeister (+3 % Fähigkeitsschaden/P)
- **E6:** Klingenwelle (jeder 3. Normalangriff schleudert eine Klingenwelle 400 px weit) | Siegeszug (jeder Kill verringert alle Abklingzeiten um 1 s) | Duellant (+40 % Schaden gegen Elite/Bosse, −15 % gegen normale Gegner)

### Schutz
- **E1:** Eisenhaut (+1,5 Rüstung/P) / Ausdauer (+3 % Leben/P)
- **E2:** Dornenpanzer (wirft 15 % des Nahkampfschadens zurück) | Zweiter Atem (1× pro Welle unter 30 % Leben: heilt 25 %) | Bollwerk (1 s stillstehen → −15 % erlittener Schaden)
- **E3:** Gegenwehr (+3 % Schaden für 3 s nach erlittenem Treffer/P) / Festung (+3 % Leben/P)
- **E4:** Unerschütterlich (immun gegen Verlangsamung) | Schildstoß (Schildwall stößt Gegner zurück und betäubt 1 s) | Eiserner Wille (Schildwall +2 s)
- **E5:** Regeneration (+0,2 % max. Leben pro Sekunde/P) / Stahlhaut (+1,5 Rüstung/P)
- **E6:** Vergeltung (20 % des erlittenen Schadens laden einen Schild, der nach 3 s als Schockwelle explodiert) | Unbeugsam (1× pro Welle: tödlicher Schaden → 4 s mit 1 Leben weiterkämpfen, Kills in der Zeit heilen 10 %) | Rüstungsschlag (+0,5 % Schaden pro Rüstungspunkt, −10 % Angriffsgeschwindigkeit)

### Berserker
- **E1:** Wut (+2 % Schaden/P) / Raserei (+2 % Angriffsgeschwindigkeit/P)
- **E2:** Blutrausch (jeder Kill heilt 3 %) | Wilder Ansturm (Sprungschlag −2 s Abklingzeit) | Rücksichtslos (+15 % Schaden, +10 % erlittener Schaden)
- **E3:** Lebensraub (+1 % Lebensraub/P) / Blutdurst (+3 % Bewegung für 3 s nach Kill/P)
- **E4:** Todesmut (+4 % Schaden je 10 % fehlendem Leben) | Unaufhaltsam (während Berserkerwut immun gegen Betäubung, +2 s Dauer) | Kriegsschrei (Berserkerwut betäubt Gegner im Umkreis 0,8 s)
- **E5:** Gemetzel (+4 % Krit-Schaden/P) / Ungestüm (+2 % Bewegung/P)
- **E6:** Blutsturm (Blutungen stapeln bis 5×, bei 5 Stapeln platzt das Ziel) | Endlose Wut (Berserkerwut +0,5 s pro Kill, max. 15 s) | Rasende Klingen (+5 % Angriffsgeschwindigkeit pro Treffer, bis +50 %, nach 2 s Pause weg)

---

## Waldläufer

### Treffsicherheit
- **E1:** Adlerauge (+2 % Krit-Chance/P) / Zugkraft (+2 % Schaden/P)
- **E2:** Schwachstelle (Krits markieren das Ziel 3 s: +10 % Schaden) | Ruhige Hand (1 s stillstehen → +15 % Krit-Chance) | Querschläger (Pfeile springen nach einem Kill zum nächsten Gegner)
- **E3:** Tödlich (+5 % Krit-Schaden/P) / Weitschuss (+4 % Reichweite/P)
- **E4:** Scharfschütze (Präzisionsschuss −3 s Abklingzeit) | Durchschlag (alle Pfeile durchbohren +1 Gegner) | Kopfgeld (Elite-/Boss-Kill: 10 s +20 % Krit-Chance)
- **E5:** Konzentration (+2 % Angriffsgeschwindigkeit/P) / Kaltblütig (+2 % Krit-Chance/P)
- **E6:** Tödliche Serie (jeder Krit +10 % Krit-Schaden, stapelt bis 10×, Nicht-Krit setzt zurück) | Sturmköcher (jeder 5. Pfeil teilt sich in 5 Pfeile) | Meisterschuss (jeder 10. Schuss: garantierter Krit ×3, durchbohrt alles)

### Fallensteller
- **E1:** Giftmischer (+4 % Giftschaden/P) / Sprengsatz (+4 % Explosionsradius/P)
- **E2:** Fangeisen (Schattenrolle hinterlässt eine Falle, die 1,5 s festhält) | Giftnebel (Giftpfeil hinterlässt eine Giftwolke) | Splitterladung (Explosionspfeil streut 4 Splitter)
- **E3:** Lähmgift (Gift verlangsamt +3 %/P) / Sprengmeister (+3 % Explosionsschaden/P)
- **E4:** Minenfeld (alle 4 s eine Mine an deiner Position, max. 5) | Ätzend (vergiftete Gegner +10 % Schaden) | Netzwurf (Schattenrolle wirft ein Netz nach hinten, hält 1 s fest)
- **E5:** Seuche (+5 % Giftdauer/P) / Vorrat (−2 % Abklingzeiten/P)
- **E6:** Kettenreaktion (Gegner, die durch Explosionen sterben, explodieren selbst) | Pestbringer (Gift springt beim Tod auf 2 nahe Gegner über) | Fallenmeister (Fähigkeiten legen zusätzlich eine Falle am Zielort, Fallen +50 % Schaden)

### Wildnis
- **E1:** Leichtfuß (+2 % Bewegung/P) / Zähigkeit (+3 % Leben/P)
- **E2:** Windläufer (nach Schattenrolle 2 s +30 % Bewegung) | Kräuterkunde (Heilkugeln heilen +50 %) | Dornenranken (Pfeilhagel hält Gegner 1 s fest)
- **E3:** Jäger (+3 % Schaden gegen Verlangsamte/P) / Fährtenleser (+5 % Aufsammelradius/P)
- **E4:** Sturmwind (Schattenrolle schleudert Gegner weg) | Eiszapfen (Frostpfeil friert immer 0,5 s ein) | Wildes Herz (Begleiter +25 % Schaden, über `player.companion`)
- **E5:** Elementarpfeile (+3 % Schaden durch Brennen/Gift/Frost/P) / Waldgeist (−2 % Abklingzeiten/P)
- **E6:** Wirbelsturm (Bewegung lädt Energie, voll → nächster Angriff wird ein Tornado-Pfeil) | Elementarköcher (Normalangriffe wechseln Feuer → Frost → Gift, jedes 3. Element löst eine Elementarexplosion aus) | Ruhelos (beim Laufen +2 % Angriffsgeschwindigkeit pro Sekunde bis +30 %, Stehenbleiben setzt zurück)

---

## Nekromant

### Armee
- **E1:** Dunkle Bindung (+3 % Dienerschaden/P) / Zähe Knochen (+4 % Dienerleben/P)
- **E2:** Seelenernte (Seelen bleiben 2 s länger, Sammelradius +40 %) | Knochenbersten (Diener explodieren beim Verschwinden) | Treue über den Tod (Dienerdauer +30 %)
- **E3:** Legion (+1 Diener-Maximum bei 5 Punkten, Zwischenstufen sichtbar) / Schattenhast (+3 % Dienertempo/P)
- **E4:** Schattenhauptmann (der erste Diener wird ein Hauptmann: doppelte Größe, ×3 Leben) | Seelenband (10 % des Dienerschadens heilt dich) | Opfergabe (neue aktive Fähigkeit: alle Diener explodieren, jeder heilt dich um 3 %)
- **E5:** Dunkle Macht (+3 % Dienerschaden/P) / Rufende Stimme (−2 % Abklingzeit Schattenruf/P)
- **E6:** Endlose Armee (Diener verschwinden nicht mehr mit der Zeit, Maximum −1) | Schattenflut (Schattenruf erweckt alle Seelen im Umkreis von 600 px, Diener halten aber nur 8 s) | Seelenschmiede (jeder 10. erweckte Diener wird ein Schattenkoloss mit Flächenangriff, 20 s)

### Schattenkrieger
- **E1:** Schattenklinge (+2 % Schaden/P) / Schattenschnelle (+2 % Angriffsgeschwindigkeit/P)
- **E2:** Nachtschleier (nach Schattenschritt 1,5 s unsichtbar, Gegner verlieren dich) | Lebensentzug (+4 % Lebensraub) | Schattenspur (Spur von Schattenschritt schadet stärker und verlangsamt)
- **E3:** Tödlicher Schatten (+2 % Krit-Chance/P) / Flinke Schatten (+3 % Bewegung/P)
- **E4:** Doppelschritt (Schattenschritt hat 2 Aufladungen) | Hinterhalt (erster Treffer nach Schattenschritt ist ein Krit ×2) | Seelenklinge (Kills mit dem Normalangriff geben direkt eine Seele)
- **E5:** Nachtklinge (+4 % Krit-Schaden/P) / Schattenrüstung (+1 Rüstung/P)
- **E6:** Schattentanz (Krits verringern die Abklingzeit von Schattenschritt um 1 s, Schattenschritt hinterlässt 2 s einen kämpfenden Schattenklon) | Klingen der Nacht (jeder 4. Normalangriff wirft 3 Schattenklingen im Fächer) | Einsamer Schatten (keine Diener mehr, dafür +4 % Schaden pro freiem Dienerplatz, Seelen heilen 2 %)

### Herrscher
- **E1:** Dunkle Gelehrsamkeit (+3 % max. Mana/P) / Fluchkunde (+4 % Fluchdauer/P)
- **E2:** Schwächefluch (Herrscherhand verflucht: −15 % Gegnerschaden) | Seelenmana (jede Seele gibt 5 Mana) | Würgegriff (Herrscherhand zieht Gegner an statt sie wegzustoßen)
- **E3:** Manaquelle (+4 % Manaregeneration/P) / Tiefe Flüche (+3 % Schaden gegen Verfluchte/P)
- **E4:** Grauen (Aura 200 px: Gegner −15 % Tempo) | Verdammnis (verfluchte Gegner geben beim Tod 2 Seelen) | Unterwerfung (Elitegegner können zu Dienern werden, nie Bosse)
- **E5:** Herrschaft (−2 % Abklingzeiten/P) / Dunkle Kraft (+2 % Magieschaden/P)
- **E6:** Ewiger Monarch (Schattenmonarch −40 % Abklingzeit, jeder Kill währenddessen +0,3 s) | Seelenkrone (Seelen kreisen um dich: je Seele −2 % erlittener Schaden, max. 10, bei Treffer explodiert eine) | Totenmarsch (Gegner, die in deiner Aura sterben, werden mit 25 % Chance automatisch zu Dienern)

---

## Bestienzähmer

### Rudel
- **E1:** Starke Bande (+3 % Bestienschaden/P) / Dickes Fell (+4 % Bestienleben/P)
- **E2:** Rudelführer (+1 Rudelwolf) | Treuer Gefährte (Bestie fängt 20 % deines Schadens ab) | Schutzinstinkt (unter 40 % Leben eilt die Bestie zu dir und betäubt Gegner um dich)
- **E3:** Alphablut (+3 % Bestien-Angriffsgeschwindigkeit/P) / Gemeinsame Beute (+2 % eigener Schaden gegen das Ziel der Bestie/P)
- **E4:** Kriegsbestie (Bestie +30 % Rüstung, sichtbare Rüstungsteile) | Wiederkehr (gefallene Bestie kehrt nach 3 statt 10 s zurück) | Zwillingsbestie (zweite, kleinere Bestie, beide −30 % Werte)
- **E5:** Brutale Bisse (+4 % Bestien-Krit-Schaden/P) / Urkraft (+3 % Bestienleben/P)
- **E6:** Uralte Bestie (Bestie wächst mit jedem Kill der Welle, bis +50 % Größe und Schaden, setzt sich am Wellenende zurück) | Seelenbund (du und die Bestie teilt Schaden und Heilung, die Bestie stirbt nicht, solange du lebst) | Rudelsturm (alle 15 s stürmen 5 Rudelwölfe in Mausrichtung)

### Jagd
- **E1:** Jägerblut (+2 % Schaden/P) / Lange Peitsche (+4 % Reichweite/P)
- **E2:** Beute markieren (Normalangriff markiert, Bestie +25 % Schaden an Markierten) | Peitschenknall (jeder 3. Angriff betäubt 0,3 s) | Durchbohrender Speer (Speer-Fähigkeit durchbohrt alle Gegner)
- **E3:** Jagdinstinkt (+2 % Krit-Chance/P) / Flinke Hand (+2 % Angriffsgeschwindigkeit/P)
- **E4:** Zangenangriff (wenn du triffst, greift die Bestie sofort dasselbe Ziel an, 4 s Abklingzeit) | Blutspur (blutende Gegner nehmen +15 % Schaden) | Jagdfieber (Kill: +10 % Tempo für 3 s, stapelt 3×)
- **E5:** Reißzahn (+4 % Krit-Schaden/P) / Pirschgang (+2 % Bewegung/P)
- **E6:** Tödliches Gespann (jeder 4. Treffer von dir oder der Bestie löst einen gemeinsamen Angriff mit 200 % Schaden aus) | Spitzenjäger (+40 % Schaden gegen Gegner über 80 % Leben) | Jagdhorn (Kills laden das Horn, bei 20 Ladungen: Bestie und alle Wölfe 6 s im Wutzustand)

### Urinstinkt
- **E1:** Wildheit (+2 % Schaden/P) / Zäh (+3 % Leben/P)
- **E2:** Urschrei (Befehls-Brüllen schleudert Gegner zurück) | Lebensband (Kills der Bestie heilen dich 2 %) | Raubtiersinne (+10 % Bewegung, wenn Gegner in 200 px sind)
- **E3:** Blutgier (+1 % Lebensraub/P) / Reißende Wunden (+3 % Blutungsschaden/P)
- **E4:** Wildes Blut (unter 50 % Leben: du und die Bestie +15 % Angriffsgeschwindigkeit) | Dornenfell (Bestie wirft 20 % des Schadens zurück) | Instinkt (Abklingzeit der Befehle −20 %)
- **E5:** Naturgewalt (+3 % Fähigkeitsschaden/P) / Erholung (+0,2 % max. Leben pro Sekunde/P)
- **E6:** Bestienform (neue aktive Fähigkeit: du verwandelst dich 8 s selbst in eine wilde Bestie: Nahkampf, +30 % Tempo, Lebensraub; deine Bestie kämpft weiter) | Ruf der Wildnis (jeder Kill: 5 % Chance, die Kreatur 10 s als Verbündeten zu zähmen, nie Bosse) | Blutmond (Blutungen von dir und der Bestie heilen dich um 30 % ihres Schadens, Blutungen stapeln bis 3×)
