# Beschluss: Turm und Dungeons (01.12.2026)

Ideen aus den Spieltests, vom Nutzer bestätigt.

> Muss noch in `docs/roadmap.md` übernommen werden (durch die VS-Code-Sitzung, sobald der Hotfix 0.3.1 durch ist). Danach kann diese Datei gelöscht werden – die Konzepte selbst kommen dann in eigene Entwürfe (`docs/turm.md`, `docs/dungeons/`).

## Zeitplan
| Patch | Bisher | Neu dazu |
|---|---|---|
| 0.5 | Neunschweif, Desktop-Version, Art-Direction | **Turm** (Hardcore, Ebene 1–100, Turm-Rangliste) |
| 0.6 | Visual-Overhaul Teil 1, Steam-Shopseite | Shopseite zeigt Turm + Dungeon-Teaser |
| 0.7 | Paladin, Visual-Overhaul Teil 2, Steam-Integration | **Dungeon-System + erster Dungeon** |
| 0.8 | Klingentänzerin, Next-Fest-Demo | **zweiter Dungeon** |
| 0.9 | Feinschliff, Englisch, Beta | Balance von Turm und Dungeons |
| 1.0 | Steam-Launch | mit Turm und 2 Dungeons |
| 1.x | – | **je ein neuer Dungeon pro Welt** als kostenlose Updates |

Hinweis: 0.7 wird voll. Wenn es eng wird, wandert der Paladin oder der erste Dungeon auf 0.8 (dann entscheiden).

## Turm (Patch 0.5)
- **Hardcore bis Ebene 100**, jede Ebene eine Kampfprüfung, wird immer härter.
- Zusatzregeln je Ebene möglich (z. B. „Gegner schneller“, „keine Heilkugeln“).
- Nutzt vorhandene Systeme (Kampf, Gegner, Wellen, Bosse); in Zehnerebenen ein Boss.
- **Tod = raus.** Danach gilt: **3 Versuche**, die sich über die Zeit wieder aufladen (Richtwert: 1 Versuch pro Stunde, Wert in den Daten). Ohne Versuch kein Neustart, bis einer aufgeladen ist.
- **Schließen/Neuladen mitten im Turm zählt als Tod** (kein „Wegladen“). Zurückgestellte Uhr abfangen.
- **Besonderer Loot** nur im Turm (Art und Chancen beim Planen festlegen, Chancen transparent anzeigen; Legendär-Rate passend zum Ziel aus 0.3.1).
- **Turm-Rangliste** (höchste Ebene je Klasse) – an die bestehende Rangliste anbinden.
- Speichern: höchste Ebene, Versuche + Aufladezeit, laufender Turm-Lauf (für die Tod-bei-Neuladen-Regel) – mit Migration.

## Dungeons (System ab Patch 0.7)
- Zu den bestehenden Welten je ein Dungeon.
- **10 Räume** hintereinander, man läuft durch und muss jeden Raum besiegen; **Raum 10: großer, aufwendiger Boss**.
- **Voll mit neuen Gegnern** und sehr umfangreichen Bossen.
- Designs für die Bosse liefert der Nutzer → Ordner `docs/dungeons/`.
- Erst **nach dem Visual-Overhaul** bauen (neuer Stil, nichts doppelt zeichnen).
- Offen: Welche Welten bekommen die ersten zwei Dungeons (vor 1.0)?
