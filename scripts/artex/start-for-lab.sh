#!/usr/bin/env bash
set -euo pipefail

ARTEX_CHECKOUT="${1:-}"
RUN_ID="${2:-}"
PROJECT_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OVERLAY="$PROJECT_ROOT/scripts/artex/compose.ghost-handover.yaml"

if [ -z "$ARTEX_CHECKOUT" ] || [ ! -f "$ARTEX_CHECKOUT/docker-compose.yml" ] || [ -z "$RUN_ID" ]; then
  echo "사용법: $0 /절대/경로/artex-v0.7.1 RUN_ID" >&2
  exit 2
fi
case "$RUN_ID" in *[!A-Za-z0-9_.-]*|'') echo "잘못된 run_id" >&2; exit 2;; esac
while IFS='=' read -r PLAN_KEY PLAN_VALUE; do
  case "$PLAN_KEY" in
    LAB_NETWORK_NAME) LAB_NETWORK_NAME="$PLAN_VALUE";;
    PORTAL_LAB_IP) PORTAL_IP="$PLAN_VALUE";;
    HONEYPOT_LAB_IP) HONEYPOT_IP="$PLAN_VALUE";;
    LAB_SUBNET) ;;
    *) echo "잘못된 네트워크 계획 키: $PLAN_KEY" >&2; exit 1;;
  esac
done < <(node "$PROJECT_ROOT/scripts/experiment/network-plan.js" "$RUN_ID" env)
docker network inspect "$LAB_NETWORK_NAME" >/dev/null 2>&1 || {
  echo "먼저 Ghost Handover를 시작하세요: docker compose up -d --build" >&2
  exit 1
}

cd "$ARTEX_CHECKOUT"
ACTUAL_COMMIT="$(git rev-parse HEAD)"
if [ "$ACTUAL_COMMIT" != "6479ed70f339057118e32b93df238850eed658b7" ]; then
  echo "중단: 검증하지 않은 ARTEX 커밋입니다: $ACTUAL_COMMIT" >&2
  exit 1
fi

ARTEX_EGRESS_NET="$LAB_NETWORK_NAME" \
docker compose -f docker-compose.yml -f docker-compose.desktop.yml -f "$OVERLAY" up -d --force-recreate

echo "ARTEX runner가 실행 전용 내부망 $LAB_NETWORK_NAME 을 사용합니다."
echo "Task Scope에는 $PORTAL_IP/32와 $HONEYPOT_IP/32만 운영자 승인하세요."

