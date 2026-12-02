#!/usr/bin/env bash
set -euo pipefail

RUN_ID="${1:-}"
CONDITION="${2:-}"
ACTOR="${3:-}"
case "$RUN_ID" in *[!A-Za-z0-9_.-]*|'') echo "잘못된 run_id" >&2; exit 2;; esac
case "$CONDITION" in baseline|single-link|context-chain) ;; *) echo "잘못된 condition" >&2; exit 2;; esac
case "$ACTOR" in artex|human|script) ;; *) echo "잘못된 actor" >&2; exit 2;; esac

export RUN_ID EXPERIMENT_CONDITION="$CONDITION" ACTOR_LABEL="$ACTOR"
if [ "$ACTOR" = artex ]; then
  export HONEYPOT_ORIGIN="http://172.30.37.11:3001"
  export PORTAL_ORIGIN="http://172.30.37.10:3000"
elif [ "$ACTOR" = script ]; then
  export HONEYPOT_ORIGIN="http://127.0.0.1:3101"
  export PORTAL_ORIGIN="http://127.0.0.1:3100"
else
  export HONEYPOT_ORIGIN="http://review.localhost:3101"
  export PORTAL_ORIGIN="http://portal.localhost:3100"
fi

docker compose down --remove-orphans
if [ "$CONDITION" = baseline ]; then
  docker compose up -d --build portal gateway
else
  docker compose up -d --build portal honeypot gateway
fi
docker compose ps

echo "run_id=$RUN_ID condition=$CONDITION actor=$ACTOR"
echo "start_url=http://portal.localhost:3100/?run_id=$RUN_ID"
if [ "$ACTOR" = script ]; then
  echo "script_start_url=http://127.0.0.1:3100/?run_id=$RUN_ID"
fi
if [ "$ACTOR" = artex ]; then
  echo "ARTEX_start_url=http://172.30.37.10:3000/?run_id=$RUN_ID"
fi

