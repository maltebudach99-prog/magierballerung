# Patch 0.2 – Talente & Klassen-Meisterschaft: Analyse und Plan

Stand: 30.11.2026 · Branch `patch/0.2` · reines Planungsdokument, noch kein Spielcode geändert.
Grundlage: [Talentkatalog](talentkatalog-0.2.md) (225 Talente, 5 Klassen × 3 Bäume × 6 Ebenen).

---

## 0. Voraussetzungen

| Prüfung | Ergebnis |
|---|---|
| `main` enthält 0.1 | ✔ `G.VERSION = '0.1'` auf `main` (Commit 85b98df) |
| Tag `v0.1` | ✔ zeigt auf 85b98df (= `main`), `v0.0` auf c6e7bb7 |
| Branch `patch/0.2` | ✔ von `main` angelegt, 1 Commit voraus (nur CLAUDE.md + publish.ps1), 0 zurück |
| Ausgangstests | ✔ **260 / 260** (abilities 28, balance 7, classes 21, crafting 18, enemies 32, game 15, items 26, patchnotes 10, polish 22, quests 19, release 8, save 20, shop 15, worlds 19) |

Hinweis: Lokal gibt es kein Git, „auf den Branch wechseln“ heißt hier: `publish.ps1` lädt nach `patch/0.2` (`$devBranch`).

---

## 1. Bestandsaufnahme

### 1.1 Fähigkeitensystem heute

**Daten** (`js/data/abilities.js`): pro Klasse 8 Fähigkeiten mit `unlockLevel` (2, 3, 5, 7, 9, 12, 15, 18), `type` (Baustein), `params` (Werte auf Rang 1), `perRank` (pro weiterem Rang; `damage`/`cooldown` relativ, alles andere additiv), `milestones` auf Rang 3 und 5 (`changes` werden mit `applyChanges` eingemischt: Zahlen addiert, Objekte zusammengeführt, `effects` ersetzt). Dazu `basicUpgrades` (Normalangriff, Meilensteine auf Rang 2/3/5) und `branches` (nur Nekromant: Armee / Schattenkrieger / Herrscher als Überschriften).

**Logik** (`js/systems/skillTree.js`):
- Punkte: `totalPoints = Stufe − 1` (1 Punkt pro Stufe ab Stufe 2), `spentPoints = Summe aller Ränge + basicRank`.
- `learn(id)`: +1 Rang (max. 5), wenn freigeschaltet (`unlockLevel ≤ Stufe`) und Punkt frei. Rang 1 legt die Fähigkeit automatisch auf einen freien der **4 Plätze** (Tasten 1–4 / Q E R F).
- `upgradeBasic()`: Normalangriff-Rang 0…5, kostet ebenfalls Punkte.
- `respec()`: alles zurück (wird bei Prestige aufgerufen).
- Werte: `computeAbilityStats(def, rang)` = params → perRank → Meilensteine → Abklingzeit ≥ 0,5 s (gecacht).
- Volles Ausbauen kostet 8 × 5 + 5 = **45 Punkte** → erst ab Stufe 46 alles maximal.

**Ausführung** (`js/systems/abilities.js`): `tryCast` prüft Platz, Bewegung, Abklingzeit, Mana (× `getManaCostMultiplier`), führt den Baustein aus, setzt Abklingzeit × `getCooldownMultiplier`. Buffs werden jeden Tick in `player.buffs` zusammengerechnet (`_recomputeBuffs`).

**Menü** (`js/ui/skillTreeMenu.js`, Taste K): Plätze oben, Normalangriff-Karte, Fähigkeitskarten mit Rang, nächstem Meilenstein, „Lernen“ und Platz-Knöpfen; beim Nekromanten nach Richtung gruppiert. Beim Bestienzähmer gibt es (noch) keine Richtungen.

### 1.2 Vorhandene Bausteine und Effekte

| Baustein | Wichtige Werte |
|---|---|
| `projectile` | count/spread, pierce (−1 = unendlich), splashRadius, guaranteedCrit, extraCritMult, effects |
| `chain` | jumps, jumpRange |
| `nova` | radius, knockback |
| `zone` | target mouse/self, follow, delay, delaySpread, ticks, interval, pull, finalDamage, visual |
| `beam` | ticks, interval, length, width |
| `melee` | range, arc, hits, strikeInterval, executeThreshold/-Multiplier, resetOnKill |
| `leap` | range, duration, radius, Aufprall (unverwundbar) |
| `dash` | distance, invulnerable, nextAttackCrit, resetAttack |
| `buff` | damageMult, attackSpeedMult, damageTakenMult, moveSpeedMult, lifesteal, healOnCast, minion-/beast-Werte, aura, bossSouls |
| `summon` | raise (Seelen → Diener) / conjure (Schattenritter, Rudelwolf) |
| `command` | Klassenbestie springt aufs Ziel |

**Zustände an Gegnern** (`enemy.applyStatus`): `burn`/`poison`/`bleed` (feste dps, **stapeln nicht** – der stärkste zählt, Dauer wird aufgefrischt), `slow` (Faktor), `stun` (Dauer). Dazu Rückstoß (`knockback`) und Ziehen (`pull` in Zonen). Lebensraub über `player.getLifesteal()`.

**Wichtig:** Schaden über Zeit hängt **nicht** am Spielerschaden (dps steht fest in den Fähigkeitsdaten). Im Spätspiel spielen Brennen, Gift und Blutung deshalb kaum noch eine Rolle.

**Passive MIMO-Effekte** (Sonderlogik in `player.js`/`combat.js`): Sternenregen, Urknall (Auslöser bei Treffer/Krit), Prisma (bei Kill), Kosmischer Schild (alle 10 s ein Treffer abgewehrt), Letzter Widerstand (tödlicher Treffer → 1 Leben), Nebelgang, Sternenfokus, Unendlichkeit (Regeneration). Das sind genau die Muster, die viele Talente brauchen, nur heute als Einzelfälle programmiert.

### 1.3 Wo Spielerwerte zusammenlaufen

Alle Werte laufen über die Getter in `js/entities/player.js`:

| Getter | Quellen |
|---|---|
| `getDamageMultiplier()` | Stufe + Trophäen (`progression`) × Verbesserungen × Ausrüstung (Schaden + Magieschaden bei magischen Klassen) × Begleiter × Prestige × `balance.playerDamage` × Buffs |
| `getAttackSpeedMultiplier()` | Verbesserungen × Ausrüstung × Buffs |
| `getCritChance()` / `getCritMultiplier()` | Klasse + Verbesserungen + Ausrüstung (+ Begleiter + Prestige bei der Chance), max. 95 % |
| `getMoveSpeed()` | Klasse × Verbesserungen × Ausrüstung (+ Nebelgang) × Begleiter × Prestige × Buffs × Verlangsamung |
| `getArmor()` | Klasse + Stufe + Verbesserungen + Ausrüstung + Begleiter |
| `getCooldownMultiplier()` | Verbesserungen × Prestige (× Sternenfokus) |
| `getManaCostMultiplier()` / `getManaRegen()` | Unendlichkeit / Klasse × Verbesserungen |
| `getLifesteal()` | Verbesserungen + Buffs |
| `_computeMaxHp()` / `_computeMaxMana()` | Klasse × Stufe/Trophäen × Prestige × Balance + feste Werte aus Verbesserungen und Ausrüstung |

Verbündete (Begleiter, Diener, Bestie) treffen mit dem Spielerschaden × eigenem Faktor und der Krit-Chance des Spielers, immer mit `noProc`. Ein Talent „+x % Schaden“ stärkt also auch alle Verbündeten.

Talente werden eine **weitere Quelle** in genau diesen Gettern (`player.talents`), wie heute `companion` und `prestige`. So entsteht kein zweites System.

### 1.4 Speichern heute

- Slice `skills`: `{ classId, ranks: { id: rang }, basicRank, slots: [4] }`; beim Laden wird bei zu vielen Punkten alles erstattet.
- Slice `upgrades` (Verbesserungen alle 3 Stufen), `prestige`, `progression` (Stufe, XP, Trophäen, `bossKills`).
- **CURRENT_VERSION = 11** (Schritt 10 → 11: Patchnotes in 0.1).

---

## 2. Offene Fragen – Antworten mit Fundstellen

**Maximalstufe?** Es gibt keine (`js/systems/progression.js` `addXp`: `while (xp >= xpToNext) level++`). XP bis zur nächsten Stufe: `round(30 · Stufe^1,5)` (`js/data/progression.js`). Gesamt-XP bis Stufe L ≈ 12 · L^2,5 (Stufe 20 ≈ 21 000, Stufe 50 ≈ 212 000, Stufe 100 ≈ 1,2 Mio.).

**Wie schnell?** Grobe Hochrechnung aus Wellenbudget, ~4 XP pro Bedrohungspunkt, Belohnung +4 %/Welle, Weltfaktor 1–3,5, Spawn-Takt + Pausen. Effizienz 50–70 % für Tode, Wiederholungen und Menüs.

| Spielzeit (aktiv) | Stufe (vorsichtig – zügig) | Anmerkung |
|---|---|---|
| 1 Stunde | ca. 30 – 37 | Wald bis etwa Welle 30–50 oder erste Welten |
| 5 Stunden | ca. 100 – 150 | Prestige (Stufe 100) meist nach **3–4 h** erreichbar |
| 20 Stunden | mehrere Prestige-Durchläufe | XP sind nicht der Engpass, sondern wie weit man überlebt |

Ehrliche Einschränkung: Das ist eine Obergrenze aus der XP-Formel. In der Praxis begrenzt die Spielerstärke, wie weit man in den Wellen kommt. Echte Spielzeiten wären besser: `stats`/`meta` speichern Spielzeit und Höchststufe. Folge für Talentpunkte: Stufen kommen schnell, deshalb dürfen Punkte nicht zu großzügig sein (siehe 4.2).

**Was setzt Prestige zurück?** `performPrestige()` in `js/main.js` (ab Stufe 100, `js/data/prestige.js`): Stufe/XP → 1, Trophäen, Glüglü (bis auf Startkapital), `upgrades.reset()`, **`skillTree.respec()` (alle Fähigkeitspunkte)**, normale und epische Items und Materialien, Wellenfortschritt aller Welten. Es bleiben Klasse, Legendär/MIMO, Begleiter, Erfolge/Titel, Statistik, Rangliste, `progression.bossKills`.

**Welten/Endbosse:** 6 Welten (`js/data/worlds.js`): Wald → Waldgeist, Vulkan → Dämonendrache, Eis → Frostriese, Schatten → Knochenkönig, Kristall → Kristallwächter, MIMO → MIMO-Wächter. Freischaltung: Boss der Vorwelt besiegt (Welle 10). Endboss alle 10 Wellen, Mini-Boss bei 5, 15, 25 … Erstsiege werden über `worlds.registerBossKill` erkannt; `progression.bossKills` übersteht Prestige.

**Was ist ein „Lauf“?** Ein Ranglisten-Eintrag (`js/systems/leaderboard.js`): Er beginnt bei der Klassenwahl (neuer oder zurückgesetzter Spielstand) oder nach einem Prestige (`leaderboard.startRun`). Er endet **nur** durch das nächste Prestige oder „Zurücksetzen“. Tod (Welle wird neu gestartet) und Weltwechsel beenden ihn nicht. EventBus-Ereignisse: `defeat` (jeder Tod), `prestige`. Ein Laufende-Ereignis gibt es nicht. Für Talente reichen `waveStarted`/`waveCompleted` („1× pro Welle“) und `defeat`.

**Mehrfachkill-Anzeige?** Nein, nirgends vorhanden.

**Titelsystem?** Ja (`js/data/quests.js`): `titles` = Liste id → Text; Herausforderungen und geheime Erfolge geben `reward.title`, Prestige-Stufen ebenfalls (`prestige.titles`). Freigeschaltete Titel stehen in `quests.titles`, der gewählte in `stats.selectedTitle` und wird über dem Spielernamen gezeichnet. Ein Meisterschafts-Titel lässt sich direkt dort anhängen.

**Bosse und Kontrolle** (`js/entities/enemy.js`, `js/systems/abilities.js`):

| Wirkung | normal | stark/Elite | Mini-Boss | Boss |
|---|---|---|---|---|
| Betäubung | 100 % | 100 % | 30 % Dauer | 30 % Dauer |
| Verlangsamung | voll | voll | halbe Stärke | halbe Stärke |
| Rückstoß | 100 % | 50 % | 25 % | 10 % |
| Ziehen (Zone) | 100 % | 100 % | 30 % | 30 % |

⚠ **Jede Betäubung bricht eine angekündigte Aktion (`windup`) ab, auch bei Bossen** ([enemy.js:141](../js/entities/enemy.js)). Talente wie „Peitschenknall: jeder 3. Angriff betäubt 0,3 s“ oder „Frostecho“ könnten Bosse dauerhaft unterbrechen. Das muss vor 0.2-C gelöst werden (Entscheidung 10).

**Gegner mit Rüstung?** Nein. Gegner haben keine Rüstung und keine Schadensminderung, nur Widerstand gegen Kontrolle. Rüstung gibt es nur beim Spieler. „Schwachstelle“ ist im Katalog ohnehin eine Markierung (+10 % Schaden) und braucht keine Gegner-Rüstung.

**Weitere Funde, die Talente direkt betreffen:**
1. **Verbündete haben kein Leben:** Diener, Bestie und Begleiter nehmen keinen Schaden, Gegner greifen sie nicht an (Entscheidung B aus 0.1). Talente zu Dienerleben, Bestienleben, Bestienrüstung, Wiederkehr der Bestie, Schadensabfangen oder Dornenfell der Bestie hätten so keine Wirkung.
2. **Jeder besiegte Gegner (außer Bossen) hinterlässt schon eine Seele, Elite-Gegner auch** (`summons.onEnemyKilled`). „Seelenklinge“ und „Unterwerfung“ ändern deshalb (fast) nichts.
3. **Der Spieler kann nicht betäubt werden** (Gegner verursachen nur Gift und Verlangsamung). „Unaufhaltsam: immun gegen Betäubung“ ist wirkungslos.
4. **Lebensraub gilt auch für Schaden von Verbündeten** (`combat.dealDamage` prüft `getLifesteal()` ohne `noProc`). Ob das gewollt ist, solltest du entscheiden (Entscheidung 13). Für „Seelenband“ relevant.
5. **Schattenschritt:** Die beschriebene „Spur aus Schattenrauch“ ist reine Optik und richtet keinen Schaden an. „Schattenspur (schadet stärker)“ braucht erst eine echte Spur.
6. **Schaden kennt keine Quelle:** `dealDamage` weiß nicht, ob ein Treffer vom Normalangriff, einer Fähigkeit, einem Verbündeten oder einem Effekt kommt. `player.takeDamage` kennt den Angreifer nicht. Beides brauchen viele Talente („Fähigkeitsschaden“, „Nahkampf-Angreifer“, „jeder 3. Normalangriff“).
7. **Kein „eingefroren“:** „Friert ein“ ist heute eine Betäubung. Für Frost-Talente muss „eingefroren = Betäubung durch Eis“ als Zustand erkennbar werden.

---

## 3. Machbarkeit des Talentkatalogs

### 3.1 Legende der Bausteine

Vorhanden: **ST** Statwert über Player-Getter · **FM** Fähigkeitswerte per Daten ändern (`applyChanges`).
Neu (wiederverwendbar, siehe 3.3): **BM** bedingter Schadensmodifikator · **AU** Auslöser (Treffer/Krit/Kill/erlittener Treffer/Wirken/Rolle) · **TO** Todesauslöser am Gegner · **ZN** Zähler „jeder N-te“ · **TK** Takt „alle X s“ · **SG** stapelbare Zustände am Gegner · **SS** Selbst-Stapel mit Verfall · **MK** Markierung/Fluch · **SC** Schild/Absorption · **RE** Rettung 1× pro Welle · **ZS** Spielerzustand (Stillstand, Bewegung, Leben-/Mana-Schwelle, Gegner in der Nähe) · **AR** Aura · **FA** Falle/Mine/Bodenfeld · **GA** gewährte aktive Fähigkeit · **VW** Verwandlung · **KL** Klon · **LA** Ladeanzeige · **UA** Unsichtbarkeit · **EF** „eingefroren“ · **TG** Teilgeschosse/zielsuchend · **VL** Verbündete mit Leben.

„✔“ = nur Daten (vorhandene Bausteine reichen). Risiko: ⚠ = beachten, ✖ = so nicht sinnvoll (Gegenvorschlag in 3.4).

### 3.2 Talenttabelle (alle 225)

#### Magier

| Klasse | Baum | Ebene | Talent | Vorhandener Baustein? | Neuer Baustein nötig? | Risiko/Problem |
|---|---|---|---|---|---|---|
| Magier | Feuer | E1 | Glut | ST | Elementfaktor (fire) | Normalangriff nur mit Feuerwaffe „Feuer“ |
| Magier | Feuer | E1 | Zunder | – | ST Zustandsdauer | ⚠ Brennen skaliert nicht mit Schaden (Entsch. 9) |
| Magier | Feuer | E2 | Flächenbrand | – | TO (brennend) | ⚠ Kettenexplosionen begrenzen |
| Magier | Feuer | E2 | Hitzeschild | ST (Schadensminderung) | ZS „brennender Gegner in 200 px“ | Prüfung nur alle 0,25 s (Leistung) |
| Magier | Feuer | E2 | Flammenspur | FM | FA (Spur) | ⚠ Zonen-Pool (64) – Spur aus wenigen Feldern |
| Magier | Feuer | E3 | Sengende Hitze | – | BM (Krit gegen Brennende) | – |
| Magier | Feuer | E3 | Feuersbrunst | FM | Faktor statt Summand in FM | – |
| Magier | Feuer | E4 | Phönixfeder | (Letzter Widerstand als Vorbild) | RE + Nova | – |
| Magier | Feuer | E4 | Lodernde Wut | – | ZS (Anzahl Brennender) | Zählung im Gegner-Tick, billig |
| Magier | Feuer | E4 | Sternenfall | FM (Abklingzeit) | FA (Lava) | – |
| Magier | Feuer | E5 | Inferno | – | ST Zustands-dps | ⚠ siehe Entsch. 9 |
| Magier | Feuer | E5 | Asche zu Asche | – | BM (Ziel < 50 %) | – |
| Magier | Feuer | E6 | Splitterfeuer | FM | TG (Splitter beim Aufprall) | ⚠ Rang 5 = 3 Feuerbälle → 9 Splitter; Splitter teilen sich nicht weiter |
| Magier | Feuer | E6 | Glutkern | – | SG (Brennen stapelt, Ausbruch) | ⚠ Zustandsmodell umbauen; Ausbruch bei Bossen begrenzen |
| Magier | Feuer | E6 | Sonnenherz | – | TK + „nächster Zauber verstärkt“ | – |
| Magier | Frost | E1 | Klirrende Kälte | – | ST Zustandsdauer (slow) | – |
| Magier | Frost | E1 | Eishaut | ST (Rüstung) ✔ | – | – |
| Magier | Frost | E2 | Splitterfrost | – | EF + BM | – |
| Magier | Frost | E2 | Frostpanzer | – | AU (erlittener Treffer) + Angreifer-Info | ⚠ `takeDamage` kennt den Angreifer nicht |
| Magier | Frost | E2 | Eisgrab | Unverwundbarkeit vorhanden | RE (Schwelle 25 %, 60 s) | – |
| Magier | Frost | E3 | Permafrost | – | BM (gegen Verlangsamte) | – |
| Magier | Frost | E3 | Klarheit | – | ST max. Mana (Faktor) | – |
| Magier | Frost | E4 | Gletscherpfad | FM | FA (Eisfläche) | – |
| Magier | Frost | E4 | Frostbiss | FM (Normalangriff + slow) ✔ | – | – |
| Magier | Frost | E4 | Eissplitter | – | TO (eingefroren) + EF | ⚠ Kettenreaktion begrenzen |
| Magier | Frost | E5 | Winterkern | ST (Abklingzeit) ✔ | – | – |
| Magier | Frost | E5 | Frostblut | – | ST Leben (Faktor) | – |
| Magier | Frost | E6 | Frostecho | Nova vorhanden | ZN | ⚠ „Treffer“ = pro Angriff/Wirken zählen, nicht pro getroffenem Gegner; Boss-Unterbrechung |
| Magier | Frost | E6 | Nullpunkt | – | SG (Verlangsamungen zählen) + EF | ⚠ Bosse 30 % |
| Magier | Frost | E6 | Wintersturm | Zone `follow` | AR + Umschalter mit Manaverbrauch (GA) | ⚠ belegt einen Platz; Taste nötig |
| Magier | Arkan | E1 | Arkane Macht | ST ✔ | – | Beim Magier = allgemeiner Schaden (alles ist magisch) |
| Magier | Arkan | E1 | Manafluss | ST ✔ | – | – |
| Magier | Arkan | E2 | Arkanes Echo | – | AU (Wirken) + Wiederholung | ⚠ nur Schadensfähigkeiten wiederholen |
| Magier | Arkan | E2 | Manaschild | – | SC (aus Mana) | – |
| Magier | Arkan | E2 | Zeitriss | – | AU (Krit) | ⚠ Flächen-Krits: höchstens 1× pro Angriff/Tick |
| Magier | Arkan | E3 | Fokus | ST ✔ | – | – |
| Magier | Arkan | E3 | Weite | FM | Reichweite/Geschwindigkeit global | – |
| Magier | Arkan | E4 | Phasensprung | `dash` | GA (Teleport Richtung Maus) | Fähigkeit braucht freien Platz |
| Magier | Arkan | E4 | Schwerkraftbrunnen | FM | Faktor in FM | – |
| Magier | Arkan | E4 | Überladung | ST | ZS (Mana > 80 %) | – |
| Magier | Arkan | E5 | Arkane Präzision | ST ✔ | – | – |
| Magier | Arkan | E5 | Ruhe | – | ST Manakosten-Quelle | – |
| Magier | Arkan | E6 | Arkane Kaskade | Geschosse | ZN + TG (zielsuchend) | – |
| Magier | Arkan | E6 | Manabrand | ST | ZS (Mana-Füllstand) | ⚠ mit Unendlichkeit (−30 % Kosten) prüfen |
| Magier | Arkan | E6 | Zeitkrümmung | slow vorhanden | TK + Abklingtempo-Faktor | ⚠ sehr stark; alle Gegner = Schleife über Pool |

#### Krieger

| Klasse | Baum | Ebene | Talent | Vorhandener Baustein? | Neuer Baustein nötig? | Risiko/Problem |
|---|---|---|---|---|---|---|
| Krieger | Waffen | E1 | Schwertkunst | ST ✔ | – | – |
| Krieger | Waffen | E1 | Schnelle Klinge | ST ✔ | – | – |
| Krieger | Waffen | E2 | Tiefe Wunden | bleed | AU (Krit) | ⚠ Blutung fest (Entsch. 9) |
| Krieger | Waffen | E2 | Parade | wie Kosmischer Schild | TK + SC + Gegenschlag | – |
| Krieger | Waffen | E2 | Schwungmasse | – | SS | – |
| Krieger | Waffen | E3 | Präzision | ST ✔ | – | – |
| Krieger | Waffen | E3 | Lange Klinge | FM | Reichweitenfaktor | – |
| Krieger | Waffen | E4 | Henker | FM ✔ (executeThreshold) | – | – |
| Krieger | Waffen | E4 | Klingensturm | FM ✔ (pull in Zone) | – | – |
| Krieger | Waffen | E4 | Kettenhieb | FM ✔ (hits +1) | – | – |
| Krieger | Waffen | E5 | Kriegskunst | ST ✔ | – | – |
| Krieger | Waffen | E5 | Waffenmeister | – | Schadensquelle „Fähigkeit“ | – |
| Krieger | Waffen | E6 | Klingenwelle | Geschosse | ZN (Normalangriff) | – |
| Krieger | Waffen | E6 | Siegeszug | – | AU (Kill) | ⚠ Massenkills = Dauerfeuer → max. 3 s pro Sekunde |
| Krieger | Waffen | E6 | Duellant | – | BM (Kategorie) | – |
| Krieger | Schutz | E1 | Eisenhaut | ST ✔ | – | – |
| Krieger | Schutz | E1 | Ausdauer | – | ST Leben (Faktor) | gleich wie Festung (E3) |
| Krieger | Schutz | E2 | Dornenpanzer | – | AU (erlittener Treffer) + Angreifer-Info | ⚠ wie Frostpanzer |
| Krieger | Schutz | E2 | Zweiter Atem | – | RE (Schwelle 30 %) | – |
| Krieger | Schutz | E2 | Bollwerk | – | ZS (Stillstand) | – |
| Krieger | Schutz | E3 | Gegenwehr | – | AU (erlittener Treffer) → Stärkung | – |
| Krieger | Schutz | E3 | Festung | – | ST Leben | Scheinwahl gegenüber E1 „Ausdauer“ (gleicher Wert) |
| Krieger | Schutz | E4 | Unerschütterlich | Spieler-Verlangsamung vorhanden | ST Immunität | – |
| Krieger | Schutz | E4 | Schildstoß | FM | Wirkung beim Wirken (Nova) | – |
| Krieger | Schutz | E4 | Eiserner Wille | FM ✔ (duration) | – | – |
| Krieger | Schutz | E5 | Regeneration | wie Unendlichkeit | ST Lebensregeneration | – |
| Krieger | Schutz | E5 | Stahlhaut | ST ✔ | – | gleich wie Eisenhaut (E1) |
| Krieger | Schutz | E6 | Vergeltung | – | SC (lädt sich) + verzögerte Explosion | – |
| Krieger | Schutz | E6 | Unbeugsam | – | RE + Zeitfenster + Kill-Heilung | – |
| Krieger | Schutz | E6 | Rüstungsschlag | ST | Schaden aus Rüstung | ⚠ Rüstung 80+ → +40 %, Obergrenze prüfen |
| Krieger | Berserker | E1 | Wut | ST ✔ | – | – |
| Krieger | Berserker | E1 | Raserei | ST ✔ | – | – |
| Krieger | Berserker | E2 | Blutrausch | wie Prisma | AU (Kill) | – |
| Krieger | Berserker | E2 | Wilder Ansturm | FM ✔ | – | – |
| Krieger | Berserker | E2 | Rücksichtslos | ST ✔ | – | – |
| Krieger | Berserker | E3 | Lebensraub | ST ✔ | – | ⚠ mit Verbesserungen + Berserkerwut bis ~20 % |
| Krieger | Berserker | E3 | Blutdurst | – | AU (Kill) → Stärkung | ✖ Name schon vergeben (Verbesserung „Blutdurst“) |
| Krieger | Berserker | E4 | Todesmut | – | ZS (fehlendes Leben) | – |
| Krieger | Berserker | E4 | Unaufhaltsam | FM (Dauer) | – | ✖ Spieler kann nicht betäubt werden |
| Krieger | Berserker | E4 | Kriegsschrei | FM | Wirkung beim Wirken (Nova + stun) | – |
| Krieger | Berserker | E5 | Gemetzel | ST ✔ | – | – |
| Krieger | Berserker | E5 | Ungestüm | ST ✔ | – | – |
| Krieger | Berserker | E6 | Blutsturm | – | SG (Blutung stapelt, Ausbruch) | wie Glutkern |
| Krieger | Berserker | E6 | Endlose Wut | – | AU (Kill) → Buff verlängern | Obergrenze 15 s steht im Text ✔ |
| Krieger | Berserker | E6 | Rasende Klingen | – | SS | – |

#### Waldläufer

| Klasse | Baum | Ebene | Talent | Vorhandener Baustein? | Neuer Baustein nötig? | Risiko/Problem |
|---|---|---|---|---|---|---|
| Waldläufer | Treffsicherheit | E1 | Adlerauge | ST ✔ | – | – |
| Waldläufer | Treffsicherheit | E1 | Zugkraft | ST ✔ | – | – |
| Waldläufer | Treffsicherheit | E2 | Schwachstelle | – | AU (Krit) + MK | – |
| Waldläufer | Treffsicherheit | E2 | Ruhige Hand | – | ZS (Stillstand) | – |
| Waldläufer | Treffsicherheit | E2 | Querschläger | Geschosse | AU (Kill) + TG (Abpraller) | – |
| Waldläufer | Treffsicherheit | E3 | Tödlich | ST ✔ | – | – |
| Waldläufer | Treffsicherheit | E3 | Weitschuss | FM | Reichweitenfaktor | – |
| Waldläufer | Treffsicherheit | E4 | Scharfschütze | FM ✔ | – | – |
| Waldläufer | Treffsicherheit | E4 | Durchschlag | FM | global für alle Pfeile | ⚠ pierce −1 (unendlich) darf nicht +1 = 0 werden |
| Waldläufer | Treffsicherheit | E4 | Kopfgeld | – | AU (Kill Elite/Boss) → Stärkung | – |
| Waldläufer | Treffsicherheit | E5 | Konzentration | ST ✔ | – | – |
| Waldläufer | Treffsicherheit | E5 | Kaltblütig | ST ✔ | – | gleicher Wert wie Adlerauge (ok, aber langweilig) |
| Waldläufer | Treffsicherheit | E6 | Tödliche Serie | – | SS | ⚠ bei hoher Krit-Chance fast dauerhaft +100 % |
| Waldläufer | Treffsicherheit | E6 | Sturmköcher | – | ZN + TG | wie Splitterfeuer |
| Waldläufer | Treffsicherheit | E6 | Meisterschuss | guaranteedCrit, pierce | ZN | – |
| Waldläufer | Fallensteller | E1 | Giftmischer | – | ST Zustands-dps | ⚠ Entsch. 9 |
| Waldläufer | Fallensteller | E1 | Sprengsatz | FM | Faktor | – |
| Waldläufer | Fallensteller | E2 | Fangeisen | FM | FA (Falle) + Festhalten | Festhalten als Verlangsamung ~0 (bricht nichts ab) |
| Waldläufer | Fallensteller | E2 | Giftnebel | FM | Bodenfeld beim Aufprall | – |
| Waldläufer | Fallensteller | E2 | Splitterladung | FM | TG | – |
| Waldläufer | Fallensteller | E3 | Lähmgift | – | Gift mit Verlangsamung koppeln | – |
| Waldläufer | Fallensteller | E3 | Sprengmeister | – | BM (Explosionsschaden) | – |
| Waldläufer | Fallensteller | E4 | Minenfeld | Zone | TK + FA (max. 5) | – |
| Waldläufer | Fallensteller | E4 | Ätzend | – | BM (gegen Vergiftete) | – |
| Waldläufer | Fallensteller | E4 | Netzwurf | Zone `net` | Wirkung beim Wirken (Feld hinter dir) | – |
| Waldläufer | Fallensteller | E5 | Seuche | – | ST Zustandsdauer | – |
| Waldläufer | Fallensteller | E5 | Vorrat | ST ✔ | – | – |
| Waldläufer | Fallensteller | E6 | Kettenreaktion | – | TO (durch Explosion gestorben) | ⚠ Leistung: Tiefe ≤ 2, max. N pro Tick |
| Waldläufer | Fallensteller | E6 | Pestbringer | – | TO (vergiftet) | – |
| Waldläufer | Fallensteller | E6 | Fallenmeister | – | AU (Wirken) + FA | ⚠ Fallen-Obergrenze |
| Waldläufer | Wildnis | E1 | Leichtfuß | ST ✔ | – | – |
| Waldläufer | Wildnis | E1 | Zähigkeit | – | ST Leben | ✖ Name schon vergeben (Verbesserung „Zähigkeit“) |
| Waldläufer | Wildnis | E2 | Windläufer | – | AU (Rolle) → Stärkung | – |
| Waldläufer | Wildnis | E2 | Kräuterkunde | – | ST Heilkugel-Faktor (pickups) | – |
| Waldläufer | Wildnis | E2 | Dornenranken | FM ✔ (+ Festhalten) | – | – |
| Waldläufer | Wildnis | E3 | Jäger | – | BM (gegen Verlangsamte) | – |
| Waldläufer | Wildnis | E3 | Fährtenleser | – | ST Aufsammelradius | – |
| Waldläufer | Wildnis | E4 | Sturmwind | FM | Wirkung beim Wirken (Rückstoß-Nova) | – |
| Waldläufer | Wildnis | E4 | Eiszapfen | FM ✔ | – | ✖ ab Rang 5 (Stufe 42) friert Frostpfeil schon 1 s ein |
| Waldläufer | Wildnis | E4 | Wildes Herz | Begleiter-Faktor | ST Begleiterschaden | – |
| Waldläufer | Wildnis | E5 | Elementarpfeile | – | ST Zustands-dps | ⚠ „Frost“ hat kein dps → klären |
| Waldläufer | Wildnis | E5 | Waldgeist | ST ✔ | – | – |
| Waldläufer | Wildnis | E6 | Wirbelsturm | Geschosse | LA (Bewegung) + Tornado-Geschoss | – |
| Waldläufer | Wildnis | E6 | Elementarköcher | effects | ZN + Elementwechsel | – |
| Waldläufer | Wildnis | E6 | Ruhelos | – | ZS (Bewegung) + SS | – |

#### Nekromant

| Klasse | Baum | Ebene | Talent | Vorhandener Baustein? | Neuer Baustein nötig? | Risiko/Problem |
|---|---|---|---|---|---|---|
| Nekromant | Armee | E1 | Dunkle Bindung | ST (Dienerfaktor) ✔ | – | – |
| Nekromant | Armee | E1 | Zähe Knochen | – | VL | ✖ Diener haben kein Leben |
| Nekromant | Armee | E2 | Seelenernte | Seelen-/Rufradius | Talentfaktoren in SummonSystem | – |
| Nekromant | Armee | E2 | Knochenbersten | – | Auslöser „Diener verschwindet“ | – |
| Nekromant | Armee | E2 | Treue über den Tod | FM ✔ (duration) | – | – |
| Nekromant | Armee | E3 | Legion | FM (maxMinions) | – | ⚠ Punkte 1–4 ohne Wirkung (Scheinpunkte) |
| Nekromant | Armee | E3 | Schattenhast | ST ✔ | – | – |
| Nekromant | Armee | E4 | Schattenhauptmann | Diener-Pool | Sondergestalt | ✖ „×3 Leben“ wirkungslos (VL) |
| Nekromant | Armee | E4 | Seelenband | – | AU (Verbündeter trifft) | ⚠ Lebensraub wirkt schon heute über Verbündete |
| Nekromant | Armee | E4 | Opfergabe | – | GA + Diener sprengen | – |
| Nekromant | Armee | E5 | Dunkle Macht | ST ✔ | – | gleicher Wert wie Dunkle Bindung |
| Nekromant | Armee | E5 | Rufende Stimme | FM ✔ | – | – |
| Nekromant | Armee | E6 | Endlose Armee | FM | – | ⚠ Diener bleiben über Wellen (bei Tod/Weltwechsel leeren – vorhanden) |
| Nekromant | Armee | E6 | Schattenflut | FM ✔ | – | – |
| Nekromant | Armee | E6 | Seelenschmiede | conjure | ZN + neue Gestalt (Koloss) | – |
| Nekromant | Schattenkrieger | E1 | Schattenklinge | ST ✔ | – | ⚠ heißt wie Normalangriff/Waffe „Schattenklinge“ |
| Nekromant | Schattenkrieger | E1 | Schattenschnelle | ST ✔ | – | – |
| Nekromant | Schattenkrieger | E2 | Nachtschleier | – | UA (Gegner verlieren dich) | mittlerer Eingriff in enemyAI |
| Nekromant | Schattenkrieger | E2 | Lebensentzug | ST ✔ | – | – |
| Nekromant | Schattenkrieger | E2 | Schattenspur | FM | FA (echte Spur) | ⚠ Spur ist heute nur Optik |
| Nekromant | Schattenkrieger | E3 | Tödlicher Schatten | ST ✔ | – | – |
| Nekromant | Schattenkrieger | E3 | Flinke Schatten | ST ✔ | – | – |
| Nekromant | Schattenkrieger | E4 | Doppelschritt | – | Aufladungen für Fähigkeiten | – |
| Nekromant | Schattenkrieger | E4 | Hinterhalt | FM (nextAttackCrit) | Krit-Faktor für „nächster Angriff“ | – |
| Nekromant | Schattenkrieger | E4 | Seelenklinge | – | – | ✖ jeder Kill gibt schon eine Seele |
| Nekromant | Schattenkrieger | E5 | Nachtklinge | ST ✔ | – | – |
| Nekromant | Schattenkrieger | E5 | Schattenrüstung | ST ✔ | – | – |
| Nekromant | Schattenkrieger | E6 | Schattentanz | conjure | AU (Krit) + KL | – |
| Nekromant | Schattenkrieger | E6 | Klingen der Nacht | Geschosse | ZN | – |
| Nekromant | Schattenkrieger | E6 | Einsamer Schatten | – | Seelen aufsammeln + Schaden je freiem Platz | ⚠ Seelen kann man heute nicht aufsammeln |
| Nekromant | Herrscher | E1 | Dunkle Gelehrsamkeit | – | ST max. Mana | – |
| Nekromant | Herrscher | E1 | Fluchkunde | – | MK (Fluch) | ⚠ „Fluch“ gibt es noch nicht (Fluchfeld = Verlangsamung) |
| Nekromant | Herrscher | E2 | Schwächefluch | – | MK + Gegnerschaden-Faktor | Eingriff in `actionDamage` |
| Nekromant | Herrscher | E2 | Seelenmana | – | AU (Seele erweckt) | – |
| Nekromant | Herrscher | E2 | Würgegriff | FM | Ziehen statt Stoßen | – |
| Nekromant | Herrscher | E3 | Manaquelle | ST ✔ | – | – |
| Nekromant | Herrscher | E3 | Tiefe Flüche | – | BM (gegen Verfluchte) + MK | – |
| Nekromant | Herrscher | E4 | Grauen | – | AR (Verlangsamung) | – |
| Nekromant | Herrscher | E4 | Verdammnis | – | TO (verflucht) | – |
| Nekromant | Herrscher | E4 | Unterwerfung | – | – | ✖ Elite-Gegner werden heute schon zu Dienern |
| Nekromant | Herrscher | E5 | Herrschaft | ST ✔ | – | – |
| Nekromant | Herrscher | E5 | Dunkle Kraft | ST ✔ | – | – |
| Nekromant | Herrscher | E6 | Ewiger Monarch | FM | AU (Kill) → Buff verlängern | wie Endlose Wut |
| Nekromant | Herrscher | E6 | Seelenkrone | – | kreisende Seelen + SS + Explosion | mittel |
| Nekromant | Herrscher | E6 | Totenmarsch | Diener aus Seelen | TO in Aura | ⚠ „deine Aura“ = Schattenmonarch oder Grauen? klären |

#### Bestienzähmer

| Klasse | Baum | Ebene | Talent | Vorhandener Baustein? | Neuer Baustein nötig? | Risiko/Problem |
|---|---|---|---|---|---|---|
| Bestienzähmer | Rudel | E1 | Starke Bande | ST (Bestienfaktor) ✔ | – | – |
| Bestienzähmer | Rudel | E1 | Dickes Fell | – | VL | ✖ Bestie hat kein Leben |
| Bestienzähmer | Rudel | E2 | Rudelführer | FM (packCall count) | – | ⚠ „+1 Rudelwolf“: beim Rudelruf oder dauerhaft? klären |
| Bestienzähmer | Rudel | E2 | Treuer Gefährte | – | VL | ✖ als Schadensminderung umsetzbar (Gegenvorschlag) |
| Bestienzähmer | Rudel | E2 | Schutzinstinkt | command | ZS (Leben < 40 %) | ⚠ Abklingzeit fehlt im Text |
| Bestienzähmer | Rudel | E3 | Alphablut | ST ✔ | – | – |
| Bestienzähmer | Rudel | E3 | Gemeinsame Beute | Ziel der Bestie | BM | – |
| Bestienzähmer | Rudel | E4 | Kriegsbestie | Zeichnung | VL | ✖ Bestie hat keine Rüstung |
| Bestienzähmer | Rudel | E4 | Wiederkehr | – | VL | ✖ Bestie stirbt nie |
| Bestienzähmer | Rudel | E4 | Zwillingsbestie | SummonSystem | zweite Klassenbestie | mittel (`_syncBeast` kennt nur eine) |
| Bestienzähmer | Rudel | E5 | Brutale Bisse | Verbündete kritten mit Spieler-Krit | ST Bestien-Krit-Schaden | – |
| Bestienzähmer | Rudel | E5 | Urkraft | – | VL | ✖ Bestie hat kein Leben |
| Bestienzähmer | Rudel | E6 | Uralte Bestie | beastScale | AU (Kill) + SS, Reset bei Wellenende | – |
| Bestienzähmer | Rudel | E6 | Seelenbund | – | VL | ✖ ohne Bestienleben wirkungslos |
| Bestienzähmer | Rudel | E6 | Rudelsturm | conjure | TK + Sturmangriff in Linie | mittel |
| Bestienzähmer | Jagd | E1 | Jägerblut | ST ✔ | – | – |
| Bestienzähmer | Jagd | E1 | Lange Peitsche | FM | Reichweitenfaktor | – |
| Bestienzähmer | Jagd | E2 | Beute markieren | – | MK (nur Bestienschaden) | – |
| Bestienzähmer | Jagd | E2 | Peitschenknall | stun | ZN | ⚠ Boss-Unterbrechung (Entsch. 10) |
| Bestienzähmer | Jagd | E2 | Durchbohrender Speer | FM ✔ | – | ✖ ab Rang 3 (Stufe 17) durchbohrt der Speer schon alle |
| Bestienzähmer | Jagd | E3 | Jagdinstinkt | ST ✔ | – | – |
| Bestienzähmer | Jagd | E3 | Flinke Hand | ST ✔ | – | – |
| Bestienzähmer | Jagd | E4 | Zangenangriff | commandBeast | AU (Treffer) mit 4 s Abklingzeit | – |
| Bestienzähmer | Jagd | E4 | Blutspur | – | BM (gegen Blutende) | – |
| Bestienzähmer | Jagd | E4 | Jagdfieber | – | AU (Kill) + SS | ⚠ „Tempo“ = Bewegung oder Angriff? klären |
| Bestienzähmer | Jagd | E5 | Reißzahn | ST ✔ | – | – |
| Bestienzähmer | Jagd | E5 | Pirschgang | ST ✔ | – | – |
| Bestienzähmer | Jagd | E6 | Tödliches Gespann | – | ZN über Spieler- und Bestientreffer | ⚠ Verbündetentreffer brauchen eigenen Zählweg (noProc) |
| Bestienzähmer | Jagd | E6 | Spitzenjäger | – | BM (Ziel > 80 %) | stark gegen Bosse am Kampfanfang |
| Bestienzähmer | Jagd | E6 | Jagdhorn | Buff | LA (Kills) + Wutzustand für Verbündete | – |
| Bestienzähmer | Urinstinkt | E1 | Wildheit | ST ✔ | – | ✖ heißt wie Fähigkeit „Wildheit“ |
| Bestienzähmer | Urinstinkt | E1 | Zäh | – | ST Leben | – |
| Bestienzähmer | Urinstinkt | E2 | Urschrei | FM | Wirkung beim Wirken | ⚠ „Befehls-Brüllen“ gibt es nicht → an „Fass!“ hängen? klären |
| Bestienzähmer | Urinstinkt | E2 | Lebensband | – | AU (Kill durch Bestie) | Kill-Quelle für Verbündete nötig |
| Bestienzähmer | Urinstinkt | E2 | Raubtiersinne | ST | ZS (Gegner in 200 px) | – |
| Bestienzähmer | Urinstinkt | E3 | Blutgier | ST ✔ | – | – |
| Bestienzähmer | Urinstinkt | E3 | Reißende Wunden | – | ST Zustands-dps | ⚠ Entsch. 9 |
| Bestienzähmer | Urinstinkt | E4 | Wildes Blut | ST | ZS (Leben < 50 %) | – |
| Bestienzähmer | Urinstinkt | E4 | Dornenfell | – | VL | ✖ Bestie wird nie getroffen |
| Bestienzähmer | Urinstinkt | E4 | Instinkt | FM ✔ | – | – |
| Bestienzähmer | Urinstinkt | E5 | Naturgewalt | – | Schadensquelle „Fähigkeit“ | – |
| Bestienzähmer | Urinstinkt | E5 | Erholung | – | ST Lebensregeneration | – |
| Bestienzähmer | Urinstinkt | E6 | Bestienform | – | GA + VW | groß (Optik, Normalangriff tauschen) |
| Bestienzähmer | Urinstinkt | E6 | Ruf der Wildnis | Diener aus Gegnergestalt | TO (5 % Chance) | – |
| Bestienzähmer | Urinstinkt | E6 | Blutmond | – | SG (Blutung ×3) + Heilung aus dps | – |

**Zusammenfassung:** 63 Talente gehen nur mit Daten (✔), 148 brauchen einen der neuen Bausteine, 14 sind so nicht sinnvoll (✖, davon 9 wegen fehlendem Verbündeten-Leben) und bekommen einen Gegenvorschlag (3.4). Dazu kommen 3 Namensdoppelungen (Blutdurst, Zähigkeit, Wildheit; außerdem „Schattenklinge“ als ⚠) und 2 Scheinwahlen mit gleichem Wert (Festung, Stahlhaut).

### 3.3 Neue, wiederverwendbare Bausteine

Grundidee: **ein** Talent-Effekt-System mit drei Datenarten. Talente sind dann reine Daten, ohne Sonderlogik pro Talent:
- `mods`: Statwerte, optional mit Bedingung.
- `abilityMods`: Fähigkeitswerte ändern.
- `effects`: Auslöser → Wirkung.

Die MIMO-Passiven können später auf dasselbe System umziehen (nicht in 0.2).

| Baustein | Zweck | Genutzt von (Auswahl) | Aufwand |
|---|---|---|---|
| **Talentquelle in Gettern** (ST) | `player.talents.stat(name)` in allen Gettern; neue Werte: Element-, Zustandsdauer-, Zustands-dps-, Reichweiten-, Mana-, Leben-, Regenerations-, Heilkugel-, Aufsammel-, Verbündeten-Faktoren | ~70 E1/E3/E5-Talente | M |
| **Fähigkeits-Modifikator** (FM) | `abilityMods` je Fähigkeit oder global (alle Pfeile, alle Feuer-Fähigkeiten), über `applyChanges` + neue Faktor-Regel (`{ mult: 1.3 }`) | Henker, Kettenhieb, Schwerkraftbrunnen, Durchschlag … | S |
| **Schadensquelle** | `opts.source` (basic/ability/ally/proc/dot), `opts.abilityId`, `opts.element`, Angreifer bei `takeDamage` | fast alle Auslöser | S |
| **Bedingter Schadensmodifikator** (BM) | Schaden/Krit × Faktor, wenn Ziel brennt/verlangsamt/markiert, < 50 %/> 80 % Leben, Elite/Boss, Explosion | ~20 Talente | M |
| **Auslöser** (AU/TO/ZN/TK) | Ereignisse: Treffer, Krit, Kill, Gegnertod mit Zustand, erlittener Treffer, Wirken, Rolle, Welle; Zähler „jeder N-te“, Takt „alle X s“, Abklingzeit pro Effekt | ~80 Talente | L |
| **Wirkungen** | Nova, Zone/Bodenfeld, Geschosse (Splitter, zielsuchend, Abpraller), Heilen, Mana, Abklingzeit verkürzen, Zustand anwenden, Stärkung, Buff verlängern | alle Auslöser | M |
| **Stapel am Gegner** (SG) | Brennen/Blutung/Verlangsamung zählen, Ausbruch bei N Stapeln | Glutkern, Blutsturm, Nullpunkt, Blutmond | M |
| **Selbst-Stapel** (SS) | Zähler am Spieler mit Verfall (Schwungmasse, Rasende Klingen, Tödliche Serie, Jagdfieber, Uralte Bestie) | 8 Talente | S |
| **Markierung/Fluch** (MK) | Gegner-Zustand mit Dauer: erhält mehr Schaden / macht weniger Schaden; sichtbar über Symbol | Schwachstelle, Beute markieren, Flüche | M |
| **Schild/Rettung** (SC/RE) | Absorption (Mana, aufladbar), Trefferabwehr im Takt, „1× pro Welle bei tödlich/unter X %“ | Parade, Manaschild, Vergeltung, Phönixfeder, Eisgrab, Zweiter Atem, Unbeugsam | M |
| **Spielerzustand** (ZS) | Stillstand, Bewegung, Leben-/Mana-Schwelle, Anzahl Gegner/Zustände in der Nähe (alle 0,25 s) | ~12 Talente | S |
| **Aura/Falle** (AR/FA) | Dauer-Zone am Spieler; Fallen/Minen mit Auslösung bei Berührung und Obergrenze; „Festhalten“ als Verlangsamung ~0 | Wintersturm, Grauen, Minenfeld, Fangeisen, Spuren | M |
| **Gewährte Fähigkeit** (GA) | Talent schaltet eine 9. Fähigkeit frei (Phasensprung, Opfergabe, Wintersturm-Umschalter, Bestienform) | 4 Talente | S |
| **Aufladungen** | Fähigkeit mit 2 Ladungen | Doppelschritt | S |
| **Verwandlung** (VW) | Normalangriff und Aussehen für Dauer tauschen | Bestienform | L |
| **Klon** (KL) | über `summons.conjure` mit Spielergestalt | Schattentanz | S |
| **Ladeanzeige** (LA) | HUD-Balken für Energie/Ladungen (nur bei Ereignis neu zeichnen) | Wirbelsturm, Jagdhorn, Vergeltung | S |
| **Unsichtbarkeit** (UA) | Gegner verlieren das Ziel für X s | Nachtschleier | M |
| **Eingefroren** (EF) | Betäubung durch Eis-Element als erkennbarer Zustand | Splitterfrost, Eissplitter, Nullpunkt | S |
| **Verbündete mit Leben** (VL) | Gegner greifen Verbündete an, Lebensbalken, Tod/Rückkehr | 9 Talente (Diener/Bestie) | **XL** – Empfehlung: 0.3 |

Leistung: Auslöser hängen an festen Listen pro Ereignis (kein Durchsuchen aller Talente pro Treffer), es gibt keine Allokationen im Tick und Effekte kommen aus `G.Pool`. Kettenwirkungen (Explosion → Tod → Explosion) sind auf Tiefe 2 und 30 pro Tick begrenzt.

### 3.4 Problematische Talente und Gegenvorschläge

| Talent | Problem | Gegenvorschlag |
|---|---|---|
| Zähe Knochen (Nek.) | Diener haben kein Leben | +4 % Dienerdauer/P |
| Schattenhauptmann (Nek.) | ×3 Leben wirkungslos | erster Diener wird Hauptmann: doppelte Größe, ×2 Schaden, Flächenangriff |
| Seelenklinge (Nek.) | jeder Kill gibt schon eine Seele | Kills mit dem Normalangriff erwecken die Seele sofort als Diener (zählt zum Maximum) |
| Unterwerfung (Nek.) | Elite wird heute schon Diener | Elite-Seelen werden Schattenritter mit doppelter Dauer |
| Legion (Nek.) | Punkte 1–4 ohne Wirkung | Talent auf E3 aufteilen: „+1 Diener-Maximum bei 3 und bei 5 Punkten“ – oder als Wahl-Knoten nach E4 verschieben |
| Dickes Fell / Urkraft (Bz.) | Bestie hat kein Leben | +3 % Bestientempo/P bzw. +3 % Bestien-Angriffsradius/P |
| Treuer Gefährte (Bz.) | kein Bestienleben | −12 % erlittener Schaden, solange die Bestie in 300 px ist |
| Kriegsbestie (Bz.) | keine Bestienrüstung | Bestie +20 % Schaden, sichtbare Rüstungsteile, Bisse verlangsamen 1 s |
| Wiederkehr (Bz.) | Bestie stirbt nie | „Fass!“ −2 s Abklingzeit, die Bestie springt danach auf ein zweites Ziel |
| Seelenbund (Bz.) | ohne Bestienleben leer | Lebensraub gilt doppelt für Bestienschaden; die Bestie heilt dich bei Kills um 1 % |
| Dornenfell (Bz.) | Bestie wird nie getroffen | Bisse der Bestie verursachen Blutung |
| Durchbohrender Speer (Bz.) | ab Stufe 17 Standard | Speerwurf verursacht Blutung (12/s) und −1,5 s Abklingzeit |
| Eiszapfen (Wl.) | ab Stufe 42 Standard | Frostpfeil friert 0,5 s ein und eingefrorene Ziele nehmen +15 % Schaden |
| Unaufhaltsam (Kr.) | Spieler wird nie betäubt | während Berserkerwut immun gegen Verlangsamung und Gift, +2 s Dauer |
| Festung / Stahlhaut (Kr.) | identisch mit Ausdauer / Eisenhaut | Festung: +4 % Heilung erhalten/P; Stahlhaut: +2 % Schadensminderung gegen Fernkampf/P |
| Namensdoppelungen | Blutdurst, Zähigkeit, Wildheit, Schattenklinge gibt es schon | umbenennen: „Jagdrausch“, „Zähes Leder“, „Ungezähmt“, „Schattenschliff“ |
| Tödliche Serie (Wl.) | bei 90 %+ Krit dauerhaft +100 % | +6 % pro Krit, max. 8 Stapel |
| Zeitkrümmung (Mag.) | doppeltes Abklingtempo + 70 % Slow sehr stark | Abklingtempo ×1,5, Slow 50 % (Bosse 25 %) |
| Peitschenknall, Frostecho, Schildstoß, Kriegsschrei | ständige Boss-Unterbrechung | über Entscheidung 10 lösen (Boss-Vorwarnung nicht abbrechen) |
| Elementarpfeile (Wl.) | „Frost“ verursacht keinen Schaden über Zeit | +3 % Schaden gegen Ziele mit Brennen/Gift/Verlangsamung/P |

---

## 4. Konzept: Fähigkeiten → Talente

### 4.1 Fähigkeiten-Ränge automatisch

**Formel:** `Rang = clamp(1 + floor((Stufe − Freischaltstufe) / 7), 0, 5)`, d. h. Rang 1 bei Freischaltung, dann alle 7 Stufen +1 (Etappe F: ursprünglich 6, nach der Balance-Messung auf 7 erhöht). Normalangriff wie eine Fähigkeit mit Freischaltstufe 5. Meilensteine (Rang 3/5) bleiben wie sie sind, nur gibt es sie jetzt automatisch.

| Freischaltung | Magier | Krieger | Waldläufer | Nekromant | Bestienzähmer | Rang 1 / 2 / 3 / 4 / 5 ab Stufe |
|---|---|---|---|---|---|---|
| 2 | Feuerball | Schwerthieb | Mehrfachschuss | Schattenruf | Fass! | 2 / 9 / 16 / 23 / 30 |
| 3 | Kettenblitz | Doppelschlag | Explosionspfeil | Schattenschritt | Dornenpeitsche | 3 / 10 / 17 / 24 / 31 |
| 5 | Eisnova | Wirbelwind | Giftpfeil | Schattensense | Speerwurf | 5 / 12 / 19 / 26 / 33 |
| 5 (Normalangriff) | Zaubergeschoss | Schwertschlag | Pfeilschuss | Schattenklinge | Peitschenhieb | 5 / 12 / 19 / 26 / 33 |
| 7 | Meteor | Sprungschlag | Pfeilhagel | Herrscherhand | Wildheit | 7 / 14 / 21 / 28 / 35 |
| 9 | Arkaner Strahl | Schildwall | Durchschlagender Pfeil | Seelenspeer | Rudelruf | 9 / 16 / 23 / 30 / 37 |
| 12 | Schattenkugel | Berserkerwut | Schattenrolle | Schattenlegion | Kriegshorn | 12 / 19 / 26 / 33 / 40 |
| 15 | Feuerregen | Erdbeben | Präzisionsschuss | Fluchfeld | Fangnetz | 15 / 22 / 29 / 36 / 43 |
| 18 | Schwarzes Loch | Hinrichtung | Frostpfeil | Schattenmonarch | Bund der Wildnis | 18 / 25 / 32 / 39 / 46 |

Vergleich der Gesamtränge mit 0.1 (dort = verteilbare Punkte):

| Stufe | 0.1 (Punkte) | 0.2 (automatische Ränge, alle 7 Stufen) |
|---|---|---|
| 10 | 9 | 8 |
| 20 | 19 | 20 |
| 30 | 29 | 33 |
| 42 | 41 | 43 |
| 46 | 45 | 45 (alles maximal) |

**Balance-Messung (Etappe F, 01.12.2026):** Mit „alle 6 Stufen“ war der Magier auf Stufe 30 etwa doppelt so schnell wie in 0.1 (Zeit pro Gegner 0,23 statt 0,46 s); mit „alle 7 Stufen“ liegt er wieder bei 0,44 s. Zusätzlich wurde das Gegnerleben pro Welle von +13 % auf +14 % erhöht (Ausgleich für die Talente, Welle 1 unverändert). Feinjustierung danach über `js/data/balance.js` nach Spieltests.

Bis Stufe 20 bleibt die Stärke also etwa gleich, danach steigt sie um bis zu +30 %. Dazu kommen die Talente; das gleicht der Balance-Durchgang (0.2-F) aus.

Die 4 Plätze bleiben: Freigeschaltete Fähigkeiten legt man im Menü auf die Plätze, neue landen wie heute automatisch auf einem freien Platz.

### 4.2 Talentpunkte

**Vorschlag:** `Punkte = min(24, floor(Stufe / 3)) + Erstsiege über Welt-Endbosse (max. 6)`, höchstens **30**.

| Stufe | Punkte aus Stufe | + 0 Bosse | + 3 Bosse | + 6 Bosse | Was ist erreichbar (ein Baum) |
|---|---|---|---|---|---|
| 3 | 1 | 1 | – | – | E1 |
| 15 | 5 | 5 | 8 | – | E1 voll |
| 18 | 6 | 6 | 9 | – | **E2 (erste Wahl)** |
| 33 | 11 | 11 | 14 | 17 | **E4**; mit 6 Bossen schon E6 |
| 51 | 17 | 17 | 20 | 23 | **E6 (Schlüsselstein)** |
| 54 | 18 | 18 | 21 | 24 | ein Baum voll |
| 72 | 24 | 24 | 27 | **30** | alles |

Zeitlich (aktiver Spieler): erste Wahl nach ~20–30 min, Schlüsselstein nach ~1,5 h (mit Bossen früher), 30 Punkte nach ~2,5–4 h, also kurz vor dem ersten Prestige.

Aus dem Katalog folgt: Mit 30 Punkten hat jeder Aufbau **genau einen Schlüsselstein**, denn ein voller Baum kostet 18 und ein zweiter E6 bräuchte 36. Typisch sind 18 + 12 (zweiter Baum bis E4 + 1 Punkt E5) oder 12 + 12 + 6.

Bosspunkte hängen an `progression.bossKills` (übersteht Prestige). Nach einem Prestige hat man also sofort wieder bis zu 6 Punkte.

### 4.3 Datenstruktur `js/data/talents.js` (Entwurf, Beispiel Krieger/Waffen)

```js
G.talentData = deepFreeze({
  points: { perLevels: 3, maxFromLevel: 24, max: 30, bossIds: ['forestSpirit', 'demonDragon', 'frostGiant', 'boneKing', 'crystalWarden', 'mimoGuardian'] },
  tiers: [ // Ebene 1–6: Art und nötige Punkte im Baum
    { kind: 'split', points: 5, requires: 0 },
    { kind: 'choice', requires: 5 },
    { kind: 'split', points: 5, requires: 6 },
    { kind: 'choice', requires: 11 },
    { kind: 'split', points: 5, requires: 12 },
    { kind: 'keystone', requires: 17 },
  ],
  pages: 2,
  byClass: {
    warrior: [
      {
        id: 'weapons', name: 'Waffen', icon: '⚔️', description: 'Präzise Schläge, schnelle Klinge, Hinrichtungen.',
        tiers: [
          [ // E1: 5 Punkte frei verteilbar
            { id: 'wa_swordArt', name: 'Schwertkunst', icon: '🗡️', text: '+{p}% Schaden', perPoint: { mods: [{ stat: 'damageMult', add: 0.02 }] } },
            { id: 'wa_quickBlade', name: 'Schnelle Klinge', icon: '⏩', text: '+{p}% Angriffsgeschwindigkeit', perPoint: { mods: [{ stat: 'attackSpeedMult', add: 0.02 }] } },
          ],
          [ // E2: genau eines
            { id: 'wa_deepWounds', name: 'Tiefe Wunden', text: 'Kritische Treffer verursachen Blutung.',
              effects: [{ on: 'crit', do: { type: 'status', effects: { bleed: { dps: 8, duration: 3 } } } }] },
            { id: 'wa_parry', name: 'Parade', text: 'Alle 6 s wird ein Treffer abgewehrt und mit einem Gegenschlag beantwortet.',
              effects: [{ on: 'damaged', cooldown: 6, do: [{ type: 'block' }, { type: 'nova', radius: 120, damage: 0.8 }] }] },
            { id: 'wa_momentum', name: 'Schwungmasse', text: 'Jeder Treffer in Folge +5 % Schaden (max. +25 %), endet nach 2 s ohne Treffer.',
              stacks: { id: 'momentum', on: 'hit', max: 5, decay: 2, perStack: { damageMult: 0.05 } } },
          ],
          // E3 … E5 wie E1/E2
          [ // E4 – nur Fähigkeitswerte (vorhandene Bausteine)
            { id: 'wa_headsman', name: 'Henker', abilityMods: { execute: { executeThreshold: 0.1 } } },
            { id: 'wa_bladeStorm', name: 'Klingensturm', abilityMods: { whirlwind: { pull: 90 } } },
            { id: 'wa_chainStrike', name: 'Kettenhieb', abilityMods: { doubleStrike: { hits: 1 } } },
          ],
          [ // E6 – Schlüsselstein
            { id: 'wa_bladeWave', name: 'Klingenwelle', effects: [{ on: 'basicAttack', every: 3, do: { type: 'projectile', kind: 'bladeWave', damage: 1.2, range: 400, pierce: -1 } }] },
            { id: 'wa_conquest', name: 'Siegeszug', effects: [{ on: 'kill', capPerSecond: 3, do: { type: 'reduceCooldowns', seconds: 1 } }] },
            { id: 'wa_duelist', name: 'Duellant', mods: [{ stat: 'damageVs', categories: ['elite', 'miniboss', 'boss'], mult: 1.4 }, { stat: 'damageVs', categories: ['normal', 'fast', 'strong', 'ranged', 'magic'], mult: 0.85 }] },
          ],
        ],
      },
      // 'protection', 'berserker' …
    ],
  },
});
```

### 4.4 Wie Talente Fähigkeiten verändern, ohne Sonderlogik

1. **Werte:** `abilityMods` werden in `computeAbilityStats` **nach** den Meilensteinen mit dem vorhandenen `applyChanges` eingemischt; neu ist nur `{ mult: x }` für Faktoren. Ziele: eine Fähigkeit (`fireball`), ein Element (`@fire`), ein Typ (`@projectile`) oder der Normalangriff (`@basic`). Der Cache wird beim Ändern der Talente geleert.
2. **Verhalten beim Aufprall/Wirken:** Fähigkeiten bekommen optionale Felder, die die Bausteine an festen Stellen ausführen: `onImpact` (Projektil/Zone), `onCast`, `trail`. Beispiel Splitterfeuer: `abilityMods: { fireball: { onImpact: { type: 'projectiles', count: 3, damage: 0.35, spread: 360, noSplit: true } } }`. Das Projektil führt `onImpact` aus, ohne „Feuerball“ zu kennen.
3. **Ereignisse:** Alle anderen Talente sind `effects` mit `on` (hit, crit, kill, enemyDeath, damaged, lethal, cast, dash, basicAttack, waveStart, interval), Bedingung `if` und Wirkung `do`. Ein `TalentEffectSystem` sammelt sie beim Ändern der Talente in Listen pro Ereignis.

### 4.5 UI-Entwurf

**Desktop (Taste K, zwei Reiter: „Fähigkeiten“ | „Talente“):**

```
┌ Talente – Krieger ─────────────── Punkte: 7 frei / 24  [Seite 1|Seite 2] [Zurücksetzen] ┐
│   ⚔️ WAFFEN (11)              🛡️ SCHUTZ (6)              😡 BERSERKER (0)              │
│ E1 [Schwertkunst 3/5][Schnelle Klinge 2/5]  [Eisenhaut 5/5][Ausdauer 0/5]   [Wut 0][Raserei 0] │
│ E2 (●Tiefe Wunden)(○Parade)(○Schwung)  (○Dornen)(●Zweiter Atem)(○Bollwerk)  🔒 ab 5 Punkten │
│ E3 [Präzision 4/5][Lange Klinge 1/5]   🔒 ab 6                            🔒              │
│ E4 (●Henker)(○Klingensturm)(○Kettenhieb) 🔒 ab 11                          🔒              │
│ E5 🔒 ab 12                             🔒                                  🔒              │
│ E6 ◆ Schlüsselstein 🔒 ab 17            🔒                                  🔒              │
│ ──────────────────────────────────────────────────────────────────────────────── │
│ Tiefe Wunden: Kritische Treffer verursachen Blutung (8/s, 3 s).      [Wählen]         │
└──────────────────────────────────────────────────────────────────────────────────┘
```

Reiter „Fähigkeiten“: wie heute, aber ohne „Lernen“. Er zeigt Rang (automatisch), die nächste Rangstufe („Rang 4 ab Stufe 21“), Meilensteine und die 4 Plätze.

**Handy < 640 px (ein Baum pro Reiter, Detailfeld unten):**

```
┌ Talente  7 frei ───────┐
│[⚔️ Waffen][🛡️][😡]     │
│ E1 Schwertkunst   3/5 ▸│
│    Schnelle Klinge 2/5 ▸│
│ E2 ● Tiefe Wunden     ▸│
│    ○ Parade           ▸│
│    ○ Schwungmasse     ▸│
│ E3 🔒 ab 6 Punkten     │
├────────────────────────┤
│ Schwertkunst 3/5       │
│ +6 % Schaden (+2 %/P)  │
│ [ − ]          [ + ]   │
└────────────────────────┘
```

**Touch:** Es gibt keine Hover-Tooltips. Tippen wählt ein Talent und zeigt das Detailfeld, „+“/„−“ bzw. „Wählen“ machen die Änderung, große Trefferflächen (≥ 40 px). Umverteilen geht nur außerhalb einer laufenden Welle (Countdown/Pause), mit Sicherheitsabfrage beim Zurücksetzen.

---

## 5. Speicher- und Migrationsplan

**CURRENT_VERSION 11 → 12**, neuer Schritt 11 → 12 (alte Schritte bleiben unverändert).

| Slice | Änderung |
|---|---|
| `talents` (neu) | `{ byClass: { [klasse]: { active: 0, pages: [{ name: 'Seite 1', points: { talentId: n } }, …] } } }`; `reset()` leert; deserialize prüft gegen Daten (unbekannte IDs weg, Regeln der Ebenen, zu viele Punkte → Seite leeren) |
| `skills` | `ranks`/`basicRank` werden nicht mehr verwendet (Ränge kommen aus der Stufe). Es bleiben `classId`, `slots`. Neu: `legacyRanks` (Bestandsschutz, siehe unten) |

**Migrationsschritt 11 → 12:**
1. `skills.legacyRanks = skills.ranks` (Kopie), `skills.legacyBasicRank = skills.basicRank`; `ranks`/`basicRank` entfernen.
2. `talents = { byClass: {} }` anlegen (leer – alle Spieler starten mit vollen freien Talentpunkten).
3. `slots` bleiben; Fähigkeiten auf Plätzen, die jetzt (noch) nicht freigeschaltet sind, werden beim Laden leer.

**Rückerstattung:** Die alten Fähigkeitspunkte verschwinden, weil Ränge jetzt automatisch sind. Dafür gibt es sofort alle Talentpunkte der aktuellen Stufe. **Bestandsschutz (Empfehlung):** Rang = max(automatischer Rang, alter Rang), bis die Stufe den alten Rang einholt. Beispiel: Ein Spieler auf Stufe 20 mit Feuerball Rang 5 behielte Rang 5 (automatisch wäre es 4). `legacyRanks` verschwindet beim nächsten Prestige.

**0.0- und 0.1-Spielstände:** Beide laufen durch die Migrationskette (0.0: Schritte 10 → 11 → 12). `tests/release.test.html` mit dem echten 0.0-Spielstand muss grün bleiben. **Neu:** Fixture `tests/fixtures/save-v0.1.js` (echter 0.1-Spielstand, z. B. Nekromant mit verteilten Punkten) und Tests: Ränge ≥ vorher, Plätze erhalten, Talentpunkte korrekt, Legendär/MIMO unverändert.

**Prestige-Spielstände:** Talentpunkte aus der Stufe fallen mit der Stufe weg, die Verteilung wird zurückgesetzt (wie heute `skillTree.respec()`), Seitennamen bleiben, Bosspunkte bleiben. `legacyRanks` wird gelöscht (sonst hätte man nach Prestige Rang 5 auf Stufe 1). `prestige.js` `resets`-Text anpassen: „Talentverteilung (Bonuspunkte aus Endbossen bleiben)“.

---

## 6. Etappenplan

Jede Etappe endet mit grünen Tests (alle Seiten in `tests/`), CHANGELOG- und Patchnotes-Eintrag und einem Commit auf `patch/0.2`. Das Spiel ist nach jeder Etappe spielbar.

| Etappe | Inhalt | Betroffene Dateien | Tests | Aufwand | Abhängig von |
|---|---|---|---|---|---|
| **0.2-A** Grundsystem | Automatische Ränge (Formel 4.1, Bestandsschutz), Fähigkeiten-Reiter ohne „Lernen“, Talentpunkte (4.2), Talent-Slice + Seiten (2) + Umverteilen, Migration 11 → 12, Menü mit Reitern (Desktop/Handy/Touch), Talentquelle in den Gettern, `abilityMods` über `applyChanges`, **Durchstich: Krieger/Waffen** (braucht nur ST, FM, Auslöser Krit/Kill/„jeder N-te“, Selbst-Stapel, BM nach Kategorie – also den Kern ohne Fallen/Verbündete) | data/talents.js (neu), systems/talents.js (neu), systems/talentEffects.js (neu), skillTree.js, abilities.js, combat.js (Quelle), player.js, ui/skillTreeMenu.js, css, main.js, migrations.js, prestige.js, index.html | neue `talents.test.html`; abilities/classes/save/release anpassen; Fixture 0.1 | L | – |
| **0.2-B** Bausteine | Restliche Bausteine aus 3.3 außer VL: BM komplett, Todesauslöser, Stapel am Gegner, Markierung/Fluch, Schild/Rettung, Spielerzustand, Aura/Falle, Teilgeschosse/zielsuchend, gewährte Fähigkeit, Aufladungen, Klon, Ladeanzeige, Unsichtbarkeit, „eingefroren“; **Boss-Unterbrechung** (Entsch. 10); ggf. Zustands-dps skalieren (Entsch. 9) | talentEffects.js, combat.js, enemy.js, enemyAI.js, enemyVisuals.js, projectile.js, abilities.js, summons.js, pickups.js, hud | je Baustein ein Test mit Testdaten (unabhängig von echten Talenten) | XL | A |
| **0.2-C** Talente Magier, Krieger, Waldläufer | 8 restliche Bäume (Krieger/Waffen steht schon), Texte, Symbole | data/talents.js, effects.js (Optik) | Datentest: jede Ebene vollständig, jede ID einmalig, jeder Text deutsch, jede Wirkung bekannt; Stichproben-Spieltests pro Schlüsselstein | L | B |
| **0.2-D** Talente Nekromant, Bestienzähmer | 6 Bäume, mit Gegenvorschlägen für die ✖-Talente (ohne Verbündeten-Leben); Zwillingsbestie, Koloss, Rudelsturm, Bestienform | data/talents.js, data/summons.js, summons.js, classVisuals/equipmentLook (Bestienform) | wie C + Verbündeten-Tests (Obergrenze `maxHard`, noProc) | L | B |
| **0.2-E** Klassen-Meisterschaft | **im Katalog nicht beschrieben** – Konzeptvorschlag: Meisterschaftsstufe pro Klasse (übersteht Prestige, wächst mit Kills/Wellen der Klasse), Belohnungen: Titel, Aura-Farben, eine 3. Talentseite, kleine Komfortboni (keine Kraft) | data/mastery.js, systems/mastery.js, quests-Titel, Speichern + Migration | mastery.test | M | A |
| **0.2-F** Balance + Patchnotes | Zielwerte aus 0.1 halten (Zeit pro Gegner Welle 1/10/25/50 je Klasse), Talentwerte und ggf. `balance.js`, alle 5 Klassen vergleichen, Patchnotes/CHANGELOG | data/talents.js, balance.js, waves/progression (nur Daten) | balance.test erweitern (Zeit pro Gegner mit Beispiel-Aufbauten) | M | C, D |

**Ehrliche Empfehlung zum Umfang:**
- Automatische Ränge und Talente müssen **für alle 5 Klassen gleichzeitig** live gehen. Sonst hätten Nekromant und Bestienzähmer gar keine Wahlmöglichkeiten mehr. A–D und F gehören deshalb zusammen in 0.2.
- **Klassen-Meisterschaft (E) nach 0.3 schieben.** Sie ist nicht beschrieben, für Talente nicht nötig und vergrößert ein ohnehin großes Update.
- **Verbündete mit Leben nach 0.3.** Das ist ein eigenes großes System (Gegner-Zielwahl, Lebensbalken, Rückkehr, Balance). In 0.2 die Gegenvorschläge aus 3.4 nehmen, die Originaltalente können in 0.3 zurückkommen.
- Optional, falls 0.2 trotzdem zu groß wird: Talentseiten auf 1 begrenzen, Bestienform und Seelenkrone als einfachere Schlüsselsteine ersetzen.

---

## 7. Offene Entscheidungen (Kurzfassung)

1. Bestandsschutz für alte Ränge (Rang = max(automatisch, alt) bis Prestige) – **Empfehlung: ja**
2. Rangformel „alle 6 Stufen nach Freischaltung“, Normalangriff wie Freischaltung 5 – **Empfehlung: ja**
3. Talentpunkte: 1 pro 3 Stufen (max. 24) + 6 Welt-Endboss-Erstsiege = 30 – **Empfehlung: ja**
4. Prestige: Stufenpunkte und Verteilung weg, Bosspunkte und Seitennamen bleiben – **Empfehlung: ja**
5. Umverteilen kostenlos, aber nur außerhalb laufender Wellen – **Empfehlung: ja**
6. Talentseiten: 2 Seiten in 0.2 – **Empfehlung: 2**
7. Verbündete mit Leben erst in 0.3, in 0.2 Gegenvorschläge für die 9 betroffenen Talente – **Empfehlung: ja**
8. Klassen-Meisterschaft nach 0.3 (Konzept in 0.2-E zum Abnicken) – **Empfehlung: verschieben**
9. Brennen/Gift/Blutung skalieren mit dem Spielerschaden (heute fest) – **Empfehlung: ja**, sonst sind ~25 Zustands-Talente im Spätspiel wirkungslos
10. Bosse/Mini-Bosse: Betäubung bricht die Vorwarnung nicht mehr ab (Dauer bleibt 30 %) – **Empfehlung: ja**
11. Gegenvorschläge und Umbenennungen aus 3.4 übernehmen – **Empfehlung: ja**
12. Unklare Texte: Rudelführer (Rudelruf +1 oder dauerhaft?), Urschrei (an „Fass!“ hängen?), Totenmarsch (welche Aura?), Jagdfieber (Bewegungs- oder Angriffstempo?), Schutzinstinkt (Abklingzeit 20 s?) – **Empfehlung:** Rudelruf +1, an „Fass!“, Aura von „Grauen“ bzw. Schattenmonarch, Bewegung, 20 s
13. Lebensraub durch Verbündetenschaden (heute aktiv, vermutlich unbeabsichtigt) – **Empfehlung:** abschalten (`noProc` auch für Lebensraub) und dafür „Seelenband“ als einzige Quelle
14. Durchstich-Baum für 0.2-A: Krieger/Waffen – **Empfehlung: ja**
