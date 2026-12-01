# Prompts für Patch 0.3 (Claude Code in VS Code)

Alle Prompts zu Patch 0.3 in der Reihenfolge, in der sie benutzt werden. Jeden Block komplett kopieren.

Ablauf: **neue Sitzung → Start-Prompt → Etappen-Prompt → am Ende Übergabe aktualisieren**.

---

## 0. Start-Prompt (zu Beginn jeder neuen Sitzung)

```text
Neue Sitzung. Lies nur docs/uebergabe.md und sag mir in 3–5 Zeilen den Stand und den
nächsten Schritt. Lies sonst nichts, bis eine Aufgabe es braucht – dann gezielt
(suchen, nur betroffene Zeilen). Warte danach auf meine Aufgabe.
Fahrplan: docs/roadmap.md beachten. Neue Systeme so bauen, dass sie zu späteren Patches passen (Mehrsprachigkeit, Controller, Desktop-Version). Nach jedem veröffentlichten Patch den Status in der Roadmap aktualisieren.
```

---

## 1. Plan für 0.3 ✔ erledigt

```text
Wir starten Patch 0.3 auf patch/0.3. Erst nur Analyse und Plan, kein Spielcode.
Lies dafür gezielt (Grep, nur betroffene Stellen) – nicht ganze Dateien auf Vorrat.

Erstelle docs/patch-0.3-plan.md (knapp, wie der 0.2-Plan) mit Etappen:
A Mehrsprachigkeit (Grundlage)
B Verbündete mit Leben + 9 Original-Talente zurück
C Klassen-Meisterschaft + 3. Talentseite
D Speicherstand-Export/-Import
E Balance, Bugfixes, Patchnotes
Pro Etappe: Ziel, betroffene Dateien, Speicher-Änderung ja/nein, Tests, Aufwand, Risiken.

Vorgaben:
A – Funktion G.t('schlüssel', {werte}) + js/data/lang/de.js (Deutsch bleibt Standard, Fallback
    immer Deutsch). In A nur Grundsystem + Menüs/HUD/Meldungen umstellen; große Datendateien
    (talents, abilities, items, quests, enemies) später bereichsweise in eigenen kurzen Sitzungen.
    Neue Texte ab sofort nur noch über G.t(). Sprachschalter erst sichtbar, wenn eine Sprache
    vollständig ist (geplant 0.9). Nur Anzeige-Texte auslagern, keine IDs/Speicherschlüssel.
B – Gegner wählen auch Verbündete als Ziel (Regeln: Nähe, Bedrohung, Boss bevorzugt Spieler?),
    Lebensbalken für Bestie/Diener, Tod + Rückkehr (Bestie nach Zeit, Diener weg), Talent-Werte
    für Verbündete. Danach die 9 Original-Talente aus docs/talentkatalog-0.2.md statt der
    Gegenvorschläge (Liste in docs/uebergabe.md). Leistung bei vielen Dienern beachten.
C – Meisterschaft pro Klasse (alle 5), unbegrenzt; Note D–S am Laufende (Welle im Verhältnis
    zur Welt, Kills, wenig Schaden, Bosse) – zuerst definieren, was ein "Lauf" ist und wann er
    endet, Notenformel mit Beispielen. Stufe 1–4 nur XP, ab 5 zusätzlich Marken (1/Stufe bis 10,
    dann 2). Marken über Saison-Meilensteine (4 Wochen, der Reihe nach): 1× B + 4 Läufe → 1;
    1× A + 4 → 1; 1× S + 4 → 2; 1× S + 4 → 2 + Klassentitel bis Saisonende; danach wiederholbar
    3× S + 7 → 1. Saisonende: Marken/Meilensteine zurück, Stufe/XP bleiben; übersprungene Saisons
    und zurückgestellte Uhr abfangen. Belohnungen: Abzeichen (Bronze, Silber, Gold, Kristall,
    MIMO-Kosmos ab 10), Glüglü/Kisten, permanente Boni max. +5 % gesamt (über Player-Getter),
    3. Talentseite (pages in talents.js). Titel über das bestehende Titelsystem (quests.js).
    Anbindung nur über G.EventBus. Übersicht im Klassenmenü.
D – Export als Datei (Download) und als kopierbarer Text (für Handy), Import mit Prüfung +
    Migration, Bestätigungsdialog vor dem Überschreiben, Sicherung des alten Stands.
    Format so wählen, dass es später als Steam-Speicherdatei taugt.
E – Bugs aus docs/uebergabe.md (summons.js:194 gezähmte Gegner, Namensdopplungen Schildstoß/
    Klingensturm für spätere Klassen umbenennen), Balance nach meinem Spieltest, Patchnotes.

Am Ende: offene Entscheidungen für mich als nummerierte Liste mit deiner Empfehlung,
Plan committen, docs/uebergabe.md (Nächste Schritte) aktualisieren, dann warten.
Fahrplan: docs/roadmap.md beachten. Neue Systeme so bauen, dass sie zu späteren Patches passen (Mehrsprachigkeit, Controller, Desktop-Version). Nach jedem veröffentlichten Patch den Status in der Roadmap aktualisieren.
```

---

## 2. Entscheidungen zum Plan ✔ erledigt

```text
Entscheidungen zum 0.3-Plan:
1. Ja. Zusätzlich: Ein laufender Lauf wird gespeichert und nach Neuladen fortgesetzt.
2. Ja. Zusätzlich: "wenig Schaden" relativ zum eigenen Maximalleben messen (Tank-Klassen nicht
   bestrafen), Kills von Verbündeten zählen für den Spieler.
3. Ja. 4. Ja. 5. Ja.
6. Prestige: übersteht. Zurücksetzen: Meisterschaft bleibt, aber im Zurücksetzen-Dialog ein
   Häkchen "Auch Meisterschaft löschen".
7. Ja.
8. Ja, mit Änderung: Marken werden beim Stufenaufstieg NICHT verbraucht – sie sind dort nur
   Voraussetzung (gesammelte Marken), ausgegeben werden sie nur im Marken-Laden.
9. Ja. 10. Ja. 11. Ja. 12. Ja.
13. Titel jetzt festgelegt (in Datendatei, über G.t()):
    Magier: Erzmagier/Erzmagierin, Krieger: Kriegsherr/Kriegsherrin,
    Waldläufer: Meisterschütze/Meisterschützin, Nekromant: Seelenfürst/Seelenfürstin,
    Bestienzähmer: Rudelkönig/Rudelkönigin.
    Anzeige vorerst mit beiden Formen ("Erzmagier/in"-Stil vermeiden, lieber "Erzmagier / Erzmagierin"),
    eine Auswahl der Form kann später in den Einstellungen kommen.
Bitte in docs/patch-0.3-plan.md übernehmen, committen, docs/uebergabe.md aktualisieren.
Danach mit Etappe A beginnen (neue Sitzung).
Fahrplan: docs/roadmap.md beachten. Neue Systeme so bauen, dass sie zu späteren Patches passen (Mehrsprachigkeit, Controller, Desktop-Version). Nach jedem veröffentlichten Patch den Status in der Roadmap aktualisieren.
```

### Ergänzung zur Planfreigabe ✔ erledigt

```text
Plan ist freigegeben. Zwei Ergänzungen:
- A: ⟦schlüssel⟧ nur, wenn der Text auch in de.js fehlt. Für spätere Sprachen gilt: fehlt dort ein
  Text, wird der deutsche angezeigt (Fallback), nicht die Klammern.
- B: Zielwahl zeitversetzt verteilen (nicht alle Gegner im selben Frame), Bosse wählen immer
  den Spieler.
Bitte kurz im Plan ergänzen, committen, dann Etappe A Teil 1 in einer neuen Sitzung starten.
Fahrplan: docs/roadmap.md beachten. Neue Systeme so bauen, dass sie zu späteren Patches passen (Mehrsprachigkeit, Controller, Desktop-Version). Nach jedem veröffentlichten Patch den Status in der Roadmap aktualisieren.
```

---

## 3. Etappe A Teil 1 – Mehrsprachigkeit: Grundsystem, HUD, Meldungen ✔ erledigt

```text
Wir starten mit Etappe A Teil 1 aus docs/patch-0.3-plan.md: Grundsystem G.t() + js/data/lang/de.js,
dann HUD und Meldungen umstellen. Menüs und Datendateien NICHT in dieser Sitzung.

Hinweise aus dem Plan:
- Texte wortgleich übernehmen, ä/ö/ü/ß erhalten, nur Anzeige-Texte (keine IDs/Speicherschlüssel).
- Fehlender Text: ⟦schlüssel⟧ nur, wenn er auch in de.js fehlt; spätere Sprachen fallen auf Deutsch zurück.
- Kein Sprachschalter sichtbar (erst, wenn eine Sprache vollständig ist).
- Speicherstand ändert sich nicht.
- Neuer Test: jeder verwendete Schlüssel existiert in de.js.
- Dateien gezielt lesen (Grep, nur betroffene Zeilen), Tests nur über tests/run-tests.ps1 für betroffene Seiten.

Danach: Commit über publish.ps1, docs/uebergabe.md aktualisieren (inkl. Liste der noch nicht
umgestellten Bereiche), dann auf Teil 2 warten.
Fahrplan: docs/roadmap.md beachten. Neue Systeme so bauen, dass sie zu späteren Patches passen (Mehrsprachigkeit, Controller, Desktop-Version). Nach jedem veröffentlichten Patch den Status in der Roadmap aktualisieren.
```

## 4. Etappe A Teil 2 – Menüs

```text
Setze Etappe A Teil 2 aus docs/patch-0.3-plan.md um: alle Menüs auf G.t() umstellen.
Datendateien NICHT in dieser Sitzung. Texte wortgleich, Schlüssel-Test laufen lassen,
Commit, docs/uebergabe.md aktualisieren.
Fahrplan: docs/roadmap.md beachten. Neue Systeme so bauen, dass sie zu späteren Patches passen (Mehrsprachigkeit, Controller, Desktop-Version). Nach jedem veröffentlichten Patch den Status in der Roadmap aktualisieren.
```

## 4b. Texte nachziehen (bei Bedarf, je Datendatei eine kurze Sitzung)

Dateinamen in eckigen Klammern austauschen (talents, abilities, items, quests, enemies …).

```text
Stelle nur die Texte aus [js/data/talents.js] auf G.t() um (Schlüssel nach Schema
talent.<id>.name / .desc). Texte wortgleich, nichts anderes ändern. Test für fehlende
Schlüssel laufen lassen, Commit, Liste "noch nicht umgestellt" in docs/uebergabe.md kürzen.
Fahrplan: docs/roadmap.md beachten. Neue Systeme so bauen, dass sie zu späteren Patches passen (Mehrsprachigkeit, Controller, Desktop-Version). Nach jedem veröffentlichten Patch den Status in der Roadmap aktualisieren.
```

---

## 5. Etappe B – Verbündete mit Leben

```text
Setze Etappe B aus docs/patch-0.3-plan.md um (Verbündete mit Leben), in zwei Schritten:
1. System: Zielwahl der Gegner, Lebensbalken, Tod/Rückkehr, Leistung bei vielen Dienern
   (Pool, keine neuen Objekte pro Frame). Commit.
2. Die 9 Original-Talente aus docs/talentkatalog-0.2.md statt der Gegenvorschläge,
   tests/talenttrees.test.html ergänzen. Commit.
Bestehende Spielstände: Talentpunkte in geänderten Talenten zurückerstatten (Migration),
Hinweis beim ersten Start. Neue Texte nur über G.t().
Danach CHANGELOG/Patchnotes, docs/uebergabe.md aktualisieren.
Fahrplan: docs/roadmap.md beachten. Neue Systeme so bauen, dass sie zu späteren Patches passen (Mehrsprachigkeit, Controller, Desktop-Version). Nach jedem veröffentlichten Patch den Status in der Roadmap aktualisieren.
```

Hinweis: Laut Plan behalten die Original-Talente ihre IDs – dann ist keine Rückerstattung nötig.

---

## 6. Etappe C – Klassen-Meisterschaft ✔ erledigt

```text
Setze Etappe C aus docs/patch-0.3-plan.md um (Klassen-Meisterschaft + 3. Talentseite).
Daten js/data/mastery.js, Logik js/systems/mastery.js, nur über G.EventBus angebunden,
Speichern über saveManager.register + Migration. Erst Logik + Tests (Noten, Meilensteine,
Saisonwechsel inkl. übersprungener Saisons und zurückgestellter Uhr), Commit; dann
Notenanzeige am Laufende, Abzeichen im HUD, Übersicht im Klassenmenü, Commit.
Boni max. +5 % gesamt über Player-Getter. Neue Texte nur über G.t().
Danach CHANGELOG/Patchnotes, docs/uebergabe.md aktualisieren.
Fahrplan: docs/roadmap.md beachten. Neue Systeme so bauen, dass sie zu späteren Patches passen (Mehrsprachigkeit, Controller, Desktop-Version). Nach jedem veröffentlichten Patch den Status in der Roadmap aktualisieren.
```

---

## 7. Etappe D + E zusammen – Export/Import, Bugs, Balance (als Nächstes)

Tipp: Wenn die Sitzung nach C schon lang ist, vorher neue Sitzung + Start-Prompt.

```text
Weiter mit Etappe D, danach direkt Etappe E (beide aus docs/patch-0.3-plan.md).

## Etappe D – Speicherstand-Export/-Import
- Neu: Import aus Datei, .mbsave-Datei mit Prüfsumme und Vorschau; alte Text-Exporte bleiben lesbar.
- Vor dem Überschreiben Bestätigungsdialog + automatische Sicherung des alten Stands.
- Legendär/MIMO dürfen dabei nie verloren gehen. Neue Texte nur über G.t().
- Tests: Export → Import ergibt denselben Stand; kaputte/manipulierte Datei wird abgelehnt;
  0.0-, 0.1- und 0.2-Stände lassen sich importieren.
- Danach: Commit, CHANGELOG/Patchnotes, docs/uebergabe.md aktualisieren.

## Etappe E – Bugs, Balance, Patchnotes
1. Bugs aus docs/uebergabe.md beheben (summons.js:194 gezähmte Gegner als Schattendiener,
   Namensdopplungen Schildstoß/Klingensturm für spätere Klassen umbenennen) – je ein Commit.
2. Balance nach dem Spieltest-Feedback in docs/balance-feedback-0.3.md
   (Weltwechsel-Absturz + zu wenig Gegnerschaden):
   - Erst die dort geforderten Tabellen und Prüfungen zeigen (alt → neu je Welt bei Welle 1/10/25,
     Kurve über alle Welten ohne Absturz, Treffer bis zum Tod je Klasse, Folgen für bestehende
     Spielstände).
   - DANN ANHALTEN und auf mein OK warten. Erst danach umsetzen.
   - Nur über Daten (worlds.js, waves.js, balance.js), keine doppelten Systeme, Tests ohne feste Zahlen.
3. Patchnotes 0.3 vollständig und spielerfreundlich prüfen (Balance-Änderungen klar erwähnen,
   auch dass laufende Welten nach dem Patch schwerer sein können).
4. docs/balance-feedback-0.3.md löschen, docs/uebergabe.md aktualisieren.
Nicht veröffentlichen – erst auf "Patch hochladen".
Fahrplan: docs/roadmap.md beachten. Neue Systeme so bauen, dass sie zu späteren Patches passen (Mehrsprachigkeit, Controller, Desktop-Version). Nach jedem veröffentlichten Patch den Status in der Roadmap aktualisieren.
```

### Alternative: nur Etappe E (falls D getrennt läuft)

```text
Setze Etappe E aus docs/patch-0.3-plan.md um. Für die Balance gilt das Spieltest-Feedback in
docs/balance-feedback-0.3.md (Weltwechsel-Absturz + zu wenig Gegnerschaden): erst die dort
geforderten Tabellen und Prüfungen zeigen, auf mein OK warten, dann umsetzen. Danach
docs/balance-feedback-0.3.md löschen, Patchnotes ergänzen, docs/uebergabe.md aktualisieren.
Fahrplan: docs/roadmap.md beachten. Neue Systeme so bauen, dass sie zu späteren Patches passen (Mehrsprachigkeit, Controller, Desktop-Version). Nach jedem veröffentlichten Patch den Status in der Roadmap aktualisieren.
```

---

## 8. Veröffentlichen

Wenn alles fertig ist, einfach schreiben:

```text
Patch hochladen
```

Der Ablauf (alle Tests, Version + CHANGELOG, Zusammenfassung, auf „Ja“ warten, Release + Tag, neuer Branch `patch/0.4`) steht in der CLAUDE.md. Danach Übergabe aktualisieren lassen und für 0.4 eine neue Sitzung starten.

---

## Übergabe am Ende einer Sitzung (falls vergessen)

```text
Bitte docs/uebergabe.md jetzt kurz aktualisieren (Stand, was fertig ist, nächste Schritte,
bekannte Baustellen) und committen. Danach nichts Weiteres.
```
