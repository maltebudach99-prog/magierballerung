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

## 1c. Spieltest nach 0.3: immer noch zu leicht + zu viele legendäre Items
Rückmeldung aller Tester (01.12.2026): Trotz der 0.3-Balance ist das Spiel **für alle noch zu einfach**, und die **Drop-Rate legendärer Items ist zu hoch**.

Beobachtung im Code (`js/data/items.js:131–138`, `js/systems/itemGenerator.js:145`):
- Endboss: 3 Drops, je ca. 50 % legendär (Gewicht 5000 von ~10 000) → ca. 1,5 Legendäre pro Boss.
- Mini-Boss: 2 Drops, je ca. 29 % legendär. Elite: 60 % Drop, davon ca. 11 % legendär.
- Welt-`rarityBoost` erhöht Legendär zusätzlich um `boost × 1,5` (MIMO-Welt: ×2,5).
- Beide Probleme hängen zusammen: Viele Legendäre (Werte ×1,9) machen den Spieler stark → das Spiel wirkt leichter.

Vorschlag (Reihenfolge wichtig):
1. **Erst Legendär-Quellen senken**, dann neu messen. Startwerte: Legendär-Gewichte aller Gegnerarten ca. ×0,35 (z. B. normal 200 → 70, Elite 1100 → 400, Mini-Boss 2900 → 1000, Boss 5000 → 1800; Rest geht an Episch), Welt-Boost für Legendär ×1,5 → ×1,0. MIMO-Gewichte unverändert.
2. Alle Quellen mitprüfen: Gegner-Drops, Kisten im Shop (Chancen transparent über `shop.effectiveChances()`), Crafting, Erstsieg-Belohnungen, Quests/Meisterschaft.
3. Ziel festlegen und messen: Legendär soll etwas Besonderes sein – Richtwert **ca. 1 legendäres Item pro 10 Wellen** (ein Boss-Zyklus) im Durchschnitt, statt mehrerer.
4. **Danach** die Schwierigkeit nachziehen, falls weiter zu leicht: Startwerte `balance.js` enemyHp 1 → 1,2, enemyDamage 1 → 1,15; Heilkugel 20 % → 15 % prüfen. Tabelle alt → neu zeigen.
5. Bestehende Legendäre bleiben natürlich erhalten (geschützt) – nur künftige Drops werden seltener.
6. Idee für später (nicht 0.4): Schwierigkeitsgrade (Normal / Schwer / Albtraum) – auf Steam beliebt.

Empfehlung: als **Hotfix 0.3.1** vorziehen (nur Datenwerte), damit Live-Spieler nicht bis 0.4 warten.

## 2. Nekromant: Seelenklinge zu stark
Problem aus dem Spieltest: „Seelenklinge“ (`nw_soulBlade`, Schattenkrieger Ebene 4, `js/data/talents.js:698`) macht jeden Normalangriff-Kill dauerhaft zum Schattendiener → riesige Armee fast ohne Aufwand.

Beschluss:
- **Der Effekt wandert auf den Schattenmonarchen:** Während der Schattenmonarch aktiv ist, werden Gegner, die du mit dem Normalangriff tötest, sofort zu Schattendienern (8 s). Harte Diener-Obergrenze gilt weiter.
- **Seelenklinge bekommt einen neuen Effekt** (Name bleibt). Auswahl offen, Empfehlung A:
  - A „Seelenraub“: Normalangriff-Kills heilen 2 % Leben und geben 3 Mana (Durchhalten).
  - B „Schattenmal“: Normalangriffe markieren 4 s, markierte Gegner nehmen +15 % Schaden von dir und deinen Dienern.
  - C „Seelenschnitt“: Jeder 5. Normalangriff entlädt einen Schattenbogen nach vorne.
- Spielstände: Wer einen Punkt in der Seelenklinge hat, bekommt ihn einmalig zurück (Effekt ändert sich komplett), Hinweis beim ersten Start + Patchnotes.
