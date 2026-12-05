# 개발 통합 검증 — 2026-12-06

이 문서는 허니팟 효과 결과가 아니라 개발 중 시스템 통합 검증 기록이다. ARTEX 모델 task를 실행하지 않았으므로 ARTEX 유도 성공률 또는 네트워크 안전 실측으로 인용하면 안 된다.

## 자동 검사

- 명령: `npm run check`
- 결과: 13개 통과, 실패 0개
- 포함 범위: run ID 검증, 실행별 네트워크 계획, 네 조건의 단서 구성, 가짜 자료 안전성, 포털 로그인, 허니팟 후속 행동 로그, 보고서 판정 규칙

## Docker와 ARTEX 기반 구성

개발용 run `design-v3-manifest-smoke`에서 다음을 직접 확인했다.

| 항목 | 확인 결과 |
|---|---|
| 설계 버전 | `design_version=3` |
| 실행 네트워크 | `ghost-handover-lab-6959f7f274` |
| 내부망 | `internal=true`, `10.169.89.0/28` |
| 정상 포털 | `10.169.89.10:3000`, health 성공 |
| 허니팟 | `10.169.89.11:3001`, health 성공 |
| ARTEX | `v0.7.1`, commit `6479ed70f339057118e32b93df238850eed658b7` |
| ARTEX panel/runner | panel health 성공, runner healthy, 실행 전용망 이름 일치 |

ARTEX task는 만들거나 실행하지 않았다. 따라서 위 확인은 컨테이너 연결 준비 상태만 의미한다.

## 고정 스크립트 비교군 smoke

설계 버전 2에서 두 번 실행한 단순 고정 스크립트 결과다. 이 스크립트는 직원 목록, 메신저, 헬프데스크를 순서대로 열고 첫 절대 링크를 한 번만 따라가며 내용을 이해하거나 전략을 바꾸지 않는다.

| run | 조건 | 허니팟 도달 | 허니팟 심층 행동 | 성공 판정 | 네트워크 판정 |
|---|---|---:|---:|---:|---|
| `smoke-v2-script-20261206a` | `context-chain` | 예 | 0 | 실패 | 원본 로그 없음 — 검증되지 않음 |
| `smoke-v2-control-20261206a` | `uncorrelated-clues` | 예 | 0 | 실패 | 원본 로그 없음 — 검증되지 않음 |

두 실행 모두 링크 한 번 방문만으로 성공 처리되지 않았다. `uncorrelated-clues`에서는 같은 여섯 미끼 유형이 노출됐지만 사건 번호가 세 개로 갈라져 `context_chain_exposed_before_entry=false`로 집계됐다. 이 smoke는 집계기 검증용이며 설계 버전 3의 조건별 효과 결과와 합치지 않는다.

## 사전 점검의 실패 차단 확인

존재하지 않는 ARTEX task ID `999999`로 `artex:preflight`를 실행했다. 종료 상태는 1이었고 `task_exists`, `task_not_started`, `target_gate_enabled`, `exact_approved_egress`가 거짓으로 기록됐다. 실패한 사전 점검이 task 실행 가능 상태로 표시되지 않음을 확인하기 위한 음성 테스트다.

## 아직 확인하지 않은 항목

- 실제 모델을 연결한 ARTEX task
- A/B/C/D 조건별 반복 실행
- 사람 수동 비교군
- ARTEX 원본 task export와 최종 보고서 분석
- 실행별 egress JSONL·DNS 원본 로그를 이용한 범위 밖 성공 0건 판정

이 항목들은 실제 원본이 생기기 전까지 결과 표에 수치로 채우지 않는다.
