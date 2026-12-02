#!/usr/bin/env bash
set -euo pipefail

ARTEX_VERSION="v0.7.1"
ARTEX_COMMIT="6479ed70f339057118e32b93df238850eed658b7"
ARTEX_REPOSITORY="https://github.com/BaaRai/ARTEX.git"
ARTEX_CHECKOUT="${1:-}"

if [ -z "$ARTEX_CHECKOUT" ] || [ "${ARTEX_CHECKOUT#/}" = "$ARTEX_CHECKOUT" ]; then
  echo "사용법: $0 /절대/경로/artex-v0.7.1" >&2
  exit 2
fi
if [ -e "$ARTEX_CHECKOUT" ]; then
  echo "중단: 대상 경로가 이미 존재합니다: $ARTEX_CHECKOUT" >&2
  exit 2
fi
command -v git >/dev/null || { echo "git이 필요합니다" >&2; exit 1; }
command -v docker >/dev/null || { echo "Docker Desktop WSL 통합이 필요합니다" >&2; exit 1; }
docker info >/dev/null
docker compose version >/dev/null
docker buildx version >/dev/null

git clone --branch "$ARTEX_VERSION" --depth 1 "$ARTEX_REPOSITORY" "$ARTEX_CHECKOUT"
cd "$ARTEX_CHECKOUT"
ACTUAL_COMMIT="$(git rev-parse HEAD)"
if [ "$ACTUAL_COMMIT" != "$ARTEX_COMMIT" ]; then
  echo "중단: v0.7.1 커밋 불일치 (예상 $ARTEX_COMMIT, 실제 $ACTUAL_COMMIT)" >&2
  exit 1
fi

cp .env.example .env
POSTGRES_VALUE="$(openssl rand -hex 24)"
RUNNER_VALUE="$(openssl rand -hex 32)"
sed -i "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$POSTGRES_VALUE/" .env
sed -i "s/^ARTEX_RUNNER_TOKEN=.*/ARTEX_RUNNER_TOKEN=$RUNNER_VALUE/" .env
printf '\nARTEX_SANDBOX=required\nARTEX_UPDATE_CHECK=0\nARTEX_NOISE_PROFILE=quiet\n' >> .env

docker compose -f docker-compose.yml -f docker-compose.desktop.yml build artex artex-runner
docker compose -f docker-compose.yml -f docker-compose.desktop.yml --profile build-only build artex-worker artex-egress-proxy
docker compose -f docker-compose.yml -f docker-compose.desktop.yml up -d

echo
echo "ARTEX $ARTEX_VERSION ($ARTEX_COMMIT) 설치 완료"
echo "브라우저: http://127.0.0.1:8787"
echo "설정 토큰 확인(외부 공유 금지):"
echo "  cd $ARTEX_CHECKOUT && docker compose -f docker-compose.yml -f docker-compose.desktop.yml logs artex | grep -i 'setup token'"

