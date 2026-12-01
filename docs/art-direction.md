# Art-Direction – Magierballerung

Vorlage für den Visual-Overhaul (Fahrplan: Art-Direction ab 0.5, Umsetzung 0.6/0.7) und für alle neuen Inhalte ab dann.

Stand: 30.11.2026

> **Grundregel:** Das Spielfeld bleibt ruhig und lesbar. Gefühl kommt über Bewegung, Treffer und Licht. Die Anime-Wucht kommt über Porträts und seltene Highlight-Momente.

---

## 1. Perspektive
- **Draufsicht bleibt** (wie heute in `classVisuals.js` / `equipmentLook.js`). Figuren drehen sich zur Zielrichtung.
- Kein Wechsel auf Schrägansicht – Zielen, sichtbare Ausrüstung und Treffer sind auf Draufsicht gebaut.
- Weiter **per Code gezeichnet** (Canvas, Offscreen-Cache), damit das System der sichtbaren Ausrüstung erhalten bleibt.

## 2. Stilformel
**Anime-Figuren mit normalen Proportionen** (klare Konturen, 2–3 Schattierungsstufen)
**+ stilisierte, kräftige Fantasy-Welten**
**+ leuchtende Effekte mit Pinselstrich-Charakter**
**+ bedrohliche, aber lesbare Monster**

Optische Vorbilder (nur als Prinzip, keine Namen, Figuren oder Designs übernehmen):

| Vorbild | Prinzip |
|---|---|
| Demon Slayer | Angriffseffekte als geschwungene Pinselstriche (Wasser, Feuer, Blitz) |
| Solo Leveling | dunkle Szenen, leuchtende Augen, violett-blaues Leuchten, Schatten mit Gewicht |
| Naruto / One Piece | starke Silhouetten, eine Farbidentität pro Figur, dynamische Posen |
| WoW | kräftige, handgemalt wirkende Welten, wuchtige Rüstungen, stilisiert |
| LoL | Lesbarkeit: klare Vorwarnungen, Freund/Feind-Farben, Effekte verdecken nie Wichtiges |

## 3. Figuren in Draufsicht
- **Von oben sichtbare Merkmale betonen:** Haare, Ohren, Hüte, Schulterpanzer, Umhänge, Schweife, Waffen. Gesichter nur in Porträts.
- **Eigene Silhouette pro Klasse** – jede Klasse muss allein am Umriss erkennbar sein.
- **Eigene Formsprache:** Krieger eckig/massiv, Magier spitz, Nekromant zackig/zerfetzt, Neunschweif rund/fließend, Bestienzähmer wild/fellig.
- **Eigene Farbidentität:** keine zwei Klassen mit derselben Hauptfarbe.
- **Nachschwingende Bewegung:** Umhang, Haare, Schweife schwingen beim Laufen/Drehen nach; Figuren „atmen“ im Stand.
- **Schatten unter jeder Figur** + leichte Umrisslinie.
- **Designblatt pro Klasse:** Draufsicht im Spiel, Porträt, Farbpalette, Waffe, Posen (Angriff, Fähigkeit, Ultimative).

### Farbidentitäten (bisher)
| Klasse | Hauptfarben |
|---|---|
| Magier | Violett, Hellviolett, Cyan |
| Krieger | Stahlgrau, Weiß, Rot |
| Waldläufer | Waldgrün, Hellgrün, Braun |
| Nekromant | Fast-Schwarz, tiefes Violett, Violett-Blau-Leuchten |
| Bestienzähmer | erdige, dunkle Töne, Bernstein-/Rotglühen |
| Neunschweif | Weiß/Silber, Karmesinrot, Gold, Eisblau-Türkis |

## 4. Monster
- **Richtig bedrohlich:** scharfe, zackige Silhouetten, leuchtende Augen, Größe und Gewicht.
- **Trotzdem fair:** jede Gegneraktion hat eine sichtbare Vorwarnung (`windup` ≥ 0,2 s, besteht bereits).
- **Rot/Orange ist für gegnerische Angriffe und Warnungen reserviert.** Eigene Effekte nie in diesen Farben.
- **Bosse** bekommen einen Auftrittsmoment (Name + Porträt blenden kurz ein) und eine eigene Bühne.
- Verbündete (Bestie, Diener, Begleiter) tragen immer eine Verbündeten-Markierung, Gegner nie.

## 5. Stimmungskurve der Welten
Die Reise wird von Welt zu Welt dunkler:

| Welt | Stimmung | Partikel / Licht |
|---|---|---|
| Verzauberter Wald | hell, sattes Grün, warmes Licht – zwischen den Bäumen leuchten Augen | Blätter, Pollen, Sonnenflecken |
| Vulkanische Hölle | dramatisches Rot-Orange, Glut, Rauch | Glut, Asche, flackerndes Licht |
| Eisreich | klares Blau/Weiß, Kälte | Schnee, Polarlicht |
| Schattenreich | fast schwarz, violett-blaues Leuchten | Schattenrauch, Spieler als Lichtquelle |
| Kristallhöhlen | Dunkelheit, bunte Leuchtkristalle als einzige Lichtquellen | funkelnde Splitter |
| MIMO-Dimension | kosmisch: schwarzer Raum, Gold, schillernde Sterne | Sternenstaub |

## 6. Gefühl im Kampf
- **Treffer-Stopp:** bei schweren Treffern friert das Bild für Bruchteile einer Sekunde ein.
- **Licht:** Zauber und Leuchteffekte erhellen den Boden; in dunklen Welten ist der Spieler Lichtquelle.
- **Bodenspuren:** Brandflecken, Frost, Krallenspuren, die verblassen (gepoolt, mit Limit).
- **Weltstimmung:** Partikel und leichte Farbtönung pro Welt (Wettersystem besteht bereits).
- Alles läuft über die vorhandenen Systeme (`G.ParticleSystem`, Effektqualität, `camera.shake`).

## 7. Anime-Momente außerhalb des Spielfelds
- **Charakterporträts im Anime-Stil** in Klassenauswahl, HUD, Meisterschaft, Patchnotes.
- **Einblendmoment bei ultimativen Fähigkeiten** (ca. 0,5 s Porträt), z. B. Neunschwanz-Erwachen, Schattenmonarch. Nur für Ultimative, in den Einstellungen abschaltbar.
- **Boss-Auftritt** mit Name und Porträt.

## 8. Damit es nicht zu wild wird
- Spieler ist immer am besten erkennbar (oberste Ebene, eigener Umriss).
- Effekte haben ein Budget je Effektqualität.
- Bildschirmwackeln und Blitze dezent und in den Einstellungen regelbar.
- Einblendmomente nur für Ultimative und Bosse.
- Neue Effekte immer gegen ein volles Spielfeld (viele Gegner + Verbündete) testen.

## 9. Vorgehen beim Overhaul
1. Moodboard und Stilregeln final (0.5)
2. **Stilprobe:** Neunschweif + ein Gegner + ein Weltausschnitt im neuen Stil, direkt im Spiel getestet
3. Erst wenn die Probe überzeugt: alle Figuren, Gegner, Welten umstellen (0.6/0.7)
4. Neue Klassen ab dann nur noch im neuen Stil; Klassen bis 0.4 bewusst schlicht halten

## 10. Offene Punkte
- Porträts: selbst gezeichnet (Code/Vektor) oder von einem Künstler? Für Steam-Shopseite und Titelbild ist ein Künstler die sicherste Wahl (Rechte). KI-Bilder müssen auf Steam offengelegt werden.
- Schriftart und UI-Stil (Menüs, HUD) passend zur Stilformel
- Musik/Klang-Stil passend zur Stimmungskurve
