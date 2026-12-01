# Technische Konventionen – Magierballerung

Ausführliche Regeln je System (aus CLAUDE.md hierher verschoben, wortgleich). Nur den Abschnitt lesen, den die Aufgabe betrifft.
Die drei Kernregeln (Vanilla JS/IIFE, Speichern, update/render) stehen zusätzlich in CLAUDE.md.

## 1. Grundlagen & Architektur
- Vanilla JS + Canvas, KEINE ES-Module/Build-Tools: Das Spiel muss per Doppelklick auf `index.html` (file://) laufen. Jede Datei ist ein IIFE und hängt sich an den Namespace `window.G`. Neue Dateien in der richtigen Reihenfolge in `index.html` eintragen.
- Spieldaten nach `js/data/`, Logik nach `js/core/`, `js/systems/`, `js/entities/`, `js/world/`, UI nach `js/ui/`.
- Speichern: Jedes System mit `saveManager.register(key, { serialize, deserialize, reset })` in `js/main.js` anmelden. Formatänderung → `CURRENT_VERSION` in `js/save/migrations.js` erhöhen + Migrationsschritt ergänzen. Alte Schritte nie ändern.
- Spiel-Logik nur in `update(dt)` (fester Zeitschritt), Zeichnen nur in `render(alpha)`. DOM nur bei Ereignissen ändern.
- Kurzlebige Objekte (Projektile, Effekte, Schadenszahlen) nur über `G.Pool`.
- Ereignisse: Systeme melden Spielereignisse über `G.EventBus` (in main.js verdrahtet: enemyKilled, waveStarted, waveCompleted, levelUp, chestOpened, itemFound, glueglueGained, abilityUsed, …). Statistik, Quests und Rangliste hören nur zu – neue Zähler/Quests dort anbinden, nicht in die Spiellogik einbauen.

## 2. Kampf, Zielen & Spielerwerte
- Zielen: Mausposition immer über `camera.screenToWorld()` in Weltkoordinaten umrechnen (nie Bildschirmkoordinaten direkt mit Weltpositionen vergleichen).
- Kampfziele (Puppen, später Monster) brauchen: `x, y, radius, isAlive(), takeDamage(amount), update(dt), render(ctx)` und werden mit `combat.addTarget()` angemeldet.
- Spielerwerte immer über die Getter des Players abfragen (`getDamageMultiplier()`, `getCritChance()`, `getMoveSpeed()`, `getArmor()` …), nie direkt `classDef.stats` – dort fließen Stufe, Verbesserungen, Fähigkeitenbaum, Talente und Stärkungen ein.

## 3. Gegner, Wellen, Welten & Balance
- Neue Gegner: nur Daten in `js/data/enemies.js` (Aktionen aus vorhandenen Bausteinen kombinieren, jede Aktion braucht eine sichtbare Vorwarnzeit `windup` ≥ 0,2 s). Neue Aktionsarten in `js/systems/enemyAI.js` + Warnanzeige in `js/entities/enemyVisuals.js`.
- Wellen-Balance nur über `js/data/waves.js` und die Gegnerwerte, nicht in der Logik. Globale Faktoren (Spielerschaden/-leben, Gegnerleben/-schaden, XP, Drops, Glüglü) in `js/data/balance.js` – eingerechnet nur in den bestehenden Gettern/Formeln (Player.getDamageMultiplier, _computeMaxHp, waves.scalingFor, progression.addXp, itemGen.rollDrops, Münzen). Tests nie mit festen Balance-Zahlen schreiben, sondern Werte aus den Daten lesen.
- Welten: Daten in `js/data/worlds.js`. Das WaveSystem fragt Monsterauswahl/Boss/Schwierigkeit über `waves.worlds` ab (ohne Welt = altes Verhalten, für Tests). Wellenfortschritt ist pro Welt; die Welle der aktuellen Welt liegt in `waves`, die übrigen in `worlds.progress`.

## 4. Fähigkeiten & Talente
- Fähigkeiten-Ränge (ab 0.2) steigen automatisch mit der Stufe (`RANK_EVERY_LEVELS`, `BASIC_UNLOCK_LEVEL` in abilities.js; `skillTree.rank()`); es gibt keine Fähigkeitspunkte mehr. Alte verteilte Ränge gelten als Bestandsschutz (`legacyRanks`) bis zum Prestige. Neu freigeschaltete Fähigkeiten legt `skillTree.sync()` einmalig auf freie Plätze.
- Talente: Daten in `js/data/talents.js` (Bäume, Ebenen split/choice/keystone, Punkte), Logik in `js/systems/talents.js` (Punkte, Seiten, Regeln, `stat()`, `abilityModsFor()`) und `js/systems/talentEffects.js` (Auslöser → Wirkung, Stapel, bedingter Schaden). Talente sind reine Daten aus den Bausteinen `stats`, `abilityMods`, `damageMods`, `critMods`, `effects` (Auslöser → Bedingung → Wirkung), `stacks`, `meters`, `auras`, `conditional`, `grants` – keine Sonderlogik pro Talent; neue Auslöser/Wirkungen nur in talentEffects.js (Liste im Dateikopf, `G.talentTriggers`/`G.talentActions`) und mit Test in `tests/talentblocks.test.html`. Fähigkeiten nur für Talente: `talentAbilities` in abilities.js. Zustände aus Angriffen immer über `combat.applyStatusFromPlayer()` (skaliert Schaden über Zeit mit dem Spielerschaden). Gegner: `hasStatus()`, `applyMark()`, Stapel (`burnStacks` …), `frozenTime`. Lebensraub nur bei eigenen Treffern (nicht `noProc`). Bosse/Mini-Bosse: Betäubung bricht die Vorwarnung nicht ab. Verbündete: Treffer tragen `source: 'ally'` + `allyKind` (beast/servant/conjured/companion) und lösen `allyHit`/`allyKill` aus; Talentwerte für Verbündete (`minion*`, `beast*`, `extraBeast`, `soul*`, `noServants`) wertet `summons.js` aus, Schaden über `allyDamageMods`. Talent-Folgeschaden stößt nur zurück, wenn `knockback` ausdrücklich angegeben ist. Neue Talent-Bäume immer mit Rauchtest + gezielten Prüfungen in `tests/talenttrees.test.html`. Spielerwerte fließen über `player.talents` in die Getter. Nur eigene Treffer zählen (`noProc` = Verbündete/Folgeschaden lösen keine Talente aus); Treffer tragen `opts.source` (basic/ability/talent). Umverteilen nur zwischen den Wellen (`talents.canRespec`). Prestige: `talents.resetForPrestige()`, Endboss-Punkte bleiben.
- Neue Fähigkeiten: Daten in `js/data/abilities.js` aus den vorhandenen Bausteinen (projectile, chain, nova, zone, beam, melee, leap, dash, buff, summon, command; Zusatzwerte z. B. knockback, aura, minion-/beast-Boni). Richtungen im Fähigkeitenbaum über `branch` + `branches[classId]`. PowerShell-Hinweis: Texte mit typografischen Anführungszeichen nie per PowerShell-String einfügen (werden als Stringende gelesen) – Editor benutzen. Neue Bausteine in `js/systems/abilities.js`.

## 5. Klassen & Prestige
- Neue Klasse: Eintrag in classes.js + `G.classOrder`, Fähigkeiten/Normalangriff/ggf. Richtungen in abilities.js, Elemente in effects.js, Waffen (+ ggf. Werte `classes`) und MIMO-Unikat in items.js, Zeichnung in classVisuals.js und Körper/Kopf/Waffen in equipmentLook.js, Tests in tests/classes.test.html.
- Prestige: Daten in `js/data/prestige.js`, Ablauf in `performPrestige()` (main.js). `keeps`/`resets` in den Daten müssen zur Logik passen. Legendär und MIMO bleiben IMMER erhalten (Projektregel). Prestige-Boni laufen über `player.prestige`.

## 6. Verbündete & Begleiter
- Verbündete: Folgen/Jagen/Angreifen aller Verbündeten steckt in `js/systems/allyAI.js` (nicht duplizieren). Begleiter (`companions.js`, frei wählbar) und beschworene Wesen (`js/systems/summons.js`: Klassenbestie, Schattendiener aus Seelen, gerufene Wölfe/Ritter; Daten in `js/data/summons.js`) nutzen es gemeinsam. Beschworenes ist gepoolt, wird nicht gespeichert, hat eine harte Obergrenze (`servants.maxHard`) und trifft immer mit `noProc`. Klassen mit `summons: { souls }` bzw. `summons: { beast }` in classes.js bekommen Seelen bzw. eine Bestie.
- Begleiter: Daten in `js/data/companions.js`. Angriffe immer mit `noProc: true` (keine MIMO-Effekte durch Begleiter). Boni laufen über `player.companion`.

## 7. Items, Shop, Crafting, Ausrüstung
- Items: Daten in `js/data/items.js`. Legendär/MIMO haben `protected: true` – jede neue Lösch-/Verkaufs-/Aufräumlogik muss das prüfen (`inventory.isProtected()`); am Boden verschwinden sie nie und werden mitgespeichert.
- Shop: Kisten in `js/data/chests.js` (Chancen in Prozent, Summe 100). Angezeigte Chancen kommen immer aus `shop.effectiveChances()` – dieselbe Funktion wird zum Würfeln benutzt (Transparenz). Item wird beim Kauf sofort ins Inventar gelegt und gespeichert, die Animation ist nur Anzeige.
- Crafting: Daten in `js/data/crafting.js`. Items haben `baseStats` (Grundwerte, werden gespeichert) und `stats` (wirksam, inkl. Verbesserung +1…+10); Werte nur über `inventory.setUpgrade()` ändern. Legendäre/MIMO-Materialien verschwinden nie (wie geschützte Items).
- Sichtbare Ausrüstung: `js/entities/equipmentLook.js` (Ebenen, Offscreen-Cache – nur bei Ausrüstungswechsel neu zeichnen). Items haben `world` (Herkunft, bestimmt die Optik). Aussehen immer über `inventory.appearanceItem(slot)` (berücksichtigt Transmog; Werte kommen weiter vom angelegten Item). Neue Grundgegenstände in `items.js` brauchen eine Zeichnung in `equipmentLook.js`. Ohne Ausrüstung bleibt `classVisuals.js` unverändert.

## 8. Quests & Rangliste
- Quests/Erfolge/Titel: Daten in `js/data/quests.js`. Geheime Erfolge dürfen in der UI vor der Freischaltung weder Name noch Bedingung zeigen.
- Rangliste: `leaderboard.reset()` behält absichtlich alle Einträge (übersteht "Spielstand zurücksetzen").

## 9. UI, Effekte, Einstellungen, Geräte
- HUD-Buttons oben rechts sind kompakt (Symbol + Taste); neue Menüs dort ergänzen und in `menus` (main.js) eintragen, damit immer nur eins offen ist.
- Effekte/Klänge/Einstellungen: Daten in `js/data/effects.js` (Partikel-Vorlagen, Elemente, Welt-/Seltenheitsoptik, Klänge, Qualitätsstufen). Partikel nur über `G.ParticleSystem` (gepoolt, Limit je Effektqualität), Klänge über `G.AudioSystem` (Web Audio, keine Dateien; UI nutzt `G.sfx(id)`). Effekte sind reine Anzeige: Systeme bekommen optional `particles`/`audio`/`camera` gesetzt und laufen ohne sie unverändert.
- Einstellungen (`settings`-Slice): `reset()` behält die Werte absichtlich (wie Rangliste). Anwenden zentral in `applySettings()` (main.js). Bildschirmwackeln nur über `camera.shake(0..1)` – reiner Anzeige-Versatz, Zielen nutzt weiter `renderX/renderY`.
- Schmale Bildschirme (< 640 px): main.js zeichnet das Canvas-HUD skaliert (`hudScale`), die Questliste erscheint erst ab 700 × 520 px; HUD-Buttons werden per CSS zur Spalte rechts.
- Touch: `js/ui/touchControls.js` (Joystick → `input.virtualAxis`, Tippen rechts = Zielen/Angriff, Fähigkeits-Buttons). Aktiv erst ab der ersten Berührung.
- Texte (ab 0.3): Anzeige-Texte nur über `G.t('bereich.name', { werte })` (`js/core/i18n.js`), Texte in `js/data/lang/de.js` (Deutsch = Standard und Rückfall; fehlt ein Schlüssel überall → `⟦schlüssel⟧`). Mehrzahl als `{ one, other }` mit `count`. Schlüssel immer als fester Text schreiben (kein `G.t(variable)`) – `tests/i18n.test.html` prüft, dass jeder verwendete Schlüssel in de.js steht und jeder Eintrag benutzt wird. Zahlen vorerst weiter mit `toLocaleString('de-DE')` an der Aufrufstelle. Neue Testseiten, die Spieldateien einzeln laden, binden `lang/de.js` + `core/i18n.js` direkt nach `config.js` ein.

## 10. Veröffentlichen & Hosting
- Veröffentlichen: GitHub Pages, Repo `maltebudach99-prog/magierballerung`, Adresse https://maltebudach99-prog.github.io/magierballerung/. Hochladen mit `publish.ps1` (nur gh CLI, kein Git nötig; lädt nur geänderte Dateien als ein Commit hoch, löscht online nichts) – siehe Release-Regeln. Linkvorschau-Bild: `assets/preview.jpg` (klein halten, < 300 KB für WhatsApp).
- Hosting: Das Spiel ist eine statische Website (GitHub Pages/Netlify). Nur relative Pfade, kein Build-Schritt. Linkvorschau/Icons in `assets/` + Meta-Tags in `index.html`, `manifest.webmanifest`. Spielstände liegen im localStorage der Domain → Adresse beim Update nie ändern; Formatänderungen nur mit Migration.

## 11. Tests
- Tests: alle Seiten in `tests/` im Browser öffnen (save, game, enemies, abilities, items, shop, quests, worlds, crafting, polish, release, patchnotes, classes, balance, talents, talentblocks, talenttrees) (oder headless mit Edge `--dump-dom`). Node.js ist nicht installiert. Headless mit `--virtual-time-budget` läuft `requestAnimationFrame` nicht (Loop per `loop._frame()` antreiben) und Web Audio kann hängen (Ton stumm schalten).
