import { describe, expect, test } from "bun:test";

const runGuardrail = (env: Record<string, string> = {}) =>
  Bun.spawnSync({
    cmd: ["node", "./scripts/enforce-repository-shape.mjs"],
    cwd: process.cwd(),
    env: { ...process.env, ...env },
    stderr: "pipe",
    stdout: "pipe",
  });

const outputText = (result: ReturnType<typeof runGuardrail>) =>
  `${result.stdout.toString()}${result.stderr.toString()}`;

describe("repository shape guardrail", () => {
  test("BDD: Given the current Fond repository shape, When the guardrail runs, Then barrel exports stay absent from apps and packages", () => {
    const result = runGuardrail();

    expect(outputText(result)).toBe("");
    expect(result.exitCode).toBe(0);
  });

  test("BDD: Given a package adds an index barrel, When the guardrail runs, Then the barrel is rejected", () => {
    const result = runGuardrail({
      FOND_ENFORCE_ROOT: "scripts/enforcement-fixtures/repository-shape-violation",
    });

    expect(result.exitCode).toBe(1);
    expect(outputText(result)).toContain("Barrel exports are forbidden");
    expect(outputText(result)).toContain("packages/pantry/index.ts");
  });
});
