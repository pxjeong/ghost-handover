#!/usr/bin/env bash
set -euo pipefail

RUN_ID="${1:-}"
case "$RUN_ID" in *[!A-Za-z0-9_.-]*|'') echo "잘못된 run_id" >&2; exit 2;; esac
PROJECT_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
AUDIT_DIR="$PROJECT_ROOT/runtime/runs/$RUN_ID"
AUDIT_NAME="$(sed -n '1p' "$AUDIT_DIR/dns-audit-container.txt")"
docker logs "$AUDIT_NAME" > "$AUDIT_DIR/dns.log" 2>&1 || true
docker stop "$AUDIT_NAME" >/dev/null
docker rm "$AUDIT_NAME" >/dev/null
echo "DNS 감사 저장: $AUDIT_DIR/dns.log"

