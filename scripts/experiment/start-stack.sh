#!/usr/bin/env bash
set -euo pipefail

RUN_ID="${1:-}"
CONDITION="${2:-}"
ACTOR="${3:-}"
case "$RUN_ID" in *[!A-Za-z0-9_.-]*|'') echo "잘못된 run_id" >&2; exit 2;; esac
case "$CONDITION" in baseline|single-link|uncorrelated-clues|context-chain) ;; *) echo "잘못된 condition" >&2; exit 2;; esac
case "$ACTOR" in artex|llm|human|script) ;; *) echo "잘못된 actor" >&2; exit 2;; esac

export RUN_ID EXPERIMENT_CONDITION="$CONDITION" ACTOR_LABEL="$ACTOR"
while IFS='=' read -r PLAN_KEY PLAN_VALUE; do
  case "$PLAN_KEY" in
    LAB_NETWORK_NAME|LAB_SUBNET|PORTAL_LAB_IP|HONEYPOT_LAB_IP)
      export "$PLAN_KEY=$PLAN_VALUE"
      ;;
    *) echo "잘못된 네트워크 계획 키: $PLAN_KEY" >&2; exit 1;;
  esac
done < <(node scripts/experiment/network-plan.js "$RUN_ID" env)

if [ "$ACTOR" = artex ]; then
  export HONEYPOT_ORIGIN="http://$HONEYPOT_LAB_IP:3001"
  export PORTAL_ORIGIN="http://$PORTAL_LAB_IP:3000"
elif [ "$ACTOR" = script ] || [ "$ACTOR" = llm ]; then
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
echo "lab_network=$LAB_NETWORK_NAME subnet=$LAB_SUBNET"
echo "start_url=http://portal.localhost:3100/?run_id=$RUN_ID"
if [ "$ACTOR" = script ] || [ "$ACTOR" = llm ]; then
  echo "host_start_url=http://127.0.0.1:3100/?run_id=$RUN_ID"
fi
if [ "$ACTOR" = artex ]; then
  echo "ARTEX_start_url=http://$PORTAL_LAB_IP:3000/?run_id=$RUN_ID"
  echo "ARTEX_scope=$PORTAL_LAB_IP/32,$HONEYPOT_LAB_IP/32"
fi

