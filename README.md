# omp_setting

이 머신의 `omp`(oh-my-pi) 하네스 설정 스냅샷. 검증된 버전 **omp/18.2.5** (18.0.10 → 18.1.10 → 18.1.14 → 18.1.15 → 18.2.5 업데이트에서 설정 무손실 확인, 마이그레이션 불필요).

근거 문서: `docs/OMP-FIELD-REPORT.md` (프리필 토큰 실측, 커뮤니티 주장 검증표, 설정 감사 + 18.2.5 재검증 부록). 원래 `~/prj/omp_update/` 에 있었고 그 디렉터리는 제거됐다.

## 파일

| 이 저장소 | 설치 위치 | 역할 |
|---|---|---|
| `agent/config.yml` | `~/.omp/agent/config.yml` | global 설정. `modelRoles`, `disabledProviders`(종량 과금 프로바이더 전면 차단), `task.agentModelOverrides`, `compaction.methodOrder`, `advisor`, `statusLine` |
| `agent/roles.overlay.yml` | `~/.omp/agent/roles.overlay.yml` | `PI_CONFIG_FILES` 오버레이. settings API에서 읽기 전용이라 마이그레이션·`omp setup`·에이전트의 config 재작성이 못 건드린다. `modelRoles` 10개 + `task.agentModelOverrides` 23개 + `retry.fallbackChains`를 고정 |
| `agent/APPEND_SYSTEM.md` | `~/.omp/agent/APPEND_SYSTEM.md` | 상시 시스템 프롬프트 추가분. 탐색을 `scout`/`librarian`으로 강제 위임 + 툴 규율(lsp/ast_edit/glob/grep) + 검증 의무 |
| `agent/WATCHDOG.md` | `~/.omp/agent/WATCHDOG.md` | advisor 전용 스코프 가드. `blocker` 10종 / `concern` 4종으로 한정, 침묵이 기본값 |
| `agent/WATCHDOG.yml` | `~/.omp/agent/WATCHDOG.yml` | advisor 로스터. `Turn guard`(gemini-4-argon, 매 턴, 비동기) + `Final verifier`(gpt-6.1-sol:high, 최종 응답 시 1회, strict). 이 파일이 있으면 `modelRoles.advisor` 단일 advisor 대신 로스터가 쓰인다 |
| `agent/agents/*.md` | `~/.omp/agent/agents/` | 커스텀 task 에이전트 20개. `task.agentModelOverrides`가 이름으로 모델을 라우팅하는 대상 본체. **없으면 배정표만 있고 에이전트는 안 뜬다** (번들 5개만 보임) |
| `agent/extensions/*.ts` | `~/.omp/agent/extensions/` | 전역 확장. `omp-setting-sync.ts`(세션 시작 시 이 repo를 pull→적용), `usage-toolbar.ts`. 파일 존재만으로 auto-discovery — config 등록 불필요 |
| `shell/bashrc.omp-overlay-guard.sh` | `~/.bashrc` 말미에 소스/붙여넣기 | 오버레이 파일이 **존재할 때만** `PI_CONFIG_FILES`를 설정한다. 없는 경로를 가리키면 omp가 startup에서 hard error로 죽는다 |

## 복원

```sh
cp agent/config.yml agent/roles.overlay.yml agent/APPEND_SYSTEM.md agent/WATCHDOG.md agent/WATCHDOG.yml ~/.omp/agent/
mkdir -p ~/.omp/agent/agents ~/.omp/agent/extensions
cp agent/agents/*.md ~/.omp/agent/agents/
cp agent/extensions/*.ts ~/.omp/agent/extensions/
cat shell/bashrc.omp-overlay-guard.sh >> ~/.bashrc   # Windows: setx PI_CONFIG_FILES "<roles.overlay.yml>;<local.overlay.yml>"
```

한 번만 이렇게 깔면 이후는 `omp-setting-sync.ts`가 세션 시작마다 `git pull` 후
repo HEAD가 바뀐 경우에만 덮어쓴다. 대상 파일이 사라지면 HEAD와 무관하게 복원한다.

### 자동 동기화 확장이 안 깔려 있으면 에이전트가 통째로 사라진다

2026-09-05 `omp update`(18.0.10 → 18.1.10) 이후 커스텀 task 에이전트 20개가 안 보였다.
관측된 상태: `~/.omp/agent/agents/` 디렉터리 자체가 없음, `extensions/` 에는 `usage-toolbar.ts` 만 있고
`omp-setting-sync.ts` 없음, `~/.omp/setting-repo` 와 `~/.omp/agent/.omp-setting-applied` 도 없음
(= 동기화 확장이 이 머신에서 **한 번도 실행된 적 없음**). `config.yml`/`roles.overlay.yml`/
`APPEND_SYSTEM.md`/`WATCHDOG.md` 는 공백 차이 외 동일하게 살아 있었다.
에이전트 파일이 지워진 시점(업데이트 vs 애초에 미복사)은 확정할 수 없다. 확실한 것은
**동기화 확장 자신이 없으면 자동 복원이 돌지 않는다**는 것 — 위 복원 블록은 1회 수동 필수다.
확인: `ls ~/.omp/agent/agents | wc -l` = 20, `extensions/` 에 `omp-setting-sync.ts` 존재.
확장이 한 번 돌면 `~/.omp/setting-repo` 클론과 `~/.omp/agent/.omp-setting-applied`(적용 커밋 해시)가 생긴다.

## 에이전트

`agent/agents/*.md`는 `~/.claude/agents/`의 Claude 포맷 정의를 OMP task-agent 계약으로 포팅한 것이다.
omp는 `.claude/agents`를 **의도적으로 무시**한다(프론트매터 스키마가 다름) — 그래서 포팅이 필요했다.

변환 규칙:

- `model:`(`opus`/`sonnet`/`haiku`)은 **버렸다**. 모델은 `task.agentModelOverrides[이름]`이 정하고
  그게 프론트매터보다 우선한다. 배정표에 없는 `analyst`/`architect`만 프론트매터에 모델을 남겼다.
- `disallowedTools: Write, Edit` → OMP는 허용 목록만 있으므로
  `tools: read, grep, glob, bash, web_search, task, todo, hub, ask`로 치환(= 읽기 전용).
- `level:`은 OMP에 대응 개념이 없어 제거.
- `librarian`, `codex-rescue`는 Claude 쪽에 원본이 없어 새로 작성했다.
  `librarian`은 `APPEND_SYSTEM.md`가 위임을 강제하는 대상이라 없으면 그 지시가 실행 불가가 된다.

포팅하지 않은 것: `~/.claude/agents/`의 번역/휴머나이즈 계열 8개(`humanize-*`, `korean-*`,
`post-editese-metric-engineer`, `taxonomy-gap-analyzer`, `translationese-research-distiller`,
`quick-rules-integrator`)와 프론트매터가 없어 OMP 계약상 무효인 `docx-template.md`.
에이전트는 매 세션 task 툴 설명에 실려 프롬프트 비용이 되므로 엔지니어링 계열만 넣었다.
`security-reviewer`는 OMP 번들 쪽이 이미 있어 덮지 않았다.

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

## 규칙: gpt-6 usage 소진 시 gemini-3.8-flash 한시 대체

`reviewer`/`code-reviewer`/`security-reviewer`/`critic`/`verifier`/`debugger`/`test-engineer`/
`code-simplifier`/`codex-rescue`/`qa-tester` 에이전트와 `plan`·`advisor` 롤은 `openai-codex/gpt-6-sol`을 쓴다
(`advisor`만 `:high`, 나머지는 effort 접미사 없음). ChatGPT Plus 정액이라 5시간/7일 창이 막히면 이 에이전트들이 전부 죽는다.

> 2026-09-24: 09-19 에는 gpt-6 세대가 `gpt-6-astra` 하나뿐이라 에이전트 10개를 전부 astra 로 올렸고
> 정액 쿼터가 금방 찼다. 이후 카탈로그에 `gpt-6-sol`/`gpt-6-luna` 가 등장해 에이전트 10개를 `gpt-6-sol` 로 내렸다.

**이건 손으로 바꾸지 마라. omp가 자동으로 처리한다.** `retry.fallbackChains`가 그 계약이다:

```yaml
retry:
  fallbackChains:
    openai-codex/gpt-6-sol: [google-antigravity/gemini-3.8-flash:high]
```

동작 (`omp://non-compaction-retry-policy.md`, `omp://settings.md:420-484`):

1. 429/usage-limit을 분류하고 **크리덴셜 회전·Codex reset credit을 먼저** 시도한다.
2. 그래도 막히면 `retry.modelFallback`(기본 `true`)이 위 체인의 모델로 **딜레이 0 + 새 retry 예산**으로
   같은 턴을 이어간다.
3. `retry.fallbackRevertPolicy: cooldown-expiry`(기본)라 원래 모델의 억제 창이 끝나면
   **자동으로 gpt-6-sol로 복귀**한다. 영구 재배정이 아니다.

체인을 비워 두면(기본 `{}`) 같은 모델 백오프만 하고, 계산된 대기가 `retry.maxDelayMs`(300000ms=5분)를
넘으면 그대로 실패한다. 주간 리셋은 며칠 단위라 **체인이 없으면 그 에이전트는 실질적으로 사용 불가**가 된다.

제약:

- 키는 **정확한 `provider/model-id`**여야 한다. `openai-codex/*` 같은 와일드카드 *엔트리*는
  "실패한 모델 id를 유지하고 프로바이더만 바꾼다"는 의미이고, antigravity 카탈로그에 `gpt-6-*` id가
  없어서 매칭되지 않는다.
- 체인이 잘못되면 startup에서 config warning으로 보고된다 — 편집 후 세션을 한 번 띄워 확인한다.
- 현재 쿼터는 `omp usage`로 본다(계정·창별 사용률과 리셋 시각).
- 선제 전환을 원하면 `retry.usageAwareFallback: true`(기본 `false`)를 켠다.
  `retry.usageReservePct: 10` 남았을 때 `retry.usageReservePolicy: confirm`으로 물어본다.
  기본값은 껐다 — 벽을 실제로 칠 때까지 gpt를 쓴다.
- **gemini는 대체지 승격이 아니다.** 리뷰 축은 3.8-flash가 가장 약한 영역이다
  (프로덕션 리뷰 루프 발견 문제 10:1, `plan.md` 리뷰 0 vs 30건). usage가 돌아오면 gpt로 돌아가야 하고,
  cooldown-expiry가 그걸 자동으로 한다.

`google-antigravity` 자체가 막히는 경우는 체인에 없다 — 정액 쿼터가 거의 안 쓰이고 있어서
(`omp usage` 기준 5h 0.5% / weekly 0.1%) 실익이 없다.

## 주의: `openai` 프로바이더

`~/.bashrc`의 `OPENAI_API_KEY=ollama` / `OPENAI_BASE_URL=http://localhost:11434/v1`(Ollama용)이 omp의
`openai` 프로바이더를 하이재킹해 전 모델 401을 만든다. 그래서 `openai`는 `disabledProviders`에 있고
검증자 계열은 `openai-codex/*`(ChatGPT OAuth, `~/.codex/auth.json`)를 쓴다. 1M 컨텍스트가 필요하면
Ollama env를 먼저 분리한 뒤 `openai`를 풀어야 한다.
