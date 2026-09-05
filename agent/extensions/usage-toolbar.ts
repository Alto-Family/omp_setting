// Multi-provider usage toolbar — two-line, N-column status widget below the input
// editor, with a full-width rule as the input's bottom border and "│" dividers
// between columns.
//
//   ──────────────────────────────────────────────────────────────────────
//   <dir> | <model> (<window>) <level> -skill │ Codex (plus)
//   ctx <bar>% | 5h <bar>% <r> | wk <bar>% <r> │ 5h <bar>% <r> | wk <bar>% <r>
//
// Column 0 = Anthropic/Claude (dir/model/level + active -skill tag + ctx/5h/wk).
// Columns 1+ = each extra provider in EXTRA_PROVIDERS that has usage data
// (OpenAI Codex, GitHub Copilot), left-aligned after a "│" divider.
// Codex/Copilot report 5h/7d windows.
//
// Width-adaptive: full bars+resets -> compact percentages -> drop rightmost
// columns until it fits. Providers with no usage (or not logged in) are hidden,
// so e.g. Copilot appears automatically once you `/login` it.
//
// Pair with a near-empty native status line (leftSegments: [], rightSegments:
// ["session_name"]). Usage comes from `omp usage --json` (throttled to one
// spawn per FETCH_TTL_MS); reset countdowns re-render every REFRESH_MS.
//
// Install: drop this file in ~/.omp/agent/extensions/ (auto-discovered).

import type { ExtensionAPI, ExtensionContext, ExtensionUiComponentFactory } from "@oh-my-pi/pi-coding-agent";

const WIDGET_KEY = "claude-usage-toolbar";
const REFRESH_MS = 30_000; // re-render cadence (reset countdown ticks down)
const FETCH_TTL_MS = 120_000; // minimum interval between `omp usage` spawns
const BAR_WIDTH = 6; // progress bar cells
const SHIMMER_FRAME_MS = 90; // animation tick (ms) while the agent is working
const SHIMMER_PERIOD_MS = 1800; // full rainbow flow cycle (ms)

// ---- colors (truecolor ANSI; preserved by the renderer) ----
const FAINT = "\x1b[38;2;120;120;120m"; // empty bar cells, separators, reset, rule
const SKY = "\x1b[38;2;125;205;255m"; // Claude 5h
const DIR = "\x1b[38;2;130;170;255m"; // current directory
const WORK = "\x1b[38;2;150;205;160m"; // work-elapsed counter (soft green)
const GIT = "\x1b[38;2;190;165;215m"; // git branch (soft violet)
const FG = "\x1b[39m"; // reset foreground to default

/** Extra (non-Claude) provider columns, in display order. Hidden when unauthenticated. */
const EXTRA_PROVIDERS: ReadonlyArray<{ id: string; name: string; color: string }> = [
	{ id: "openai-codex", name: "Codex", color: "\x1b[38;2;95;205;170m" }, // teal
	{ id: "github-copilot", name: "Copilot", color: "\x1b[38;2;230;180;120m" }, // amber
];

export interface UsageEntry {
	label: string;
	pct: number;
	resetsAt?: number; // epoch ms
}

export interface ProviderUsage {
	fiveHour?: UsageEntry;
	sevenDay?: UsageEntry;
}

export interface ExtraColumn {
	id: string;
	plan?: string;
	entries: UsageEntry[];
}

export interface AllUsage {
	claude: ProviderUsage;
	extras: ExtraColumn[];
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
	return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : undefined;
}

/** Anthropic-style 5h/7d windows for the Claude column. */
function parseClaude(report: Record<string, unknown>): ProviderUsage {
	const usage: ProviderUsage = {};
	const limits = Array.isArray(report.limits) ? report.limits : [];
	for (const limit of limits) {
		const lim = asRecord(limit);
		const window = asRecord(lim?.window);
		const fraction = asRecord(lim?.amount)?.usedFraction;
		const resetsAt = window?.resetsAt;
		if (typeof fraction !== "number" || !Number.isFinite(fraction)) continue;
		if (typeof resetsAt !== "number" || !Number.isFinite(resetsAt)) continue;
		if (window?.id === "5h" && !usage.fiveHour) usage.fiveHour = { label: "5h", pct: fraction * 100, resetsAt };
		else if (window?.id === "7d" && !usage.sevenDay) usage.sevenDay = { label: "wk", pct: fraction * 100, resetsAt };
	}
	return usage;
}

/** Entries for an extra column: 5h/7d windows (Codex/Copilot), else the provider's top quota buckets. */
function deriveEntries(report: Record<string, unknown>): UsageEntry[] {
	const limits = Array.isArray(report.limits) ? report.limits : [];
	let five: UsageEntry | undefined;
	let seven: UsageEntry | undefined;
	const others: UsageEntry[] = [];
	for (const limit of limits) {
		const lim = asRecord(limit);
		if (!lim) continue;
		const window = asRecord(lim.window);
		const fraction = asRecord(lim.amount)?.usedFraction;
		if (typeof fraction !== "number" || !Number.isFinite(fraction)) continue;
		const resetsAt = typeof window?.resetsAt === "number" ? window.resetsAt : undefined;
		const pct = fraction * 100;
		if (window?.id === "5h") five ??= { label: "5h", pct, resetsAt };
		else if (window?.id === "7d") seven ??= { label: "wk", pct, resetsAt };
		else {
			const rawLabel = typeof lim.label === "string" ? lim.label : "";
			const paren = /\(([^)]+)\)/.exec(rawLabel)?.[1];
			const id = typeof lim.id === "string" ? lim.id : "";
			const label = paren?.toLowerCase() ?? (id.split(":")[0] || "quota");
			others.push({ label, pct, resetsAt });
		}
	}
	if (five || seven) return [five, seven].filter((entry): entry is UsageEntry => entry !== undefined);
	others.sort((a, b) => b.pct - a.pct);
	let shownReset: number | undefined;
	for (const entry of others) {
		if (entry.resetsAt === undefined) continue;
		if (entry.resetsAt === shownReset) entry.resetsAt = undefined;
		else shownReset = entry.resetsAt;
	}
	return others.slice(0, 3);
}

/** Parse `omp usage --json` into the Claude column + ordered extra provider columns. */
export function parseUsage(stdout: string): AllUsage {
	const all: AllUsage = { claude: {}, extras: [] };
	let parsed: unknown;
	try {
		parsed = JSON.parse(stdout);
	} catch {
		return all;
	}
	const root = asRecord(parsed);
	const reports = root && Array.isArray(root.reports) ? root.reports : [];
	const byId: Record<string, Record<string, unknown>> = {};
	for (const report of reports) {
		const rec = asRecord(report);
		if (rec && typeof rec.provider === "string") byId[rec.provider] = rec;
	}
	const anthropic = byId.anthropic;
	if (anthropic) all.claude = parseClaude(anthropic);
	for (const provider of EXTRA_PROVIDERS) {
		const rec = byId[provider.id];
		if (!rec) continue;
		const entries = deriveEntries(rec);
		if (entries.length === 0) continue;
		const meta = asRecord(rec.metadata);
		const plan = meta?.planType ?? meta?.tier;
		all.extras.push({ id: provider.id, plan: typeof plan === "string" ? plan : undefined, entries });
	}
	return all;
}

/** Skill name from a `skill://<name>` read path, or a `/<name>` slash command present in `skillCommands`. */
export function parseSkillRef(text: string, skillCommands: readonly string[]): string | undefined {
	const trimmed = text.trim();
	const url = /^skill:\/\/([^\/:?#]+)/.exec(trimmed)?.[1];
	if (url) return url;
	const token = /^\/(\S+)/.exec(trimmed)?.[1];
	if (token) {
		const name = token.replace(/^skill:/, "");
		if (skillCommands.includes(name)) return name;
	}
	return undefined;
}

// ---- rendering ----
function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
	const c = v * s;
	const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
	const m = v - c;
	let r = 0;
	let g = 0;
	let b = 0;
	if (h < 60) {
		r = c;
		g = x;
	} else if (h < 120) {
		r = x;
		g = c;
	} else if (h < 180) {
		g = c;
		b = x;
	} else if (h < 240) {
		g = x;
		b = c;
	} else if (h < 300) {
		r = x;
		b = c;
	} else {
		r = c;
		b = x;
	}
	return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

/** "████░░" — `pct` of BAR_WIDTH cells filled. */
function bar(pct: number): string {
	const filled = Math.max(0, Math.min(BAR_WIDTH, Math.round((pct / 100) * BAR_WIDTH)));
	return "█".repeat(filled) + "░".repeat(BAR_WIDTH - filled);
}

/** Pale rainbow gradient across the visible (non-space) characters. */
function rainbow(text: string, phase = 0): string {
	const chars = Array.from(text);
	const last = Math.max(1, chars.length - 1);
	let out = "";
	for (let i = 0; i < chars.length; i++) {
		const ch = chars[i];
		if (ch === " ") {
			out += ch;
			continue;
		}
		const [r, g, b] = hsvToRgb((((i / last) * 300 + phase) % 360 + 360) % 360, 0.45, 1);
		out += `\x1b[38;2;${r};${g};${b}m${ch}`;
	}
	return `${out}${FG}`;
}

/** Pale-yellow shimmer for the active-skill tag: a soft band flows along the text while `animate`; flat pale yellow when idle. */
export function skillFlow(text: string, phase: number, animate: boolean): string {
	const chars = Array.from(text);
	const last = Math.max(1, chars.length - 1);
	const shift = phase / 360;
	let out = "";
	for (let i = 0; i < chars.length; i++) {
		const ch = chars[i];
		if (ch === " ") {
			out += ch;
			continue;
		}
		const wave = animate ? Math.sin(2 * Math.PI * (i / last - shift)) : 0;
		const [r, g, b] = hsvToRgb(52, 0.3, 0.8 + 0.2 * (wave * 0.5 + 0.5));
		out += `\x1b[38;2;${r};${g};${b}m${ch}`;
	}
	return `${out}${FG}`;
}

/** Treat CJK/Hangul/wide codepoints as 2 columns; everything else as 1. */
function isWide(cp: number): boolean {
	return (
		(cp >= 0x1100 && cp <= 0x115f) ||
		(cp >= 0x2e80 && cp <= 0xa4cf) ||
		(cp >= 0xac00 && cp <= 0xd7a3) ||
		(cp >= 0xf900 && cp <= 0xfaff) ||
		(cp >= 0xfe30 && cp <= 0xfe4f) ||
		(cp >= 0xff00 && cp <= 0xff60) ||
		(cp >= 0xffe0 && cp <= 0xffe6) ||
		(cp >= 0x1f300 && cp <= 0x1faff) ||
		(cp >= 0x20000 && cp <= 0x3fffd)
	);
}

/** Visible column width: strips ANSI escapes and counts CJK as 2. */
export function visibleWidth(text: string): number {
	const plain = text.replace(/\u001b\[[0-9;]*m/g, "");
	let width = 0;
	for (const ch of plain) width += isWide(ch.codePointAt(0) ?? 0) ? 2 : 1;
	return width;
}

/** Right-pad `text` to `targetWidth` visible columns (ANSI/CJK aware). */
function padRight(text: string, targetWidth: number): string {
	const gap = targetWidth - visibleWidth(text);
	return gap > 0 ? `${text}${" ".repeat(gap)}` : text;
}

/** Context-window size as "1M" / "200K". */
function formatWindow(tokens: number): string {
	if (tokens >= 1_000_000) {
		const millions = tokens / 1_000_000;
		return Number.isInteger(millions) ? `${millions}M` : `${millions.toFixed(1)}M`;
	}
	if (tokens >= 1000) return `${Math.round(tokens / 1000)}K`;
	return `${tokens}`;
}

/** Korean reset delta: "4h10m후" / "6일5h후" / "리셋됨". */
export function formatReset(resetsAt: number, now: number = Date.now()): string {
	const totalMin = Math.floor((resetsAt - now) / 60_000);
	if (totalMin < 0) return "리셋됨";
	const days = Math.floor(totalMin / 1440);
	const hours = Math.floor((totalMin % 1440) / 60);
	const mins = totalMin % 60;
	if (days > 0) return `${days}일${hours}h후`;
	return `${hours}h${mins}m후`;
}

/** Elapsed work time: "42s" / "2m05s" / "1h05m". */
export function formatElapsed(seconds: number): string {
	if (seconds < 60) return `${seconds}s`;
	if (seconds < 3600) {
		const m = Math.floor(seconds / 60);
		const s = seconds % 60;
		return `${m}m${s.toString().padStart(2, "0")}s`;
	}
	const h = Math.floor(seconds / 3600);
	const m = Math.floor((seconds % 3600) / 60);
	return `${h}h${m.toString().padStart(2, "0")}m`;
}

/** Claude info: "<dir> | <model> (<window> context) <level>". */
export function renderInfoLine(
	dir: string,
	branch: string | undefined,
	modelName: string | undefined,
	contextWindow: number | undefined,
	level: string | undefined,
	phase = 0,
): string {
	let line = `${DIR}${dir}${FG}`;
	if (branch) line += ` ${GIT}(${branch})${FG}`;
	if (modelName) {
		const name = modelName.startsWith("Claude ") ? modelName.slice(7) : modelName;
		line += ` ${FAINT}|${FG} ${name}`;
		if (typeof contextWindow === "number" && contextWindow > 0) {
			line += ` ${FAINT}(${formatWindow(contextWindow)} context)${FG}`;
		}
	}
	if (level) line += ` ${rainbow(level, phase)}`;
	return line;
}

/** Claude usage: "ctx <bar> N% | 5h <bar> N% <reset> | wk <bar> N% <reset>". */
export function renderUsageLine(ctxPercent: number | undefined, usage: ProviderUsage, now: number = Date.now()): string {
	const groups: string[] = [];
	if (typeof ctxPercent === "number" && Number.isFinite(ctxPercent)) {
		const pct = Math.round(ctxPercent);
		const [r, g, b] = hsvToRgb(120 * (1 - Math.min(100, Math.max(0, pct)) / 100), 0.5, 1); // green -> red
		groups.push(`\x1b[38;2;${r};${g};${b}mctx ${bar(pct)} ${pct}%${FG}`);
	}
	if (usage.fiveHour) {
		const pct = Math.round(usage.fiveHour.pct);
		const reset = usage.fiveHour.resetsAt !== undefined ? ` ${FAINT}${formatReset(usage.fiveHour.resetsAt, now)}${FG}` : "";
		groups.push(`${SKY}5h ${bar(pct)} ${pct}%${FG}${reset}`);
	}
	if (usage.sevenDay) {
		const pct = Math.round(usage.sevenDay.pct);
		const reset = usage.sevenDay.resetsAt !== undefined ? ` ${FAINT}${formatReset(usage.sevenDay.resetsAt, now)}${FG}` : "";
		groups.push(`${rainbow(`wk ${bar(pct)} ${pct}%`)}${reset}`);
	}
	return groups.join(`${FAINT} | ${FG}`);
}

/** Extra-provider usage entries in `color`. `compact` drops bars and resets. */
export function renderEntries(entries: UsageEntry[], color: string, compact: boolean, now: number = Date.now()): string {
	if (entries.length === 0) return "";
	const parts = entries.map((entry) => {
		const pct = Math.round(entry.pct);
		if (compact) return `${entry.label} ${pct}%`;
		const reset = entry.resetsAt !== undefined ? ` ${formatReset(entry.resetsAt, now)}` : "";
		return `${entry.label} ${bar(pct)} ${pct}%${reset}`;
	});
	return `${color}${parts.join(compact ? " · " : " | ")}${FG}`;
}

export interface Column {
	top: string;
	bottomFull: string;
	bottomCompact: string;
}

function layoutColumns(columns: Column[], compact: boolean): { line1: string; line2: string; total: number } {
	const widths = columns.map((col) => Math.max(visibleWidth(col.top), visibleWidth(compact ? col.bottomCompact : col.bottomFull)));
	const total = widths.reduce((sum, w) => sum + w, 0) + (columns.length - 1) * 3;
	const sep = ` ${FAINT}│${FG} `;
	const last = columns.length - 1;
	const line1 = columns.map((col, i) => (i < last ? padRight(col.top, widths[i] ?? 0) : col.top)).join(sep);
	const line2 = columns
		.map((col, i) => {
			const bottom = compact ? col.bottomCompact : col.bottomFull;
			return i < last ? padRight(bottom, widths[i] ?? 0) : bottom;
		})
		.join(sep);
	return { line1, line2, total };
}

/** Rule + two rows; drops to compact then sheds rightmost columns until it fits `width`. */
export function buildToolbarLines(width: number, columns: Column[]): string[] {
	const rule = `${FAINT}${"─".repeat(Math.max(1, width))}${FG}`;
	let cols = columns;
	while (true) {
		const full = layoutColumns(cols, false);
		if (full.total <= width) return [rule, full.line1, full.line2];
		const compact = layoutColumns(cols, true);
		if (compact.total <= width || cols.length <= 1) return [rule, compact.line1, compact.line2];
		cols = cols.slice(0, -1);
	}
}

export default function usageToolbar(pi: ExtensionAPI): void {
	pi.setLabel("Multi-provider usage toolbar");

	let usageData: AllUsage = { claude: {}, extras: [] };
	let lastFetch = 0;
	let fetching = false;
	let timer: NodeJS.Timeout | undefined;
	let animTimer: NodeJS.Timeout | undefined;
	let paint: (() => void) | undefined;
	let setTitle: (() => void) | undefined;
	let activeSkill: string | undefined;
	let working = false;
	let workStartedAt: number | undefined;
	let currentBranch: string | undefined;
	let lastCwd: string | undefined;

	// Session name centered above the input box, in a rainbow gradient that flows
	// sideways continuously (driven by the always-on animTimer).
	const titleWidget: ExtensionUiComponentFactory = () => ({
		render(width: number): readonly string[] {
			const name = (pi.getSessionName() ?? "").trim();
			if (!name) return ["\u200b"];
			const phase = ((Date.now() % SHIMMER_PERIOD_MS) / SHIMMER_PERIOD_MS) * 360;
			const pad = Math.max(0, Math.floor((width - visibleWidth(name)) / 2));
			return [`${" ".repeat(pad)}${rainbow(name, phase)}`];
		},
	});

	async function fetchUsage(): Promise<void> {
		const now = Date.now();
		if (fetching || now - lastFetch < FETCH_TTL_MS) return;
		fetching = true;
		try {
			const res = await pi.exec("omp", ["usage", "--json"], { timeout: 15_000 });
			if (res.code === 0) {
				usageData = parseUsage(res.stdout);
				lastFetch = now;
			}
		} catch {
			// keep the previous snapshot on failure
		} finally {
			fetching = false;
		}
	}

	function currentLevel(): string | undefined {
		try {
			return pi.getThinkingLevel();
		} catch {
			return undefined;
		}
	}

	function skillCommandNames(): string[] {
		try {
			return pi.getCommands().filter((command) => command.source === "skill").map((command) => command.name.replace(/^skill:/, ""));
		} catch {
			return [];
		}
	}

	async function fetchBranch(cwd: string): Promise<void> {
		try {
			const res = await pi.exec("git", ["-C", cwd, "branch", "--show-current"], { timeout: 5_000 });
			const name = res.code === 0 ? res.stdout.trim() : "";
			currentBranch = name ? name : undefined;
		} catch {
			currentBranch = undefined;
		}
	}

	function buildColumns(ctx: ExtensionContext, phase: number): Column[] {
		const dir = ctx.cwd.split("/").filter(Boolean).pop() ?? ctx.cwd;
		const ctxInfo = ctx.getContextUsage();
		const claudeUsage = renderUsageLine(ctxInfo?.percent ?? undefined, usageData.claude);
		let top = renderInfoLine(dir, currentBranch, ctx.model?.name, ctx.model?.contextWindow ?? ctxInfo?.contextWindow, currentLevel(), phase);
		if (activeSkill) top += ` ${skillFlow(`-${activeSkill}`, phase, working)}`;
		if (working && workStartedAt !== undefined) {
			const secs = Math.floor((Date.now() - workStartedAt) / 1000);
			top += ` ${WORK}${formatElapsed(secs)}${FG}`;
		}
		const columns: Column[] = [{ top, bottomFull: claudeUsage, bottomCompact: claudeUsage }];
		for (const extra of usageData.extras) {
			const meta = EXTRA_PROVIDERS.find((provider) => provider.id === extra.id);
			const name = meta?.name ?? extra.id;
			const color = meta?.color ?? FAINT;
			const plan = extra.plan ? ` ${FAINT}(${extra.plan})${FG}` : "";
			columns.push({
				top: `${color}${name}${FG}${plan}`,
				bottomFull: renderEntries(extra.entries, color, false),
				bottomCompact: renderEntries(extra.entries, color, true),
			});
		}
		return columns;
	}

	const bindPaint = (ctx: ExtensionContext): void => {
		lastCwd = ctx.cwd;
		setTitle = () => {
			if (ctx.hasUI) ctx.ui.setWidget(`${WIDGET_KEY}-title`, titleWidget, { placement: "aboveEditor" });
		};
		paint = () => {
			if (!ctx.hasUI) return;
			const belowWidget: ExtensionUiComponentFactory = () => ({
				render(width: number): readonly string[] {
					// Time-based phase so the rainbow level + wk flow each frame (driven by animTimer).
					const phase = ((Date.now() % SHIMMER_PERIOD_MS) / SHIMMER_PERIOD_MS) * 360;
					return buildToolbarLines(width, buildColumns(ctx, phase));
				},
			});
			ctx.ui.setWidget(WIDGET_KEY, belowWidget, { placement: "belowEditor" });
			setTitle?.();
		};
	};

	async function refresh(): Promise<void> {
		await fetchUsage();
		if (lastCwd) await fetchBranch(lastCwd);
		paint?.();
	}

	pi.on("session_start", async (_event, ctx) => {
		bindPaint(ctx);
		activeSkill = undefined;
		working = false;
		await refresh();
		if (!timer) {
			timer = setInterval(() => {
				void refresh();
			}, REFRESH_MS);
		}
		if (!animTimer) {
			animTimer = setInterval(() => paint?.(), SHIMMER_FRAME_MS);
		}
	});

	pi.on("session_switch", async (_event, ctx) => {
		bindPaint(ctx);
		activeSkill = undefined;
		working = false;
		await refresh();
	});

	pi.on("turn_end", async () => {
		await refresh();
	});

	pi.on("agent_start", () => {
		working = true;
		workStartedAt = Date.now();
		paint?.();
	});

	pi.on("agent_end", () => {
		working = false;
		paint?.();
	});

	pi.on("tool_call", (event) => {
		if (event.toolName !== "read") return;
		const path: unknown = event.input.path;
		if (typeof path !== "string") return;
		const name = parseSkillRef(path, []);
		if (name) activeSkill = name;
	});

	pi.on("input", (event) => {
		const name = parseSkillRef(event.text, skillCommandNames());
		if (name) activeSkill = name;
	});

	pi.on("session_shutdown", async () => {
		if (timer) {
			clearInterval(timer);
			timer = undefined;
		}
		if (animTimer) {
			clearInterval(animTimer);
			animTimer = undefined;
		}
	});
}
