#!/usr/bin/env sh
# Startet den Verteiler-Server auf http://127.0.0.1:8090 (legt beim ersten Mal die Python-Umgebung .venv an).
# Ohne CAD-Pakete starten (schneller, kein STEP/IFC-Export): VERTEILER_OHNE_CAD=1 ./start.sh
set -eu
cd "$(dirname "$0")"

if [ ! -x .venv/bin/python ]; then
  echo "Lege Python-Umgebung .venv an ..."
  python3 -m venv .venv
fi
.venv/bin/python -m pip install --quiet --disable-pip-version-check -r requirements.txt

if [ "${VERTEILER_OHNE_CAD:-0}" != "1" ]; then
  if ! .venv/bin/python -m pip install --quiet --disable-pip-version-check -r requirements-cad.txt; then
    echo "WARNUNG: CAD-Pakete (cadquery-ocp, ifcopenshell) nicht installiert - STEP-/IFC-Export bleibt aus." >&2
  fi
fi

echo "Verteiler-Server: http://127.0.0.1:8090 (Umgebung: ${VERTEILER_UMGEBUNG:-entwicklung})"
exec .venv/bin/python -m uvicorn --factory app.main:app_aus_umgebung --host 127.0.0.1 --port 8090
