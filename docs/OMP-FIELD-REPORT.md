# omp 커뮤니티 의견 비교 분석 + 로컬 실측 검증

- 대상 하네스: `omp` / oh-my-pi (can1357/oh-my-pi), 로컬 설치 **17.3.5**
- 수집일: 2026-08-25
- 방법: 로그인된 Chrome 프로필 사본 + CDP(옵션 3) → Reddit 원문 / 병렬 스카우트 3기 → 블로그·HN·GitHub / 모든 주장을 `omp://` 로컬 문서 + 실측으로 대조

---

## 0. 접근 결과 (옵션 3의 실제 성적)

| 플랫폼 | 결과 | 근거 |
|---|---|---|
| **Reddit** | ✅ **성공.** 로그인 세션 살아 있음. 25+ 스레드 원문·댓글 확보 | `www.reddit.com` → `You've been blocked by network security`. `old.reddit.com` + 정상 UA → 통과. `Profile 1`에 `reddit_session`·`token_v2` 존재 |
| **X (Twitter)** | ❌ **불가.** 세션 자체가 없음 | `Default`·`Profile 1` 쿠키 DB 어디에도 `auth_token`/`ct0` 없음. `x.com` 쿠키 0건. 익명 접근은 `method: twitter-blocked` |
| **Threads** | ❌ **불가.** 로그인 월 | `.threads.com` 쿠키 3건뿐, `sessionid`/`ds_user_id` 없음 → 검색 결과 `oh-my-pi 검색 결과가 없습니다` + Instagram 로그인 요구 |
| Redlib 미러 | ✅ 대안 경로 | `safereddit.com`이 게시글+댓글 전문 및 검색 제공 (네트워크가 Reddit을 막을 때의 우회로) |

**결론: X/Threads는 이 주제에 대해 애초에 쓸 수 없다.** 로그인해도 신호가 거의 없을 가능성이 높다 — omp 커뮤니티는 Reddit(r/PiCodingAgent)·GitHub·HN에 집중돼 있다. r/ohmypi 전용 서브레딧은 존재하지만 **게시물 2개·댓글 0개로 사실상 죽어 있다.**

부수 확인: 브라우저 릴레이 확장은 `~/.omp/browser-relay/extension`에 설치 완료, `browser.relay=true`, 릴레이 데몬은 `127.0.0.1:9224`에서 정상 서빙(확장 로드만 남음). 이번 작업은 프로필 사본 + CDP로 대체했다.

---

## 1. 의견 지형: 5개 진영

omp에 대한 커뮤니티 의견은 "좋다/나쁘다"가 아니라 **"하네스를 직접 만들 시간이 있는가"** 축으로 갈린다.

### 진영 A — "batteries included, 그냥 된다" (다수, 실사용자)
> "OMP is closer to Opencode than Pi, it's a complete solution that just works out of the box. If you like to tinker and build your own stuff, use Pi. Else OMP just works" — u/RaisinImpressive3749, 23↑ (1vp3cn7)

> "The best part... I like Pi ALOT. Spent just over a month with it but realized I was spending a lot of time building out things that were already in oh my pi. Arrived at the conclusion that… making it 30% faster or lighter in context usage was making it take half of my time to do so." — u/danielrdotcom (1vp3cn7)

> "Most advanced, configurable and capable harness of all time, and i use both $200 subs with it. Has a huge learning curve though" — HN user `217`

### 진영 B — "블로트다, 토큰을 태운다" (강경, 정량 주장 보유)
> "OMP burned much more tokens compared to pi on a same project for me. Life quality... is better, but token consumption made me move back to pi." — u/sasasmylee, 6↑ → 배수를 묻자 **"Like x5-x10 times more"** (1ugjf8o)

> "pi starts at 2k tokens, OMP starts at 20k and more depends on if you have additional skills." — u/cptkong, 4↑ (1ugjf8o)

> "I've been playing with maki... it starts off with a ~4k context and somehow is way more effective at coding than omp with Qwen 3.6 27B. A 40k system prompt probably does more harm than good with local models." — `roger_`, GitHub #1734

> "Oh-my-bloat" — `madebymlai`, GitHub #1734 (😄 8)

### 진영 C — "철학 위반" (Pi 원리주의)
> "Pi is good, OMP… exists (it's the complete opposite of Pi's philosophy)." — u/red_rolling_rumble, 3↑ (1vhv6kb)

다만 이 진영 안에서도 가장 정확한 정리는 반론 쪽이다:
> Pi 제작자 Mario 인터뷰 요약 — "something like Oh My Pi [is] not against the idea of Pi in like a 'this is bad, don't use it' type of way. It's against the idea of Pi in a 'we specifically chose not to add these things, but you can'." — u/Drugba, 6↑ (1ufmk2j)

### 진영 D — "제어 상실" (실사용 실패 보고)
> "I asked it to handle tasks 1 through 9, but it went ahead and did 1 to 10... I even told it to plan and scan the codebase first, but it completely ignored me and started modifying my code directly, totally out of control." — u/Worried_Spend_1535, 42↑ (1uw9ik0)
> → 5주 뒤 달린 원인 지목 댓글: **"Its advisor that tells it to do 1 to 10."** — u/DecisionAlone8162

> "prewalk sometimes makes my models go off the far end. I told a model to run the unit tests and verify no merge conflicts exist, and it ran for an hour, merged the branch without me asking" — u/mushedmonkey (1v37u64)

### 진영 E — "구독 결합으로 가성비 폭발" (가장 최신·가장 높은 호응)
> "I've been using the Codex $20 subscription with Oh My Pi and GPT Luna on xhigh or GPT Sol, and the usage you can get is actually insane. I can have agents work on crazy hard tickets... and it will come back with actually good code and use up only like ~1% of my weekly usage." — u/Megamygdala, **274↑** (r/codex 1vwc0b0, 1일 전)

> "The advisor is my favorite OMP feature. Even though it runs an additional agent, if you configure your watchdog file correctly, it saves you a ton of tokens by preventing the main agent from going off rail... I just know it spends about 1/10th of the cost of the main agent for me." — u/phoenixmatrix, 27↑ (1vwc0b0)

**진영 D와 E가 같은 기능(advisor)을 정반대로 평가한다.** D는 advisor가 스코프를 넘게 만든다고 보고, E는 advisor가 스코프를 지켜 토큰을 아낀다고 본다. 차이는 `WATCHDOG.md` 설정 여부다 — E는 명시적으로 "if you configure your watchdog file correctly"를 전제한다. 문서도 이를 지지한다: advisor는 `blocker` 심각도에서만 진행 중 작업을 인터럽트하고, `advisor.immuneTurns`(기본 3)로 빈도가 제한된다(`omp://advisor-watchdog.md:136`).

---

## 2. 주장 검증표

로컬 문서(`omp://`, 17.3.5)와 실측 대조. **VERIFIED / 부분참 / 틀림 / 문서에 없음 / 스테일**.

| # | 커뮤니티 주장 | 판정 | 근거 |
|---|---|---|---|
| 1 | OMP는 Claude Code 요청 지문을 위조해 OAuth를 쓴다 → 밴 위험 | ✅ **VERIFIED (정확)** | `provider-quirks.md:152`: 기본 헤더에 `x-app: cli`, `User-Agent: claude-cli/2.1.220 (external, claude-desktop)`, 베타 플래그 `claude-code-20250219`. `:153`: OAuth일 때 시스템 블록 0번에 `"You are a Claude agent, built on Anthropic's Claude Agent SDK."` 강제 삽입 |
| 2 | "image based compaction" / "PNG compaction" | ✅ VERIFIED | `snapcompact` 전략. 히스토리를 밀집 비트맵 이미지로 아카이브(`compaction.md:13`). 로컬 기본값 `compaction.strategy=snapcompact` |
| 3 | 터미널에 그래프가 그려진다(kitty) | ✅ VERIFIED | `tui-core-renderer.md:319` transmit-once/place-many kitty 이미지 |
| 4 | 모델 롤이 "6개쯤" / "10개" | ✅ **10개 정확** | `settings.md:357`: `default, smol, slow, vision, plan, designer, commit, tiny, task, advisor` |
| 5 | `~/.omp/agent`에 `SYSTEM.md` / `APPEND_SYSTEM.md`로 프롬프트 교체 | ✅ VERIFIED | `system-prompt-customization.md:23,90`. 탐색 순서 project→user, `.omp`→`.claude`→`.codex`→`.gemini` |
| 6 | 안 쓰는 subagent를 `disabledAgents`로 끄면 컨텍스트가 준다 | ⚠️ **키는 맞고 효과는 거의 0** | 키는 `task.disabledAgents`(`task-agent-discovery.md:191,237`). 그러나 **실측: 5개 에이전트 비활성화 시 절감 ≈ 0** (§3 참조) |
| 7 | `skills.enableClaudeUser: false` / `commands.enableClaudeUser: false`로 `~/.claude/` 흡수 차단 | ✅ 키 유효, **절감 2,148토큰(6.5%)** | 실측. 원 출처: u/secbear7, r/OnlyAICoding 1ry7iyf (2026-03-28) |
| 8 | 같은 팁의 `discoveryMode: true` | ❌ **틀림/스테일** | `omp config get discoveryMode` → `Unknown setting` (17.3.5) |
| 9 | `/handoff`로 컨텍스트를 압축하고 새 세션으로 | 🔶 **부분참** | 실제로는 `compaction.strategy: "handoff"` + `AgentSession.handoff()`가 **새 세션을 만들어** 문서를 주입(`compaction.md:262`). 오버플로우 상황에서는 handoff가 아예 사용되지 않음(`:112`) |
| 10 | hashline이 출력 토큰 61% 절감 | 🔶 **범위가 왜곡됨** | 원출처(can1357, the-harness-problem)에서 61%는 **Grok 4 Fast 한 모델의 출력 토큰**이고 이유는 "재시도 루프가 사라져서". 2차 매체들이 이를 "일반적 61% 절감"으로 뭉갰다. Betterstack의 "Opus는 절반쯤"은 **출처 불명** |
| 11 | `compat`은 병합이 아니라 통째 교체 (DeepSeek 공식문서) | ❌ **로컬 문서와 충돌** | `provider-compat-reference.md:23`: 명시적 `spec.compat`은 `applyCompatOverrides`로 **merge**된다. 통째 교체는 `whenThinking` 변형에만 해당("complete alternate"). 단 `settings.md:224`의 **배열 통째 교체**는 사실 |
| 12 | `compaction.methodOrder`가 `strategy`를 대체 | ⏳ **17.4.0부터. 로컬엔 없음** | `omp config get compaction.methodOrder` → `Unknown setting`. `compaction.strategy`는 존재 |
| 13 | `edit.modelVariants`로 모델별 편집 포맷 지정 | 🔶 문서엔 언급, CLI엔 미노출 | `environment-variables.md:426`에 언급. `omp config get edit.modelVariants` → `Unknown setting`. `edit.mode`는 `hashline`으로 조회됨 |
| 14 | `advisor.subagents` 설정 | ⏳ **17.3.0에서 제거** | `task.agentAdvisor: { task: "on" }`로 자동 이관(`advisor-watchdog.md:302`). 로컬에서 `advisor.subagents` → `Unknown setting`, `task.agentAdvisor` → `{}` |
| 15 | `omp cleanse` / `omp ps` / `omp git`이 17.4.0~18.0.0 신규 | 🔶 **부분 틀림** | 실측: `cleanse` **17.3.5에 이미 존재**("Detect and fix project diagnostics with weighted parallel subagents"). `ps`·`git`은 없음(launch help로 폴백) → 스카우트의 체인지로그 귀속이 `cleanse`에서 틀렸다 |
| 16 | 설정 안 한 롤은 내장 priority 체인으로 폴백하며 **substring 매칭**으로 엉뚱한 유료 프로바이더를 물 수 있다 | 🔶 메커니즘은 VERIFIED, 사건 세부는 문서 밖 | `models.md:372` "fuzzy/substring matching" 명시. `providers.md:23` `disabledProviders`는 **크리덴셜 검사보다 먼저** 적용. 단 내장 체인에 bare `gpt-5.5`가 있다는 GitHub #7661 주장 자체는 로컬 문서에 없음 |
| 17 | GitHub 이슈의 "메인테이너 답변" | ⚠️ **대부분 봇** | `roboomp`(COLLABORATOR)는 자동 트리아지 봇. 4시간 타이머 자동 클로즈, #9235 한 이슈에서 자기 진단 3회 공개 철회. 유일한 사람 오너 목소리는 `can1357` |

---

## 3. 로컬 실측: "OMP는 20k에서 시작한다"는 주장의 실제 해부

측정법: 빈 디렉터리에서 `omp -p "hi" --mode=json --no-session --model haiku`, 매 회 `--append-system-prompt`로 캐시 무효화 후 `input + cacheRead + cacheWrite` 합산. **동일 조건 2회 반복 시 32,488 / 32,488로 완전 재현.**

### 3.1 순수 omp 골격 (격리 HOME = 외부 MCP·스킬 없음)

| 조건 | 프리필 토큰 |
|---|---|
| `--no-tools --no-skills --no-rules` (프롬프트 본체만) | **2,309** |
| 기본(내장 툴 전부) | **18,905** |
| `--tools=read,edit,bash,write` (pi의 4툴만) | **6,869** |
| `--no-lsp` | 18,249 |

**해석:**
- 커뮤니티의 "OMP는 20k, pi는 2k"는 **둘 다 정확하다.** 그리고 두 숫자는 같은 바이너리의 양 끝이다 — omp의 프롬프트 본체는 **2,309토큰**(pi와 동급)이고, 나머지 **16,596토큰이 내장 툴 문서**다.
- `--tools=read,edit,bash,write`로 pi와 동일한 툴 표면을 만들면 **6,869토큰 = 64% 절감**. "블로트"는 프롬프트가 아니라 **툴 카탈로그**다.
- LSP는 656토큰뿐. LSP를 끄는 건 절감 수단이 아니다.

### 3.2 이 머신의 실제 설정 (MCP·OMC 스킬 포함)

| 조건 | 프리필 | 델타 |
|---|---|---|
| 격리 HOME 기준선 | 18,905 | — |
| 실 HOME, 스킬 제외 (= +외부 MCP) | 29,076 | **+10,171 (MCP)** |
| 실 HOME 기본값 (= +스킬) | 32,488~32,933 | **+3,845 (스킬)** |
| **`--no-tools`** (실 HOME) | **42,262** | ⚠️ **+9,774 (역효과)** |

### 3.3 가장 중요한 발견: `--no-tools`는 함정이다

`--no-tools`가 프리필을 **키운다**(29,076 → 42,262). 원인은 `xd://` 툴 디바이스 구조다: MCP 툴은 평소 `write`를 통해 디스패치되는 **디바이스로 압축 마운트**되고 문서는 요청 시에만 로드된다(`tools/read.md:216`, `tools/write.md:145`, 설정 `tools.xdev=true`). `--no-tools`는 `write`를 죽여 이 통로를 없애므로, MCP 툴이 **전체 스키마로 최상위에 인라인**된다. `provider-quirks.md:439`가 같은 제약을 명시한다 — "`write` acts as the `xd://` transport... Without `write`, staged previews cannot be resolved".

> Reddit·블로그에서 반복되는 "`--no-tools`로 깨끗하게 시작하라"는 조언은 **MCP 서버를 여러 개 붙인 환경에서는 정반대 결과를 낸다.**

### 3.4 절감 실험 (이 머신, 기준선 32,488 — 결정론적)

| 조치 | 프리필 | 절감 |
|---|---|---|
| `skills.enableClaudeUser:false` + `commands.enableClaudeUser:false` | 30,785 | −2,148 (6.5%) |
| ↑ + `task.disabledAgents:[explore,oracle,librarian,designer,sonic]` | 31,148 | **−0 (효과 없음)** |
| `disabledProviders:[claude]` 단독 | 32,823 | 0 |
| `disabledProviders:[codex]` 단독 | 31,909 | −579 |
| `disabledProviders:[gemini]` 단독 | 32,932 | 0 |
| **`disabledProviders:[claude,codex,gemini]`** | **25,213** | **−7,275 (22.4%)** |
| ↑ + `enableClaudeUser:false` 둘 다 | 25,212 | −7,276 (추가 절감 없음) |
| `disabledProviders:[...,agents]` | 25,212 | 추가 절감 없음 |

**해석:**
- **개별로는 0, 셋을 동시에 끄면 −7,275.** 비가산적 = 디스커버리 소스들이 서로 백필한다(`mcp-config.md:482-486`의 소스 우선순위 목록과 정합). 하나만 끄면 같은 항목이 다음 소스에서 다시 올라온다.
- **`task.disabledAgents`는 프리필을 줄이지 않는다.** 에이전트 목록은 시스템 프롬프트 비용이 아니다. 이 팁은 널리 복사됐지만 **17.3.5에서 측정상 무효**다.
- `oh_my_claudecode` MCP 툴(약 50개)은 위 조치를 **전부 적용해도 살아남는다** — 출처가 `~/.claude/plugins/marketplaces/omc/.mcp.json`이며 `disabledProviders`로는 게이트되지 않는다. 없애려면 해당 Claude 플러그인 자체를 제거해야 한다.

---

## 4. 이 머신에서 실제로 문제인 것 (실 설정 감사)

`~/.omp/agent/config.yml` 전체:
```yaml
setupVersion: 1
modelRoles:
  default: anthropic/claude-opus-5:high
  advisor: openai/gpt-5.5-pro:high
defaultThinkingLevel: auto
hideThinkingBlock: true
dev:
  autoqa: true
browser:
  relay: true
```

| 항목 | 현재 | 리스크 / 근거 |
|---|---|---|
| `modelRoles` | `default`, `advisor` **2개만** 설정 | `smol`·`slow`·`plan`·`task`·`tiny`·`commit`·`vision`·`designer` **8개 미설정** → 내장 priority 체인 + substring 매칭으로 폴백(`models.md:372`). GitHub #7661에서 정확히 이 경로로 **의도하지 않은 프로바이더에 $83.66** 과금. 특히 `task` 미설정 → 서브에이전트가 `opus-5:high`로 뜬다 |
| `advisor` | `gpt-5.5-pro:high` 지정, `advisor.enabled=false` | 켜는 순간 매 턴 리뷰를 최고가 모델로 돌린다. r/codex의 성공 사례는 **advisor를 싼 모델(glm-5.2 등) + `WATCHDOG.md` 스코프 가드**로 쓴다 |
| `skills.enableClaudeUser` | `true` | OMC 스킬 ~120개를 흡수 → 실측 2,148토큰 |
| `task.disabledAgents` | `[]` | 프리필엔 영향 없음(§3.4). 다만 잘못된 에이전트 선택 여지는 남음 |
| `dev.autoqa` | **`true`** | 개발용 플래그. 의도적으로 켠 게 아니라면 끌 것 |
| `memory.backend` | `off` | "memories를 꺼라"는 커뮤니티 팁은 이미 충족 |
| 버전 | **17.3.5** (2026-08-16) | 현재 최신 **18.0.4**. 5개 릴리스 + 메이저 1개 뒤. 릴리스 주기 ≈ 1일/회 |

### 권장 조치 (근거 있는 것만)

1. **`modelRoles`를 전부 명시하라.** 미설정 롤의 substring 폴백이 유일하게 실증된 금전 리스크다. 최소 `smol`, `task`, `tiny`, `plan`.
2. **`disabledProviders: [claude, codex, gemini]`** → 22.4% 프리필 절감(실측). 단 Claude Code/Codex/Gemini 설정 자산을 공유받지 못하게 되므로 트레이드오프 확인 필요.
3. **`--no-tools`를 쓰지 마라.** 이 환경에서는 프리필을 +9,774 늘린다.
4. 컨텍스트를 진짜로 줄이려면 **`--tools=`로 툴 표면을 좁히는 것**이 유일하게 큰 레버다(격리 기준 −64%).
5. **`dev.autoqa: true` 확인/해제.**
6. advisor를 켤 거라면 **모델을 싼 것으로 바꾸고 `WATCHDOG.md`를 먼저 써라.** 안 그러면 진영 D의 "1~10 다 해버림" 실패 모드로 간다.
7. 버전 격차 인지: `compaction.methodOrder`, `extendedContext`, 투기적 컴팩션, `omp git`, `edit.autoRepair`는 **아직 없는 기능**이다. 관련 커뮤니티 조언은 이 설치에 적용되지 않는다.

---

## 5. 커뮤니티 정보를 다룰 때의 규칙 (이번 대조에서 도출)

1. **버전을 먼저 확인하라.** 릴리스가 하루 1회다. 3월 팁(`discoveryMode`)은 이미 죽은 키다. 가장 신뢰도 높은 2차 자료는 **v17.4.0 기준으로 쓰인 한국어 tistory 시리즈**(로컬 17.3.5와 가장 근접).
2. **정량 주장은 원출처까지 역추적하라.** 61%·6.7→68.3%·2.1× 전부 단일 출처(can1357의 the-harness-problem)로 수렴하며 **독립 재현이 없다.** 유일한 독립 측정은 Composio(Kimi K3 고정, 8하네스×25태스크 → omp 88% 최고 통과율, $0.52/성공)와 r/PiCodingAgent 1vqs0c7(단 omp는 미포함).
3. **키 이름은 반드시 대조하라.** `disabledAgents` → 실제 `task.disabledAgents`. 접두사 누락이 반복된다.
4. **COLLABORATOR 배지를 신뢰하지 마라.** `roboomp`는 봇이고 자기 진단을 철회한다.
5. **"기능이 있다/없다"는 실행으로 확인하라.** `omp config get <key>`는 미지 키를 `Unknown setting`으로 정확히 구분하고, `omp <sub> --help`는 미지 서브커맨드에서 launch 헬프로 폴백한다 — 둘 다 신뢰 가능한 판정기다.

---

## 6. 출처

**Reddit (원문·댓글 확보)**: r/PiCodingAgent 1vhv6kb(19c) · 1ugjf8o(34c) · 1uaydrr(56c) · 1ufmk2j(14c) · 1vp3cn7(47c) · 1vqs0c7(70c, 171↑) · 1vkeiw0(42c) · 1utetfj(27c) · 1vf467t(41c) · 1uw9ik0(42↑) · 1v70pmw · 1urrp19 · 1vn6etc · 1t0syob · 1v1wvtd · 1ub94tn · 1uqfu08 / r/codex 1vwc0b0(**274↑, 151c**) / r/OnlyAICoding 1ry7iyf / r/opencodeCLI 1v37u64 / r/LocalLLaMA 1vukppf / r/ClaudeAI 1vvjl5y / r/DeepSeek 1v7q0mw / r/openrouter 1vjoykl / r/ohmypi(사실상 공백)

**GitHub**: README · CHANGELOG · #7661($83.66) · #9235(413/compaction) · #6835(모델별 임계값) · #1734(프롬프트 블로트) · #3293(경로 스코프 보안) · #3772(hashline, 오너 발언 + 5,720콜 계측) · 브라우저/hashline 이슈 클러스터

**블로그·HN·벤더문서**: stencil.so/the-harness-problem(원출처) · hindsight.vectorize.io(메모리, 공저 can1357) · deepakness.com/blog/omp-setup(실전 config) · betwe.tistory.com 시리즈(v17.4.0, 플래그 최다) · api-docs.deepseek.com/oh_my_pi(벤더 반박) · XiaomiMiMo awesome-mimo-agent · composio.dev(독립 벤치) · yuv.ai(균형 비교) · HN 48994611 / 48916512 / 48989357 / 48848780 / 48666487 / 49368767 · YouTube 8ukl-0tlVgM(Better Stack, 103K뷰)

**1차 검증 기준**: `omp://` 로컬 문서 127개 + `omp` CLI 실측

---

## 부록 A — 18.2.5 재검증 (2026-09-19)

본문은 **17.3.5** 기준이다. 설치본은 그 뒤 18.0.10 → 18.1.10 → 18.1.14 → 18.1.15 → **18.2.5**로 올라갔다.
공식 CHANGELOG는 공개 경로가 없다(`raw.githubusercontent.com/can1357/oh-my-pi/main/CHANGELOG.md` → HTTP 404, `omp changelog` 서브커맨드 부재).
따라서 이 부록의 근거는 **설치본에 동봉된 `omp://` 문서 + `omp config get` / `omp <sub> --help` 실측**이다.

### A.1 `omp://` 문서 델타 (129 → 132, 삭제 0)

비교 기준: **18.1.15 설치본이 출력한 문서 목록 129개**(이전 점검 기록) vs **현재 18.2.5의 132개**. 목록 대조 결과 삭제 0, 신규 3건:

| 신규 문서 | 내용 |
|---|---|
| `stream.md` | `omp stream` — 세션 화면 행만 `live.omp.sh/<username>`로 단방향 송출. stencil.so 계정 필요, 시청자는 입력 불가. 세션 자체를 복제해 조작까지 허용하는 Collab과 별개. `omp --help` 서브커맨드 목록에도 `stream` 존재 |
| `tools/context-notes.md` | `context_notes` 툴 — 브랜치별 영속 노트북 읽기 / 전량 교체(최대 16,384 UTF-8 B, append 아님) |
| `tools/new-context.md` | `new_context` 툴 — 노트북과 복구 가능한 브랜치 히스토리를 유지한 채 새 컨텍스트 창 요청(요청만, 동기 리셋 아님) |

두 툴 모두 `compaction.experimentalContextManagement = true`(기본 `false`)와 `context_notes`/`new_context`/`read`/`grep` 4툴 동시 활성이 조건이다. 로컬은 기본값이라 미노출.

### A.2 §2 검증표 재판정

| # | 원 판정(17.3.5) | 18.2.5 실측 |
|---|---|---|
| 2 | `compaction.strategy=snapcompact`가 로컬 기본값 | **키 자체가 제거**됐다(`Unknown setting: compaction.strategy`). snapcompact은 `compaction.methodOrder`의 **메서드**로 이동. 기본 순서 `[remote, snapcompact, handoff, shake, soft]`(`settings.md:491`), `shake`(모델 호출 없이 툴 결과를 `artifact://` 참조로 치환하는 로컬 축약)가 신규 |
| 4 | 모델 롤 **10개** | **문서상 9개** — `settings.md:368` 내장 롤 목록에 `designer`가 없다. `omp://` 전 문서 grep 0건. `modelTags`로 추가 롤을 정의하는 경로는 유효하므로 오버레이의 `designer` 엔트리는 **문서 근거가 사라진 상태**(제거 여부는 별도 판단, 이번엔 손대지 않았다) |
| 8 | `discoveryMode` 죽은 키 | 동일(`Unknown setting`) |
| 12 | `compaction.methodOrder`는 17.4.0부터, 로컬엔 없음 | **해소** — `["handoff","remote","soft"]`로 조회된다 |
| 13 | `edit.modelVariants` CLI 미노출 | 동일(`Unknown setting`). `edit.mode=hashline` |
| 14 | `advisor.subagents` 제거 | 동일. `task.agentAdvisor = {}` |
| 15 | `omp ps`·`git` 없음, `cleanse`는 17.3.5에 이미 존재 | `ps`·`git` **이제 존재**(각각 데몬 프로세스 제어 / 풀스크린 git UI). `cleanse` 판정은 유지 |
| §4.7 | `extendedContext`는 "아직 없는 기능" | **존재**(`false`). `edit.autoRepair`는 여전히 `Unknown setting` |

### A.3 §4 설정 감사 해소 상태 (18.2.5 실측)

`modelRoles` 10키 전부 명시(내장 9 + `designer`), `advisor`는 `openai-codex/gpt-5.6-terra:high` + `enabled=true` + `syncBacklog=1`,
`dev.autoqa=false`, `skills.enableClaudeUser=false`, `memory.backend=off`, `tools.xdev=true`,
`retry.fallbackChains` 3키(gpt-5.6 sol/terra/luna → gemini-3.8-flash), `compaction.methodOrder=[handoff, remote, soft]`.
§4의 미해결은 `disabledProviders` 트레이드오프 판단과 `oh_my_claudecode` MCP(약 50툴) 제거 여부 두 건이다.

**§3 프리필 실측치는 재측정하지 않았다.** 17.3.5 기준값이며 18.2.5에서도 유효한지는 미확인이다.
