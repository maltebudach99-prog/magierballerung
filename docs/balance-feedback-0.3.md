# Balance-Feedback aus Spieltests (für Patch 0.3, Etappe E)

Quelle: Spieltests des Nutzers und seiner Freunde (01.12.2026). Wird in Etappe E umgesetzt; danach kann diese Datei gelöscht werden.

**Ergebnis: Das Spiel ist zu leicht.** Zwei Ursachen:

## 1. Weltwechsel (wichtigstes Problem)
Jede Welt startet bei Welle 1, der Welt-Faktor (`difficulty` in `js/data/worlds.js`) gleicht das nicht aus:

| | Gegnerschaden | Gegnerleben |
|---|---|---|
| Welt 1, Welle 10 (Boss) | ×1,50 | ×2,26 |
| Welt 2, Welle 1 | ×1,25 | ×1,35 |

Mit Stufe 20 in Welt 2 ist man viel zu stark – der Anfang jeder neuen Welt ist immer am leichtesten.

**Vorschlag:** Wellen-Versatz pro Welt als Datenwert in `worlds.js` (z. B. Welt 2 rechnet ab Welle 11, Welt 3 ab 21 …), eingerechnet in `waves.scalingFor`. Die bisherigen `difficulty`-Faktoren entsprechend verkleinern (keine doppelte Steigerung).
- Ziel: Welle 1 einer neuen Welt ist etwas gefährlicher als Welle 10–15 der vorherigen Welt.
- Gilt für Leben **und** Schaden; Bosse mit einrechnen (`bossHpPerWave`).
- Sturmgipfel (`docs/welten/sturmgipfel.md`, Patch 0.4) mitdenken.

## 2. Standardgegner machen zu wenig Schaden
Schaden wächst nur linear (`damagePerWave` 0.055 in `js/data/waves.js`), Spielerstärke wächst über mehrere Quellen multiplikativ.

**Vorschlag:** Grundschaden der Standardgegner +25 %, `damagePerWave` 0.055 → 0.075.
- Bosse/Mini-Bosse beim Grundschaden vorerst unverändert (falls `enemyDamage` in `balance.js` auch Bosse trifft: getrennten Wert vorschlagen, ohne doppeltes System).

| Welle | Heute | Neu |
|---|---|---|
| 1 | ×1,00 | ×1,25 |
| 10 | ×1,50 | ×2,09 |
| 25 | ×2,32 | ×3,50 |
| 50 | ×3,70 | ×5,84 |

## Vor dem Umsetzen zeigen
- Tabelle Gegnerschaden und -leben alt → neu für jede Welt bei Welle 1, 10 und 25.
- Kurve über alle Welten hintereinander: kein Absturz mehr beim Weltwechsel.
- Wie viele Treffer eines Standardgegners hält ein typischer Spieler je Klasse beim Betreten jeder Welt aus? Ziel: mehr Druck, aber keine Ein-Treffer-Tode durch normale Gegner.
- Folgen für bestehende Spielstände (wer mitten in einer Welt steht) – in den Patchnotes klar erwähnen.

Umsetzen erst nach OK des Nutzers. Tests nicht mit festen Zahlen, Werte aus den Daten lesen. Patchnotes (Kategorie Balance), z. B. „Neue Welten sind ab der ersten Welle eine echte Herausforderung“, „Gegner sind gefährlicher“.
