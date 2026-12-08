#!/bin/bash

# Workflow Scheduler Cron Worker
# Calls the scheduler endpoint every 60 seconds

APP_URL="${APP_URL:-http://localhost:3000}"

if [ -z "${CRON_SECRET}" ]; then
  echo "[Cron Worker] CRON_SECRET is required"
  exit 1
fi
ENDPOINT="${APP_URL}/api/cron/workflow-scheduler"
INTERVAL="${CRON_INTERVAL:-60}"

echo "[Cron Worker] Starting workflow scheduler"
echo "[Cron Worker] Endpoint: ${ENDPOINT}"
echo "[Cron Worker] Interval: ${INTERVAL}s"

while true; do
  TIMESTAMP=$(date -u '+%Y-%m-%d %H:%M:%S UTC')

  RESPONSE=$(curl -s -w "\n%{http_code}" -X POST \
    -H "Authorization: Bearer ${CRON_SECRET}" \
    -H "Content-Type: application/json" \
    "${ENDPOINT}" 2>&1)

  HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
  BODY=$(echo "$RESPONSE" | sed '$d')

  if [ "$HTTP_CODE" = "200" ]; then
    PROCESSED=$(echo "$BODY" | grep -o '"processed":[0-9]*' | grep -o '[0-9]*')
    if [ "$PROCESSED" != "0" ] && [ -n "$PROCESSED" ]; then
      echo "[${TIMESTAMP}] Processed ${PROCESSED} schedule(s): ${BODY}"
    fi
    # Silent when no schedules are due (avoid log noise)
  else
    echo "[${TIMESTAMP}] Error (HTTP ${HTTP_CODE}): ${BODY}"
  fi

  sleep "${INTERVAL}"
done
