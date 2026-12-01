# Übergabe – Stand 01.12.2026

Zu Beginn jeder Sitzung nur diese Datei lesen. Ausführliches: `docs/technik.md` (technische Konventionen je System),
`docs/roadmap.md` (Fahrplan), `docs/patch-0.2-plan.md` (Talent-Konzept), `docs/talentkatalog-0.2.md`,
`docs/klassen/` (Entwürfe 6–8), `docs/art-direction.md`.

## Stand
- Live: **0.2** auf `main` (Tag `v0.2`, Commit 2fe8bce) – https://maltebudach99-prog.github.io/magierballerung/
- Arbeitsbranch: **`patch/0.3`** (`$devBranch` in `publish.ps1`), Speicherformat `CURRENT_VERSION` 13 (0.3: Slice `mastery`)
- Tests: 20 Seiten (neu in 0.3: `i18n`, `allies`, `mastery`), 367/367 grün beim Release 0.2; nach Etappe E alle 20 Seiten grün (415/415)
- **0.3 ist fertig (Etappen A–E) und wartet auf „Patch hochladen“** – vorher alle Testseiten laufen lassen

## 0.3 – Etappe E fertig (Bugs, Balance, Patchnotes)
- Gezähmte Gegner („Ruf der Wildnis“) eigene Optik: `raiseFrom(…, look: 'wild')`, `servants.wildPalette`
- Krieger-Talente umbenannt: „Klingenwirbel“ (wa_bladeStorm), „Schildschlag“ (wp_shieldBash) – IDs gleich
- Balance (Variante B, freigegeben): `waveOffset` je Welt (0/12/24/36/48/60) in `worlds.js`, eingerechnet in
  `waves.scalingFor` (Leben, Schaden, Bosse; Belohnungen nach echter Welle); `difficulty` nur noch Leben
  +6 % je Welt, Schaden 1; `normalDamageFactor` 1,25 (nur Standardgegner, `bossDamageMult` für Bosse),
  `damagePerWave` 0,075; Meisterschaft nutzt `scoreFactor` (alte Weltfaktoren 1/1,35/1,75/2,3/3/4)
- **Nach dem Patch:** erneut spieltesten (Spielermodell rechnete ohne Talente/Crafting/Begleiter – echte Spieler
  sind stärker) und dann über `js/data/balance.js` nachjustieren; dabei auch Nekromant/Bestienzähmer (Verbündete
  fallen jetzt) und Noten der Meisterschaft prüfen

## 0.3 – Etappe A fertig (Mehrsprachigkeit, Teil 1 + 2)
- `G.t()` + `G.i18n.apply()` in `js/core/i18n.js`, Texte in `js/data/lang/de.js` (579 Schlüssel), Regeln in
  `docs/technik.md` Abschnitt 9; Test `tests/i18n.test.html` (Schlüssel vorhanden/benutzt, index.html wortgleich)
- Umgestellt: HUD, Wellenanzeige, Banner/Toasts (`main.js`), Kampfmeldungen; `index.html` (`data-i18n`); alle Menüs
  in `js/ui/`; Rückmeldungen aus `shop.js`, `crafting.js`, `prestige.js`, `inventory.js`, `companions.js`,
  `worlds.js`, `saveManager.js` (Spieler-Meldungen; Entwickler-Fehler bleiben Deutsch)
- **Noch nicht umgestellt:**
  - `<title>`/`<meta>` in `index.html` (Linkvorschau, bleibt Deutsch bis zur Sprachwahl), `questText` in `data/quests.js`
  - Datendateien (je eigene Sitzung): `talents.js` (inkl. `text`-Wirkungen von `talentEffects`), `abilities.js`
    (inkl. Meilenstein-Texte), `items.js`, `quests.js` (inkl. Titel), `enemies.js`, `worlds.js`, `companions.js`,
    `summons.js`, `classes.js`, `upgrades.js`, `prestige.js`, `crafting.js`, `chests.js`
  - Nicht übersetzt werden: `patchnotes.js`/CHANGELOG (bleiben Deutsch, später eigene Lösung)

## 0.3 – Etappe B fertig (Verbündete mit Leben + 9 Original-Talente)
- Zielwahl `enemySystem.targetFor()` (Nähe/Bedrohung, alle 0,5 s, Bosse → Spieler, unsichtbar → Verbündete),
  Treffer über `damageTarget`/`hitArea`/`touching`; Geschosse und Bodenangriffe treffen Verbündete
- Leben/Rüstung/Tod/Rückkehr in `js/systems/summons.js` (`damageAlly`, `absorbForPlayer`, `beastDown`), Werte in
  `js/data/summons.js` (`allies`, `hpShare`), Lebensbalken + Rüstungsteile (`allyAI.render`)
- 9 Talente mit Original-Wirkung (IDs gleich): na_bones, na_captain, bp_fur, bp_loyal, bp_warBeast, bp_return,
  bp_primal, bp_soulBond, bu_thornFur; Test `tests/allies.test.html` (15 Prüfungen inkl. Leistung)
- **Offen für E:** Nekromant/Bestienzähmer sind dadurch schwächer (Verbündete fallen) → nach Spieltest
  `hpShare`/`allies` in `js/data/summons.js` anpassen; Zustände (Gift/Verlangsamung) wirken nicht auf Verbündete

## 0.3 – Etappe D fertig (Export/Import .mbsave)
- Format 2 in `js/save/saveManager.js`: `MBSAVE2:` + Base64(Hülle mit `checksum` FNV-1a, `summary`, `save`),
  `inspectImport()` (prüft + Vorschau, ändert nichts) / `importInspected()`; alte Codes und reines JSON lesbar
- Vorschau im Import-Dialog (`saveMenu._previewText`), Datei-Endung `.mbsave`, Sicherung vor jedem Import
- Neuer echter Spielstand `tests/fixtures/save-v0.2.js` (erzeugt mit Tag v0.2), `release.test` prüft 0.0/0.1/0.2

## 0.3 – Etappe C fertig (Klassen-Meisterschaft + 3. Talentseite)
- `js/data/mastery.js` (Noten, XP, Marken, Saison ab 07.12.2026, Meilensteine, Laden, Abzeichen, Titel),
  `js/systems/mastery.js` (nur EventBus, Slice `mastery`, Migration 12 → 13), Reiter „Meisterschaft“ in Menü K,
  „Lauf beenden“ im Pausenmenü, Häkchen „Auch Meisterschaft löschen“ (`G.confirmDialog({ checkbox })`),
  Boni über `player.mastery`, 3. Seite über `talents.pageLock` (`pages: 3`), Titel über `G.titleName()`
- Meilenstein „1× B + 4 Läufe“ = 4 gewertete Läufe, davon ≥ 1× B (der B-Lauf zählt mit); Marken je Klasse
- **Offen:** Notenwerte nach Spieltest feinjustieren (`js/data/mastery.js`)

## In 0.2 fertig
- Fähigkeiten-Ränge automatisch (alle 7 Stufen, voll mit Stufe 46), Bestandsschutz `legacyRanks` bis Prestige
- Talentsystem: Punkte (1 pro 3 Stufen, max. 24 + 6 Welt-Endbosse = 30), 2 Seiten, Umverteilen zwischen Wellen
- 15 Talentbäume / 225 Talente für alle 5 Klassen, Talent-Fähigkeiten Phasensprung, Wintersturm, Opfergabe, Bestienform
- Talent-Engine aus Daten (Auslöser → Bedingung → Wirkung, Stapel, Ladeanzeigen, Auren, Fallen, Markierungen/Flüche)
- Menü K mit Reitern (Desktop 3 Spalten, Handy Reiter je Baum, Touch-Detailfeld), HUD für Stapel/Ladeanzeigen
- Balance: Gegnerleben/Welle 14 %, Schaden über Zeit wächst mit Spielerschaden, Boss-Vorwarnung nicht abbrechbar
- Migration 11 → 12, Fixture `tests/fixtures/save-v0.1.js` (echter 0.1-Stand)

## Für 0.4 vormerken
- **Sturmgipfel kommt VOR die MIMO-Dimension** (Korrektur, Details: `docs/feedback-0.4.md`, Abschnitt 1b): Er
  bekommt den heutigen MIMO-Versatz (`waveOffset` 60), MIMO rückt eine Stufe weiter (+12 → 72) – also NICHT
  `waveOffset` 72 für den Sturmgipfel. Dazu passend `difficulty.hp` (+6 % je Welt) und `scoreFactor` einordnen.
- Datendateien auf `G.t()` umstellen (siehe Etappe A, je eigene kurze Sitzung)

## Bekannte Baustellen
- Feuer-Talente/Feuerball in Orange – laut Art-Direction für Gegner reserviert → beim Visual-Overhaul (0.6)
- `publish.ps1` löscht online nichts; Löschungen bisher per gh-API-Commit (Beispiel 94a6a1b)
- Kleinigkeit: `js/systems/talentEffects.js:806` `_statusArea` legt pro Aufruf ein Optionsobjekt an
- Online noch vorhanden, unbenutzt: Branches `dev`, `patch/0.1`, `patch/0.2`

## Entscheidungen (mit Grund)
- 8 statt 10 Klassen bis 1.0 – lieber jede Klasse vollständig und hochwertig
- Ränge alle 7 Stufen (statt 6) – mit 6 war der Magier auf Stufe 30 doppelt so schnell wie in 0.1
- Talentpunkte aus Endbossen überstehen Prestige – Prestige soll nicht alles wegnehmen
- Lebensraub nur bei eigenen Treffern – sonst heilten Diener/Bestie unbeabsichtigt mit
- Talent-Folgeschaden ist `noProc` – verhindert Endlosketten; Ketten über Gegnertode max. 30 pro Tick
- Verbündete mit Leben (0.3): Bosse zielen immer auf den Spieler, Begleiter unangreifbar, Leben als Anteil am Spielerleben
- Release nur auf „Patch hochladen“ + „Ja“; `publish.ps1` lädt nur auf `patch/X.Y`

## Wo liegt was
- `js/main.js` – verbindet alle Systeme, Speicher-Slices, Prestige-Ablauf, Menüs
- `js/data/talents.js` – alle Talentbäume (Daten), Punkte-Regeln, Seitenzahl
- `js/systems/talents.js` – Talentpunkte, Seiten, Verteilregeln, `stat()`, `abilityModsFor()`, Speichern
- `js/systems/talentEffects.js` – Kampfwirkung der Talente (Auslöser, Wirkungen, Stapel, Auren, Fallen)
- `js/systems/skillTree.js` – automatische Ränge, Plätze, Fähigkeitswerte inkl. Talent-Änderungen
- `js/data/abilities.js` – Fähigkeiten aller Klassen + `talentAbilities`, Rang-Takt
- `js/systems/abilities.js` – Fähigkeits-Bausteine (Wirken, Zonen, Aufladungen, Umschalten, Opfergabe)
- `js/systems/combat.js` – Treffer, Krit, Zustände (`applyStatusFromPlayer`), Geschosse, Talent-Haken
- `js/entities/player.js` – Getter aller Spielerwerte, Schild, Rettung, Unsichtbarkeit
- `js/entities/enemy.js` / `js/systems/enemyAI.js` – Gegnerzustände/Markierungen bzw. Gegnerverhalten
- `js/systems/summons.js` / `js/systems/allyAI.js` – Diener, Bestie, Seelen bzw. gemeinsames Verbündeten-Verhalten
- `js/ui/skillTreeMenu.js` – Menü „Fähigkeiten und Talente“
- `js/save/migrations.js` – Speicherformat und Migrationsschritte (alte nie ändern)
- `js/data/balance.js` / `js/data/waves.js` – globale Balance-Faktoren / Wellen-Skalierung
- `js/data/patchnotes.js` + `CHANGELOG.md` – Patchnotes (wortgleich)
- `publish.ps1` – Hochladen auf den Patch-Branch, Release, Tags (gh CLI)
- `tests/run-tests.ps1` – sparsame Testausführung (nur Zusammenfassung)

## Nächste Schritte (Patch 0.3)
Plan: `docs/patch-0.3-plan.md` – **freigegeben 01.12.2026**, alle 13 Entscheidungen beschlossen (Abschnitt
„Entscheidungen“, Marken-Zähler bestätigt). **Alle Etappen fertig – nächster Schritt: „Patch hochladen“ (Ablauf in CLAUDE.md).**
1. A ✔ (System, HUD, Meldungen, Menüs, index.html); Datendateien später je eigene kurze Sitzung
2. B ✔ (Zielwahl, Leben/Balken/Rückkehr, 9 Original-Talente)
3. C ✔ (Meisterschaft, Saisons, Marken-Laden, 3. Talentseite, Migration 12 → 13)
4. D ✔ (.mbsave mit Prüfsumme und Vorschau, 0.2-Fixture)
5. E ✔ (2 Bugs, Balance Variante B, Patchnotes geprüft)
6. Beim Release: `G.VERSION` 0.3 + Datum in `patchnotes.js`/CHANGELOG, Roadmap-Status, neuer Branch `patch/0.4`

## Tests
- Immer über `tests/run-tests.ps1` – gibt nur „name: x/y bestanden“ bzw. die fehlgeschlagenen Prüfungen aus
- Während der Arbeit nur betroffene Seiten: `powershell -ExecutionPolicy Bypass -File tests\run-tests.ps1 -Only talents,abilities`
- Alle Seiten nur vor „Patch hochladen“ (Dauer einige Minuten); Seiten mit Spiel-iframe laufen in Echtzeit
- Seiten: abilities, allies, balance, classes, crafting, enemies, game, i18n, items, mastery, patchnotes, polish, quests, release, save,
  shop, talentblocks, talents, talenttrees, worlds
