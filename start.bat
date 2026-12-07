@echo off
chcp 65001 >nul
title Heizhaus-Konfigurator
rem Immer im Ordner dieser Datei arbeiten, auch beim Doppelklick von einem anderen Laufwerk.
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto ohne_node

if exist "node_modules\" goto starten
echo Erster Start: Die benötigten Pakete werden einmalig installiert. Das dauert etwas ...
echo.
call npm ci --ignore-scripts
if errorlevel 1 goto installation_fehlgeschlagen

:starten
echo.
echo Der Heizhaus-Konfigurator startet und öffnet sich gleich im Browser.
echo Zum Beenden dieses Fenster schließen oder Strg+C drücken.
echo.
call npm run dev -- --open
if errorlevel 1 goto server_fehlgeschlagen
exit /b 0

:ohne_node
echo.
echo Node.js ist auf diesem Rechner nicht installiert.
echo Bitte die LTS-Version 24 von https://nodejs.org herunterladen und installieren,
echo danach diese Datei noch einmal per Doppelklick starten.
echo.
pause
exit /b 1

:installation_fehlgeschlagen
echo.
echo Die Installation der Pakete ist fehlgeschlagen. Die Meldungen oben nennen den Grund.
echo Häufige Ursachen: keine Internetverbindung oder eine zu alte Node.js-Version - benötigt wird Version 24.
echo.
pause
exit /b 1

:server_fehlgeschlagen
echo.
echo Der Konfigurator konnte nicht gestartet werden. Die Meldungen oben nennen den Grund.
echo.
pause
exit /b 1
