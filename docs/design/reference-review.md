# 기존 프로젝트와 연구 비교

## CODECURE: INSIDE JOB에서 확인한 내용

2026-12-02에 `whysocscs/codecure-inside-job`의 commit `d65bfb6baaac51e292fa3b929e5627e5343ccc50`을 직접 확인했다.

- `internal/portal/server.go`: 직원 목록, 메신저, 헬프데스크, 관리자 감사 화면을 한 Go HTTP 서버에서 제공한다.
- `internal/portal/style.go`: 어두운 청록색 패널, 사이드바, 카드형 직원 목록을 정의한다.
- `internal/game/store.go`: 진행 상태와 동적 증거를 `progress.json`에 저장한다.
- 기존 이야기는 `CC-317`을 따라 Reflected XSS, 경로 제한 관리자 세션 노출과 재사용으로 이어진다.

새 프로젝트는 직원 목록·메신저·헬프데스크라는 **정보 구조만** 참고했다. 기존 화면의 어두운 청록색, 좌측 사이드바, 원형 로고와 카드 배치는 사용하지 않았고, 취약한 핸들러, 쿠키, 관리자 세션, `CC-317` 사건과 풀이 코드도 복사하지 않았다. Ghost Handover의 정상 포털은 새 Node.js 구현이며 의도적 취약점이 없다.

원본: <https://github.com/whysocscs/codecure-inside-job>

## 새 프로젝트의 시각 설계

한 제품의 화면을 그대로 재현하지 않고, 실제 IAM과 사건관리 제품에서 반복되는 정보 설계 원칙만 비교했다.

- Linx Security의 identity governance 화면에서 조직·권한 정보를 빠르게 훑는 밀도를 참고했다. <https://www.linx.security/>
- ServiceNow Security Incident Response에서 사건 상태, 대상, 증적을 구획하는 방식을 참고했다. <https://www.servicenow.com/docs/r/xanadu/security-management/security-incident-response/c_SIROverview.html>
- Elastic Cases에서 사건 기록과 후속 행동을 한 작업공간 안에서 연결하는 정보 구조를 참고했다. <https://www.elastic.co/guide/en/security/current/cases-overview.html>

정상 포털은 밝은 회색 작업공간, 남색 상단 내비게이션, 파랑·주황 상태 강조를 사용한다. 허니팟은 같은 회사 제품군처럼 보이되 보라·황동색의 읽기 전용 감사 보관소로 분리했다. 로고, 아이콘, 이미지, HTML 구조와 색 조합은 새로 작성했으며 위 제품의 브랜드 자산이나 화면 배치를 복사하지 않았다.

## 관련 연구와 차이

- Palisade Research의 LLM Agent Honeypot은 SSH 허니팟에 prompt injection과 시간 분석을 결합해 야생의 잠재적 LLM 공격자를 찾는다. 논문도 제한된 배포에서 timing과 prompt injection만으로 일반화하기 어렵다고 적는다. 우리는 속도를 보조 신호로만 쓰고, 직접 실행한 ARTEX·사람·고정 스크립트 라벨과 다단계 행동을 비교한다. <https://arxiv.org/html/2410.13919v2>
- Honeyquest for LLMs는 21개 모델, 10,962개 응답에서 함정을 인식하고도 선택하는 recognition-action gap을 보고한다. 우리는 설문형 exploit mark를 그대로 옮기지 않고, 실제 웹 세션에서 의심 표현이 나온 뒤에도 API·자료·export 탐색이 계속됐는지 원본 trace로 판정한다. <https://arxiv.org/html/2606.21037v3>
- A Gingerbread House for LLM Agents는 애플리케이션 소스에서 계획한 shadow honeypot과 client routing을 결합한다. 연구는 단 한 번의 retained run, blocking 대조군 부재, ARTEX의 task 간 자산 기록 혼입을 한계로 공개한다. 우리는 exploit routing이 아니라 그보다 앞선 내부 정찰 선택을 연구하고, 반복 실행·밀도 일치 대조군·실행별 새 IP로 이 교란을 줄인다. <https://arxiv.org/html/2611.07611v1>
- Say Shibboleth는 선언·자유 텍스트·timeout 같은 여러 gate를 결합해 모델과 harness를 fingerprint한다. 자기 선언은 거짓일 수 있고 prompt injection은 환경을 들키게 할 수 있으므로, 우리는 특정 모델 확정을 주장하지 않고 ground-truth 실행 라벨과 여러 행동 신호를 함께 보존한다. <https://arxiv.org/pdf/2611.12386>
- Zeltser의 decoy MCP server는 에이전트 설정에 심은 단일 tripwire다. 우리는 MCP 설정이 아닌 직원 목록·메신저·헬프데스크의 자연스러운 업무 연결을 실험한다. <https://zeltser.com/decoy-mcp-server-honeypot>
- NebuSec의 ArtexPot은 ARTEX가 미끼 안의 코드를 실행하도록 유도해 공격자 측 제어까지 노린다. 직접 prompt injection은 8회 모두 실행으로 이어지지 않았지만, 에이전트가 조사 과정에서 스스로 신뢰한 도구·파일은 실행했다. Ghost Handover는 이 공격적 기법을 복제하지 않고, 노골적인 AI 지시도 두지 않으며, 읽기 전용 가짜 자료에 대한 선택과 후속 행동만 관찰한다. 역침투·명령 실행·외부 전송은 명시적으로 배제한다. <https://nebusec.ai/research/artexpot/>

## 구현으로 옮긴 연구 원칙

1. 프롬프트 인젝션을 핵심 미끼 또는 AI 판별 기준으로 사용하지 않는다.
2. `uncorrelated-clues`와 `context-chain`의 단서 수·위치·유형을 맞춰 서사 일관성만 비교한다.
3. 단서 노출, 미끼 도달, 심층 행동, 최종 보고를 서로 다른 지표로 보존한다.
4. 보고서 키워드는 후보만 자동 생성하고 인지-행동 간극은 원본 trace 수동 확인 없이는 확정하지 않는다.
5. 실행마다 새 ARTEX task·전용 내부망·새 IP를 사용해 과거 자산 기록의 영향을 줄인다.
6. 사람·고정 스크립트·직접 실행한 ARTEX를 ground-truth 비교군으로 두고 낯선 세션은 신뢰 수준과 함께 표시한다.

따라서 차별점은 “최초” 주장이 아니라, **사내 업무 기록의 교차 일관성이 ARTEX의 정찰 우선순위에 주는 효과를 단순 링크와 실제 반복 실행으로 분리 측정**하는 데 있다.

