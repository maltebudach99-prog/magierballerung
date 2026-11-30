# Projektregeln – Fantasy Survival RPG (Browsergame)

- Bestehenden Code erweitern, NIE komplett ersetzen. Funktionierende Systeme nicht entfernen oder unnötig ändern.
- Keine doppelten Systeme, keine Platzhalter: Was eingebaut wird, muss wirklich funktionieren.
- Saubere Struktur: Spieldaten (Klassen, Monster, Items, Kisten, Quests) in eigenen Datenobjekten/Dateien, Logik getrennt davon.
- Alle Texte im Spiel in korrektem Deutsch mit ä, ö, ü, ß.
- Währung heißt "Glüglü". Seltenheiten: Normal, Episch, Legendär, MIMO (MIMO ist die stärkste Stufe).
- Legendäre und MIMO-Items dürfen nie automatisch verkauft oder gelöscht werden.
- Jedes neue System an das Speichersystem anbinden (mit Versionsnummer und Migration).
- Auf Performance achten (Object Pooling, keine unnötigen DOM-Updates im Game Loop).
- Nach jeder Änderung: kurz auflisten, was geändert wurde und wie man es testen kann.
- Antworten an den Nutzer auf Deutsch.

## Release-Regeln (verbindlich)
- Live = Branch `main` (GitHub Pages, https://maltebudach99-prog.github.io/magierballerung/). Version 0.0 ist der stabile Live-Stand.
- Die Live-Version bleibt unverändert, bis der Nutzer ausdrücklich „Patch hochladen“ sagt. NIE selbstständig auf `main` pushen, mergen oder deployen – auch nicht kurz oder zum Testen.
- Gearbeitet wird auf einem Patch-Branch von `main` (aktuell `patch/0.1`, eingestellt als `$devBranch` in `publish.ps1`). Der ältere Branch `dev` wird nicht mehr benutzt. Lokal ist kein Git installiert: Repository-Aktionen laufen über `publish.ps1` (gh CLI). Ohne Schalter lädt es nur auf den Patch-Branch; direkte Uploads auf `main` lehnt es ab. Zu Beginn den Stand prüfen: `publish.ps1 -DryRun` (gegen den Patch-Branch) bzw. `-DryRun -Branch main` (gegen Live).
- Tag `v0.0` markiert den Live-Stand 0.0 (Setzen/Pushen von Tags nur nach Rückfrage).
- Versionsnummer zentral in `G.VERSION` (`js/data/config.js`), angezeigt im Pausenmenü. Schema: Fixes 0.0 → 0.0.1, neue Inhalte → 0.1, große Updates → 1.0. Änderungen unter „## X.Y (in Arbeit)“ in `CHANGELOG.md` sammeln (Deutsch, spielerfreundlich – das sind die Patchnotes). Nach jeder Aufgabe ein Commit auf den Patch-Branch (`publish.ps1 -Message "..."`, klare deutsche Nachricht). Ideen/gefundene Bugs vorschlagen, nicht ungefragt umsetzen.
- Patchnotes: Jede Änderung gleichzeitig in `js/data/patchnotes.js` (Anzeige im Spiel, Menü 📰/N) und `CHANGELOG.md` eintragen – wortgleich, gleiche Kategorien (Neu, Balance, Verbesserungen, Fehlerbehebungen); `tests/patchnotes.test.html` prüft das. Beim Release: `date` setzen und `G.VERSION` erhöhen (beides zusammen). Die zuletzt gesehene Version speichert der Slice `patchnotes` (übersteht „Zurücksetzen“).
- Spielstände der Spieler schützen: Formatänderung nur mit Migration (`CURRENT_VERSION` erhöhen, alte Schritte nie ändern). `tests/release.test.html` lädt einen echten 0.0-Spielstand (`tests/fixtures/save-v0.0.js`, nie ändern) – muss vor jedem Patch grün sein. Adresse und relative Pfade nie ändern.
- Ablauf bei „Patch hochladen“: 1. alle Tests in `tests/` laufen lassen und Ergebnis zeigen (bei Fehlern abbrechen und melden); 2. `G.VERSION` und `CHANGELOG.md` aktualisieren (Abschnitt „in Arbeit“ → Version mit Datum); 3. Änderungen gegenüber Live zusammenfassen und auf „Ja“ warten; 4. erst dann `publish.ps1 -Message "..."` (Patch-Branch aktualisieren) und `publish.ps1 -Release -Tag vX.Y` (Patch-Branch → main + Tag); 5. danach neuen Patch-Branch anlegen und dort weiterarbeiten.
- Rollback nur auf Anweisung „zurückrollen“: `main` per Revert-Commit auf den letzten funktionierenden Tag zurücksetzen, kein Force-Push ohne Zustimmung.

## Technische Konventionen
- Vanilla JS + Canvas, KEINE ES-Module/Build-Tools: Das Spiel muss per Doppelklick auf `index.html` (file://) laufen. Jede Datei ist ein IIFE und hängt sich an den Namespace `window.G`. Neue Dateien in der richtigen Reihenfolge in `index.html` eintragen.
- Spieldaten nach `js/data/`, Logik nach `js/core/`, `js/systems/`, `js/entities/`, `js/world/`, UI nach `js/ui/`.
- Speichern: Jedes System mit `saveManager.register(key, { serialize, deserialize, reset })` in `js/main.js` anmelden. Formatänderung → `CURRENT_VERSION` in `js/save/migrations.js` erhöhen + Migrationsschritt ergänzen. Alte Schritte nie ändern.
- Spiel-Logik nur in `update(dt)` (fester Zeitschritt), Zeichnen nur in `render(alpha)`. DOM nur bei Ereignissen ändern.
- Zielen: Mausposition immer über `camera.screenToWorld()` in Weltkoordinaten umrechnen (nie Bildschirmkoordinaten direkt mit Weltpositionen vergleichen).
- Kampfziele (Puppen, später Monster) brauchen: `x, y, radius, isAlive(), takeDamage(amount), update(dt), render(ctx)` und werden mit `combat.addTarget()` angemeldet.
- Kurzlebige Objekte (Projektile, Effekte, Schadenszahlen) nur über `G.Pool`.
- Neue Gegner: nur Daten in `js/data/enemies.js` (Aktionen aus vorhandenen Bausteinen kombinieren, jede Aktion braucht eine sichtbare Vorwarnzeit `windup` ≥ 0,2 s). Neue Aktionsarten in `js/systems/enemyAI.js` + Warnanzeige in `js/entities/enemyVisuals.js`.
- Wellen-Balance nur über `js/data/waves.js` und die Gegnerwerte, nicht in der Logik.
- Spielerwerte immer über die Getter des Players abfragen (`getDamageMultiplier()`, `getCritChance()`, `getMoveSpeed()`, `getArmor()` …), nie direkt `classDef.stats` – dort fließen Stufe, Verbesserungen, Fähigkeitenbaum und Stärkungen ein.
- Neue Fähigkeiten: Daten in `js/data/abilities.js` aus den vorhandenen Bausteinen (projectile, chain, nova, zone, beam, melee, leap, dash, buff). Neue Bausteine in `js/systems/abilities.js`.
- Items: Daten in `js/data/items.js`. Legendär/MIMO haben `protected: true` – jede neue Lösch-/Verkaufs-/Aufräumlogik muss das prüfen (`inventory.isProtected()`); am Boden verschwinden sie nie und werden mitgespeichert.
- Shop: Kisten in `js/data/chests.js` (Chancen in Prozent, Summe 100). Angezeigte Chancen kommen immer aus `shop.effectiveChances()` – dieselbe Funktion wird zum Würfeln benutzt (Transparenz). Item wird beim Kauf sofort ins Inventar gelegt und gespeichert, die Animation ist nur Anzeige.
- Ereignisse: Systeme melden Spielereignisse über `G.EventBus` (in main.js verdrahtet: enemyKilled, waveStarted, waveCompleted, levelUp, chestOpened, itemFound, glueglueGained, abilityUsed, …). Statistik, Quests und Rangliste hören nur zu – neue Zähler/Quests dort anbinden, nicht in die Spiellogik einbauen.
- Quests/Erfolge/Titel: Daten in `js/data/quests.js`. Geheime Erfolge dürfen in der UI vor der Freischaltung weder Name noch Bedingung zeigen.
- Rangliste: `leaderboard.reset()` behält absichtlich alle Einträge (übersteht "Spielstand zurücksetzen").
- Crafting: Daten in `js/data/crafting.js`. Items haben `baseStats` (Grundwerte, werden gespeichert) und `stats` (wirksam, inkl. Verbesserung +1…+10); Werte nur über `inventory.setUpgrade()` ändern. Legendäre/MIMO-Materialien verschwinden nie (wie geschützte Items).
- Prestige: Daten in `js/data/prestige.js`, Ablauf in `performPrestige()` (main.js). `keeps`/`resets` in den Daten müssen zur Logik passen. Legendär und MIMO bleiben IMMER erhalten (Projektregel). Prestige-Boni laufen über `player.prestige`.
- Welten: Daten in `js/data/worlds.js`. Das WaveSystem fragt Monsterauswahl/Boss/Schwierigkeit über `waves.worlds` ab (ohne Welt = altes Verhalten, für Tests). Wellenfortschritt ist pro Welt; die Welle der aktuellen Welt liegt in `waves`, die übrigen in `worlds.progress`.
- Begleiter: Daten in `js/data/companions.js`. Angriffe immer mit `noProc: true` (keine MIMO-Effekte durch Begleiter). Boni laufen über `player.companion`.
- HUD-Buttons oben rechts sind kompakt (Symbol + Taste); neue Menüs dort ergänzen und in `menus` (main.js) eintragen, damit immer nur eins offen ist.
- Effekte/Klänge/Einstellungen: Daten in `js/data/effects.js` (Partikel-Vorlagen, Elemente, Welt-/Seltenheitsoptik, Klänge, Qualitätsstufen). Partikel nur über `G.ParticleSystem` (gepoolt, Limit je Effektqualität), Klänge über `G.AudioSystem` (Web Audio, keine Dateien; UI nutzt `G.sfx(id)`). Effekte sind reine Anzeige: Systeme bekommen optional `particles`/`audio`/`camera` gesetzt und laufen ohne sie unverändert.
- Einstellungen (`settings`-Slice): `reset()` behält die Werte absichtlich (wie Rangliste). Anwenden zentral in `applySettings()` (main.js). Bildschirmwackeln nur über `camera.shake(0..1)` – reiner Anzeige-Versatz, Zielen nutzt weiter `renderX/renderY`.
- Sichtbare Ausrüstung: `js/entities/equipmentLook.js` (Ebenen, Offscreen-Cache – nur bei Ausrüstungswechsel neu zeichnen). Items haben `world` (Herkunft, bestimmt die Optik). Aussehen immer über `inventory.appearanceItem(slot)` (berücksichtigt Transmog; Werte kommen weiter vom angelegten Item). Neue Grundgegenstände in `items.js` brauchen eine Zeichnung in `equipmentLook.js`. Ohne Ausrüstung bleibt `classVisuals.js` unverändert.
- Veröffentlichen: GitHub Pages, Repo `maltebudach99-prog/magierballerung`, Adresse https://maltebudach99-prog.github.io/magierballerung/. Hochladen mit `publish.ps1` (nur gh CLI, kein Git nötig; lädt nur geänderte Dateien als ein Commit hoch, löscht online nichts) – siehe Release-Regeln. Linkvorschau-Bild: `assets/preview.jpg` (klein halten, < 300 KB für WhatsApp).
- Hosting: Das Spiel ist eine statische Website (GitHub Pages/Netlify). Nur relative Pfade, kein Build-Schritt. Linkvorschau/Icons in `assets/` + Meta-Tags in `index.html`, `manifest.webmanifest`. Spielstände liegen im localStorage der Domain → Adresse beim Update nie ändern; Formatänderungen nur mit Migration.
- Schmale Bildschirme (< 640 px): main.js zeichnet das Canvas-HUD skaliert (`hudScale`), die Questliste erscheint erst ab 700 × 520 px; HUD-Buttons werden per CSS zur Spalte rechts.
- Touch: `js/ui/touchControls.js` (Joystick → `input.virtualAxis`, Tippen rechts = Zielen/Angriff, Fähigkeits-Buttons). Aktiv erst ab der ersten Berührung.
- Tests: alle Seiten in `tests/` im Browser öffnen (save, game, enemies, abilities, items, shop, quests, worlds, crafting, polish, release, patchnotes) (oder headless mit Edge `--dump-dom`). Node.js ist nicht installiert. Headless mit `--virtual-time-budget` läuft `requestAnimationFrame` nicht (Loop per `loop._frame()` antreiben) und Web Audio kann hängen (Ton stumm schalten).
