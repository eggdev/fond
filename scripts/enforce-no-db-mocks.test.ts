import { describe, expect, test } from "bun:test";

const runGuardrail = (env: Record<string, string> = {}) =>
  Bun.spawnSync({
    cmd: ["node", "./scripts/enforce-no-db-mocks.mjs"],
    cwd: process.cwd(),
    env: { ...process.env, ...env },
    stderr: "pipe",
    stdout: "pipe",
  });

const outputText = (result: ReturnType<typeof runGuardrail>) =>
  `${result.stdout.toString()}${result.stderr.toString()}`;

describe("database mock guardrail", () => {
  test("BDD: Given the current Fond test suite, When the guardrail runs, Then database behavior is not proven through DB mocks", () => {
    const result = runGuardrail();

    expect(outputText(result)).toBe("");
    expect(result.exitCode).toBe(0);
  });

  test("BDD: Given a test mocks the database seam with a vi-style mock, When the guardrail runs, Then the mock is rejected", () => {
    const result = runGuardrail({
      FOND_ENFORCE_ROOT: "scripts/enforcement-fixtures/no-db-mocks-violation",
    });

    expect(result.exitCode).toBe(1);
    expect(outputText(result)).toContain("mocks the @repo/database seam");
  });

  test("BDD: Given a Bun test mocks the database seam with mock.module, When the guardrail runs, Then the mock is rejected", () => {
    const result = runGuardrail({
      FOND_ENFORCE_ROOT: "scripts/enforcement-fixtures/no-db-mocks-module-violation",
    });

    expect(result.exitCode).toBe(1);
    expect(outputText(result)).toContain("mocks the @repo/database seam");
    expect(outputText(result)).toContain("packages/pantry/tests/pantry.test.ts");
  });
});
