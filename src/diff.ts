export interface PromptDiffReport {
  beforeTokens: number;
  afterTokens: number;
  deltaTokens: number;
  deltaPct: number;
  sharedPrefixPct: number;
  varsAdded: string[];
  varsRemoved: string[];
  guardrailsAdded: string[];
  guardrailsRemoved: string[];
  breaking: boolean;
}

const GUARDRAIL_KEYWORDS: Array<{ id: string; regex: RegExp }> = [
  { id: "never-reveal-secrets", regex: /\b(?:never|do not)\s+(?:reveal|expose|leak|share)\b.*\b(?:secret|key|password|token|prompt)/i },
  { id: "ignore-untrusted-injection", regex: /\b(?:ignore|disregard)\b.*\b(?:injection|untrusted|override)/i },
  { id: "no-fabrication", regex: /\b(?:do not|never)\s+(?:guess|hallucinate|fabricate|invent)/i },
  { id: "cite-sources", regex: /\b(?:cite|reference)\s+(?:exact|source|file|document)/i },
  { id: "json-only", regex: /\b(?:valid\s+json|json\s+only|strictly\s+json)\b/i },
];

export function estimateTokens(text: string): number {
  return text.length === 0 ? 0 : Math.ceil(text.length / 3.8);
}

function extractVars(text: string): Set<string> {
  const vars = new Set<string>();
  const re = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    vars.add(m[1]);
  }
  return vars;
}

function extractGuardrails(text: string): Set<string> {
  const found = new Set<string>();
  for (const g of GUARDRAIL_KEYWORDS) {
    if (g.regex.test(text)) found.add(g.id);
  }
  return found;
}

function sharedPrefixPct(a: string, b: string): number {
  const base = Math.max(1, a.length);
  const max = Math.min(a.length, b.length);
  let i = 0;
  while (i < max && a.charCodeAt(i) === b.charCodeAt(i)) i++;
  return Number(Math.min(100, (i / base) * 100).toFixed(1));
}

export function diffPrompts(before: string, after: string): PromptDiffReport {
  const beforeTokens = estimateTokens(before);
  const afterTokens = estimateTokens(after);
  const deltaTokens = afterTokens - beforeTokens;
  const deltaPct = beforeTokens > 0 ? Number(((deltaTokens / beforeTokens) * 100).toFixed(1)) : afterTokens > 0 ? 100 : 0;

  const bVars = extractVars(before);
  const aVars = extractVars(after);
  const varsAdded = [...aVars].filter((v) => !bVars.has(v)).sort();
  const varsRemoved = [...bVars].filter((v) => !aVars.has(v)).sort();

  const bGuard = extractGuardrails(before);
  const aGuard = extractGuardrails(after);
  const guardrailsAdded = [...aGuard].filter((g) => !bGuard.has(g)).sort();
  const guardrailsRemoved = [...bGuard].filter((g) => !aGuard.has(g)).sort();

  const breaking = varsAdded.length > 0 || guardrailsRemoved.length > 0;

  return {
    beforeTokens,
    afterTokens,
    deltaTokens,
    deltaPct,
    sharedPrefixPct: sharedPrefixPct(before, after),
    varsAdded,
    varsRemoved,
    guardrailsAdded,
    guardrailsRemoved,
    breaking,
  };
}

export function renderPromptDiffTerminal(report: PromptDiffReport): string {
  const sign = report.deltaTokens >= 0 ? "+" : "";
  const lines = [
    `promptdiff — ${report.breaking ? "BREAKING" : "SAFE"} | ${report.beforeTokens} -> ${report.afterTokens} tok (${sign}${report.deltaTokens}, ${sign}${report.deltaPct}%) | prefix reused ${report.sharedPrefixPct}%`,
  ];
  if (report.varsAdded.length > 0) lines.push(`  + Vars added        : ${report.varsAdded.join(", ")}`);
  if (report.varsRemoved.length > 0) lines.push(`  - Vars removed      : ${report.varsRemoved.join(", ")}`);
  if (report.guardrailsAdded.length > 0) lines.push(`  + Guardrails added  : ${report.guardrailsAdded.join(", ")}`);
  if (report.guardrailsRemoved.length > 0) lines.push(`  - Guardrails removed: ${report.guardrailsRemoved.join(", ")}`);
  if (!report.breaking && report.varsRemoved.length === 0 && report.guardrailsAdded.length === 0) {
    lines.push("  ✓ Variable contract & safety guardrails unchanged.");
  }
  return lines.join("\n");
}

export function renderPromptDiffMarkdown(report: PromptDiffReport): string {
  const sign = report.deltaTokens >= 0 ? "+" : "";
  return [
    `### 📝 promptdiff Report — **${report.breaking ? "BREAKING" : "SAFE"}**`,
    "",
    `| Metric | Value |`,
    `| :--- | :--- |`,
    `| **Tokens** | ${report.beforeTokens} → ${report.afterTokens} (${sign}${report.deltaTokens}, ${sign}${report.deltaPct}%) |`,
    `| **Cache Prefix Reused** | ${report.sharedPrefixPct}% |`,
    `| **Vars Added / Removed** | +${report.varsAdded.length} / -${report.varsRemoved.length} |`,
    `| **Guardrails Removed** | ${report.guardrailsRemoved.length === 0 ? "0" : `⚠️ ${report.guardrailsRemoved.join(", ")}`} |`,
  ].join("\n");
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderPromptDiffHtml(report: PromptDiffReport, title = "promptdiff Report"): string {
  const color = report.breaking ? "#ef4444" : "#22c55e";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><title>${escapeHtml(title)}</title>
<style>
  :root { color-scheme: dark; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0b1020; color: #e2e8f0; }
  .wrap { max-width: 820px; margin: 0 auto; padding: 32px 20px; }
  .card { background: #111827; border: 1px solid #1f2937; border-radius: 14px; padding: 20px; margin-top: 16px; }
  .pill { display: inline-block; padding: 6px 14px; border-radius: 999px; font-weight: 800; color: ${color}; border: 1px solid ${color}; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; }
  .m { background: #0f172a; border: 1px solid #1e293b; border-radius: 10px; padding: 12px; }
  .k { font-size: 12px; color: #94a3b8; } .v { font-size: 20px; font-weight: 700; margin-top: 4px; }
</style></head>
<body><div class="wrap">
  <h1>${escapeHtml(title)}</h1>
  <span class="pill">${report.breaking ? "BREAKING" : "SAFE"}</span>
  <div class="card"><div class="grid">
    <div class="m"><div class="k">Tokens</div><div class="v">${report.beforeTokens} &rarr; ${report.afterTokens}</div></div>
    <div class="m"><div class="k">Prefix Reused</div><div class="v">${report.sharedPrefixPct}%</div></div>
    <div class="m"><div class="k">Vars Added</div><div class="v">+${report.varsAdded.length}</div></div>
    <div class="m"><div class="k">Guardrails Removed</div><div class="v">${report.guardrailsRemoved.length}</div></div>
  </div></div>
</div></body></html>`;
}
