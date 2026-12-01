# Weltentwurf: Sturmgipfel (Patch 0.4)

Status: **gesetzt** für Patch 0.4 (zusammen mit der Controller-Steuerung).

## Einordnung
- Neue Welt **zwischen Kristallhöhlen und MIMO-Dimension** – Reise: aus den dunklen Höhlen hinauf über die Wolken, von dort in den Kosmos (MIMO).
- Freischaltung: Endboss der Kristallhöhlen besiegt. Die MIMO-Dimension wird danach über den Sturmgipfel freigeschaltet.
- **Bestandsschutz:** Wer die MIMO-Dimension schon freigeschaltet hat, behält den Zugang (Migration).
- Belohnungsstufe zwischen Kristallhöhlen (2,6) und MIMO (3,5), Vorschlag ca. 3,0 – Werte in `js/data/worlds.js`.

## Optik (siehe `docs/art-direction.md`)
- Schwebende Felsinseln über einem Wolkenmeer, Sturmwolken in Schiefer- und Dunkelblau.
- Gelbweiße, violett schimmernde Blitze, Windstreifen über dem Boden, Steinsäulen mit Blitzrunen.
- Dramatisch, aber farblich neu (kein „hell-freundlich“).
- Warnungen in Rot/Orange (für Gegner reserviert), Blitze selbst gelbweiß.
- Eigene Weltoptik in `equipmentLook.js` (Items mit Herkunft Sturmgipfel: Blitzadern, Gewitterglühen).

## Welt-Besonderheiten (immer mit Vorwarnung)
- **Windböen:** sichtbare Windstreifen ziehen auf, dann schiebt eine Böe alles leicht in eine Richtung (Gegner und Spieler).
- **Blitzeinschläge:** Warnkreise am Boden, kurz danach Einschlag – trifft auch Gegner (man kann sie hineinlocken).
- Offen: immer aktiv oder erst ab höheren Wellen (beim Planen entscheiden).

## Gegner
| Gegner | Verhalten |
|---|---|
| Funkenwicht | klein, schnell, explodiert in einer Blitzentladung, die auf Nachbarn überspringt |
| Windgeist | Zickzack-Flieger, stößt den Spieler beim Treffer weg |
| Sturmharpyie | vorhandene Harpyie wiederverwenden |
| Donnerschamane | hält Abstand, ruft Blitzeinschläge auf die Spielerposition (Warnkreis) |
| Blitzgolem | langsam, gepanzert, Bodenschlag mit elektrischem Ring |
| Gewitterwolke | schwebt über dem Feld, markiert Linien, entlang derer Blitze einschlagen |

## Mini-Bosse
- **Zyklonwächter (Wind):** Steinwächter mit Windmantel. Erschafft wandernde Tornados, die anziehen; stürmt im Wirbel heran; saugt alles zu sich und stößt es mit einer Druckwelle weg.
- **Blitzschmied (Elektro):** Zwergen-Schmied aus Gewitterstein. Rammt Blitzstäbe in den Boden, die sich zu Stromwänden verbinden – Stäbe zerstören, bevor man eingesperrt ist. Hammerschlag mit Funkenregen.

## Endboss: Sturmfürst Aeryx (Donnervogel, Wind + Elektro)
Riesiger Sturmvogel, schiefergraues Gefieder mit gelbweißen Blitzadern, leuchtende Augen. **Der große Wächter vor der MIMO-Dimension** – besonders stark, Schwierigkeit zwischen Kristallwächter und MIMO-Wächter (Werte in den Daten, nach Spieltest anpassen). Boss-Einblendung zu Beginn.

### Phasen
1. **Himmelsjagd:** kreist am Rand, Sturzflug quer über das Feld (Vorwarnlinie), Flügelschläge erzeugen Böen.
2. **Gewitter (ab 60 % Leben):** Himmel verdunkelt sich; malt Blitzmuster (Linien, Kreuze, Spiralen) auf den Boden, die gleichzeitig einschlagen; Federhagel im Kreis.
3. **Auge des Sturms (ab 25 % Leben):** Sturmwand dreht sich um die Arena und zieht sich zusammen; in der ruhigen Mitte ist er verwundbar.

### Fähigkeiten über die ganze Karte
| Fähigkeit | Wirkung | Fairness |
|---|---|---|
| Himmelsriss | Blitzregen auf der ganzen Karte | wenige markierte, gut sichtbare Ruhepunkte |
| Großer Sturmruf | Orkan über die ganze Karte, schiebt stark in eine Richtung, fliegende Trümmer | Richtungspfeile + Windstreifen vorher |
| Donnernetz | Blitzlinien als Gitter mit Lücken quer über die Arena | Gitter erscheint zuerst als Warnlinie |
| Gewitterherz (nur Phase 3) | Sturmwand zieht sich zusammen, Himmelsriss-Wellen rücken nach | Mitte bleibt ruhig |

**Fairness-Regel:** Fähigkeiten über die ganze Karte haben eine längere Vorwarnung (ca. 1–1,5 s) und immer einen erkennbaren Ausweg. Treffen nur bei Unaufmerksamkeit.

### Belohnung
- **Jeder Sieg:** deutlich erhöhte Chance auf eine **MIMO-Waffe** (Vielfaches der normalen MIMO-Chance – vorher heutige Chancen prüfen und konkreten Wert vorschlagen).
- **Erstsieg:** garantiert legendär + erhöhte MIMO-Chance.
- **Transparenz:** Chance im Weltenmenü anzeigen, aus derselben Zahl, mit der gewürfelt wird (wie `shop.effectiveChances()`).
- MIMO-Waffen sind geschützt (`protected: true`), nie automatisch verkauft/gelöscht.
- Waffen vom Sturmgipfel bekommen über ihre Herkunftswelt automatisch den Sturm-Look.

## Technik
- Vorhandene Gegneraktionen wiederverwenden: explode, charge, shoot, slam, spiral, barrage, summon, nova, blink.
- **Neue Aktionsarten** (in `js/systems/enemyAI.js` + Warnanzeige in `js/entities/enemyVisuals.js`): Blitzeinschlag am Boden (Warnkreis), Blitzlinie, wandernder Tornado, Windböe (Schieben), Blitzstäbe mit Stromwänden, kartenweite Muster mit Ruhepunkten. Jede Aktion mit `windup` ≥ 0,2 s (kartenweit ca. 1–1,5 s).
- Neue Gegner nur als Daten in `js/data/enemies.js`, Wellen-Balance über `js/data/waves.js`.
- Speichern: neue Welt in Weltfortschritt + Migration (Bestandsschutz MIMO).
- Neue Texte über `G.t()`.
- Namen (Aeryx, Zyklonwächter, Blitzschmied) sind Arbeitstitel.
