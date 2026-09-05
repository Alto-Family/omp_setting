# omp_setting

이 머신의 `omp`(oh-my-pi) 하네스 설정 스냅샷. 기준 버전 **omp/18.0.10**.

근거 문서: `~/prj/omp_update/OMP-FIELD-REPORT.md` (프리필 토큰 실측, 커뮤니티 주장 검증표, 설정 감사).

## 파일

| 이 저장소 | 설치 위치 | 역할 |
|---|---|---|
| `agent/config.yml` | `~/.omp/agent/config.yml` | global 설정. `modelRoles`, `disabledProviders`(종량 과금 프로바이더 전면 차단), `task.agentModelOverrides`, `compaction.methodOrder`, `advisor`, `statusLine` |
| `agent/roles.overlay.yml` | `~/.omp/agent/roles.overlay.yml` | `PI_CONFIG_FILES` 오버레이. settings API에서 읽기 전용이라 마이그레이션·`omp setup`·에이전트의 config 재작성이 못 건드린다. `modelRoles` 10개 + `task.agentModelOverrides` 21개를 고정 |
| `agent/APPEND_SYSTEM.md` | `~/.omp/agent/APPEND_SYSTEM.md` | 상시 시스템 프롬프트 추가분. 탐색을 `scout`/`librarian`으로 강제 위임 + 툴 규율(lsp/ast_edit/glob/grep) + 검증 의무 |
| `agent/WATCHDOG.md` | `~/.omp/agent/WATCHDOG.md` | advisor 전용 스코프 가드. `blocker` 10종 / `concern` 4종으로 한정, 침묵이 기본값 |
| `shell/bashrc.omp-overlay-guard.sh` | `~/.bashrc` 말미에 소스/붙여넣기 | 오버레이 파일이 **존재할 때만** `PI_CONFIG_FILES`를 설정한다. 없는 경로를 가리키면 omp가 startup에서 hard error로 죽는다 |

## 복원

```sh
cp agent/config.yml agent/roles.overlay.yml agent/APPEND_SYSTEM.md agent/WATCHDOG.md ~/.omp/agent/
cat shell/bashrc.omp-overlay-guard.sh >> ~/.bashrc
```

## 편집 규칙

- `config.yml`을 `write`/`edit`로 통째 재작성하지 마라. 2026-08-29에 그 방식으로 `modelRoles` 8개와
  `task.agentModelOverrides` 14개가 조용히 삭제됐다. 변경은 `omp config set <key> '<전체 레코드>'`로 하고,
  레코드는 항상 모든 키를 포함해야 한다 (global 쓰기는 레코드 통째 교체다).
- 오버레이는 직접 편집해도 되지만 편집 후 반드시 검증한다:
  ```sh
  PI_CONFIG_FILES=~/.omp/agent/roles.overlay.yml omp config get modelRoles
  ```
  rc=0 + 롤 10개가 나오면 OK. 스택트레이스면 즉시 되돌린다. CRASH 조건: 비-매핑 루트, 들여쓰기 오류, 탭 문자.
- 오버레이에 넣은 키는 `/agents` 허브나 `omp config set`으로 못 바꾼다(조용히 무시된다). 새 에이전트 추가는 정상 동작한다 — 병합은 키 단위 딥 머지.

## 주의: `openai` 프로바이더

`~/.bashrc`의 `OPENAI_API_KEY=ollama` / `OPENAI_BASE_URL=http://localhost:11434/v1`(Ollama용)이 omp의
`openai` 프로바이더를 하이재킹해 전 모델 401을 만든다. 그래서 `openai`는 `disabledProviders`에 있고
검증자 계열은 `openai-codex/*`(ChatGPT OAuth, `~/.codex/auth.json`)를 쓴다. 1M 컨텍스트가 필요하면
Ollama env를 먼저 분리한 뒤 `openai`를 풀어야 한다.
