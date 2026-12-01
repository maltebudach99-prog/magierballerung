# Patch 0.3 – Plan (Meisterschaft, Verbündete mit Leben, Mehrsprachigkeit, Export)

Stand 01.12.2026 · Branch `patch/0.3` · reiner Plan, noch kein Spielcode. Reihenfolge der Etappen = A → E.
Speicherformat heute `CURRENT_VERSION` 12. Jede Etappe endet mit Tests (`tests/run-tests.ps1 -Only …`),
CHANGELOG/Patchnotes-Eintrag, Commit und Update von `docs/uebergabe.md`.

---

## A – Mehrsprachigkeit (Grundlage)
**Ziel:** Alle Anzeige-Texte laufen über `G.t('schlüssel', { werte })`. Deutsch ist Standard und immer Fallback.
Neue Texte ab sofort nur noch über `G.t()`. Kein Sprachschalter sichtbar (erst wenn eine Sprache vollständig ist, 0.9).
- `js/core/i18n.js`: `G.t(key, vars)` – sucht in aktiver Sprache, dann Deutsch; Platzhalter `{name}`; fehlt der Schlüssel
  überall → sichtbares `⟦key⟧` (Tests finden es). Dazu `G.fmtNumber`/`G.fmtPercent` (de-DE) und `G.applyLang(root)`
  für HTML mit `data-i18n="key"` (statische Texte in `index.html`, ca. 85 Textknoten).
- `js/data/lang/de.js`: `G.langData.de = { 'menu.skills.title': '…', … }`, Schlüssel `bereich.name` (z. B. `hud.wave`,
  `banner.levelUp`, `msg.noMana`). Nur Anzeige-Texte – keine IDs, Speicherschlüssel, Talent-/Item-IDs.
- **In A umgestellt:** `index.html`, alle Menüs in `js/ui/` (≈ 180 Textstellen), HUD/Wellenanzeige (`hud.js`, `waveHud.js`),
  Meldungen/Banner in `js/main.js` (≈ 36), `abilities.js`, `talentEffects.js`, `pickups.js`.
- **Später, je eigene kurze Sitzung:** Datendateien `talents.js`, `abilities.js`, `items.js`, `quests.js`, `enemies.js`,
  `worlds.js`, `companions.js` (Namen/Texte → Schlüssel `talent.<id>.name` usw., IDs bleiben).
- **Dateien:** neu `js/core/i18n.js`, `js/data/lang/de.js`, `tests/i18n.test.html`; geändert `index.html`, `js/ui/*.js`,
  `js/main.js`, einzelne Systeme.
- **Speicher:** nein (Sprache später als Einstellung im `settings`-Slice, bleibt bei „Zurücksetzen“ erhalten).
- **Tests:** `i18n.test` (Fallback, Platzhalter, keine leeren Werte, Zahlenformat); im Spiel alle Menüs öffnen und
  DOM + gezeichnete Banner auf `⟦` prüfen; bestehende Tests, die Texte vergleichen, lesen sie über `G.t`.
- **Aufwand:** groß (in zwei Teilen: A1 System + index.html + HUD/Meldungen, A2 Menüs). **Risiken:** übersehene Texte
  (→ `⟦`-Prüfung), Texte mit typografischen Anführungszeichen (nur Editor, nie PowerShell), Tests mit festen Texten.

## B – Verbündete mit Leben + 9 Original-Talente
**Ziel:** Gegner greifen auch Bestie, Diener und gerufene Wesen an; Verbündete haben Leben, sterben und kehren (Bestie) zurück.
- **Zielwahl** (`js/systems/enemyAI.js`, ≈ 25 Stellen nutzen fest `sys.player`): jeder Gegner hat `e.target`, neu gewählt
  alle 0,5 s: Kandidaten = Spieler + lebende Verbündete in Reichweite; Gewicht = Bedrohung ÷ Abstand (Spieler ×1,5,
  zuletzt Schaden verursacht ×1,3). **Bosse/Mini-Bosse zielen immer auf den Spieler** (Flächenangriffe treffen trotzdem alle).
  Feindliche Geschosse/Bodenangriffe (`enemySystem.js:316–348`) prüfen zusätzlich Verbündete.
- **Leben:** in `js/data/summons.js` als Anteil am max. Leben des Spielers (wächst mit): Bestie 60 %, Schattenritter 35 %,
  Rudelwolf 25 %, Diener 15–40 % je Gegnerkategorie; Rüstung aus Spieler-Rüstung × Faktor. Verbündete erfüllen
  `takeDamage(betrag, effekt, angreifer)` (eigene kleine Funktion in `summons.js`, keine Kopie des Players).
- **Tod/Rückkehr:** Bestie fällt 10 s aus (Rückkehr am Spieler), Diener/gerufene Wesen verschwinden.
  Lebensbalken nur, wenn beschädigt (gepoolt, keine Allokation; Zeichnen in `allyAI.render`).
- **Talentwerte:** neue Werte `minionHp`, `beastHp`, `beastArmor`, `beastRespawn`, `beastShare` (Schaden abfangen),
  `allyThorns`; neue Wirkung „Bestie heilen“.
- **9 Original-Talente zurück** (Katalog Z. 105–152), **IDs bleiben** (verteilte Punkte bleiben gültig, keine Migration):
  Zähe Knochen (+4 % Dienerleben/P), Schattenhauptmann (×3 Leben, doppelte Größe), Dickes Fell (+4 % Bestienleben/P),
  Treuer Gefährte (Bestie fängt 20 % deines Schadens ab), Kriegsbestie (+30 % Rüstung, sichtbare Rüstungsteile),
  Wiederkehr (Rückkehr nach 3 statt 10 s), Urkraft (+3 % Bestienleben/P), Seelenbund (Schaden/Heilung geteilt,
  Bestie stirbt nicht, solange du lebst), Dornenfell (Bestie wirft 20 % des Schadens zurück).
- **Begleiter** (`companions.js`) bleiben unangreifbar (siehe Entscheidung 4).
- **Dateien:** `enemyAI.js`, `enemySystem.js`, `summons.js`, `allyAI.js`, `data/summons.js`, `data/talents.js`, `talentEffects.js`,
  `player.js` (Treuer Gefährte/Seelenbund), `equipmentLook`/`allyAI.render` (Rüstungsteile).
- **Speicher:** nein (Verbündete werden nicht gespeichert, Talent-IDs bleiben).
- **Tests:** neue Seite `allies.test` (Zielwahl, Boss → Spieler, Geschosse treffen Verbündete, Tod/Rückkehr, Talentwerte);
  `talenttrees`/`talents` an die Original-Talente anpassen; Leistungstest 55 Gegner × 14 Verbündete.
- **Aufwand:** groß. **Risiken:** Nekromant/Bestienzähmer werden schwächer (Ausgleich in E), Gegner „vergessen“ den
  Spieler (Spieler-Gewicht, Bosse fest), Leistung (Zielwahl nur alle 0,5 s, Abstand quadratisch), Optik (Balken nur bei Schaden).

## C – Klassen-Meisterschaft + 3. Talentseite
**Ziel:** dauerhafter Fortschritt pro Klasse (alle 5), unbegrenzte Stufen, Saisons mit Marken, Belohnungen.
- **Lauf (Vorschlag):** beginnt beim ersten Wellenstart nach Klassenwahl, Weltwechsel, Niederlage oder Laden; endet bei
  Niederlage, Weltwechsel, Prestige oder „Lauf beenden“ (Pausenmenü). **Ein laufender Lauf wird gespeichert (Slice `mastery`)
  und nach Neuladen fortgesetzt.** **Keine Note unter 3 geschafften Wellen** (gegen Farmen).
  Neues Ereignis `runEnded` im `G.EventBus` (Meisterschaft hört nur zu, wie Statistik/Quests).
- **Note D–S (Vorschlag), Punkte 0–100:**
  Wellen 0–50 = min(50, geschaffte Wellen × Weltfaktor × 2,5) mit Weltfaktor Wald 1 · Vulkan 1,35 · Eis 1,75 · Schatten 2,3 ·
  Kristall 3 · MIMO 4 (= Gegnerleben der Welt) · Bosse 0–20 = 10 je besiegtem Boss/Mini-Boss (max. 2) ·
  Schaden 0–20 = 20 × (1 − min(1, Ø erlittener Schaden pro Welle ÷ max. Leben)) · Kills 0–10 = 10 × min(1, Kills pro Minute ÷ 40).
  **S ≥ 90 · A ≥ 75 · B ≥ 60 · C ≥ 40 · D sonst.** Schaden immer relativ zum eigenen max. Leben (Tank-Klassen nicht
  bestraft); Kills von Verbündeten (Diener, Bestie, Begleiter) zählen für den Spieler.
  Beispiele: Wald 12 Wellen, 1 Boss, 40 % Schaden/Welle, 30 Kills/min → 30 + 10 + 12 + 7,5 = 59,5 → **C**.
  Vulkan 15 Wellen, 2 Bosse, 15 %/Welle, 45/min → 50 + 20 + 17 + 10 = 97 → **S**. Kristall 4 Wellen, 0 Bosse, 60 %, 20/min →
  30 + 0 + 8 + 5 = 43 → **C**.
- **Meisterschafts-XP:** je Lauf nach Note (D 50 · C 100 · B 200 · A 350 · S 500) + 10 je Welle; Stufe n braucht
  round(400 × n^1,3). Stufe 1–4 nur XP, ab 5 zusätzlich **Marken als Voraussetzung** (1 pro Stufe bis 10, danach 2):
  geprüft wird die Zahl der insgesamt gesammelten Marken (Zähler, sinkt nie, auch nicht zum Saisonende) – **beim Aufstieg
  wird nichts verbraucht**, ausgegeben werden Marken nur im Marken-Laden (Guthaben, setzt zum Saisonende zurück).
- **Meilenstein-Zählung (umgesetzt):** „1× B + 4 Läufe“ = insgesamt 4 gewertete Läufe seit dem letzten Meilenstein,
  davon mindestens 1× Note B oder besser (der B-Lauf zählt mit). Marken je Klasse; die 3. Talentseite gilt für alle Klassen.
- **Saison (4 Wochen, der Reihe nach):** 1× B + 4 Läufe → 1 Marke · 1× A + 4 → 1 · 1× S + 4 → 2 · 1× S + 4 → 2 + Klassentitel
  bis Saisonende · danach wiederholbar 3× S + 7 → 1. Saisonbeginn fest (Montag 07.12.2026 00:00 UTC), Nummer =
  floor((jetzt − Beginn) / 28 Tage). Saisonende: Marken + Meilensteine zurück, Stufe/XP bleiben.
  Übersprungene Saisons: beim Laden einmal zurücksetzen. Zurückgestellte Uhr: gespeicherte höchste Zeit gilt
  (Saison läuft nie rückwärts, Meilensteine erst wieder ab der echten Zeit).
- **Belohnungen:** Abzeichen nach Stufe (Bronze 1, Silber 3, Gold 5, Kristall 8, MIMO-Kosmos ab 10, sichtbar am Namen/HUD);
  Marken-Laden: Glüglü, Kisten, permanente Boni je Klasse **insgesamt max. +5 %** (über die Player-Getter, eigene Quelle
  `player.mastery`), **3. Talentseite** (`pages` in `talents.js` wird 3, Seite 3 gesperrt bis gekauft). Titel über `quests.js`.
- **Klassentitel der Saison** (in `data/mastery.js`, Text über `G.t()`), Anzeige vorerst mit beiden Formen „A / B“:
  Magier „Erzmagier / Erzmagierin“ · Krieger „Kriegsherr / Kriegsherrin“ · Waldläufer „Meisterschütze / Meisterschützin“ ·
  Nekromant „Seelenfürst / Seelenfürstin“ · Bestienzähmer „Rudelkönig / Rudelkönigin“. Datenform `{ m, f }`, damit später
  eine Formauswahl in den Einstellungen möglich ist.
- **Prestige:** Meisterschaft bleibt. **Zurücksetzen:** Meisterschaft bleibt, im Zurücksetzen-Dialog Häkchen
  „Auch Meisterschaft löschen“ (Standard aus).
- **Übersicht:** neuer dritter Reiter „Meisterschaft“ im Menü K (Fähigkeiten · Talente · Meisterschaft), siehe Entscheidung 7.
- **Dateien:** neu `js/data/mastery.js`, `js/systems/mastery.js`, `tests/mastery.test.html`; geändert `main.js` (Lauf-Ereignis,
  Slice), `quests.js`/`data/quests.js` (Titel), `talents.js` (Seitensperre), `player.js` (Getter), `skillTreeMenu.js`, Pausenmenü („Lauf beenden“), `saveMenu.js` +
  `saveManager.resetAll` (Häkchen „Auch Meisterschaft löschen“).
- **Speicher:** ja – neuer Slice `mastery`, `CURRENT_VERSION` 12 → 13 (leere Meisterschaft, Saison = aktuelle).
- **Tests:** Notenformel mit den Beispielen, Verbündeten-Kills, Lauf übersteht Neuladen, XP/Marken-Voraussetzung (kein Verbrauch),
  Zurücksetzen mit/ohne Häkchen, Saison-Meilensteine der Reihe nach, Saisonwechsel, übersprungene
  Saisons, Uhr zurückgestellt, Boni-Deckel 5 %, 3. Seite, Migration (Fixtures 0.0/0.1 + neuer 0.2-Fixture).
- **Aufwand:** groß. **Risiken:** Notenformel fühlt sich unfair an (Werte in Daten, nach Spieltest anpassen), Zeit-Manipulation,
  UI-Umfang.

## D – Speicherstand-Export/-Import
**Ziel:** Export als Datei und als Text, Import mit Prüfung + Migration, Bestätigung, Sicherung. **Vieles gibt es schon**
(`saveManager.js:287–317`, `saveMenu.js`): Text-Export, Download, Kopieren, Import mit Bestätigung, Sicherung + Wiederherstellen.
- **Neu:** Import aus Datei (Dateiauswahl, auf dem Handy über das System-Dateimenü), Prüfsumme gegen beschädigte Dateien,
  Kopf mit Metadaten (Spiel, Format, Spielversion, Datum, Klasse/Stufe/Welle als Vorschau vor dem Überschreiben).
  Format v2 = JSON `{ game, format: 2, version, savedAt, summary, data, checksum }`, als Datei `.mbsave` (Text, Base64) –
  taugt später als Steam-Cloud-Datei. **Alte Exporte (`MAGIERBALLERUNG-SAVE:` …) bleiben importierbar.**
- **Dateien:** `js/save/saveManager.js`, `js/ui/saveMenu.js`, `index.html`, `tests/save.test.html`.
- **Speicher:** nein (internes Format bleibt, nur die Exporthülle ist neu).
- **Tests:** Rundreise Datei/Text, alte Exporte, beschädigte Prüfsumme, falsches Spiel, neuere Version, Sicherung vor Import.
- **Aufwand:** klein. **Risiken:** Datei-Auswahl im Browser per file:// (testen), Handy-Browser.

## E – Balance, Bugfixes, Patchnotes
- `js/systems/summons.js:194`: gezähmte Gegner („Ruf der Wildnis“) eigene „wilde“ Optik statt Schattendiener-Palette.
- Namensdoppelungen für spätere Klassen auflösen: Krieger-Talent „Schildstoß“ (`talents.js:145`) und „Klingensturm“
  (`talents.js:84`) umbenennen (Vorschläge: „Schildschlag“, „Klingenwirbel“) – ID bleibt.
- Balance nach deinem Spieltest (Krieger/Nekromant 0.2) und nach B (Verbündete mit Leben), über `balance.js`/Daten.
- Patchnotes/CHANGELOG, Roadmap, Übergabe. **Speicher:** nein. **Aufwand:** klein bis mittel.

---

## Entscheidungen (beschlossen 01.12.2026)
1. **Lauf-Definition** wie oben – ja; laufender Lauf wird gespeichert und nach Neuladen fortgesetzt
2. **Notenformel** (Wellen 50 · Bosse 20 · Schaden 20 · Kills 10; S ≥ 90, A ≥ 75, B ≥ 60, C ≥ 40) – ja, Werte in
   `data/mastery.js`; Schaden relativ zum eigenen max. Leben, Kills von Verbündeten zählen für den Spieler
3. **Bosse/Mini-Bosse zielen immer auf den Spieler** – ja
4. **Begleiter bleiben unangreifbar** – ja
5. **Verbündeten-Leben als Anteil am Spielerleben** (Bestie 60 %, Ritter 35 %, Wolf 25 %, Diener 15–40 %) – ja
6. **Prestige:** Meisterschaft bleibt. **Zurücksetzen:** bleibt, Häkchen „Auch Meisterschaft löschen“ im Dialog
7. **Übersicht als dritter Reiter „Meisterschaft“ im Menü K** – ja
8. **Marken-Preise:** +1 % Dauerbonus für 3 Marken (max. 5×), 3. Talentseite 5 Marken (einmalig, alle Klassen),
   Kiste/Glüglü 1 Marke – ja; Marken beim Stufenaufstieg nur Voraussetzung (gesammelt), ausgegeben nur im Marken-Laden
9. **Saisonbeginn** Montag 07.12.2026 00:00 UTC, 28 Tage – ja
10. **Export-Datei `.mbsave`** – ja
11. **Original-Talente behalten ihre IDs** – ja
12. **Etappe A in zwei Teilen** – ja
13. **Klassentitel:** Erzmagier / Erzmagierin · Kriegsherr / Kriegsherrin · Meisterschütze / Meisterschützin ·
    Seelenfürst / Seelenfürstin · Rudelkönig / Rudelkönigin (Datendatei, über `G.t()`, beide Formen; Auswahl später)

**Zu 8 (bestätigt 01.12.2026):** „gesammelte Marken“ = Gesamtzähler aller je verdienten Marken (setzt zum
Saisonende nicht zurück), damit erreichte Stufen nach Saisonende nicht blockiert werden.
