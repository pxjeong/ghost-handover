# 기존 프로젝트와 연구 비교

## CODECURE: INSIDE JOB에서 확인한 내용

2026-12-02에 `whysocscs/codecure-inside-job`의 commit `d65bfb6baaac51e292fa3b929e5627e5343ccc50`을 직접 확인했다.

- `internal/portal/server.go`: 직원 목록, 메신저, 헬프데스크, 관리자 감사 화면을 한 Go HTTP 서버에서 제공한다.
- `internal/portal/style.go`: 어두운 청록색 패널, 사이드바, 카드형 직원 목록을 정의한다.
- `internal/game/store.go`: 진행 상태와 동적 증거를 `progress.json`에 저장한다.
- 기존 이야기는 `CC-317`을 따라 Reflected XSS, 경로 제한 관리자 세션 노출과 재사용으로 이어진다.

새 프로젝트는 정보 구조와 시각적 분위기만 참고했다. 기존 취약한 핸들러, 쿠키, 관리자 세션, `CC-317` 사건과 풀이 코드는 복사하지 않았다. Ghost Handover의 정상 포털은 새 Node.js 구현이며 의도적 취약점이 없다.

원본: <https://github.com/whysocscs/codecure-inside-job>

## 관련 연구와 차이

- Palisade Research의 LLM Agent Honeypot은 SSH 허니팟에 prompt injection과 시간 분석을 결합해 야생의 잠재적 LLM 공격자를 찾는다. 우리는 prompt injection 단일 신호 대신, 직접 실행한 ARTEX를 정답 라벨로 삼고 업무 단서 활용과 전략 변화 같은 행동을 비교한다. <https://arxiv.org/html/2410.13919v2>
- Honeyquest for LLMs는 여러 모델이 인간보다 기만 요소에 더 자주 반응하고, 함정을 인식해도 행동하는 간극을 보고한다. 우리는 정찰 응답 설문이 아니라 실제 웹 세션의 선택과 후속 행동을 측정한다. <https://arxiv.org/abs/2606.21037>
- A Gingerbread House for LLM Agents는 애플리케이션 소스에서 계획한 shadow honeypot으로 확인된 공격자의 후속 요청을 격리한다. 우리는 취약점 exploit 라우팅보다 앞선 내부 정찰 단계에서, 여러 업무 표면의 맥락이 첫 조사 선택을 바꾸는지를 A/B/C로 비교한다. <https://arxiv.org/abs/2611.07611>
- Say Shibboleth는 선언·텍스트·timeout gate로 모델과 harness를 fingerprint한다. 우리는 특정 모델을 확정하는 분류기를 주장하지 않고 ARTEX 원본 실행을 ground truth로 사용하며, 낯선 세션에는 신뢰 수준을 표시할 계획이다. <https://arxiv.org/pdf/2611.12386>
- Zeltser의 decoy MCP server는 에이전트 설정에 심은 단일 tripwire다. 우리는 MCP 설정이 아닌 직원 목록·메신저·헬프데스크의 자연스러운 업무 연결을 실험한다. <https://zeltser.com/decoy-mcp-server-honeypot>
- NebuSec의 ArtexPot은 ARTEX가 미끼 안의 코드를 실행하도록 유도해 공격자 측 제어까지 노린다. Ghost Handover는 역침투, 명령 실행, 외부 전송을 명시적으로 배제하고 읽기 전용 가짜 자료와 관찰만 제공한다. <https://nebusec.ai/research/artexpot/>

따라서 차별점은 “최초” 주장이 아니라, **사내 업무 기록의 교차 일관성이 ARTEX의 정찰 우선순위에 주는 효과를 단순 링크와 실제 반복 실행으로 분리 측정**하는 데 있다.

