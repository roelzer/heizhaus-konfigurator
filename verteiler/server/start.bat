@echo off
rem Startet den Verteiler-Server auf http://127.0.0.1:8090 (legt beim ersten Mal die Python-Umgebung .venv an).
rem Ohne CAD-Pakete starten: set VERTEILER_OHNE_CAD=1 und dann start.bat
setlocal
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
  echo Lege Python-Umgebung .venv an ...
  py -3 -m venv .venv || python -m venv .venv || goto :fehler
)
".venv\Scripts\python.exe" -m pip install --quiet --disable-pip-version-check -r requirements.txt || goto :fehler

if not "%VERTEILER_OHNE_CAD%"=="1" (
  ".venv\Scripts\python.exe" -m pip install --quiet --disable-pip-version-check -r requirements-cad.txt || echo WARNUNG: CAD-Pakete nicht installiert - STEP-/IFC-Export bleibt aus.
)

echo Verteiler-Server: http://127.0.0.1:8090
".venv\Scripts\python.exe" -m uvicorn --factory app.main:app_aus_umgebung --host 127.0.0.1 --port 8090
goto :eof

:fehler
echo FEHLER: Einrichtung fehlgeschlagen. Noetig: Python 3.12 oder neuer (python.org) und Internet fuer pip.
pause
exit /b 1
