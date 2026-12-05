#!/usr/bin/env bash
set -euo pipefail

root_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
modo=carga
case "${1:-}" in
  carga|estres|quiebre|demo) modo="$1"; shift ;;
esac

dashboard_port=-1
case "${1:-}" in
  --live) dashboard_port=5665; shift ;;
esac
if (( $# != 0 )); then
  echo 'Uso: ./prueba-carga.sh [carga|estres|quiebre|demo] [--live]' >&2
  exit 2
fi

if ! command -v k6 >/dev/null; then
  echo 'No se encontró k6 en PATH.' >&2
  exit 127
fi

if [[ -z "${PRUEBA_CLAVE:-}" ]]; then
  read -rsp 'Contraseña del operador de pruebas: ' PRUEBA_CLAVE
  printf '\n'
fi
if [[ -z "$PRUEBA_CLAVE" ]]; then
  echo 'La contraseña está vacía.' >&2
  exit 2
fi
export PRUEBA_CLAVE

reports_root="${NOVAPALMA_REPORTES_DIR:-$root_dir/reportes}"
mkdir -p -- "$reports_root"
report_dir="$(mktemp -d "$reports_root/$modo-$(date +%Y%m%d-%H%M%S)-XXXXXX")"
printf 'Reportes de %s en %s\n' "$modo" "$report_dir"
if [[ "$dashboard_port" != -1 ]]; then
  printf 'Panel en vivo: http://127.0.0.1:%s\n' "$dashboard_port"
  printf 'Al finalizar, cierra la pestaña del panel para que k6 termine.\n'
fi

K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_HOST=127.0.0.1 \
  K6_WEB_DASHBOARD_PORT="$dashboard_port" K6_WEB_DASHBOARD_PERIOD=5s \
  K6_WEB_DASHBOARD_EXPORT="$report_dir/reporte.html" \
  k6 run --include-system-env-vars -e "PRUEBA_MODO=$modo" \
    --out "csv=$report_dir/metricas.csv" "$root_dir/tests/viajes.k6.js" \
  |& tee "$report_dir/resumen.txt"
