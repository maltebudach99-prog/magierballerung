# Übergabe – Stand 02.12.2026

Zu Beginn jeder Sitzung nur diese Datei lesen. Ausführliches: `docs/technik.md` (technische Konventionen je System),
`docs/roadmap.md` (Fahrplan), `docs/patch-0.3-plan.md` (zuletzt umgesetzter Plan), `docs/klassen/` (Entwürfe 6–8),
`docs/art-direction.md`.

## Stand
- Live: **0.3.2 „Mehr Druck“** auf `main` (Tag `v0.3.2`, Commit c217b61) – https://maltebudach99-prog.github.io/magierballerung/
- Arbeitsbranch: **`patch/0.4`** (`$devBranch` in `publish.ps1`); 0.4 noch nicht begonnen (nur Live-Stand + Doku).
  Prompts für 0.4 liegen lokal in `Ausgaben/prompts-0.4.md`
- Speicherformat `CURRENT_VERSION` 13; Fixtures `tests/fixtures/save-v0.0.js`, `-v0.1.js`, `-v0.2.js` (nie ändern)
- Tests: 20 Seiten, 420/420 grün beim Release 0.3.2
- `Ausgaben/` = lokale Arbeitsnotizen des Nutzers: nie hochladen (in `publish.ps1` ausgeschlossen), nie löschen

## Als Nächstes: Release 0.3.3 = Umzug auf eigene Domain + Umbenennung zu „MIMO“
Keine Spieländerungen. Der Prompt dafür kommt in der neuen Sitzung. Stand:
- Domain **mimofantasy.de** bei IONOS gekauft und aktiv. DNS noch NICHT geändert: dort stehen noch die
  IONOS-Standardeinträge „Default Site“ für A/AAAA `@`; die Mail-Einträge bleiben unverändert.
- Noch nicht eingerichtet: GitHub-Domain-Verifizierung, neues Repository, Custom Domain
- **Wichtig:** Das Spiel kommt in ein NEUES Repository mit Custom Domain. Das alte Repo `magierballerung` bekommt
  KEINE Custom Domain und wird zur Umzugsseite (Spielstand-Übergabe per Adress-Fragment).
  Speicherschlüssel bleiben unverändert.
- Danach: Patch 0.4 planen (Abschnitt unten); offene Punkte aus Spieltests stehen in `docs/feedback-0.4.md`

## Hotfix 0.3.2 „Mehr Druck“ (veröffentlicht 01.12.2026)
- Spieltest nach 0.3.1: Standardgegner keine Bedrohung (zu langsam, zu wenige, zu viel Heilung)
- `js/data/enemies.js`: Standardgegner (normal/strong/ranged/magic + Elite) Tempo +35 %, höchstens 171; Nahkampf-
  Reichweite +50 % (Ausholzeiten gleich); schnelle Typen und Bosse unverändert
- `js/data/waves.js`: `speedPerWave` 0,005 (mit Welten-Versatz) und `speedCapFactor` 0,9 × langsamste Klasse
  (eingerechnet in `waves.scalingFor` → `Enemy.spawn`; Bosse bekommen kein Tempo pro Welle), maxAlive 28 + 1,5/Welle
  (max. 80), Spawn 0,8 s / min. 0,25 s, `waveClearHeal` 0,1, `encircle` (Ring ab Welle 4, 35 %, 8–12 Gegner, Abstand
  420, Warnung 1,2 s vorher, nie in Bosswellen/zweimal hintereinander) – Logik in `waves._planEncircle/encircle`
- Leistung: 80 Gegner ≈ 0,02 ms Logik, 1–3 ms Zeichnen pro Bild (Desktop) → **offen: auf dem Handy prüfen**, notfalls
  `maxAliveCap` für schmale Bildschirme senken; nach dem nächsten Spieltest Druck/Balance über die Daten nachjustieren
- Tests: `enemies.test` (Tempo/Deckel, Standard < langsamste Klasse, Ausholen ≥ 0,2 s, Umzingelung)

## Hotfix 0.3.1 (veröffentlicht 01.12.2026)
- Grundlage `docs/feedback-0.4.md` Abschnitt 1c; Release von `patch/0.4` (damals ohne 0.4-Spielcode)
- Nur Daten: Legendär-Gewichte ca. ×0,35 (`js/data/items.js`, Rest an Episch), Welt-Bonus-Faktoren als Daten
  `drops.rarityBoost` (Legendär 1,5 → 1), `balance.js` enemyHp 1,2 / enemyDamage 1,15, Heilkugel 15 %
  (`progression.js`), Holztruhe 140 / Legendäre Truhe 2.500 Glüglü (Chancen unverändert)
- Messung: Legendäre pro 10 Wellen vorher 2,2–2,8, nachher 0,8–0,9 (Wellen 11–20: 1,0–1,2); Kisten liefern auch
  in der MIMO-Welt höchstens ca. 1 pro 10 Wellen. Nach dem nächsten Spieltest über `balance.js` nachjustieren
- **Für künftige Hotfixes:** Liegt schon 0.4-Spielcode auf `patch/0.4`, eigenen Hotfix-Branch von `main` nehmen –
  dafür `publish.ps1` erweitern (Branch-Muster `patch/X.Y.Z`, Release von wählbarem Branch)

## Danach: Patch 0.4 planen (Controller & neue Welt, keine neue Klasse)
Wie bei 0.3: erst Analyse und Plan als `docs/patch-0.4-plan.md` (Etappen, je Ziel/Dateien/Speicher ja-nein/Tests/
Aufwand/Risiken, offene Entscheidungen mit Empfehlung), kein Spielcode, auf Freigabe warten. Grundlagen dafür:
- `docs/roadmap.md` Abschnitt 0.4 – Controller-Steuerung (Xbox/PlayStation/Steam Deck, Menüs komplett per Controller)
- `docs/welten/sturmgipfel.md` – Entwurf der neuen Welt „Sturmgipfel“
- `docs/feedback-0.4.md` – Spieltest-Feedback für 0.4 (u. a. Abschnitt 1: Ultimative Fähigkeiten als letzte
  Talentwahl, 1b: Reihenfolge der Welten, 2: Seelenklinge zu stark; 1c ist mit 0.3.1 erledigt)
- `docs/beschluss-turm-dungeons.md` – Turm (0.5), Dungeon-System + erster Dungeon (0.7), zweiter Dungeon (0.8),
  weitere als 1.x-Updates; schon in der Roadmap verwiesen. Für 0.4 nur so bauen, dass Turm/Dungeons später die
  vorhandenen Systeme (Kampf, Gegner, Wellen, Bosse, Rangliste) nutzen können
- **Festgelegt:** Der Sturmgipfel kommt VOR die MIMO-Dimension. Er bekommt den heutigen MIMO-Versatz
  (`waveOffset` 60), MIMO rückt eine Stufe weiter (+12 → 72). `difficulty.hp` (+6 % je Welt) und `scoreFactor`
  passend einordnen; Freischaltung (`unlock`), `tierOffset` und Belohnungen der MIMO-Dimension mit verschieben.
  Spielstände, die schon in der MIMO-Dimension sind, beim Planen bedenken (Freischaltung bleibt erhalten?).
- Ebenfalls einplanen: nach dem Spieltest von 0.3 Balance über `js/data/balance.js` nachjustieren (Spielermodell
  rechnete ohne Talente/Crafting/Begleiter); Nekromant/Bestienzähmer prüfen (Verbündete fallen seit 0.3);
  Noten der Meisterschaft (`js/data/mastery.js`) prüfen
- Neue Texte nur über `G.t()`; Controller so bauen, dass er später auch in der Desktop-Version (0.5) passt

## In 0.3 fertig (Kurzfassung)
- **Mehrsprachigkeit:** `G.t()`/`G.i18n.apply()` (`js/core/i18n.js`), Texte in `js/data/lang/de.js`; Anzeige, Menüs,
  `index.html` (`data-i18n`) und Meldungen umgestellt. Offen: Datendateien (talents, abilities, items, quests,
  enemies, worlds, companions, summons, classes, upgrades, prestige, crafting, chests) je eigene kurze Sitzung,
  `<title>/<meta>`, `questText`
- **Verbündete mit Leben:** Zielwahl `enemySystem.targetFor()`, Treffer über `damageTarget`/`hitArea`/`touching`,
  Leben/Tod/Rückkehr in `summons.js` (`damageAlly`, `absorbForPlayer`), 9 Original-Talente (IDs gleich)
- **Klassen-Meisterschaft:** `js/data/mastery.js` + `js/systems/mastery.js` (nur EventBus, Slice `mastery`),
  Reiter in Menü K, „Lauf beenden“, Häkchen „Auch Meisterschaft löschen“, 3. Talentseite (`talents.pageLock`)
- **Export/Import:** `.mbsave` (`MBSAVE2:` + Prüfsumme), `inspectImport()`/`importInspected()`, Vorschau
- **Balance:** `waveOffset` je Welt in `worlds.js` (0/12/24/36/48/60), `normalDamageFactor` 1,25,
  `damagePerWave` 0,075, `scoreFactor` für die Meisterschaft
- Bugs: gezähmte Gegner eigene Optik; Krieger-Talente „Klingenwirbel“/„Schildschlag“ (Namen frei für Klassen 7/8)

## Bekannte Baustellen
- Zustände (Gift/Verlangsamung) wirken nicht auf Verbündete (bewusst einfach gehalten)
- Feuer-Talente/Feuerball in Orange – laut Art-Direction für Gegner reserviert → beim Visual-Overhaul (0.6)
- `publish.ps1` löscht online nichts; Löschen per gh-API-Commit (zuletzt 6113db2, ab2887e auf `patch/0.3`)
- Kleinigkeit: `js/systems/talentEffects.js` `_statusArea` legt pro Aufruf ein Optionsobjekt an
- Online noch vorhanden, unbenutzt: Branches `dev`, `patch/0.1`, `patch/0.2`, `patch/0.3`

## Entscheidungen (mit Grund)
- 8 statt 10 Klassen bis 1.0 – lieber jede Klasse vollständig und hochwertig
- Ränge alle 7 Stufen – mit 6 war der Magier auf Stufe 30 doppelt so schnell wie in 0.1
- Talentpunkte aus Endbossen und die Meisterschaft überstehen Prestige – Prestige soll nicht alles wegnehmen
- Lebensraub nur bei eigenen Treffern; Talent-Folgeschaden ist `noProc` (keine Endlosketten)
- Verbündete mit Leben: Bosse zielen immer auf den Spieler, Begleiter unangreifbar, Leben als Anteil am Spielerleben
- Meisterschaft: Marken je Klasse, beim Stufenaufstieg nur Voraussetzung (nicht verbraucht); Meilenstein
  „1× B + 4 Läufe“ = 4 gewertete Läufe, davon ≥ 1× B; Klassentitel mit beiden Formen „m / f“
- Weltwechsel: Welle 1 einer neuen Welt ≈ Welle 13 der vorherigen (Variante B: Leben +6 % je Welt, Schaden 1)
- Release nur auf „Patch hochladen“ + „Ja“; `publish.ps1` lädt nur auf `patch/X.Y`

## Wo liegt was
- `js/main.js` – verbindet alle Systeme, Speicher-Slices, EventBus-Anbindungen, Prestige-Ablauf, Menüs
- `js/core/i18n.js` + `js/data/lang/de.js` – Texte; `js/core/events.js` – Ereignis-Bus (Liste der Ereignisse)
- `js/data/talents.js` / `js/systems/talents.js` / `js/systems/talentEffects.js` – Talente (Daten / Punkte / Kampf)
- `js/systems/skillTree.js`, `js/data/abilities.js`, `js/systems/abilities.js` – Fähigkeiten
- `js/systems/combat.js`, `js/entities/player.js` – Treffer, Zustände / Spielerwerte (Getter)
- `js/entities/enemy.js`, `js/systems/enemyAI.js`, `js/systems/enemySystem.js` – Gegner, Zielwahl, Treffer
- `js/systems/summons.js` / `js/systems/allyAI.js` / `js/data/summons.js` – Verbündete
- `js/data/mastery.js` / `js/systems/mastery.js` – Klassen-Meisterschaft
- `js/data/worlds.js`, `js/data/waves.js`, `js/systems/waves.js`, `js/data/balance.js` – Welten, Wellen, Balance
- `js/save/saveManager.js` / `js/save/migrations.js` – Speichern, Export/Import, Migrationen (alte nie ändern)
- `js/ui/skillTreeMenu.js` (Menü K inkl. Meisterschaft), `js/ui/saveMenu.js` (Pausenmenü), `js/ui/confirmDialog.js`
- `js/data/patchnotes.js` + `CHANGELOG.md` – Patchnotes (wortgleich)
- `publish.ps1` – Hochladen auf den Patch-Branch, Release, Tags (gh CLI)

## Tests
- Immer über `tests/run-tests.ps1` – gibt nur „name: x/y bestanden“ bzw. die fehlgeschlagenen Prüfungen aus
- Während der Arbeit nur betroffene Seiten: `powershell -ExecutionPolicy Bypass -File tests\run-tests.ps1 -Only talents,abilities`
- Alle Seiten nur vor „Patch hochladen“ (einige Minuten); Seiten mit Spiel-iframe laufen in Echtzeit
- Seiten: abilities, allies, balance, classes, crafting, enemies, game, i18n, items, mastery, patchnotes, polish,
  quests, release, save, shop, talentblocks, talents, talenttrees, worlds
