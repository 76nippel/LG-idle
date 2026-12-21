# LG Region Regensburg – Pixel-Idle-Game

Reines HTML/CSS/JS, keine Installation. `index.html` im Browser öffnen (oder über einen beliebigen Webserver ausliefern).

## Wo was steht
- `js/data/members.js` – Seltenheitsstufen (Kosten, Leistung, Farben) und die 13 Charaktere mit Startwerten; Spezialität, Distanz, Motto, Fähigkeiten dort eintragen
- `js/data/buildings.js` – Gebäude: Name, Position auf der Karte, Bewohner:in, Freischalt-Kosten, Leistung
- `js/data/progress.js` – Langzeitziele und Ausbauten der Laufbahn
- `js/config.js` – Balancing (Offline-Zeit, Kostensteigerung, Boni)
- `js/world/map.js` – Spielwelt nach Luftbild (Bahn, Felder, Wege, Gebäude-Zeichnungen, Bäume)
- `js/world/actors.js` – Läufer:innen, Spaziergänger, Kicker, Vögel, Wolken
- `js/world/sprites.js` – Pixelfiguren
- `js/game/*` – Spielstand (LocalStorage), Wirtschaft, Zahlenformat
- `js/ui/ui.js` – HUD und Infofenster; `js/main.js` – Kamera, Eingabe, Spielschleife, Offline-Fortschritt

## Neues Teammitglied / Gebäude
1. In `members.js` einen Eintrag ergänzen (neue `id`).
2. In `buildings.js` ein Gebäude mit `resident: '<id>'` anlegen. `kind: 'plot'` baut automatisch ein Häuschen auf dem Bauplatz.
3. Für eine eigene Optik in `map.js` unter `BDRAW` eine Zeichenfunktion mit derselben `id` ergänzen.

IDs nicht nachträglich ändern, sonst passen gespeicherte Spielstände nicht mehr.

## Wettkämpfe
- `js/data/competitions.js` – alle Wettkampf-Werte: Disziplinen (Referenzzeiten), Ebenen mit Normen (`normF`), Zugang, Gegnerstärke, Belohnungen, feste Meisterschaften, Saisonkalender, Vereine, Namen, Ausrüstung, Vorbereitung. 1 Spielwoche = `weekHours` echte Stunden.
- `js/game/competition.js` – Kalender, Qualifikation, Rennsimulation (reproduzierbar per Zufallssamen), PB/SB, Rekorde, Belohnungen
- `js/world/arena.js` – Stadion, Rennanimation, Ergebnisanzeige
- Distanzprofil: trägt man in `members.js` bei einem Charakter `distances: ['1500', '3000']` ein, gilt das statt der vorläufigen Ableitung aus den Attributen.
