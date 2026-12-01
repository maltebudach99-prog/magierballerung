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
- Fahrplan: docs/roadmap.md beachten. Neue Systeme so bauen, dass sie zu späteren Patches passen (Mehrsprachigkeit, Controller, Desktop-Version). Nach jedem veröffentlichten Patch den Status in der Roadmap aktualisieren.

## Release-Regeln (verbindlich)
- Live = Branch `main` (GitHub Pages, https://maltebudach99-prog.github.io/magierballerung/). Version 0.3.2 ist der stabile Live-Stand (Tags `v0.0`, `v0.1`, `v0.2`, `v0.3`, `v0.3.1`, `v0.3.2`).
- Die Live-Version bleibt unverändert, bis der Nutzer ausdrücklich „Patch hochladen“ sagt. NIE selbstständig auf `main` pushen, mergen oder deployen – auch nicht kurz oder zum Testen.
- Gearbeitet wird auf einem Patch-Branch von `main` (aktuell `patch/0.4`, eingestellt als `$devBranch` in `publish.ps1`; der Ordner `Ausgaben/` mit lokalen Arbeitsnotizen wird nie hochgeladen). Der ältere Branch `dev` wird nicht mehr benutzt. Lokal ist kein Git installiert: Repository-Aktionen laufen über `publish.ps1` (gh CLI). Ohne Schalter lädt es nur auf den Patch-Branch; direkte Uploads auf `main` lehnt es ab. Zu Beginn den Stand prüfen: `publish.ps1 -DryRun` (gegen den Patch-Branch) bzw. `-DryRun -Branch main` (gegen Live).
- Tag `v0.0` markiert den Live-Stand 0.0 (Setzen/Pushen von Tags nur nach Rückfrage).
- Versionsnummer zentral in `G.VERSION` (`js/data/config.js`), angezeigt im Pausenmenü. Schema: Fixes 0.0 → 0.0.1, neue Inhalte → 0.1, große Updates → 1.0. Änderungen unter „## X.Y (in Arbeit)“ in `CHANGELOG.md` sammeln (Deutsch, spielerfreundlich – das sind die Patchnotes). Nach jeder Aufgabe ein Commit auf den Patch-Branch (`publish.ps1 -Message "..."`, klare deutsche Nachricht). Ideen/gefundene Bugs vorschlagen, nicht ungefragt umsetzen.
- Patchnotes: Jede Änderung gleichzeitig in `js/data/patchnotes.js` (Anzeige im Spiel, Menü 📰/N) und `CHANGELOG.md` eintragen – wortgleich, gleiche Kategorien (Neu, Balance, Verbesserungen, Fehlerbehebungen); `tests/patchnotes.test.html` prüft das. Beim Release: `date` setzen und `G.VERSION` erhöhen (beides zusammen). Die zuletzt gesehene Version speichert der Slice `patchnotes` (übersteht „Zurücksetzen“).
- Spielstände der Spieler schützen: Formatänderung nur mit Migration (`CURRENT_VERSION` erhöhen, alte Schritte nie ändern). `tests/release.test.html` lädt echte Spielstände aus 0.0 und 0.1 (`tests/fixtures/save-v0.0.js`, `save-v0.1.js`, nie ändern) – muss vor jedem Patch grün sein. Werte darin nur als Mindestwerte prüfen (beim Laden werden erreichte Herausforderungen gutgeschrieben). Adresse und relative Pfade nie ändern.
- Ablauf bei „Patch hochladen“: 1. alle Tests in `tests/` laufen lassen und Ergebnis zeigen (bei Fehlern abbrechen und melden); 2. `G.VERSION` und `CHANGELOG.md` aktualisieren (Abschnitt „in Arbeit“ → Version mit Datum); 3. Änderungen gegenüber Live zusammenfassen und auf „Ja“ warten; 4. erst dann `publish.ps1 -Message "..."` (Patch-Branch aktualisieren) und `publish.ps1 -Release -Tag vX.Y` (Patch-Branch → main + Tag); 5. danach neuen Patch-Branch anlegen und dort weiterarbeiten.
- Rollback nur auf Anweisung „zurückrollen“: `main` per Revert-Commit auf den letzten funktionierenden Tag zurücksetzen, kein Force-Push ohne Zustimmung.

## Spar-Regeln (Usage sparen)
- Zu Beginn einer Sitzung nur `docs/uebergabe.md` lesen, sonst nichts auf Vorrat.
- Dateien gezielt lesen: erst suchen (Grep), dann nur die betroffenen Zeilen lesen – große Dateien nie komplett.
- `docs/roadmap.md`, `docs/talentkatalog-0.2.md`, `docs/klassen/` und `docs/technik.md` nur lesen, wenn die Aufgabe sie braucht (in technik.md nur den passenden Abschnitt).
- Tests nur über `tests/run-tests.ps1` (gibt nur eine Zusammenfassung aus): während der Arbeit nur die betroffenen Seiten (`-Only name1,name2`), alle Seiten nur vor „Patch hochladen“.
- Am Ende jeder Etappe/Aufgabe `docs/uebergabe.md` kurz aktualisieren (Stand, nächste Schritte) – das ist die Übergabe an die nächste Sitzung.

## Technische Kernregeln (gelten für jede Codeänderung)
- Vanilla JS + Canvas, KEINE ES-Module/Build-Tools: Das Spiel muss per Doppelklick auf `index.html` (file://) laufen. Jede Datei ist ein IIFE und hängt sich an den Namespace `window.G`. Neue Dateien in der richtigen Reihenfolge in `index.html` eintragen.
- Speichern: Jedes System mit `saveManager.register(key, { serialize, deserialize, reset })` in `js/main.js` anmelden. Formatänderung → `CURRENT_VERSION` in `js/save/migrations.js` erhöhen + Migrationsschritt ergänzen. Alte Schritte nie ändern.
- Spiel-Logik nur in `update(dt)` (fester Zeitschritt), Zeichnen nur in `render(alpha)`. DOM nur bei Ereignissen ändern.

## Weitere technische Konventionen → `docs/technik.md`
- Abschnitt 1 – Grundlagen & Architektur (Ordner, Pool, Ereignisse)
- Abschnitt 2 – Kampf, Zielen & Spielerwerte (Getter)
- Abschnitt 3 – Gegner, Wellen, Welten & Balance (`balance.js`)
- Abschnitt 4 – Fähigkeiten & Talente (Ränge, Talent-Bausteine)
- Abschnitt 5 – Klassen & Prestige (Checkliste neue Klasse)
- Abschnitt 6 – Verbündete & Begleiter
- Abschnitt 7 – Items, Shop, Crafting, sichtbare Ausrüstung
- Abschnitt 8 – Quests & Rangliste
- Abschnitt 9 – UI, Effekte, Einstellungen, schmale Bildschirme, Touch
- Abschnitt 10 – Veröffentlichen & Hosting (`publish.ps1`)
- Abschnitt 11 – Tests
