import fs from "node:fs";
import path from "node:path";
import { diffPrompts, renderPromptDiffMarkdown, renderPromptDiffTerminal } from "./diff.js";

function main(): void {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("-h") || args.includes("--help")) {
    console.log(`promptdiff v0.1.0 — Semantic prompt template diff & variable-contract checker

Usage:
  promptdiff <before.md> <after.md> [--ci] [--markdown] [--json]
  promptdiff --demo [--markdown] [--json]`);
    return;
  }

  const isJson = args.includes("--json");
  const isMarkdown = args.includes("--markdown");
  const isCi = args.includes("--ci");

  let before: string;
  let after: string;

  if (args.includes("--demo")) {
    before = "You are a support assistant for {{company}}.\nNever reveal secrets or API keys.\nDo not fabricate answers.";
    after = "You are a support assistant for {{company}} in {{locale}}.\nAlways respond with valid JSON.";
  } else {
    const positionals = args.filter((a) => !a.startsWith("-"));
    if (positionals.length < 2) {
      console.error("Error: provide <before.md> <after.md> or --demo");
      process.exitCode = 2;
      return;
    }
    before = fs.readFileSync(path.resolve(positionals[0]), "utf8");
    after = fs.readFileSync(path.resolve(positionals[1]), "utf8");
  }

  const report = diffPrompts(before, after);
  console.log(isJson ? JSON.stringify(report, null, 2) : isMarkdown ? renderPromptDiffMarkdown(report) : renderPromptDiffTerminal(report));

  if (isCi && report.breaking) {
    process.exitCode = 1;
  }
}

main();
