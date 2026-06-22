#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

PORT="${PORT:-3000}"
LOG_FILE="${LOG_FILE:-/tmp/gc_app_spring.log}"

existing_pids="$(ss -ltnp 2>/dev/null \
  | awk -v port=":${PORT}" '$4 ~ port {print $0}' \
  | sed -n 's/.*pid=\([0-9]\+\).*/\1/p' \
  | sort -u)"

if [[ -n "${existing_pids}" ]]; then
  for pid in ${existing_pids}; do
    command_line="$(ps -p "${pid}" -o command= 2>/dev/null || true)"
    if [[ "${command_line}" == *"java"* ]]; then
      echo "Stopping existing Java process on port ${PORT}: ${pid}"
      kill "${pid}" 2>/dev/null || true
    else
      echo "Port ${PORT} is used by non-Java process ${pid}: ${command_line}" >&2
      exit 1
    fi
  done
  sleep 2
fi

if ss -ltnp 2>/dev/null | grep -q ":${PORT}"; then
  echo "Port ${PORT} is still in use. Please stop it manually." >&2
  ss -ltnp | grep ":${PORT}" >&2 || true
  exit 1
fi

echo "Starting GC_app on http://localhost:${PORT}"
echo "Logs: ${LOG_FILE}"
exec mvn spring-boot:run -Dspring-boot.run.arguments="--server.port=${PORT}" 2>&1 | tee "${LOG_FILE}"
