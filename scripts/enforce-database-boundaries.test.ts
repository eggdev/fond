import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const runGuardrail = (env: Record<string, string> = {}) =>
  Bun.spawnSync({
    cmd: ["node", "./scripts/enforce-database-boundaries.mjs"],
    cwd: process.cwd(),
    env: { ...process.env, ...env },
    stderr: "pipe",
    stdout: "pipe",
  });

const outputText = (result: ReturnType<typeof runGuardrail>) =>
  `${result.stdout.toString()}${result.stderr.toString()}`;

describe("database boundary guardrail", () => {
  test("BDD: Given the F23 local bootstrap and recipe slice, When the guardrail runs, Then approved local-session and food action database seams pass", () => {
    const result = runGuardrail();

    expect(outputText(result)).toBe("");
    expect(result.exitCode).toBe(0);
  });

  test("BDD: Given pantry owns package-local persistence seams, When the guardrail runs, Then pantry action handlers cannot import the database package directly", () => {
    const actionSources = [
      "packages/pantry/actions/pantry-item-create.ts",
      "packages/pantry/actions/pantry-item-consume.ts",
      "packages/pantry/actions/pantry-item-remove.ts",
      "packages/pantry/actions/pantry-contents-list.ts",
      "packages/pantry/actions/pantry-cookable-list.ts",
      "packages/pantry/actions/pantry-cookable-brief.ts",
      "packages/pantry/actions/pantry-cookable-explain.ts",
      "packages/pantry/actions/pantry-cookable-seed.ts",
    ];
    const result = runGuardrail();

    for (const sourcePath of actionSources) {
      expect(readFileSync(sourcePath, "utf8"), sourcePath).not.toContain("@repo/database/");
      expect(outputText(result)).not.toContain(sourcePath);
    }
    expect(result.exitCode).toBe(0);
  });

  test("BDD: Given recipes owns package-local persistence seams, When the guardrail runs, Then recipe action handlers cannot import the database package directly", () => {
    const actionSources = [
      "packages/recipes/actions/recipes-create.ts",
      "packages/recipes/actions/recipes-list.ts",
      "packages/recipes/actions/recipes-show.ts",
      "packages/recipes/actions/recipes-cook.ts",
      "packages/recipes/actions/recipes-check.ts",
    ];
    const result = runGuardrail();

    for (const sourcePath of actionSources) {
      expect(readFileSync(sourcePath, "utf8"), sourcePath).not.toContain("@repo/database/");
      expect(outputText(result)).not.toContain(sourcePath);
    }
    expect(result.exitCode).toBe(0);
  });

  test("BDD: Given non-database app code imports the database client directly, When the guardrail runs, Then the direct import remains blocked", () => {
    const result = runGuardrail({
      FOND_ENFORCE_ROOT: "scripts/enforcement-fixtures/db-boundary-violation",
    });

    expect(result.exitCode).toBe(1);
    expect(outputText(result)).toContain('Direct import of "@repo/database/client" is forbidden');
  });
});
