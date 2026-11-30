# Fahrplan – Magierballerung

Ziel: Bis **Version 1.0** ein fertiges, kleines, hochwertiges Spiel auf **Steam** veröffentlichen, danach ggf. als **App** (Android/iOS).

Stand: 30.11.2026 · Live-Version: 0.1 · in Arbeit: 0.2 (Branch `patch/0.2`, Etappenplan in `docs/patch-0.2-plan.md`)

> Dieser Fahrplan ist eine Richtschnur, kein Vertrag. Inhalte dürfen zwischen Patches verschoben werden. Qualität geht vor Menge: lieber eine Klasse später als eine halbe.

---

## Leitlinien bis 1.0

1. **Browserversion bleibt kostenlos online** – sie ist Dauer-Demo und Werbung. Adresse nie ändern (Spielstände im localStorage).
2. **Jeder Patch ist spielbar und stabil.** Release-Regeln aus `CLAUDE.md` gelten (Entwicklungs-Branch, Veröffentlichung nur auf „Patch hochladen“).
3. **Alte Spielstände funktionieren immer** – jede Formatänderung mit Migration.
4. **Insgesamt 10 Klassen** bis 1.0, alle mit gleichem Aufbau (Fähigkeiten, 3 Talentbäume, Klassen-Meisterschaft).
5. **Eigene Namen, eigene Optik.** Inspiration von anderen Spielen/Animes ja, übernommene Namen/Figuren nein – wichtig für den kommerziellen Verkauf.
6. **Ab der Art-Direction (0.5)** werden neue Inhalte direkt im neuen Stil gebaut, damit nichts doppelt gezeichnet werden muss.

---

## Klassen

| # | Klasse | Patch | Status |
|---|---|---|---|
| 1 | Magier | 0.0 | fertig |
| 2 | Krieger | 0.0 | fertig |
| 3 | Waldläufer | 0.0 | fertig |
| 4 | Nekromant | 0.1 | fertig |
| 5 | Bestienzähmer | 0.1 | fertig |
| 6 | offen | 0.3 | Idee gesucht |
| 7 | offen | 0.4 | Idee gesucht |
| 8 | offen | 0.5 | Idee gesucht |
| 9 | offen | 0.7 | Idee gesucht |
| 10 | offen | 0.8 | Idee gesucht |

**Gesetzt:** Neunschweif (halb Mensch, halb Fuchs, neun Schweife) – Patch 0.5 oder 0.8, Entwurf in `docs/klassen/neunschweif.md`.
**Weitere Kandidaten:** Paladin, Klingentänzer/in, Blutmagier, Alchemist, Chronomant (Auswahl offen).

Beim Auswählen neuer Klassen darauf achten, dass sich jede deutlich anders spielt (Fernkampf/Nahkampf, Beschwörer, Unterstützer, Verwandler, Fallen …) und keine Rolle doppelt belegt ist.

---

## Patches

### 0.1 – Neue Klassen & Balance ✔ veröffentlicht am 30.11.2026 (Tag `v0.1`)
- Patchnotes im Spiel
- Nekromant (Schattenbeschwörer) und Bestienzähmer (wilde Klassenbestie)
- Gemeinsame Verbündeten-Logik (`allyAI.js`, `summons.js`)
- Balance: Spieler wird nicht mehr zu schnell zu stark

### 0.2 – Talente (in Arbeit)
- ✔ Fähigkeiten steigen automatisch mit der Stufe, Punkte fließen in Talente (Etappe A)
- ✔ Talentsystem: Punkte aus Stufe + Welt-Endbossen (max. 30), 2 Seiten pro Klasse, Speichern/Migration, Menü für Desktop/Handy (Etappe A)
- ✔ Talent-Bausteine (Etappe B): Auslöser, Bedingungen, ~25 Wirkungen, Stapel, Ladeanzeigen, Auren, Fallen, Markierungen/Flüche, eingefroren, Aufladungen, Talent-Fähigkeiten, Verwandlung, Unsichtbarkeit; Schaden über Zeit skaliert mit dem Spielerschaden, Boss-Vorwarnungen nicht mehr abbrechbar
- Talentbäume: 3 Bäume pro Klasse, 6 Ebenen, Schlüsselsteine – für alle 5 Klassen (Etappen C–D, erster Baum Krieger „Waffen“ fertig)
- Balance-Durchgang (Etappe F)
- Details: `docs/talentkatalog-0.2.md`, `docs/patch-0.2-plan.md`
- Verschoben nach 0.3 (Beschluss 30.11.2026): Klassen-Meisterschaft, Verbündete mit Leben, 3. Talentseite

### 0.3 – Klasse 6, Klassen-Meisterschaft & Grundlagen für Steam
- Klasse 6
- **Klassen-Meisterschaft** mit Noten, Marken, Saisons, Abzeichen und Titeln (aus 0.2 verschoben; 3. Talentseite als Belohnung)
- **Verbündete mit Leben:** Gegner greifen Diener/Bestien an – danach kommen die ursprünglichen Bestien-/Diener-Talente aus dem Katalog zurück
- **Mehrsprachigkeit (Grundlage):** alle Spieltexte in Sprachdateien auslagern, Deutsch bleibt Standard
- Speicherstand-Export/-Import (Datei), Vorbereitung für Steam-Speicherstände

### 0.4 – Klasse 7 & Controller
- Klasse 7
- **Controller-Steuerung** (Xbox/PlayStation/Steam Deck), Menüs komplett per Controller bedienbar
- Neue Welt mit eigenen Gegnern und Bossen

### 0.5 – Klasse 8 & Desktop-Version
- Klasse 8
- **Desktop-Version** (Electron oder Tauri) intern testen: Vollbild, Speichern als Datei, Leistung
- **Art-Direction festlegen:** Stil, Farbpalette, Figuren-Proportionen, UI-Stil – als Vorlage für alles Weitere

### 0.6 – Visual-Overhaul Teil 1 & Steam-Shopseite
- Visual-Overhaul Teil 1: Spielfiguren, Gegner, Effekte
- **Steam-Shopseite online** (Titelbild, Screenshots, Trailer, Beschreibung) → **Wunschlisten sammeln**
- Internationalen Titel/Untertitel festlegen

### 0.7 – Klasse 9 & Steam-Integration
- Klasse 9
- Visual-Overhaul Teil 2: Menüs, HUD, Welten
- Steam-Erfolge (an das bestehende Erfolgssystem angebunden), Steam Cloud für Speicherstände

### 0.8 – Klasse 10 & Demo
- Klasse 10 – damit alle 10 Klassen spielbar
- Demo-Version für das **Steam Next Fest**

### 0.9 – Feinschliff & Beta
- Englisch vollständig
- Großer Balance-Durchgang über alle 10 Klassen
- Beta-Test mit echten Spielern, Fehlerbehebung, Leistung auf schwächeren Geräten / Steam Deck

### 1.0 – Steam-Launch
- Veröffentlichung auf Steam
- Browserversion bleibt als kostenlose Version/Demo online
- Launch-Trailer, Patchnotes, Ankündigung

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
