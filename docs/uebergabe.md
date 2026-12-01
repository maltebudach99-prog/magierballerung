# Übergabe – Stand 01.12.2026

Zu Beginn jeder Sitzung nur diese Datei lesen. Ausführliches: `docs/technik.md` (technische Konventionen je System),
`docs/roadmap.md` (Fahrplan), `docs/patch-0.2-plan.md` (Talent-Konzept), `docs/talentkatalog-0.2.md`,
`docs/klassen/` (Entwürfe 6–8), `docs/art-direction.md`.

## Stand
- Live: **0.2** auf `main` (Tag `v0.2`, Commit 2fe8bce) – https://maltebudach99-prog.github.io/magierballerung/
- Arbeitsbranch: **`patch/0.3`** (`$devBranch` in `publish.ps1`), Speicherformat `CURRENT_VERSION` 12
- Tests: 18 Seiten (neu `i18n`), 367/367 grün beim Release 0.2; nach A1 Teil 1 alle betroffenen 17 Seiten grün

## 0.3 – Etappe A1 Teil 1 fertig (Mehrsprachigkeit)
- `G.t()` in `js/core/i18n.js`, Texte in `js/data/lang/de.js` (80 Schlüssel), Regeln in `docs/technik.md` Abschnitt 9
- Umgestellt: `js/ui/hud.js`, `js/ui/waveHud.js`, Banner/Toasts/Niederlage in `js/main.js`, Kampfmeldungen in
  `js/entities/player.js`, `js/systems/abilities.js` (Fehlermeldungen beim Wirken), `js/systems/pickups.js`
- **Noch nicht umgestellt:**
  - Teil 2 (Menüs): `index.html` (statische Texte, ≈ 85), alle Menüs in `js/ui/` (skillTreeMenu, inventoryMenu,
    shopMenu, journalMenu, worldMenu, companionMenu, craftingMenu, prestigeMenu, patchNotesMenu, classSelect,
    saveMenu, upgradeChoice, confirmDialog, touchControls) inkl. ihrer Toasts
  - Menü-Rückmeldungen aus Systemen: `shop.js`, `crafting.js`, `prestige.js`, `inventory.js`, `companions.js`,
    `worlds.js` (Freischalt-Texte), `saveManager.js` (Fehlermeldungen), `questText` in `data/quests.js`
  - Datendateien (je eigene Sitzung): `talents.js` (inkl. `text`-Wirkungen von `talentEffects`), `abilities.js`
    (inkl. Meilenstein-Texte), `items.js`, `quests.js` (inkl. Titel), `enemies.js`, `worlds.js`, `companions.js`,
    `summons.js`, `classes.js`, `upgrades.js`, `prestige.js`, `crafting.js`, `chests.js`
  - Nicht übersetzt werden: `patchnotes.js`/CHANGELOG (bleiben Deutsch, später eigene Lösung)

## In 0.2 fertig
- Fähigkeiten-Ränge automatisch (alle 7 Stufen, voll mit Stufe 46), Bestandsschutz `legacyRanks` bis Prestige
- Talentsystem: Punkte (1 pro 3 Stufen, max. 24 + 6 Welt-Endbosse = 30), 2 Seiten, Umverteilen zwischen Wellen
- 15 Talentbäume / 225 Talente für alle 5 Klassen, Talent-Fähigkeiten Phasensprung, Wintersturm, Opfergabe, Bestienform
- Talent-Engine aus Daten (Auslöser → Bedingung → Wirkung, Stapel, Ladeanzeigen, Auren, Fallen, Markierungen/Flüche)
- Menü K mit Reitern (Desktop 3 Spalten, Handy Reiter je Baum, Touch-Detailfeld), HUD für Stapel/Ladeanzeigen
- Balance: Gegnerleben/Welle 14 %, Schaden über Zeit wächst mit Spielerschaden, Boss-Vorwarnung nicht abbrechbar
- Migration 11 → 12, Fixture `tests/fixtures/save-v0.1.js` (echter 0.1-Stand)

## Offen / verschoben (nach 0.3, siehe roadmap.md)
- Klassen-Meisterschaft (+ 3. Talentseite als Belohnung; Seitenzahl = `pages` in `js/data/talents.js`)
- Verbündete mit Leben → danach Original-Talente aus dem Katalog statt der 9 Gegenvorschläge (Zähe Knochen,
  Schattenhauptmann, Dickes Fell, Treuer Gefährte, Kriegsbestie, Wiederkehr, Urkraft, Seelenbund, Dornenfell)
- Mehrsprachigkeit (Grundlage), Speicherstand-Export als Datei

## Bekannte Baustellen
- Balance: Krieger mit Talenten (~−23 % Zeit/Gegner in Welle 50) und Nekromant (~−36 %, Messung ±30 %) stärker
  als 0.1 → erst Spieltest, dann `js/data/balance.js` bzw. Talentwerte
- „Ruf der Wildnis“ zeigt gezähmte Gegner als Schattendiener: `js/systems/summons.js:194` (`_servantDef`-Palette)
- Feuer-Talente/Feuerball in Orange – laut Art-Direction für Gegner reserviert → beim Visual-Overhaul (0.6)
- Namensdoppelungen für spätere Klassen: „Schildstoß“ (`js/data/talents.js:145`, Paladin-Entwurf),
  „Klingensturm“ (`js/data/talents.js:84`, Klingentänzerin-Entwurf)
- `publish.ps1` löscht online nichts; Löschungen bisher per gh-API-Commit (Beispiel 94a6a1b)
- Kleinigkeit: `js/systems/talentEffects.js:806` `_statusArea` legt pro Aufruf ein Optionsobjekt an
- Online noch vorhanden, unbenutzt: Branches `dev`, `patch/0.1`, `patch/0.2`

## Entscheidungen (mit Grund)
- 8 statt 10 Klassen bis 1.0 – lieber jede Klasse vollständig und hochwertig
- Ränge alle 7 Stufen (statt 6) – mit 6 war der Magier auf Stufe 30 doppelt so schnell wie in 0.1
- Talentpunkte aus Endbossen überstehen Prestige – Prestige soll nicht alles wegnehmen
- Lebensraub nur bei eigenen Treffern – sonst heilten Diener/Bestie unbeabsichtigt mit
- Talent-Folgeschaden ist `noProc` – verhindert Endlosketten; Ketten über Gegnertode max. 30 pro Tick
- Gegner greifen Verbündete nicht an (bis 0.3) – „Verbündete mit Leben“ ist ein eigenes großes System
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
„Entscheidungen“, Marken-Zähler bestätigt). **Nächste Sitzung: Etappe A Teil 2 (Menüs + index.html).**
1. A – Teil 1 ✔ (System, HUD, Meldungen); Teil 2 Menüs + `index.html` (`data-i18n`); Datendateien später einzeln
2. B – Gegner-Zielwahl inkl. Verbündete, Leben/Balken/Rückkehr, dann die 9 Original-Talente (IDs bleiben)
3. C – Meisterschaft (Lauf-Ereignis `runEnded`, Note D–S, Saisons, Marken) + 3. Talentseite, Migration 12 → 13
4. D – Export-Datei `.mbsave` + Import aus Datei (Text-Export/Sicherung gibt es schon)
5. E – Bugs (`summons.js:194`, Schildstoß/Klingensturm umbenennen), Balance nach Spieltest, Patchnotes

## Tests
- Immer über `tests/run-tests.ps1` – gibt nur „name: x/y bestanden“ bzw. die fehlgeschlagenen Prüfungen aus
- Während der Arbeit nur betroffene Seiten: `powershell -ExecutionPolicy Bypass -File tests\run-tests.ps1 -Only talents,abilities`
- Alle Seiten nur vor „Patch hochladen“ (Dauer einige Minuten); Seiten mit Spiel-iframe laufen in Echtzeit
- Seiten: abilities, balance, classes, crafting, enemies, game, i18n, items, patchnotes, polish, quests, release, save,
  shop, talentblocks, talents, talenttrees, worlds
