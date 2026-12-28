# Amazing Maze

Gedächtnisspiel: einen leuchtenden Weg merken und ihn im Dunkeln bis zur Glühbirne nachfahren. Zwei Spielarten, ein Cloudflare Worker.

| Adresse | Wofür |
| --- | --- |
| `/` | Tägliches Rätsel mit weltweiter Rangliste |
| `/host` | Leinwand und Steuerung für Auftritte, mit PIN |
| `/live` | Handy-Ansicht, hierhin führt der QR-Code |
| `/admin` | Namen aus der Tagesrangliste entfernen, mit PIN |

`public/` ist die Website, `src/` der Spielserver, `demo/` läuft ohne Server mit erfundenen Mitspielern (`python3 -m http.server` in diesem Ordner starten).

## Einrichten auf Cloudflare (Gratis-Tarif)

1. Im Dashboard unter Workers & Pages dieses Repository verbinden. Name `amazing-maze`, Stammverzeichnis `maze`, Deploy-Befehl `npx wrangler deploy`.
2. Nach dem ersten Deploy unter Einstellungen, Variablen und Secrets das Secret `HOST_PIN` anlegen, mindestens 8 Zeichen. Ohne PIN lässt sich kein Live-Spiel eröffnen.

Danach geht jede Änderung am verbundenen Zweig von selbst online.

## Tägliches Rätsel

Um Mitternacht in Brüssel gibt es einen neuen Weg, weltweit denselben: montags 12 Schritte, sonntags 28. Donnerstag bis Sonntag stehen Mauern im Weg: Doppelt tippen oder Leertaste und Pfeil springt darüber. Eingebettet zeigt die Seite nur eine Karte, gespielt wird im eigenen Fenster. Nr. 1 ist der 27.12.2026. Schwierigkeit je Wochentag steht in `public/daily-core.js`, Texte und Merktipps in `public/daily-i18n.js`.

Wertung: Zeit plus 3 Sekunden je Fehler und 10 Sekunden je Extra-Blick. Ein Eintrag in die Rangliste ist freiwillig.

Einbetten, mit fester Sprache über `lang=de`, `fr` oder `en`:

```html
<iframe src="https://amazing-maze.benhartwig.workers.dev/?lang=de" title="Amazing Maze"
  allow="web-share; clipboard-write" width="100%" height="820" style="border:0"></iframe>
```

Erlaubt ist das Einbetten nur auf neuroblitz.de (`public/_headers`). Manche Browser löschen Daten eingebetteter Seiten früher. Für eine verlässliche Serie ist ein direkter Link besser.

## Ablauf des Live-Spiels

1. Lobby mit QR-Code. Ein Klick auf einen Namen entfernt ihn.
2. Runde 1: 9 Schritte.
3. Merktrick auf der Leinwand, Zeit für die Moderation.
4. Runde 2: genauso schwer. Danach der Vergleich „ohne Trick / mit Trick“.
5. Runde 3 mit 13 Schritten, danach das Finale mit 17 Schritten und doppelten Punkten.

Weiter geht es mit dem Knopf unten rechts, der Leertaste, der Pfeiltaste rechts oder einem Presenter. Eine Runde endet von selbst, wenn alle fertig sind oder die Zeit um ist. Neuladen und kurze Verbindungsabbrüche schaden nicht. Vor jedem Auftritt mit zwei Handys im WLAN vor Ort einmal durchspielen.

## Sicherheit

- Geräte melden nur angetippte Felder. Wege, Fehler, Zeiten und Plätze bestimmt der Server.
- Die Zeit vom Gerät gilt nur, wenn sie nah an der Serverzeit liegt (live 1,5 s, täglich 2 s Spielraum für langsame Netze).
- Nicht verhindern lässt sich, dass jemand das Tagesrätsel in einem zweiten Browser übt. Auffällige Einträge lassen sich unter `/admin` entfernen.
- Falsche PINs sind auf 8 pro Stunde und IP-Adresse begrenzt.

## Daten

Alle Daten liegen in Durable Objects mit EU-Bindung.

- Live-Spiel: Spielname und Ergebnisse, gelöscht mit „Spiel beenden“, spätestens nach 12 Stunden.
- Tagesrätsel: Zufallskennung, Zeit, Fehler, Extra-Blicke, freiwillig Name und Land, gelöscht nach gut 30 Tagen.
- Im Browser: Serie, Sprache, Name und die Kennung für den eigenen Eintrag.
- IP-Adressen werden nicht gespeichert, nur kurz im Arbeitsspeicher gegen Missbrauch gezählt.

## Testen

```bash
npm install
npm test
printf 'HOST_PIN="test-pin"\nLOCAL="yes"\n' > .dev.vars
npm run dev
HOST_PIN=test-pin npm run check -- 150
```

`check` prüft den laufenden Testserver mit Schummelversuchen und beliebig vielen Handys. `LOCAL` schaltet die EU-Bindung ab, die der lokale Server nicht kennt, und gehört nie auf Cloudflare.
