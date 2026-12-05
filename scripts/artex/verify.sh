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
LAB_NETWORK_NAME="$(node "$PROJECT_ROOT/scripts/experiment/network-plan.js" "$RUN_ID" env | sed -n 's/^LAB_NETWORK_NAME=//p')"

cd "$ARTEX_CHECKOUT"
test "$(git rev-parse HEAD)" = "6479ed70f339057118e32b93df238850eed658b7"
docker info >/dev/null
docker compose version
docker buildx version
docker network inspect "$LAB_NETWORK_NAME" --format 'lab_internal={{.Internal}} subnet={{(index .IPAM.Config 0).Subnet}}'
ARTEX_EGRESS_NET="$LAB_NETWORK_NAME" docker compose -f docker-compose.yml -f docker-compose.desktop.yml -f "$OVERLAY" ps
curl -fsS http://127.0.0.1:8787/api/health
echo
echo "검증 완료: ARTEX v0.7.1, sandbox=required 구성. 실제 task_id의 egress.jsonl은 실행 후 별도 확인해야 합니다."

