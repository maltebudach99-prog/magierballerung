# Spieltest-Feedback und Beschlüsse für Patch 0.4

Stand: 01.12.2026. Wird beim Planen von 0.4 (`docs/patch-0.4-plan.md`) übernommen; danach kann diese Datei gelöscht werden.

## 1. Ultimative Fähigkeiten werden zur letzten Wahl im Talentbaum (alle Klassen)
Beschluss des Nutzers: Bei **allen Klassen** ist die ultimative Fähigkeit eine der letzten Möglichkeiten in den Talentbäumen – nicht mehr automatisch mit einer Stufe frei.

Empfohlene Umsetzung (im 0.4-Plan bestätigen lassen):
- Jede Klasse hat **genau eine Ultimative**.
- Sie steht auf **Ebene 6 jedes Baums als 4. Wahl neben den drei Schlüsselsteinen**. Da nur ein Baum Ebene 6 erreicht (max. 18 pro Baum, 30 gesamt), entscheidet man: **Schlüsselstein oder Ultimative**.
- Eigener **Ultimativ-Platz** (5. Fähigkeits-Taste, Touch/Controller mitdenken), damit keine normale Fähigkeit ihren Platz verliert.
- Porträt-Einblendung beim Auslösen (siehe `docs/art-direction.md`).
- Zuordnung:
  - Nekromant: **Schattenmonarch** (heute Fähigkeit mit Stufe 18) → wird Ultimative.
  - Bestienzähmer: vorhandene Ultimative prüfen (sonst festlegen).
  - Magier, Krieger, Waldläufer: Ihre Stufe-18-Fähigkeiten (Schwarzes Loch, Hinrichtung, Frostpfeil) sind keine echten Ultimativen. Vorschlag: Magier → Schwarzes Loch wird Ultimative; Krieger und Waldläufer bekommen eine neue Ultimative (Ideen: Krieger „Kriegsbanner“ – Banner mit Aura und Schockwelle; Waldläufer „Jagdmond“ – einige Sekunden teilt sich jeder Schuss und durchbohrt). Bleibt eine Stufe-18-Fähigkeit normal, behält die Klasse 8 normale Fähigkeiten.
  - Künftige Klassen (Neunschweif, Paladin, Wellenklinge): Ultimative gleich so planen (`docs/klassen/`).
- Bestehende Spielstände: Wer die Ultimative heute schon nutzt, verliert sie bis zur Ebene 6 – in den Patchnotes klar erklären; ggf. Talentpunkte zurückerstatten, damit man neu verteilen kann.
- Balance: Die Ultimative muss sich mit einem Schlüsselstein messen können (nicht deutlich stärker/schwächer).

## 1b. Wellen-Versatz beim Einfügen des Sturmgipfels
Seit 0.3 hat jede Welt einen `waveOffset` (Welle 1 einer neuen Welt ≈ Welle 13 der vorherigen). Der Sturmgipfel kommt **vor** die MIMO-Dimension (`docs/welten/sturmgipfel.md`). Deshalb bekommt der **Sturmgipfel den bisherigen Versatz der MIMO-Dimension**, und die **MIMO-Dimension rückt eine Stufe weiter** (+12). Nicht einfach `waveOffset 72` für den Sturmgipfel – das würde ihn schwerer als MIMO machen. Ebenso `scoreFactor` und Lebensfaktor (Variante B: +6 % je Welt) für beide Welten neu einordnen; Folgen für Spielstände in MIMO prüfen.

## 2. Nekromant: Seelenklinge zu stark
Problem aus dem Spieltest: „Seelenklinge“ (`nw_soulBlade`, Schattenkrieger Ebene 4, `js/data/talents.js:698`) macht jeden Normalangriff-Kill dauerhaft zum Schattendiener → riesige Armee fast ohne Aufwand.

Beschluss:
- **Der Effekt wandert auf den Schattenmonarchen:** Während der Schattenmonarch aktiv ist, werden Gegner, die du mit dem Normalangriff tötest, sofort zu Schattendienern (8 s). Harte Diener-Obergrenze gilt weiter.
- **Seelenklinge bekommt einen neuen Effekt** (Name bleibt). Auswahl offen, Empfehlung A:
  - A „Seelenraub“: Normalangriff-Kills heilen 2 % Leben und geben 3 Mana (Durchhalten).
  - B „Schattenmal“: Normalangriffe markieren 4 s, markierte Gegner nehmen +15 % Schaden von dir und deinen Dienern.
  - C „Seelenschnitt“: Jeder 5. Normalangriff entlädt einen Schattenbogen nach vorne.
- Spielstände: Wer einen Punkt in der Seelenklinge hat, bekommt ihn einmalig zurück (Effekt ändert sich komplett), Hinweis beim ersten Start + Patchnotes.
