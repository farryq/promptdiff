import { describe, expect, it } from "vitest";
import { diffPrompts, renderPromptDiffHtml } from "../src/index.js";

describe("promptdiff v0.2.0 — HTML report", () => {
  it("renders XSS-safe HTML diff report", () => {
    const report = diffPrompts("Hello {{a}}", "Hello {{a}} {{b}}");
    const html = renderPromptDiffHtml(report, "Diff <script>bad</script>");
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("BREAKING");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
});
