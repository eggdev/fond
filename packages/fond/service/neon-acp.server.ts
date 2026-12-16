import { spawn } from 'node:child_process';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { Duration, Effect, Option, Semaphore } from 'effect';

const ALLOWED_SUBPROCESS_ENV_KEYS = ['PATH', 'HOME', 'USER', 'LANG', 'LC_ALL', 'TMPDIR'] as const;

const SIGKILL_ESCALATION_MS = 2000;
const agyConcurrencySemaphore = Semaphore.makeUnsafe(3);

function buildSubprocessEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { AGY_ACP_FORCE_FILE_STORAGE: '1' };
  for (const key of ALLOWED_SUBPROCESS_ENV_KEYS) {
    const value = process.env[key];
    if (value !== undefined) {
      env[key] = value;
    }
  }
  return env;
}

function resolveAgyBinary(): string {
  const configured = process.env['AGY_BIN']?.trim();
  if (configured && configured.length > 0) {
    return configured;
  }
  const localBin = path.join(os.homedir(), '.local', 'bin', 'agy');
  if (existsSync(localBin)) {
    return localBin;
  }
  return 'agy';
}

export type AcpRunInput = {
  readonly prompt: string;
  readonly imageBase64?: string | undefined;
  readonly mimeType?: string | undefined;
  readonly model: string;
  readonly timeoutMs: number;
  readonly geminiDir: string;
  readonly appDataDir: string;
};

export function stripBase64Prefix(raw: string): string {
  return raw.replace(/^data:[^;]+;base64,/iu, '').replaceAll(/\s+/gu, '');
}

function isObjectRecord(value: unknown): value is Readonly<globalThis.Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !globalThis.Array.isArray(value);
}

function readErrorMessage(err: unknown): string {
  if (isObjectRecord(err) && typeof err['message'] === 'string') {
    return err['message'];
  }
  return typeof err === 'string' ? err : 'ACP request error';
}

function writeJsonRpc(
  proc: ChildProcessWithoutNullStreams,
  id: number,
  method: string,
  params: Readonly<globalThis.Record<string, unknown>>,
): void {
  if (proc.stdin.destroyed || !proc.stdin.writable) {
    return;
  }
  proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
}

function buildPromptBlocks(
  input: AcpRunInput,
): ReadonlyArray<Readonly<globalThis.Record<string, unknown>>> {
  if (input.imageBase64 && input.imageBase64.trim().length > 0) {
    return [
      {
        type: 'image',
        data: stripBase64Prefix(input.imageBase64),
        mimeType: input.mimeType?.trim() || 'image/jpeg',
      },
      { type: 'text', text: input.prompt },
    ];
  }
  return [{ type: 'text', text: input.prompt }];
}

function runHandshake(
  proc: ChildProcessWithoutNullStreams,
  input: AcpRunInput,
): Effect.Effect<string, string> {
  return Effect.callback<string, string>((resume) => {
    let settled = false;
    let sessionId = '';
    let stdoutBuffer = '';
    let stderrText = '';
    const chunks: string[] = [];

    const finishSuccess = (text: string) => {
      if (settled) {
        return;
      }
      settled = true;
      resume(Effect.succeed(text));
    };

    const finishFailure = (reason: string) => {
      if (settled) {
        return;
      }
      settled = true;
      resume(Effect.fail(reason));
    };

    const handleMessage = (msg: Readonly<globalThis.Record<string, unknown>>) => {
      if (msg['method'] === 'session/update' && isObjectRecord(msg['params'])) {
        const { update } = msg['params'];
        if (
          isObjectRecord(update) &&
          update['sessionUpdate'] === 'agent_message_chunk' &&
          isObjectRecord(update['content']) &&
          update['content']['type'] === 'text' &&
          typeof update['content']['text'] === 'string'
        ) {
          chunks.push(update['content']['text']);
        }
        return;
      }

      const { id, result } = msg;
      if (id === 1) {
        if (msg['error'] !== undefined) {
          finishFailure(`ACP initialize failed: ${readErrorMessage(msg['error'])}`);
          return;
        }
        writeJsonRpc(proc, 2, 'session/new', { cwd: os.tmpdir(), mcpServers: [] });
        return;
      }
      if (id === 2) {
        if (msg['error'] !== undefined) {
          finishFailure(`ACP session/new failed: ${readErrorMessage(msg['error'])}`);
          return;
        }
        const createdId =
          isObjectRecord(result) && typeof result['sessionId'] === 'string'
            ? result['sessionId']
            : '';
        if (createdId.length === 0) {
          finishFailure('ACP session/new did not return a sessionId.');
          return;
        }
        sessionId = createdId;
        writeJsonRpc(proc, 3, 'session/set_model', { sessionId, modelId: input.model });
        return;
      }
      if (id === 3) {
        if (msg['error'] !== undefined) {
          finishFailure(`ACP session/set_model failed: ${readErrorMessage(msg['error'])}`);
          return;
        }
        writeJsonRpc(proc, 4, 'session/prompt', {
          sessionId,
          prompt: buildPromptBlocks(input),
        });
        return;
      }
      if (id === 4) {
        if (msg['error'] !== undefined) {
          finishFailure(`ACP session/prompt failed: ${readErrorMessage(msg['error'])}`);
          return;
        }
        finishSuccess(chunks.join('').trim());
      }
    };

    const onStdout = (data: Buffer) => {
      stdoutBuffer += data.toString('utf-8');
      const lines = stdoutBuffer.split('\n');
      stdoutBuffer = lines.pop() ?? '';
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (line.length === 0) {
          continue;
        }
        try {
          const parsed: unknown = JSON.parse(line);
          if (isObjectRecord(parsed)) {
            handleMessage(parsed);
          }
        } catch {
          // Ignore non-JSON diagnostic lines emitted on stdout.
        }
      }
    };

    const onStderr = (data: Buffer) => {
      if (stderrText.length < 1000) {
        stderrText += data.toString('utf-8');
      }
    };

    const onError = (err: Error) => {
      finishFailure(`Failed to launch agy ACP: ${err.message}`);
    };

    const onExit = (code: number | null) => {
      const detail = stderrText.trim();
      const suffix = detail.length > 0 ? `: ${detail.slice(0, 240)}` : '';
      finishFailure(`agy ACP exited before completing prompt (code ${String(code)})${suffix}`);
    };

    proc.stdout.on('data', onStdout);
    proc.stderr.on('data', onStderr);
    proc.stdin.on('error', onError);
    proc.on('error', onError);
    proc.on('exit', onExit);

    writeJsonRpc(proc, 1, 'initialize', { protocolVersion: 1, clientCapabilities: {} });

    return Effect.sync(() => {
      proc.stdout.off('data', onStdout);
      proc.stderr.off('data', onStderr);
      proc.stdin.off('error', onError);
      proc.off('error', onError);
      proc.off('exit', onExit);
    });
  });
}

/** Runs one prompt over a scoped `agy acp --stdio` child process and guarantees clean teardown. */
export function runAgyAcpProcess(input: AcpRunInput): Effect.Effect<string, string> {
  return agyConcurrencySemaphore.withPermit(
    Effect.acquireUseRelease(
      Effect.sync(() =>
        spawn(
          resolveAgyBinary(),
          [
            'acp',
            '--stdio',
            '--gemini-dir',
            input.geminiDir,
            '--app-data-dir',
            input.appDataDir,
            '--disable-telemetry',
          ],
          {
            cwd: os.tmpdir(),
            stdio: ['pipe', 'pipe', 'pipe'],
            env: buildSubprocessEnv(),
          },
        ),
      ),
      (proc) =>
        runHandshake(proc, input).pipe(
          Effect.timeoutOption(Duration.millis(input.timeoutMs)),
          Effect.flatMap((maybeText) =>
            Option.isSome(maybeText)
              ? Effect.succeed(maybeText.value)
              : Effect.fail(`Gemini 4 Neon timed out after ${input.timeoutMs}ms.`),
          ),
        ),
      (proc) =>
        Effect.sync(() => {
          if (proc.exitCode === null && proc.signalCode === null && !proc.killed) {
            proc.kill('SIGTERM');
            const killTimer = setTimeout(() => {
              if (proc.exitCode === null && proc.signalCode === null) {
                proc.kill('SIGKILL');
              }
            }, SIGKILL_ESCALATION_MS);
            killTimer.unref();
            proc.once('exit', () => {
              clearTimeout(killTimer);
            });
          }
        }),
    ),
  );
}
