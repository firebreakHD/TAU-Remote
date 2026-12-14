# Änderungsverlauf · TAU Remote

## 0.1.21

- Pointer- und Touch-Start verhindern den nativen Klick nicht mehr; die Touch-Ereignisse starten die Aktion direkt.
- Nicht-abgebrochene Fehler beim Übertragen der Verlustreaktion bleiben auch nach kurzem Antippen sichtbar.
- Die Fortschrittskontur ist leicht transparent orange statt rot.

## 0.1.20

- Roter Knopf reagiert auf Pointer- und native Touch-Ereignisse; der Klickpfad bleibt als Rückfall erhalten und löst den ersten Druck nur einmal aus.
- Die SVG-Kontur zeigt den Haltefortschritt jetzt tatsächlich und läuft bis zur nächsten bestätigten Löschung einmal um den Knopf.
- Neue PWA-Cache-Kennung und Asset-Versionen laden die aktuelle Bedienlogik.

## 0.1.19

- Normale Touch-Klicks starten die erste Löschung auch dann, wenn eine mobile WebView kein verwertbares `pointerdown`-Ereignis liefert. Ein bereits ausgelöster Pointer-Klick wird nicht doppelt ausgeführt.

## 0.1.18

- Ein Druck auf den grünen Knopf legt zehn klar als Testwissen markierte Einträge in TRC-AI an. Sie lassen sich mit Rot wieder einzeln löschen.
- Der rote Haltefortschritt zeichnet jetzt die Buttonkontur nach: Start unten links, hoch zur Oberkante und rechts hinunter. Die Kontur setzt nach bestätigten Löschungen jeweils neu an.

## 0.1.17

- JavaScript und Stylesheet verwenden beide den neuen Versionspfad; die PWA erhält außerdem eine neue Cache-Kennung und lädt die aktuelle Bedienlogik.

## 0.1.16

- Der rote Knopf startet sofort mit visueller und textlicher Reaktion und der ersten Löschanfrage.
- Nach jeder bestätigten Löschung beginnt der Balken wieder links bei null. Der runde Zähler unter dem Balken zeigt ab der zweiten bestätigten Löschung `2×`, dann `3×` und so weiter.
- Das nächste Halteintervall bleibt zunächst drei Sekunden, wird nach drei bestätigten Löschungen zwei Sekunden und nach fünf Löschungen 1,5 Sekunden.
- Ein Finger, der beim Halten kurz über den Tastenrand rutscht, stoppt die Aktion nicht mehr. Touch-Abbruch, Loslassen, Fokusverlust und Verlassen der Seite stoppen Wiederholungen.

## 0.1.15

- `trc_ai_url: auto` erkennt die tatsächlich installierte TRC-App über die lesende Supervisor-Info-API. Der interne DNS-Name enthält dadurch die vollständige Add-on-Kennung einschließlich Repository-Präfix.
- Die unvollständigen alten Standardadressen nutzen dieselbe Erkennung. Manuelle vollständige URLs bleiben erhalten; mehrere passende DEV-Installationen werden als Konfigurationskonflikt gemeldet.
- Die Remote verwendet ausschließlich die Supervisor-Rolle `default`, ohne Manager-/Adminrolle, Host-Mounts oder Docker-Socket. Die Erkennung wird zwischengespeichert und der Supervisor-Token bleibt auf dem Server.
- Fünf URL-/Fehlerprüfungen und neun Supervisor-Protokolltests sichern Erkennung, Mehrdeutigkeit, Token-Trennung, Caching und Fehlermeldungen ab.

## 0.1.14

- Der Live-Ereignisstream bleibt innerhalb des Home-Assistant-Ingress-Pfads. Er wird nicht mehr versehentlich an die Home-Assistant-Root-API geschickt.
- Der Browsercheck prüft den Stream und einen Belohnungsklick zusätzlich unter einem HA-Ingress-Präfix sowie den gemessenen Wiederholungstakt.

## 0.1.13

- Die Startanzeige prüft jetzt die echte Verbindung über TRC-AI `system/status` und zeigt dessen Backend-API-Version.
- Fehler unterscheiden unerreichbare TRC-AI-Dienste von DNS-, TLS-, URL-, Token- und API-Problemen.
- Eine beim Kopieren versehentlich maskierte Schema-Adresse wird beim Validieren korrigiert.
- Ein verspäteter Standby-Ereignisstream kann eine gerade laufende lokale Erholungsanimation nicht mehr abbrechen.

## 0.1.12

- Ein roter Druck startet die erste Löschung und Verlustreaktion sofort. Loslassen bricht diese bereits ausgelöste erste Löschung nicht ab; es stoppt nur weitere 3-Sekunden-Wiederholungen.
- Die Verlustdarstellung bleibt nach einem kurzen Antippen sichtbar und startet die Erholung erst nach einer Pause. Erholung führt zurück zu TAUs Rot- und Orangetönen statt in einen weißen Zustand.
- Veraltete „Bereit“-Snapshots des wiederverbindenden Ereignisstreams dürfen eine laufende lokale Verlustreaktion nicht mehr überschreiben.
- Der rote Fortschrittsbalken läuft pro Halteintervall erneut von null bis drei Sekunden; weitere bestätigte Löschungen steigern Zähler und Lochgröße.

## 0.1.11

- Das normale TAU-Auge erhält feinere orange-goldene Orbitlinien und Lichtpunkte wie in der Filmreferenz.
- Bei bestätigten Löschungen wachsen dunkler Kern und sichtbarer Ringausfall stufenweise. Die Stufe berücksichtigt Anzahl und Textumfang der in diesem Haltevorgang wirklich entfernten Einträge.
- Rot-grüne Lichtsegmente und keilförmige Kernstücke brechen kurz aus; beim Loslassen setzt sich die Anzeige nach einer kurzen Pause wieder zusammen. Gelöschtes Wissen wird dabei nicht wiederhergestellt.

## 0.1.10

- **Belohnen** ist jetzt ein einmaliger Tastendruck; die positive Reaktion startet direkt beim Drücken.
- **Bestrafen** startet Animation und erste Löschanfrage parallel sofort beim Drücken. Bestätigte Folgelöschungen erfolgen im 3-Sekunden-Takt; der Fortschrittsbalken beginnt pro Intervall wieder bei null.
- Beim Halten zeigt ein kleiner runder Zähler ab der zweiten bestätigten Löschung `2×`, dann `3×` usw.; beim Loslassen wird er zurückgesetzt.

## 0.1.9

- TRC-AI DEV wird über den aktuellen Supervisor-DNS-Namen `trc-ai-next.local.hass.io` erreicht; Stable verwendet `trc-ai.local.hass.io`.
- Bestehende Remote-Konfigurationen mit den alten `addon_trc_ai_next`/`addon_trc_ai`-Standardadressen werden beim Start automatisch auf die Supervisor-DNS-Namen umgestellt. Benutzerdefinierte URLs bleiben erhalten.

## 0.1.8

- Remote und TRC-TAU-Ansicht beziehen Live-Zustand und Reaktionstext aus demselben authentifizierten TRC-Ereignisstream; die PC-Ansicht reagiert damit direkt auf Handyaktionen.
- Der erste Druck startet im Backend eine Verlustreaktion und das optionale HA-Sprachskript; Loslassen sendet eine sitzungsgebundene Erholung. Veraltete Loslassereignisse beenden keine neue Geste.
- Wissensverlust zeigt vorübergehende Lücken in Dreiecks- und Ringstruktur; beim Loslassen setzt sich die Form sichtbar wieder zusammen.
- TTS läuft nicht mehr über Browser-Sprachausgabe, damit Telefon und PC nicht doppelt sprechen. Ein selbst konfiguriertes HA-Skript erhält die Reaktion als `message`.

## 0.1.7

- Der erste Druck auf **Bestrafen** löst die erste Löschanfrage sofort aus; bestätigte weitere Löschungen folgen frühestens drei Sekunden später.
- Loslassen, Touch-Abbruch, Seitenwechsel, Fensterwechsel und Offline-Erkennung stoppen Timer und abbrechbare Browseranfragen.
- Simuliertes Verlustsignal und optionale Browser-Sprachausgabe beginnen schon beim ersten Druck; jede bestätigte Löschung verstärkt die Dreiecksanimation, Loslassen leitet die Erholung ein.
- TAU wird als größeres, zentriertes, animiertes, nach unten gerichtetes Dreieck mit rot-orangen Licht- und Ringbewegungen dargestellt.
- Die beiden Bedienknöpfe sind etwas kleiner und rechteckig; das Layout bleibt auf schmalen und niedrigen Displays vollständig sichtbar.

## 0.1.6

- Fernbedienung auf zwei große Haltebuttons reduziert: grün Belohnen, rot Bestrafen.
- Grün speichert einen bestätigten Admin-Belohnungseintrag und setzt den simulierten Zustand auf zufrieden.
- Rot löscht alle drei Sekunden genau einen Reward-Wissen-Eintrag; Loslassen stoppt die Löschung.
- Ereignisse für neue Wissensdaten lösen die grüne Dreiecksanimation aus.

## 0.1.5

- Das Add-on führt seine Update-Historie direkt im von Home Assistant erwarteten `tau_remote/CHANGELOG.md`.
- GitHub Actions veröffentlicht pro Add-on-Version ein passendes Image und einen versionierten GitHub-Prerelease.
- Der Store-Name bleibt **TAU Remote**; Version und Dokumentation stammen aus dem eigenen Add-on-Repository.

## 0.1.4

- HAOS-kompatible Watchdog-Prüfung über `http://[HOST]:8099/healthz`; dadurch wird das Add-on vom Supervisor korrekt validiert.

## 0.1.3

- Halten gewährt Wissen; beim roten Löschknopf wird nach drei Sekunden jeweils ein Reward-Eintrag gelöscht und beim Loslassen gestoppt.
- Bestätigte Wissenszugänge und -löschungen lösen grüne beziehungsweise rote simulierte TAU-Dreiecksreaktionen aus.

## 0.1.2

- Eigenständige TAU-Remote-PWA mit Home-Assistant-Ingress und Verbindung zur vorhandenen TRC-AI-Admin-API.
