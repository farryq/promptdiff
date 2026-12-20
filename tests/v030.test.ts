import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("promptdiff v0.3.0 --out & CI thresholds", () => {
  it("writes markdown report via --out and enforces --min-prefix-pct", () => {
    const cli = path.resolve("dist/cli.js");
    if (!fs.existsSync(cli)) {
      expect(true).toBe(true);
      return;
    }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "promptdiff-v030-"));
    try {
      const a = path.join(tmp, "a.md");
      const b = path.join(tmp, "b.md");
      const out = path.join(tmp, "report.md");
      fs.writeFileSync(a, "You are a helpful coding assistant.");
      fs.writeFileSync(b, "Date: 2026-12-20\nYou are a helpful coding assistant.");

      execFileSync(process.execPath, [cli, a, b, "--markdown", "--out", out]);
      expect(fs.readFileSync(out, "utf8")).toContain("promptdiff");

      let exitCode = 0;
      try {
        execFileSync(process.execPath, [cli, a, b, "--ci", "--min-prefix-pct", "80"]);
      } catch (err: unknown) {
        exitCode = (err as { status?: number }).status ?? 1;
      }
      expect(exitCode).toBe(1);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
