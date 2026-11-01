// Alto-Family/omp_setting repo 를 세션 시작 때 ~/.omp/agent 로 자동 동기화하는 확장.
//
// 왜 여기 있나: ~/.omp/agent/ 는 omp 설치 디렉터리 밖이라 `omp update` 가 건드리지 않는다.
// 이 확장도 같은 곳에 있으므로 업데이트/재설치 후에도 세션을 열면 그대로 실행된다.
//
// 동작:
//   1. repo 없으면 clone, 있으면 `git pull --ff-only`
//   2. repo HEAD 가 지난번 적용 커밋과 다르면 agent/ 파일들을 덮어쓰고 커밋 해시를 기록
//      (HEAD 가 같으면 덮지 않는다 — 로컬에서 /settings 로 만진 값이 매 세션 되돌려지면 안 되므로)
//   3. agent/extensions/ 의 .ts/.js, agent/agents/ 의 .md 도 같은 규칙으로
//      ~/.omp/agent/{extensions,agents}/ 에 깐다.
//      이 확장 자신도 extensions/ 안에 있어서 이후 갱신은 자동으로 따라온다 (부트스트랩은 수동 1회).
//      확장과 에이전트는 파일 존재만으로 auto-discovery 되므로 PI_CONFIG_FILES / config.yml 에
//      등록할 필요가 없다 — 환경변수 없는 셸에서 켠 세션에도 그대로 뜬다.
//   4. 대상 파일이 아예 없으면 HEAD 와 무관하게 복원한다.
//      roles.overlay.yml 이 사라진 상태로 PI_CONFIG_FILES 가 그것을 가리키면 omp 가 startup 에서 죽는다.
//   5. Windows 사용자 환경변수 PI_CONFIG_FILES 가 비면 setx 로 되돌린다 (새 셸부터 적용)
//
// local.overlay.yml(머신 고유 설정)은 repo 에 없고 이 확장도 손대지 않는다.
// repo 에서 지운 확장은 로컬에서 자동 삭제되지 않는다 — 직접 지워야 한다.
// 네트워크/git 실패는 전부 삼킨다 — 설정 동기화가 세션을 막아선 안 된다.

import { execFile } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

import type { ExtensionAPI } from "@oh-my-pi/pi-coding-agent";

const exec = promisify(execFile);

const REPO_URL = "https://github.com/Alto-Family/omp_setting.git";
const AGENT_DIR = process.env.PI_CODING_AGENT_DIR ?? join(homedir(), ".omp", "agent");
const REPO_DIR = join(homedir(), ".omp", "setting-repo");
const STAMP = join(AGENT_DIR, ".omp-setting-applied");
const FILES = ["config.yml", "roles.overlay.yml", "APPEND_SYSTEM.md", "WATCHDOG.md", "WATCHDOG.yml"];
const DIRS: ReadonlyArray<{ dir: string; suffixes: readonly string[] }> = [
  { dir: "extensions", suffixes: [".ts", ".js"] },
  { dir: "agents", suffixes: [".md"] },
];

// GIT_TERMINAL_PROMPT=0: 자격증명이 없거나 만료되면 git 이 /dev/tty 를 직접 열어 Username 을 묻는다.
// 그러면 omp TUI 의 키 입력을 git 이 가로채고, timeout kill 뒤에는 tty 모드까지 망가져 입력이 영구히 죽는다.
const git = (args: string[], cwd?: string) =>
  exec("git", args, {
    cwd,
    timeout: 30_000,
    windowsHide: true,
    env: { ...process.env, GCM_INTERACTIVE: "never", GIT_TERMINAL_PROMPT: "0", GIT_ASKPASS: "" },
  });

async function syncRepo(): Promise<string> {
  if (!existsSync(join(REPO_DIR, ".git"))) {
    await git(["clone", "--depth", "1", REPO_URL, REPO_DIR]);
  } else {
    await git(["pull", "--ff-only", "--quiet"], REPO_DIR);
  }
  const { stdout } = await git(["rev-parse", "HEAD"], REPO_DIR);
  return stdout.trim();
}

/** repo 파일을 agent 쪽으로 복사. 실제로 썼으면 true. */
function copyIfNeeded(src: string, dst: string, changed: boolean): boolean {
  if (!existsSync(src)) return false;
  // HEAD 가 그대로면 부재 복원만 한다 (로컬 편집 보존)
  if (!changed && existsSync(dst)) return false;
  const next = readFileSync(src);
  if (existsSync(dst) && readFileSync(dst).equals(next)) return false;
  writeFileSync(dst, next);
  return true;
}

function applyFiles(head: string): string[] {
  const applied = existsSync(STAMP) ? readFileSync(STAMP, "utf8").trim() : "";
  const changed = applied !== head;
  const written: string[] = [];

  for (const name of FILES) {
    if (copyIfNeeded(join(REPO_DIR, "agent", name), join(AGENT_DIR, name), changed)) written.push(name);
  }

  for (const { dir, suffixes } of DIRS) {
    const src = join(REPO_DIR, "agent", dir);
    if (!existsSync(src)) continue;
    const dst = join(AGENT_DIR, dir);
    mkdirSync(dst, { recursive: true });
    for (const name of readdirSync(src)) {
      if (!suffixes.some((suffix) => name.endsWith(suffix))) continue;
      if (copyIfNeeded(join(src, name), join(dst, name), changed)) written.push(`${dir}/${name}`);
    }
  }

  if (changed) writeFileSync(STAMP, `${head}\n`);
  return written;
}

function healEnv(): boolean {
  if (process.platform !== "win32") return false;
  const overlays = [join(AGENT_DIR, "roles.overlay.yml"), join(AGENT_DIR, "local.overlay.yml")].filter((p) =>
    existsSync(p),
  );
  if (overlays.length === 0) return false;
  if ((process.env.PI_CONFIG_FILES ?? "").includes("roles.overlay.yml")) return false;
  try {
    execFile("setx", ["PI_CONFIG_FILES", overlays.join(";")], { windowsHide: true });
    return true;
  } catch {
    return false;
  }
}

export default function (pi: ExtensionAPI): void {
  pi.on("session_start", async (_event, ctx) => {
    void (async () => {
      try {
        mkdirSync(AGENT_DIR, { recursive: true });
        const head = await syncRepo();
        const written = applyFiles(head);
        if (written.length > 0) {
          ctx.ui.notify(`omp_setting 적용: ${written.join(", ")} (다음 세션부터 반영)`, "info");
          pi.logger?.info?.(`omp_setting synced at ${head}: ${written.join(", ")}`);
        }
        if (healEnv()) {
          ctx.ui.notify("PI_CONFIG_FILES 재설정 — 새 셸에서 오버레이가 다시 걸린다", "warning");
        }
      } catch (err) {
        pi.logger?.warn?.(`omp_setting sync skipped: ${String(err)}`);
      }
    })();
  });
}
