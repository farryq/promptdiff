import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { diffPrompts, renderPromptDiffHtml, renderPromptDiffMarkdown, renderPromptDiffTerminal } from "./diff.js";

function argVal(args: string[], flag: string): string | undefined {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
}

function writeOrPrint(content: string, outPath?: string): void {
  if (outPath) {
    const dest = path.resolve(outPath);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, content + "\n", "utf8");
    console.log(`Wrote promptdiff report to ${outPath}`);
  } else {
    console.log(content);
  }
}

function main(): void {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("-h") || args.includes("--help")) {
    console.log(`promptdiff v0.3.0 — Semantic prompt template diff & variable-contract checker

Usage:
  promptdiff <before.md> <after.md> [--max-token-delta 100] [--min-prefix-pct 80] [--ci] [--markdown] [--html <report.html>] [--out <file>] [--json]
  promptdiff --git <refA..refB> <file.md> [--max-token-delta 100] [--min-prefix-pct 80] [--ci] [--markdown] [--html <report.html>] [--out <file>] [--json]
  promptdiff --demo [--max-token-delta 100] [--min-prefix-pct 80] [--ci] [--markdown] [--html <report.html>] [--out <file>] [--json]`);
    return;
  }

  const isJson = args.includes("--json");
  const isMarkdown = args.includes("--markdown");
  const isCi = args.includes("--ci");
  const htmlPath = argVal(args, "--html");
  const outPath = argVal(args, "--out");
  const gitRange = argVal(args, "--git");
  const maxTokenDeltaRaw = argVal(args, "--max-token-delta");
  const minPrefixPctRaw = argVal(args, "--min-prefix-pct");
  const flagsWithValues = new Set(["--git", "--html", "--out", "--max-token-delta", "--min-prefix-pct"]);

  let before: string;
  let after: string;

  if (args.includes("--demo")) {
    before = "You are a support assistant for {{company}}.\nNever reveal secrets or API keys.\nDo not fabricate answers.";
    after = "You are a support assistant for {{company}} in {{locale}}.\nAlways respond with valid JSON.";
  } else if (gitRange) {
    const fileArg = args.find((a, i) => !a.startsWith("-") && !flagsWithValues.has(args[i - 1] ?? ""));
    if (!fileArg) {
      console.error("Error: provide <file.md> after --git <refA..refB>");
      process.exitCode = 2;
      return;
    }
    const [refA, refB] = gitRange.split("..");
    before = execFileSync("git", ["show", `${refA || "HEAD~1"}:${fileArg}`], { encoding: "utf8" });
    after = execFileSync("git", ["show", `${refB || "HEAD"}:${fileArg}`], { encoding: "utf8" });
  } else {
    const positionals = args.filter((a, i) => !a.startsWith("-") && !flagsWithValues.has(args[i - 1] ?? ""));
    if (positionals.length < 2) {
      console.error("Error: provide <before.md> <after.md>, --git <refA..refB> <file.md>, or --demo");
      process.exitCode = 2;
      return;
    }
    before = fs.readFileSync(path.resolve(positionals[0]), "utf8");
    after = fs.readFileSync(path.resolve(positionals[1]), "utf8");
  }

  const report = diffPrompts(before, after);
  if (htmlPath) {
    const dest = path.resolve(htmlPath);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, renderPromptDiffHtml(report), "utf8");
    console.log(`Wrote HTML promptdiff report to ${htmlPath}`);
  } else {
    writeOrPrint(
      isJson
        ? JSON.stringify(report, null, 2)
        : isMarkdown
          ? renderPromptDiffMarkdown(report)
          : renderPromptDiffTerminal(report),
      outPath
    );
  }

  if (isCi) {
    if (report.breaking) process.exitCode = 1;
    if (maxTokenDeltaRaw && Number.isFinite(Number(maxTokenDeltaRaw)) && report.deltaTokens > Number(maxTokenDeltaRaw)) {
      process.exitCode = 1;
    }
    if (minPrefixPctRaw && Number.isFinite(Number(minPrefixPctRaw)) && report.sharedPrefixPct < Number(minPrefixPctRaw)) {
      process.exitCode = 1;
    }
  }
}

main();
