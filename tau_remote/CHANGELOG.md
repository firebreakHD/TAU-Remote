# Änderungsverlauf · TAU Remote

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
