# Einkaufsliste

Gemeinsame Einkaufslisten-App für die Familie (PWA). Diese Datei enthält den Auftrag, die
Entscheidungen und den Stand der Etappen. Sie wird nach jeder Etappe nachgeführt.

## Stand der Etappen

Alle fünf Etappen sind gebaut. Auf Wunsch wurden 2 bis 5 ohne Zwischenhalt umgesetzt.

- [x] **1. Grundgerüst, PWA, Deployment, Firebase-Einrichtung**: https://jxr1j.github.io/einkaufsliste/,
  Firebase-Projekt `einkaufsliste-3910c`
- [x] **2. Familie gründen und beitreten, Security Rules mit Tests, Live-Liste**
- [x] **3. Mengen, Bearbeiten, Rückgängig, Offline-Verhalten**
- [x] **4. Abteilungen, mehrere Listen, Vorschläge**
- [x] **5. Einstellungen, Export als JSON, Feinschliff**

Danach ergänzt:
- [x] **Barcode-Scanner** neben dem Plus (Dezember 2026), Code aus `gymlog` übernommen
- [x] **Diktieren** über das Mikrofon im Eingabefeld (Dezember 2026)
- [x] **Häufig gekaufte Artikel** in den Einstellungen einzeln löschen oder alle zurücksetzen (Dezember 2026)

Offen:
- [x] `firestore.rules` in der Firebase-Konsole veröffentlicht und an der echten App geprüft (nach jeder Änderung an der Datei erneut nötig)
- [ ] Test auf echten Geräten, vor allem auf dem iPhone (Tastatur, Installation, Offline-Start, Barcode-Scanner, Diktieren)

## Befehle

| Befehl | Zweck |
|---|---|
| `npm run dev` | Lokal starten |
| `npm run dev:emulator` | Lokal starten, mit Firebase-Emulator statt echter Datenbank (braucht Java 25) |
| `npm test` | Tests für Mengen, Kategorien, Code, Vorschläge und Export |
| `npm run test:rules` | Tests der Security Rules im Firestore-Emulator (braucht Java 25) |
| `npm run build` | Typprüfung und Build |

Ein Push auf `main` testet, baut und veröffentlicht auf GitHub Pages.

## Entscheidungen

- **Basis-Pfad** `/einkaufsliste/` in `vite.config.ts`, muss dem Repository-Namen entsprechen.
- **Firebase statt Nostr:** Ein offenes Protokoll ohne Konto wurde geprüft und verworfen, weil öffentliche
  Relays keine Verlässlichkeit garantieren. Nur die Einrichtung braucht ein Google-Konto, die Familie nicht.
- **Datenstandort** Firestore `europe-west6` (Zürich), Standard Edition, Spark-Plan ohne Kreditkarte.
- **Rechte:** Alle Mitglieder sind gleichberechtigt und dürfen auch andere entfernen. Nur die
  Gründerin oder der Gründer wäre riskant: Nach einem Handyverlust wäre die Verwaltung blockiert.
- **Entfernen erneuert den Code automatisch.** Sonst könnte die Person sofort wieder beitreten.
- **Familiencode:** 12 Zeichen aus `23456789ABCDEFGHJKMNPQRSTUVWXYZ` (ohne 0/O, 1/I/L), kryptografisch
  zufällig, angezeigt als `K7MP-X4RT-9HWC`, Gross- und Kleinschreibung egal. QR-Code öffnet die App
  mit ausgefülltem Code; in Safari Hinweis, den Code in der installierten App einzugeben.
- **Beitritt ohne Server:** Der Code ist die Dokument-ID in `codes/`. Einzeln lesbar, nicht
  auflistbar. Die Rules prüfen beim Anlegen des Mitglieds, dass der Code zur Familie gehört.
- **Handywechsel** ergibt ein neues Mitglied, das alte bleibt bis zum Entfernen in der Liste.
- **Nur mit Internet:** gründen, beitreten, Mitglieder entfernen, Code erneuern. Alles an den
  Listen geht offline; Schreibvorgänge werden dort nie mit `await` abgewartet.
- **Security Rules** werden in der Firebase-Konsole eingefügt (kein Service-Account nötig).
- **Barcode-Scanner:** `@zxing/browser`, weil Safari auf dem iPhone keine eigene Erkennung hat. Wird erst beim
  Scannen geladen. Name und Marke kommen von Open Food Facts, übertragen wird nur der Barcode; die Marke
  landet in der Notiz.
- **Der Scanner bleibt offen, bis man ihn schliesst.** Jedes erkannte Produkt kommt ohne Rückfrage auf die Liste;
  Menge, Name und Entfernen gehen direkt darunter. Derselbe Code zählt erst wieder, wenn er 2 Sekunden aus dem Bild
  war, und erhöht die Menge nie von selbst. Nur bei unbekannten Produkten fragt die App nach dem Namen.
- **Kamera bleibt nach dem Schliessen 60 Sekunden bereit** (`src/lib/camera.ts`), weil manche Handys bei jedem
  Einschalten neu um Erlaubnis fragen. Geht die App in den Hintergrund, schaltet sie sofort aus.
- **Scharfstellen** (`src/lib/camera.ts`): Dauer-Autofokus, zweifacher Zoom und Full HD, soweit das Handy es kann, damit
  man Abstand halten kann. Meldet die gewählte Rückkamera keinen Autofokus, nimmt die App eine andere und merkt sie sich.
- **Licht und Kamerawechsel** als Knöpfe im Kamerabild, nur wenn das Handy sie anbietet. Die gewählte Kamera bleibt auf dem
  Gerät gespeichert. Das Licht geht beim Schliessen aus, auch wenn die Kamera noch bereit bleibt.
- **Gescannte Produkte bleiben auf dem Gerät** (`localStorage`, höchstens 500), nicht in Firestore. So braucht es
  keine neuen Security Rules, dafür lernt jedes Handy für sich.
- **Diktieren** nutzt die Spracherkennung des Browsers (`src/lib/useDictation.ts`). Sie läuft je nach Handy über
  Google oder Apple und braucht Internet; ohne Unterstützung fehlt das Mikrofon. Sie hört nach jeder Pause weiter zu,
  bis es still bleibt. `src/domain/spoken.ts` trennt die Artikel, auch ohne Komma, anhand von Mengen und Wörterbuch.
- **Häufig gekauft löschen** setzt `count` auf 0, wenn eine Abteilung gelernt wurde, sonst wird der Eintrag gelöscht.
- **Schreibweise:** UI in Schweizer Schreibweise (ss statt ß), Guillemets «so».

### Datenmodell

```
codes/{code}                  → verweist auf die Familie
families/{id}                 code, categoryOrder, createdAt
  members/{uid}               name, code (Nachweis beim Beitritt), joinedAt
  lists/{id}                  name, createdAt
  items/{id}                  listId, name, qty, note, addedBy, addedByName, done, doneAt, createdAt
  products/{name}             name, count (wie oft gekauft), category (gelernt), lastAt
```

- **Artikel liegen flach unter der Familie** mit `listId`, nicht unter der Liste. So reicht ein Abo für alle
  Listen, und auch nie geöffnete Listen sind offline da.
- **Die Kategorie steht nicht im Artikel,** sondern wird berechnet: gelernte Kategorie aus `products`, sonst
  Wörterbuch. So gilt eine Änderung sofort überall.
- **Zeitstempel kommen vom Gerät** (`Date.now()`), damit die Sortierung auch offline stimmt.
- **Entfernt?** Die App erkennt es am eigenen Mitglied-Eintrag, den man immer lesen darf. Vor der
  Kontrollabfrage müssen alle Abos enden, sonst liefert Firestore den alten Stand.

### Aufbau

- `src/domain/`: reine Logik ohne Firebase (Mengen, Wörterbuch, Code, Vorschläge), mit Tests
- `src/data/`: Firestore. `actions.ts` wirkt sofort und offline, `family.ts` braucht Internet
- `src/components/`: Oberfläche
- `tests/rules.test.ts`: Security Rules

### Limits im Spark-Plan (geprüft Dezember 2026)

50'000 Lesevorgänge, 20'000 Schreibvorgänge und 20'000 Löschungen pro Tag, 1 GiB Speicher.
`get()`/`exists()` in Rules zählen als Lesevorgang; höchstens 10 pro Anfrage, 20 pro Batch.
Bei Überschreitung wird der Dienst pausiert, es entstehen keine Kosten.

## Auftrag (Original)

Baue mir eine gemeinsame Einkaufslisten-App für die Familie als Progressive Web App
(PWA), optimiert fürs Smartphone. Alle Familienmitglieder sehen dieselben Listen und
können sie gleichzeitig bearbeiten. Fokus: schnell, übersichtlich, mit einer Hand im
Laden bedienbar, auch für Kinder und Grosseltern verständlich. Kein unnötiger Ballast.

### Technik
- React + TypeScript + Vite, Tailwind CSS
- Firebase: Cloud Firestore für die Daten, Anonymous Auth für die Anmeldung.
  Alles muss im kostenlosen Spark-Plan laufen. Prüfe die aktuellen Limits.
- Firestore-Offline-Speicher aktivieren, Service Worker für die App selbst
- Installierbar auf iOS und Android
- Hell und dunkel je nach Handy-Einstellung, grosse Touch-Ziele
- UI auf Deutsch, Schweizer Schreibweise (ss statt ß)
- Deployment auf GitHub Pages einrichten (Basis-Pfad beachten)

### 1. Familie und Zugang
- Kein Passwort, keine E-Mail. Beim ersten Start: Namen eingeben, dann
  "Familie gründen" oder "Mit Code beitreten".
- Der Familiencode ist zufällig und nicht erratbar (mind. 12 Zeichen, ohne
  verwechselbare Zeichen wie 0/O und 1/l), kopierbar und als QR-Code anzeigbar.
- Den Code immer auch in der installierten App eingeben können, da iOS Safari und
  installierte PWAs getrennt speichert. Beim Beitreten in Safari darauf hinweisen.
- Wer das Handy wechselt, tritt mit dem Code einfach wieder bei.
- In den Einstellungen: Mitglieder sehen und entfernen, Code erneuern (der alte
  Code wird dabei ungültig).

### 2. Sicherheit
- Firestore Security Rules: Nur Mitglieder dürfen die Daten ihrer Familie lesen und
  ändern. Beitreten geht nur mit gültigem Code. Codes und Familien dürfen nicht
  auflistbar sein. Alles andere ist gesperrt, kein Testmodus.
- Teste die Regeln mit dem Firebase Emulator, auch die verbotenen Zugriffe.
- Die Firebase-Web-Konfiguration darf im Code stehen. Service-Account-Schlüssel
  dürfen nie ins Repository.

### 3. Einkaufsliste
- Eingabefeld immer erreichbar. Nach dem Hinzufügen bleibt es aktiv, damit man
  mehrere Artikel hintereinander eintippen kann.
- Mengen erkennen: "2 Milch", "500 g Hackfleisch", "3x Joghurt".
- Mehrere Artikel mit Komma trennen: "Brot, Butter, Eier".
- Antippen = abhaken. Abgehakte Artikel rutschen nach unten in "Im Wagen".
- Artikel bearbeiten: Name, Menge, Notiz (z. B. "die laktosefreie"), Kategorie.
- Klein anzeigen, wer den Artikel hinzugefügt hat.
- Steht ein Artikel schon offen auf der Liste, Hinweis statt Duplikat.
- "Einkauf abschliessen" entfernt alle abgehakten Artikel.
- Löschen und Abschliessen immer mit "Rückgängig".

### 4. Sortierung nach Ladenabteilung
- Automatisch einsortieren: Früchte & Gemüse, Brot, Milch & Eier, Fleisch & Fisch,
  Vorräte, Tiefkühl, Getränke, Snacks, Haushalt, Drogerie, Sonstiges.
- Lokales Wörterbuch, keine KI und kein externer Dienst. Auch Schweizer Begriffe
  kennen (Rüebli, Poulet, Rahm, Gipfeli, Glace).
- Ändert jemand die Kategorie, merkt sich die App das für die ganze Familie.
- Reihenfolge der Abteilungen per Drag & Drop anpassbar.

### 5. Mehrere Listen und Vorschläge
- Mehrere Listen, z. B. "Migros", "Coop", "Baumarkt": anlegen, umbenennen, löschen.
- Vorschläge beim Tippen aus früher gekauften Artikeln.
- Häufig gekaufte Artikel mit einem Tipp hinzufügen.

### 6. Synchronisation
- Änderungen erscheinen bei allen innert weniger Sekunden ohne Neuladen.
- Jeder Artikel ist ein eigenes Dokument, damit sich gleichzeitige Änderungen
  nicht gegenseitig überschreiben.
- Offline abhaken und hinzufügen funktioniert und wird später abgeglichen.
  Dezente Anzeige, wenn man offline ist oder Änderungen noch ausstehen.
- Die Oberfläche darf nie auf den Server warten. Batches statt Transaktionen
  verwenden, da Transaktionen offline fehlschlagen.

### Bewusst NICHT einbauen
Push-Nachrichten, Preisvergleich, Rezepte, Chat, Werbung, Tracking.

### Vorgehen
Erstelle zuerst einen kurzen Plan und warte auf mein OK. Lege eine CLAUDE.md mit
diesem Prompt, den Entscheidungen und dem Stand der Etappen an und halte sie aktuell.
Baue dann in dieser Reihenfolge und halte nach jeder Etappe an, damit ich testen kann:
1. Grundgerüst, PWA, Deployment, Firebase-Einrichtung. Führe mich dabei Schritt für
   Schritt durch die Firebase-Konsole, ich habe das noch nie gemacht.
2. Familie gründen und beitreten, Security Rules mit Tests, einfache Liste mit
   Live-Synchronisation
3. Mengen, Bearbeiten, Rückgängig, Offline-Verhalten
4. Abteilungen, mehrere Listen, Vorschläge
5. Einstellungen, Export als JSON, Feinschliff

Schreibe Tests für Mengenerkennung, Kategorisierung und Security Rules.
