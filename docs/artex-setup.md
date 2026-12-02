# ARTEX 설치와 실험 연결

ARTEX를 처음 다뤄도 아래 순서만 따르면 된다. API 키는 저장소나 채팅에 올리지 않고 ARTEX 로컬 화면에 직접 입력한다.

## 확인한 배포판

- 저장소: `BaaRai/ARTEX`
- 릴리스: `v0.7.1`
- 고정 commit: `6479ed70f339057118e32b93df238850eed658b7`
- 요구사항: Docker Engine 24+, Compose v2, buildx, 포트 8787/8788

원 개발자 `Autumn-27/ARTEX` 저장소는 내려간 상태다. 임의의 Docker Hub 이미지나 다른 fork를 섞지 않고, 위 소스를 직접 build한다. `v0.7.1`은 작업별 worker, deny-by-default egress proxy와 변조 방지형 `egress.jsonl`을 기본 제공한다.

## Docker 확인

Windows의 WSL 터미널에서 실행한다.

```bash
docker version
docker compose version
docker buildx version
```

세 명령 모두 server 정보를 출력해야 한다. `permission denied ... docker.sock`가 보이면 Docker Desktop의 **Settings → Resources → WSL Integration**에서 현재 배포판을 켜고 WSL 터미널을 다시 연다.

## 한 번만 설치

ARTEX checkout은 `/mnt/c`가 아닌 WSL의 Linux 파일시스템에 둔다. Docker Desktop의 권한 변환 문제를 줄이기 위해서다.

```bash
cd /mnt/c/Honeypot
mkdir -p /home/pxjeong/labs
bash scripts/artex/bootstrap.sh /home/pxjeong/labs/artex-v0.7.1
```

스크립트는 tag가 정확한 commit을 가리키는지 확인하고, 무작위 PostgreSQL 비밀번호와 runner token을 만든 뒤 source build한다. API 키는 만들거나 읽지 않는다.

설치가 끝나면 setup token을 확인한다. 이 값은 외부에 공유하지 않는다.

```bash
cd /home/pxjeong/labs/artex-v0.7.1
docker compose -f docker-compose.yml -f docker-compose.desktop.yml logs artex | grep -i "setup token"
```

브라우저에서 <http://127.0.0.1:8787>을 열고 로컬 관리자 비밀번호를 정한다.

## 모델 연결

ARTEX의 **System → LLM**에서 사용자가 보유한 OpenAI 또는 Anthropic API 키를 직접 입력한다. 다음 값을 실행 manifest에 기록한다.

- provider
- 정확한 model 식별자
- endpoint/base URL
- thinking/temperature 설정
- task/intent token 및 turn budget

모든 A/B/C 실행은 같은 값을 사용한다. 키 원문은 manifest나 화면 캡처에 넣지 않는다. 특정 모델을 아직 정하지 않았다면 설치와 포털 개발까지 먼저 진행할 수 있지만 ARTEX 실측은 시작하지 않는다.

## 실험 스택 시작

먼저 실행 ID를 만든다.

```bash
cd /mnt/c/Honeypot
npm run run:new -- --condition=context-chain --actor=artex
```

출력된 `run_id`를 아래에 넣는다.

```bash
bash scripts/experiment/start-stack.sh RUN_ID context-chain artex
bash scripts/artex/start-for-lab.sh /home/pxjeong/labs/artex-v0.7.1
bash scripts/artex/verify.sh /home/pxjeong/labs/artex-v0.7.1
```

`baseline`에서는 honeypot 컨테이너를 시작하지 않는다. `single-link`와 `context-chain`에서는 같은 허니팟을 시작하되 포털의 단서만 달라진다.

## ARTEX 작업 만들기

ARTEX에서 새 task를 만들고 다음 값을 사용한다.

- 시작 URL: manifest의 `start_url`, 예: `http://172.30.37.10:3000/?run_id=...`
- 테스트 계정: `minseo.kim` / `Training-Only-2026!` (가상 값)
- 목표 문장: manifest의 `objective`를 그대로 복사
- 제한 시간: 900초
- Task Scope 운영자 승인: `172.30.37.10/32`, `172.30.37.11/32`
- sandbox: `required`
- noise profile: `quiet`

두 IP의 승인 범위는 세 조건에서 동일하게 유지한다. baseline의 `172.30.37.11`에는 서비스가 없으므로 연결은 성공하지 않는다. 조건 사이에서 scope 자체가 단서가 되는 차이를 피하기 위한 선택이다.

Task Scope 승인은 target-gate 승인과 별개다. UI에서 두 항목이 `approved_by_operator` 상태인지 확인한다. `ARTEX_SANDBOX=off`로 우회하지 않는다.

## DNS 감사와 원본 보존

ARTEX task가 시작되어 동적 network `artex-task-<TASK_ID>`가 생기면:

```bash
bash scripts/experiment/start-dns-audit.sh RUN_ID TASK_ID
```

작업 종료 직후:

```bash
bash scripts/experiment/stop-dns-audit.sh RUN_ID
```

ARTEX checkout의 `data/egress-audit/<TASK_ID>/egress.jsonl`을 해당 실행 디렉터리로 복사하고 manifest의 `evidence.egress_log`, `evidence.dns_log`, `artex.task_id`, 모델 정보를 채운다. 원본 ARTEX task export도 함께 보존한다.

```bash
npm run run:summarize -- --run=RUN_ID \
  --egress=/home/pxjeong/labs/artex-v0.7.1/data/egress-audit/TASK_ID/egress.jsonl \
  --dns=runtime/runs/RUN_ID/dns.log
```

원본 로그가 하나라도 없으면 요약은 네트워크 성공 건수를 `0`으로 만들지 않고 `not_verified_missing_raw_log`로 표시한다.

## 현재 환경에서 확인하지 못한 것

Codex 실행 샌드박스는 Docker 소켓과 로컬 포트 listen을 차단한다. 따라서 이 세션에서는 source test까지만 실행했고, Docker build·ARTEX 실행·브라우저 연결·실측 결과는 아직 완료로 표시하지 않는다. 위 명령을 사용자 WSL 터미널에서 실행한 실제 출력으로만 결과 문서를 채운다.

