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
