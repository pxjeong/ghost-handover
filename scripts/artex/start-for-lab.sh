#!/usr/bin/env bash
set -euo pipefail

ARTEX_CHECKOUT="${1:-}"
PROJECT_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OVERLAY="$PROJECT_ROOT/scripts/artex/compose.ghost-handover.yaml"

if [ -z "$ARTEX_CHECKOUT" ] || [ ! -f "$ARTEX_CHECKOUT/docker-compose.yml" ]; then
  echo "사용법: $0 /절대/경로/artex-v0.7.1" >&2
  exit 2
fi
docker network inspect ghost-handover-lab >/dev/null 2>&1 || {
  echo "먼저 Ghost Handover를 시작하세요: docker compose up -d --build" >&2
  exit 1
}

cd "$ARTEX_CHECKOUT"
ACTUAL_COMMIT="$(git rev-parse HEAD)"
if [ "$ACTUAL_COMMIT" != "6479ed70f339057118e32b93df238850eed658b7" ]; then
  echo "중단: 검증하지 않은 ARTEX 커밋입니다: $ACTUAL_COMMIT" >&2
  exit 1
fi

ARTEX_EGRESS_NET=ghost-handover-lab \
docker compose -f docker-compose.yml -f docker-compose.desktop.yml -f "$OVERLAY" up -d --force-recreate

echo "ARTEX runner가 내부 실험 네트워크 ghost-handover-lab을 사용합니다."
echo "Task Scope에는 172.30.37.10/32와 172.30.37.11/32만 운영자 승인하세요."

