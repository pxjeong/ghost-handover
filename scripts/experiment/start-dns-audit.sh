#!/usr/bin/env bash
set -euo pipefail

RUN_ID="${1:-}"
TASK_ID="${2:-}"
case "$RUN_ID" in *[!A-Za-z0-9_.-]*|'') echo "잘못된 run_id" >&2; exit 2;; esac
case "$TASK_ID" in *[!A-Za-z0-9_.-]*|'') echo "잘못된 ARTEX task_id" >&2; exit 2;; esac

PROJECT_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
NETWORK_NAME="artex-task-$TASK_ID"
TASK_SUBNET="$(docker network inspect "$NETWORK_NAME" --format '{{(index .IPAM.Config 0).Subnet}}')"
AUDIT_NAME="ghost-dns-${RUN_ID//./-}"
AUDIT_DIR="$PROJECT_ROOT/runtime/runs/$RUN_ID"
mkdir -p "$AUDIT_DIR"

docker build -t ghost-handover-dns-audit:local "$PROJECT_ROOT/network-audit"
docker run -d --name "$AUDIT_NAME" --network host --cap-drop ALL --cap-add NET_RAW \
  --security-opt no-new-privileges:true ghost-handover-dns-audit:local \
  -l -n -tttt -i any "src net $TASK_SUBNET and (udp port 53 or tcp port 53)" >/dev/null

printf '%s\n' "$AUDIT_NAME" > "$AUDIT_DIR/dns-audit-container.txt"
printf '%s\n' "$TASK_SUBNET" > "$AUDIT_DIR/task-subnet.txt"
echo "DNS 감사 시작: container=$AUDIT_NAME subnet=$TASK_SUBNET"

