# Fahrplan – Magierballerung

Ziel: Bis **Version 1.0** ein fertiges, kleines, hochwertiges Spiel auf **Steam** veröffentlichen, danach ggf. als **App** (Android/iOS).

Stand: 01.12.2026 · Live-Version: 0.3.2 (Tag `v0.3.2`) · in Arbeit: 0.4 (Branch `patch/0.4`)

> Dieser Fahrplan ist eine Richtschnur, kein Vertrag. Inhalte dürfen zwischen Patches verschoben werden. Qualität geht vor Menge: lieber eine Klasse später als eine halbe.

---

## Leitlinien bis 1.0

1. **Browserversion bleibt kostenlos online** – sie ist Dauer-Demo und Werbung. Adresse nie ändern (Spielstände im localStorage).
2. **Jeder Patch ist spielbar und stabil.** Release-Regeln aus `CLAUDE.md` gelten (Entwicklungs-Branch, Veröffentlichung nur auf „Patch hochladen“).
3. **Alte Spielstände funktionieren immer** – jede Formatänderung mit Migration.
4. **Insgesamt 8 Klassen** bis 1.0 (Beschluss vom 30.11.2026, statt bisher 10) – jede richtig gut, alle mit gleichem Aufbau (Fähigkeiten, 3 Talentbäume, Klassen-Meisterschaft) und hochwertigen Visuals.
5. **Eigene Namen, eigene Optik.** Inspiration von anderen Spielen/Animes ja, übernommene Namen/Figuren nein – wichtig für den kommerziellen Verkauf.
6. **Ab der Art-Direction (0.5)** werden neue Inhalte direkt im neuen Stil gebaut, damit nichts doppelt gezeichnet werden muss.

---

## Klassen

| # | Klasse | Rolle | Patch | Status |
|---|---|---|---|---|
| 1 | Magier | Fernkampf/Zauber | 0.0 | fertig |
| 2 | Krieger | Nahkampf | 0.0 | fertig |
| 3 | Waldläufer | Fernkampf | 0.0 | fertig |
| 4 | Nekromant | Zauber/Beschwörer | 0.1 | fertig |
| 5 | Bestienzähmer | Nahkampf + Bestie | 0.1 | fertig |
| 6 | **Neunschweif** | Zauber/Täuscherin | 0.5 | Entwurf (`docs/klassen/neunschweif.md`), Stilprobe der Art-Direction |
| 7 | **Paladin „Sonnenwächter“** | heiliger Nahkampf/Beschützer, Ressource „Glaube“ | 0.7 | Entwurf (`docs/klassen/paladin.md`) |
| 8 | **Klingentänzerin „Wellenklinge“** | schneller Nahkampf, Kombopunkte + Finisher, Holzschnitt-Wasserwellen | 0.8 | Entwurf (`docs/klassen/klingentaenzerin.md`) |

Verteilung: 4 Fernkampf/Zauber, 4 Nahkampf. Gestrichen: Blutmagier, Alchemist, Chronomant (zu viele Zauberer). Alle 3 neuen Klassen entstehen **nach bzw. mit der Art-Direction** – direkt im neuen Stil, nie doppelt zeichnen.

Beim Auswählen neuer Klassen darauf achten, dass sich jede deutlich anders spielt (Fernkampf/Nahkampf, Beschwörer, Unterstützer, Verwandler, Fallen …) und keine Rolle doppelt belegt ist.

---

## Patches

### 0.1 – Neue Klassen & Balance ✔ veröffentlicht am 30.11.2026 (Tag `v0.1`)
- Patchnotes im Spiel
- Nekromant (Schattenbeschwörer) und Bestienzähmer (wilde Klassenbestie)
- Gemeinsame Verbündeten-Logik (`allyAI.js`, `summons.js`)
- Balance: Spieler wird nicht mehr zu schnell zu stark

### 0.2 – Talente ✔ veröffentlicht am 01.12.2026 (Tag `v0.2`)
- ✔ Fähigkeiten steigen automatisch mit der Stufe, Punkte fließen in Talente (Etappe A)
- ✔ Talentsystem: Punkte aus Stufe + Welt-Endbossen (max. 30), 2 Seiten pro Klasse, Speichern/Migration, Menü für Desktop/Handy (Etappe A)
- ✔ Talent-Bausteine (Etappe B): Auslöser, Bedingungen, ~25 Wirkungen, Stapel, Ladeanzeigen, Auren, Fallen, Markierungen/Flüche, eingefroren, Aufladungen, Talent-Fähigkeiten, Verwandlung, Unsichtbarkeit; Schaden über Zeit skaliert mit dem Spielerschaden, Boss-Vorwarnungen nicht mehr abbrechbar
- ✔ Talentbäume Magier, Krieger, Waldläufer: je 3 Bäume, 6 Ebenen, Schlüsselsteine – 135 Talente (Etappe C)
- ✔ Talentbäume Nekromant und Bestienzähmer – 90 Talente, Gegenvorschläge statt „Verbündete mit Leben“ (Etappe D) → alle 5 Klassen, 225 Talente
- ✔ Balance-Durchgang (Etappe F): Ränge alle 7 statt 6 Stufen (wie 0.1 erst mit Stufe 46 voll), Gegnerleben pro Welle +14 % statt +13 %; Messung gegen 0.1 in `docs/patch-0.2-plan.md` (4.1). Feinjustierung nach Spieltests über `js/data/balance.js`
- Details: `docs/talentkatalog-0.2.md`, `docs/patch-0.2-plan.md`
- Verschoben nach 0.3 (Beschluss 30.11.2026): Klassen-Meisterschaft, Verbündete mit Leben, 3. Talentseite

### 0.3 – Klassen-Meisterschaft & Grundlagen für Steam (keine neue Klasse) – ✔ veröffentlicht 01.12.2026 (Tag `v0.3`)
- ✔ **Klassen-Meisterschaft** mit Noten D–S, Meisterschafts-Stufen, Marken, Saisons (4 Wochen), Abzeichen, Klassentiteln und Marken-Laden (Boni bis +5 %, 3. Talentseite)
- ✔ **Verbündete mit Leben:** Gegner greifen Diener/Bestien an (Bosse weiter den Spieler); die 9 ursprünglichen Bestien-/Diener-Talente aus dem Katalog sind zurück
- ✔ **Mehrsprachigkeit (Grundlage):** Anzeige, Menüs und Meldungen über `G.t()` / `js/data/lang/de.js`, Deutsch bleibt Standard; Datendateien folgen bereichsweise
- ✔ Speicherstand-Export/-Import als `.mbsave` (Prüfsumme, Vorschau, Sicherung) – taugt als Steam-Speicherdatei
- ✔ Balance nach Spieltest: Wellen-Versatz je Welt (kein Absturz beim Weltwechsel), gefährlichere Standardgegner; Nachjustieren nach dem nächsten Spieltest über `js/data/balance.js`
- Details: `docs/patch-0.3-plan.md`

### 0.3.1 – Balance-Hotfix – ✔ veröffentlicht 01.12.2026 (Tag `v0.3.1`)
- ✔ Legendäre Items seltener (Ziel ca. 1 pro 10 Wellen; Gegner-Gewichte ×0,35, Welt-Bonus Legendär ×1), Kistenpreise Holz-/Legendäre Truhe angehoben
- ✔ Gegner zäher (`balance.js` Leben ×1,2, Schaden ×1,15), Heilkugel 15 % statt 20 %
- Grundlage: `docs/feedback-0.4.md` Abschnitt 1c

### 0.3.2 – Hotfix „Mehr Druck“ – ✔ veröffentlicht 01.12.2026 (Tag `v0.3.2`)
- ✔ Standardgegner +35 % Tempo und +0,5 % pro Welle (Deckel 90 % der langsamsten Klasse), Nahkampf-Reichweite +50 %
- ✔ Mehr Gegner gleichzeitig (28 + 1,5/Welle, max. 80), schnelleres Erscheinen, Umzingelung ab Welle 4
- ✔ Heilung am Wellenende 10 % statt 25 %; Gegnerschaden unverändert

### 0.4 – Controller & neue Welt (keine neue Klasse) – in Arbeit
- Neue Welt **Sturmgipfel** kommt VOR die MIMO-Dimension (Entwurf: `docs/welten/sturmgipfel.md`, Feedback: `docs/feedback-0.4.md`)
- **Controller-Steuerung** (Xbox/PlayStation/Steam Deck), Menüs komplett per Controller bedienbar
- Neue Welt mit eigenen Gegnern und Bossen

### 0.5 – Neunschweif (Stilprobe) & Desktop-Version
- **Neunschweif** (Klasse 6) als Stilprobe der Art-Direction – erste Klasse im neuen Stil
- **Desktop-Version** (Electron oder Tauri, intern) testen: Vollbild, Speichern als Datei, Leistung
- **Art-Direction festlegen:** Stil, Farbpalette, Figuren-Proportionen, UI-Stil – als Vorlage für alles Weitere (Grundlage steht bereits: `docs/art-direction.md` – Draufsicht, Anime-Proportionen, bedrohliche Monster, Stimmungskurve der Welten)
- **Turm** (Hardcore, Ebene 1–100, Versuche mit Aufladung, eigener Loot, Turm-Rangliste) – Beschluss: `docs/beschluss-turm-dungeons.md`

### 0.6 – Visual-Overhaul Teil 1 & Steam-Shopseite
- Visual-Overhaul Teil 1: Spielfiguren, Gegner, Effekte
- **Steam-Shopseite online** (Titelbild, Screenshots, Trailer, Beschreibung) → **Wunschlisten sammeln**
- Internationalen Titel/Untertitel festlegen
- Shopseite zeigt Turm und einen Dungeon-Teaser (`docs/beschluss-turm-dungeons.md`)

### 0.7 – Paladin & Steam-Integration
- **Paladin „Sonnenwächter“** (Klasse 7, neuer Stil, `docs/klassen/paladin.md`)
- Visual-Overhaul Teil 2: Menüs, HUD, Welten
- Steam-Erfolge (an das bestehende Erfolgssystem angebunden), Steam Cloud für Speicherstände
- **Dungeon-System + erster Dungeon** (10 Räume, großer Boss in Raum 10, erst nach dem Visual-Overhaul) – Beschluss: `docs/beschluss-turm-dungeons.md`, Boss-Designs: `docs/dungeons/`. Wird 0.7 zu voll, wandert der Paladin oder der erste Dungeon auf 0.8 (dann entscheiden)

### 0.8 – Klingentänzerin & Demo
- **Klingentänzerin „Wellenklinge“** (Klasse 8, neuer Stil, `docs/klassen/klingentaenzerin.md`) – damit alle 8 Klassen spielbar
- Demo-Version für das **Steam Next Fest**
- **Zweiter Dungeon** (`docs/beschluss-turm-dungeons.md`)

### 0.9 – Feinschliff & Beta
- Englisch vollständig
- Großer Balance-Durchgang über alle 8 Klassen, inkl. Turm und Dungeons
- Beta-Test mit echten Spielern, Fehlerbehebung, Leistung auf schwächeren Geräten / Steam Deck

### 1.0 – Steam-Launch
- Veröffentlichung auf Steam – mit Turm und 2 Dungeons
- Browserversion bleibt als kostenlose Version/Demo online
- Launch-Trailer, Patchnotes, Ankündigung

### 1.x – Dungeon-Updates
- Je ein neuer Dungeon pro Welt als kostenlose Updates (`docs/beschluss-turm-dungeons.md`)

### 1.1+ – App
- Android und iOS (z. B. per Capacitor), Touch-Steuerung ist bereits vorhanden
- Anpassungen für kleine Bildschirme, Akku und Leistung

---

## Vor dem Steam-Launch zu klären

- [ ] Internationaler Spieltitel / Untertitel
- [ ] Alleinstellungsmerkmal klar formulieren (z. B. MIMO-Beute, echte Klassen mit Talentbäumen, Beschwörer- und Bestien-Klassen)
- [ ] Preis und ob die Browserversion vollständig oder eingeschränkt bleibt
- [ ] Steamworks-Konto (100 $ pro Spiel), Steuer- und Bankdaten
- [ ] Gewerbeanmeldung, Steuern, Impressum/Datenschutz für die Website (fachlich beraten lassen)
- [ ] Musik und Klänge: aktuell per Web Audio erzeugt – reicht das, oder eigene/lizenzierte Musik?
- [ ] Alle Inhalte auf übernommene Namen/Figuren aus anderen Spielen prüfen

## App-Kosten (später)
- Google Play: einmalig 25 $
- Apple App Store: 99 $ pro Jahr
