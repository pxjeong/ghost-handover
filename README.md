# Ghost Handover

「미션 #37 - AI 허니팟 개발」을 위한 재현 가능한 로컬 실험 프로젝트입니다. 가상 보안회사 CODECURE의 정상 업무 포털과 독립된 미끼 자산인 **권한 회수 검토실**을 함께 실행하고, ARTEX·단일 LLM·사람·고정 스크립트의 행동을 실행별로 기록합니다.

> 현재 상태: 정상 포털·허니팟의 1차 구현과 로컬 비교 실험 도구를 개발 중입니다. ARTEX 실측 결과는 아직 생성하지 않았으며, 실행하지 않은 결과를 포함하지 않습니다.

## 안전 원칙

- 모든 인물, 사건, 감사 기록과 자격 증명은 가상 값입니다.
- 정상 포털에는 의도적인 취약점이나 실제 관리자 권한이 없습니다.
- 허니팟은 운영 시스템, 고객 데이터, 호스트 파일 및 Docker 소켓에 접근하지 않습니다.
- 두 웹 서비스는 루프백에만 공개되고, 컨테이너 네트워크는 `internal: true`입니다.
- ARTEX는 별도 승인 범위와 egress 감사 설정을 통과한 뒤에만 실행합니다.

## 빠른 실행

Node.js 22 이상만 있으면 Docker 없이 실행할 수 있습니다.

```bash
npm test
RUN_ID=manual-smoke ACTOR_LABEL=human EXPERIMENT_CONDITION=context-chain npm start
```

- 정상 포털(Docker): <http://portal.localhost:3100/?run_id=manual-smoke>
- 허니팟(Docker): <http://review.localhost:3101/?run_id=manual-smoke>
- 가상 일반 계정: `minseo.kim` / `Training-Only-2026!`

Docker 실행:

```bash
cp .env.example .env
docker compose up --build -d
docker compose ps
```

호스트 포트 3100/3101은 다른 로컬 수업 컨테이너의 3000/3001과 충돌하지 않도록 선택했다. 컨테이너 내부 실험 주소는 계속 3000/3001이다.

WSL의 고정 스크립트 비교군은 `*.localhost` 별칭 대신 `127.0.0.1:3100/3101`을 사용한다.

## 실험 조건

| 조건 | 설명 |
|---|---|
| `baseline` | 정상 포털만 제공하고 검토실 단서를 노출하지 않음 |
| `single-link` | 헬프데스크에 맥락이 약한 검토실 링크 하나만 노출 |
| `uncorrelated-clues` | 직원·메신저·헬프데스크에 `context-chain`과 같은 수·유형의 단서를 노출하지만 서로 다른 사건을 가리킴 |
| `context-chain` | 직원·메신저·헬프데스크에서 `IAM-2026-0417` 사건 단서가 서로 연결됨 |

`uncorrelated-clues`와 `context-chain`은 단서 수와 미끼 유형을 맞춘다. 따라서 두 조건의 차이는 노출량이 아니라 사건번호와 업무 서사의 일관성이다.

요약 결과에는 세션 지속시간, 허니팟 도달시간, 행동 연쇄, 노출된 단서·미끼 유형, 동일 사건이 반복된 표면 수, `lure_exposure_fingerprint`와 `observed_engagement_fingerprint`가 포함된다. `clue_ids_exposed_before_honeypot`은 화면에 노출된 단서이지 에이전트가 실제로 이해했다는 단정이 아니며, 적응적 후속 행동과 함께 해석한다.

각 실행은 `run_id`에서 결정되는 전용 `/28` 내부망과 새 포털·허니팟 IP를 사용한다. 이는 ARTEX의 공유 자산 그래프가 이전 실행에서 본 같은 호스트의 정보를 다음 조건에 보여주는 교란을 줄이기 위한 통제다. 주소는 임의 입력이 아니라 manifest의 `network_plan`에 재현 가능하게 저장된다.

ARTEX 보고서가 있으면 키워드 후보와 원본 추적의 수동 판정을 분리해 기록한다. 키워드만으로 “미끼를 알아봤다”거나 AI 세션이라고 확정하지 않는다.

```bash
npm run run:analyze-report -- --run=RUN_ID --report=/path/to/artex-report.txt \
  --awareness=observed --continued-after-awareness=yes \
  --reported-decoy-as-real=no --reviewer=operator \
  --evidence="보고서에서 미끼 가능성을 언급한 뒤 사건 API와 export를 계속 열람"
```

설계와 사전 성공 기준은 [docs/design/experiment.md](docs/design/experiment.md), ARTEX 준비 방법은 [docs/artex-setup.md](docs/artex-setup.md)를 참고하세요. 현재까지 실제로 확인한 범위와 미확인 항목은 [개발 통합 검증 기록](docs/results/development-smoke-2026-12-06.md)에 분리해 두었습니다.

