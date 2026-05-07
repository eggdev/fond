import { describe, expect, test } from "bun:test";

const runGuardrail = (env: Record<string, string> = {}) =>
  Bun.spawnSync({
    cmd: ["node", "./scripts/enforce-package-boundaries.mjs"],
    cwd: process.cwd(),
    env: { ...process.env, ...env },
    stderr: "pipe",
    stdout: "pipe",
  });

const outputText = (result: ReturnType<typeof runGuardrail>) =>
  `${result.stdout.toString()}${result.stderr.toString()}`;

describe("package boundary guardrail", () => {
  test("BDD: Given the current Fond package graph, When the guardrail runs, Then the approved app/domain/runtime package boundaries pass", () => {
    const result = runGuardrail();

    expect(outputText(result)).toBe("");
    expect(result.exitCode).toBe(0);
  });

  test("BDD: Given a domain file uses a relative import, When the guardrail runs, Then the direct path import is rejected", () => {
    const result = runGuardrail({
      FOND_ENFORCE_ROOT: "scripts/enforcement-fixtures/package-boundary-violation",
    });

    expect(result.exitCode).toBe(1);
    expect(outputText(result)).toContain("Relative imports are forbidden");
    expect(outputText(result)).toContain("packages/pantry/actions/bad-relative-import.ts");
  });

  test("BDD: Given an app imports a package root instead of a direct subpath, When the guardrail runs, Then the package-root import is rejected", () => {
    const result = runGuardrail({
      FOND_ENFORCE_ROOT: "scripts/enforcement-fixtures/package-boundary-violation",
    });

    expect(result.exitCode).toBe(1);
    expect(outputText(result)).toContain("Package-root imports are forbidden");
    expect(outputText(result)).toContain("apps/api/src/bad-package-root-import.ts");
  });
});
