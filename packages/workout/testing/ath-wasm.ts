import type { AthCoreValidation } from '@repo/workout/ui/ath-io';
import * as AthCore from 'athleticstandard/core';
import { Effect } from 'effect';

let cachedCorePromise: Promise<AthCore.Core> | null = null;

function isRecord(value: unknown): value is globalThis.Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getServerCore(): Promise<AthCore.Core> {
  if (cachedCorePromise === null) {
    cachedCorePromise = AthCore.loadCore();
  }
  return cachedCorePromise;
}

function extractIssues(rawIssues: unknown): string[] {
  if (!globalThis.Array.isArray(rawIssues)) {
    return [];
  }
  const issues: string[] = [];
  for (const item of rawIssues) {
    if (!isRecord(item)) {
      continue;
    }
    const { path: rawPath, message } = item;
    const pathText = globalThis.Array.isArray(rawPath) ? rawPath.map(String).join('.') : '';
    const msg = typeof message === 'string' ? message : 'Invalid field';
    issues.push(pathText.length > 0 ? `${pathText}: ${msg}` : msg);
  }
  return issues;
}

/** Validates an `athlete.ath.json` payload against the official Rust/WASM `athleticstandard/core` model. */
export function validateAthPackageWithWasm(
  athleteJsonText: string,
): Effect.Effect<AthCoreValidation> {
  return Effect.promise(async () => {
    const core = await getServerCore();
    const answer = core.call({
      op: 'model.validate',
      schema: 'AthleticStandardPackage',
      json_text: athleteJsonText,
    });
    if (!answer.ok || !isRecord(answer.result)) {
      const errMsg = answer.ok ? 'WASM check failed' : String(answer.error);
      return { valid: false, checkedByWasm: true, issues: [errMsg] };
    }
    const valid = answer.result['valid'] === true;
    return {
      valid,
      checkedByWasm: true,
      issues: valid ? [] : extractIssues(answer.result['issues']),
    };
  });
}
