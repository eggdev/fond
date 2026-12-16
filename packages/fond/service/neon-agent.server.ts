import { existsSync, readdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import * as NeonAcp from '@repo/fond/service/neon-acp.server';
import { Effect, Exit, Option, Schema } from 'effect';

const DEFAULT_MODEL = 'gemini-4-neon-medium';
const DEFAULT_TIMEOUT_MS = 45_000;
const SPARK_TIMEOUT_MS = 12_000;

export class NeonAgentError extends Schema.TaggedError<NeonAgentError>()('NeonAgentError', {
  reason: Schema.String,
}) {}

export type NeonRuntime = 'neon@local' | 'neon@spark';

export type NeonPromptInput = {
  readonly prompt: string;
  readonly imageBase64?: string | undefined;
  readonly mimeType?: string | undefined;
  readonly model?: string | undefined;
  readonly timeoutMs?: number | undefined;
};

export type NeonPromptResult = {
  readonly text: string;
  readonly model: string;
  readonly runtime: NeonRuntime;
};

export type NeonRunner = (
  input: NeonPromptInput,
) => Effect.Effect<NeonPromptResult, NeonAgentError>;

export type AntigravityDirs = {
  readonly geminiDir: string;
  readonly appDataDir: string;
  readonly hasToken: boolean;
};

const SparkResponseSchema = Schema.Struct({
  text: Schema.String,
  model: Schema.optionalKey(Schema.String),
});

let runnerOverride: NeonRunner | null = null;

/** Overrides the Neon agent runner in tests so specs stay deterministic without spawning `agy`. */
export function setNeonRunnerForTests(fn: NeonRunner | null): void {
  runnerOverride = fn;
}

/** Resolves the Antigravity `--gemini-dir` and `--app-data-dir` holding an OAuth token. */
export function resolveAntigravityDirs(homeDir = os.homedir()): AntigravityDirs {
  const t3Base = path.join(homeDir, '.t3', 'userdata', 'providers', 'antigravity');
  if (existsSync(t3Base)) {
    try {
      const entries = readdirSync(t3Base, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .toSorted();
      for (const entry of entries) {
        const geminiDir = path.join(t3Base, entry);
        const tokenPath = path.join(geminiDir, 'antigravity-acp', 'antigravity-oauth-token');
        if (existsSync(tokenPath)) {
          return { geminiDir, appDataDir: 'antigravity-acp', hasToken: true };
        }
      }
    } catch {
      // Fall through to ~/.gemini check when the T3 directory cannot be listed.
    }
  }

  const defaultGeminiDir = path.join(homeDir, '.gemini');
  const cliTokenPath = path.join(defaultGeminiDir, 'antigravity-cli', 'antigravity-oauth-token');
  if (existsSync(cliTokenPath)) {
    return { geminiDir: defaultGeminiDir, appDataDir: 'antigravity-cli', hasToken: true };
  }

  return { geminiDir: defaultGeminiDir, appDataDir: 'antigravity-cli', hasToken: false };
}

function resolveModel(explicit?: string): string {
  const fromInput = explicit?.trim();
  if (fromInput && fromInput.length > 0) {
    return fromInput;
  }
  const fromEnv = process.env['FOND_AGENT_MODEL']?.trim();
  return fromEnv && fromEnv.length > 0 ? fromEnv : DEFAULT_MODEL;
}

function localRuntimeLabel(): NeonRuntime {
  const host = os.hostname().toLowerCase();
  return host.includes('spark') || host.includes('dgx') ? 'neon@spark' : 'neon@local';
}

function callSparkRemote(
  sparkUrl: string,
  input: NeonPromptInput,
  model: string,
  timeoutMs: number,
): Effect.Effect<NeonPromptResult, NeonAgentError> {
  return Effect.gen(function* () {
    const token = process.env['FOND_SPARK_AGENT_TOKEN']?.trim();
    const headers: globalThis.Record<string, string> = { 'content-type': 'application/json' };
    if (token && token.length > 0) {
      headers['authorization'] = `Bearer ${token}`;
    }
    const payload = {
      prompt: input.prompt,
      ...(input.imageBase64 ? { imageBase64: NeonAcp.stripBase64Prefix(input.imageBase64) } : {}),
      ...(input.mimeType ? { mimeType: input.mimeType } : {}),
      model,
    };
    const response = yield* Effect.tryPromise({
      try: () =>
        fetch(sparkUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(Math.min(timeoutMs, SPARK_TIMEOUT_MS)),
        }),
      catch: (cause) =>
        new NeonAgentError({
          reason: `Spark agent unreachable: ${cause instanceof Error ? cause.message : String(cause)}`,
        }),
    });
    if (!response.ok) {
      return yield* new NeonAgentError({
        reason: `Spark agent returned HTTP ${response.status}.`,
      });
    }
    const rawJson = yield* Effect.tryPromise({
      try: (): Promise<unknown> => response.json(),
      catch: (cause) =>
        new NeonAgentError({
          reason: `Spark agent invalid JSON: ${cause instanceof Error ? cause.message : String(cause)}`,
        }),
    });
    const decoded = Schema.decodeUnknownOption(SparkResponseSchema)(rawJson);
    if (Option.isNone(decoded)) {
      return yield* new NeonAgentError({
        reason: 'Spark agent response did not include text.',
      });
    }
    return {
      text: decoded.value.text,
      model: decoded.value.model ?? model,
      runtime: 'neon@spark',
    };
  });
}

function runLocal(
  input: NeonPromptInput,
  model: string,
  timeoutMs: number,
  dirs = resolveAntigravityDirs(),
): Effect.Effect<NeonPromptResult, NeonAgentError> {
  if (!dirs.hasToken) {
    return Effect.fail(
      new NeonAgentError({ reason: 'Local Antigravity OAuth token is not configured.' }),
    );
  }
  return NeonAcp.runAgyAcpProcess({
    prompt: input.prompt,
    imageBase64: input.imageBase64,
    mimeType: input.mimeType,
    model,
    timeoutMs,
    geminiDir: dirs.geminiDir,
    appDataDir: dirs.appDataDir,
  }).pipe(
    Effect.mapError((reason) => new NeonAgentError({ reason })),
    Effect.map((text) => ({
      text,
      model,
      runtime: localRuntimeLabel(),
    })),
  );
}

/** Runs a prompt (optionally with an image) on Gemini 4 Neon via Spark remote or local `agy acp`. */
export function runNeonPrompt(
  input: NeonPromptInput,
): Effect.Effect<NeonPromptResult, NeonAgentError> {
  if (runnerOverride !== null) {
    return runnerOverride(input);
  }
  const model = resolveModel(input.model);
  const timeoutMs = input.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const sparkUrl = process.env['FOND_SPARK_AGENT_URL']?.trim();

  if (sparkUrl && sparkUrl.length > 0) {
    return Effect.gen(function* () {
      const sparkExit = yield* Effect.exit(callSparkRemote(sparkUrl, input, model, timeoutMs));
      if (Exit.isSuccess(sparkExit)) {
        return sparkExit.value;
      }
      const dirs = resolveAntigravityDirs();
      if (!dirs.hasToken) {
        return yield* Effect.failCause(sparkExit.cause);
      }
      return yield* runLocal(input, model, timeoutMs, dirs);
    });
  }
  return runLocal(input, model, timeoutMs);
}
