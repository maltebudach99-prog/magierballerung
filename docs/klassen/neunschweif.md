# Klassenentwurf: Die Neunschweif (Arbeitstitel)

Status: **gesetzt** – Klasse 6 von 8, kommt in **Patch 0.5** als Stilprobe der Art-Direction (erste Klasse im neuen Stil).

Halb Mensch, halb Fuchs – ein neunschwänziges Fabelwesen aus ostasiatischen Sagen (Kitsune/Kumiho/Huli Jing, gemeinfrei).

> **Abgrenzung:** Nicht an bekannte Spielfiguren anlehnen (z. B. Ahri aus League of Legends: zurückkehrende Kugel, Bezaubern, drei kreisende Fuchsfeuer, dreifacher Sprint). Diese Kombination nicht nachbauen. Eigene Namen, eigene Optik.

## Rolle
Wendige Fernkampf-Zauberin und Täuscherin, die innerhalb einer Welle immer mächtiger wird.

## Kernmechanik „Neun Schweife“
- Jede Welle startet mit **1 Schweif**. Kills und Treffer laden Geistenergie auf; alle paar Ladungen wächst ein neuer Schweif, bis maximal **9**.
- Jeder Schweif ist **sichtbar** und gibt einen kleinen Bonus (z. B. ein zusätzliches Fuchsfeuer beim Angriff).
- Starke Fähigkeiten können Schweife **verbrauchen** und werden dadurch verstärkt.
- Wer bis 9 spart, löst das **Erwachen** aus: kurze, mächtige Fuchsgestalt, danach bleiben 3 Schweife.
- Kernentscheidung: jetzt ausgeben oder auf das Erwachen sparen?

## Optik & Farben
- Schneeweißes bis silbernes Fell, Fuchsohren; die Schweife fächern sich mit wachsender Zahl hinter ihr auf.
- Akzente in Gold und Karmesinrot (Schreinstil), fließende Gewänder.
- **Fuchsfeuer eisblau/türkis** – klar getrennt vom Violett des Nekromanten und vom Orange des Magiers.
- Erwachen: größere Fuchsgestalt, alle Schweife lodern blau, goldene Zeichen am Boden.

## Im Spiel (Draufsicht, siehe `docs/art-direction.md`)
- Von oben gut lesbar: Fuchsohren + weißes Haar, karmesinrote Schultern mit Goldborte, eisblaues Feuer in den Händen.
- **Die Schweife fächern sich hinter ihr auf** – die Anzahl ist direkt an der Figur ablesbar (kein extra HUD-Zähler nötig).
- Schweife schwingen beim Laufen nach; ein neuer Schweif fächert sich mit kleiner Animation auf.
- Ab ca. 7 Schweifen kreisende Fuchsfeuer, bei 9 ein goldener Zeichenkreis am Boden (Erwachen bereit).
- Blauer Lichtschein am Boden – in dunklen Welten ist sie Lichtquelle.
- Beim Erwachen: Anime-Porträt-Einblendung (ca. 0,5 s, abschaltbar).

## Fähigkeiten (8, wie die anderen Klassen)
| Fähigkeit | Wirkung |
|---|---|
| Grundangriff: Geistfunke | blauweißes Flammengeschoss; pro Schweif ab und zu ein kleines zielsuchendes Fuchsfeuer zusätzlich |
| Trugbild | hinterlässt eine Illusion, die Gegner anlockt und am Ende explodiert |
| Geisterschritt | kurzer Sprung durch Geistnebel, hinterlässt eine Fuchsfeuer-Spur |
| Schweifwirbel | Drehung, die Schweife schleudern Gegner im Umkreis weg |
| Mondbann | Mondlichtkreis; verwirrte Gegner greifen sich kurz gegenseitig an (Bosse nur verlangsamt) |
| Irrlichterkreis | Flammen kreisen um sie und dehnen sich wellenförmig aus |
| Seelenhauch | Strahl, der Lebenskraft entzieht und sie heilt |
| Ultimativ: Neunschwanz-Erwachen | verbraucht alle 9 Schweife, Fuchsgestalt für einige Sekunden, alle Fähigkeiten verstärkt |

## Talentbäume (Format aus Patch 0.2)
- **Fuchsfeuer:** Schaden, blaues Brennen, mehr/stärkere Fuchsfeuer
- **Trugbild:** Illusionen, Verwirrung, Ausweichen
- **Erwachen:** schneller Schweife sammeln, stärkeres und längeres Erwachen

## Offene Punkte
- Endgültiger Name (Arbeitstitel „Neunschweif“)
- Patch (0.5 oder 0.8)
- Neue Bausteine nötig: Illusion/Köder, Verwirrung, Verwandlung (teilt sich ggf. mit dem Talent „Bestienform“ des Bestienzähmers – gemeinsamer Baustein)
