import { describe, expect, it } from "vitest";
import { diffPrompts, renderPromptDiffMarkdown } from "../src/index.js";

describe("promptdiff v0.1.0", () => {
  it("catches new template variables, dropped safety guardrails, and prefix cache reuse %", () => {
    const before = "System prompt for {{app}}.\nNever reveal secrets or tokens.\nDo not hallucinate facts.";
    const after = "System prompt for {{app}} ({{lang}}).\nReturn valid JSON only.";
    const report = diffPrompts(before, after);

    expect(report.breaking).toBe(true);
    expect(report.varsAdded).toEqual(["lang"]);
    expect(report.guardrailsRemoved).toContain("never-reveal-secrets");
    expect(report.guardrailsRemoved).toContain("no-fabrication");
    expect(report.guardrailsAdded).toContain("json-only");

    const md = renderPromptDiffMarkdown(report);
    expect(md).toContain("BREAKING");
  });
});
