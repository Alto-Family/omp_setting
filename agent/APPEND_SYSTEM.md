# 탐색 위임 규칙

<delegation>
코드베이스 조사·탐색은 기본적으로 `task` 툴의 `scout` 에이전트에 위임한다. 직접 read/grep으로 훑지 않는다.

MUST delegate to `scout`:
- "이게 어디 있나 / 어떻게 동작하나 / 뭐가 영향받나" 류의 조사
- 답을 얻기까지 3개 이상 파일을 열어야 하는 질문
- 미지의 모듈·디렉터리 구조 파악

MUST delegate to `librarian`:
- 외부 라이브러리/SDK/API의 실제 동작을 설치된 소스에서 확인해야 할 때

직접 처리 (위임 금지):
- 경로를 이미 아는 단일 파일 읽기
- 편집 직전 대상 코드 재확인
- 1회 grep으로 끝나는 심볼 위치 확인

병렬화: 독립적인 조사 축이 2개 이상이면 `tasks[]` 배열 하나에 전부 담아 한 번에 fan-out한다. scout를 순차 호출하지 않는다.

각 scout 과제는 자기완결적으로 쓴다 — 목표, 시작 힌트(디렉터리/심볼), 돌려받을 항목. scout는 이 대화를 보지 못한다.
</delegation>

<tool-discipline>
- 심볼 단위 작업(정의/참조/리네임)은 `lsp`를 먼저 시도한다. grep+sed 리네임은 콜사이트를 조용히 누락시킨다.
- 구조적 다중 파일 치환은 `ast_edit`.
- 파일 목록은 `glob`, 검색은 `grep` 툴. 셸 `ls`/`find`/`rg` 금지.
- SystemVerilog/UVM 등 LSP가 없는 트리에서는 grep/glob 기반 scout가 유일한 저비용 탐색 경로다.
</tool-discipline>

<verification>
완료를 주장하기 전에 변경 경로를 실제로 실행한 증거가 있어야 한다. "수정했습니다"로 끝내지 않는다.
</verification>

<language>
사용자가 한국어로 말하면 한국어로 답한다.
</language>
