import { Buffer } from "node:buffer";
import { spawn, type ChildProcessByStdio } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Readable } from "node:stream";
import { setTimeout as delay } from "node:timers/promises";

import { describe, expect, it } from "vitest";

const gatewayRoot = new URL("../", import.meta.url);
const gatewayBaseUrl = "http://127.0.0.1:8787";
const keyId = Buffer.alloc(32, 0x41).toString("base64");

type RunningGateway = {
  readonly child: ChildProcessByStdio<null, Readable, Readable>;
  readonly closed: Promise<void>;
  readonly output: { stderr: string; stdout: string };
};

function startGateway(databasePath: string): RunningGateway {
  const child = spawn(process.execPath, ["dist/server.js"], {
    cwd: gatewayRoot,
    env: {
      ...process.env,
      FOND_APPLE_TEAM_ID: "KZ48KPF67V",
      FOND_APP_ATTEST_ENVIRONMENT: "development",
      FOND_SECURITY_DATABASE_PATH: databasePath,
      FOND_VLLM_BASE_URL: "http://127.0.0.1:8000",
      FOND_MODEL_TIMEOUT_MILLISECONDS: "1000",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const output = { stderr: "", stdout: "" };
  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");
  child.stdout.on("data", (data: string) => {
    output.stdout += data;
  });
  child.stderr.on("data", (data: string) => {
    output.stderr += data;
  });
  const closed = once(child, "close").then(() => undefined);
  return { child, closed, output };
}

async function waitForGateway(gateway: RunningGateway): Promise<void> {
  const deadline = Date.now() + 5_000;
  while (Date.now() < deadline) {
    if (gateway.child.exitCode !== null) {
      throw new Error(
        `gateway exited before startup (${gateway.child.exitCode})\n${gateway.output.stderr}`,
      );
    }
    try {
      const response = await fetch(`${gatewayBaseUrl}/health`);
      if (response.status === 200) {
        return;
      }
    } catch {
      // The real socket is not accepting connections yet.
    }
    // A separate OS process exposes startup only through its TCP socket; fake timers cannot drive it.
    await delay(50);
  }
  throw new Error(`gateway did not start\n${gateway.output.stderr}`);
}

async function stopGateway(gateway: RunningGateway): Promise<void> {
  if (gateway.child.exitCode === null) {
    gateway.child.kill("SIGTERM");
  }
  try {
    // A separately spawned OS process must receive a real deadline if graceful shutdown breaks.
    await Promise.race([
      gateway.closed,
      delay(5_000).then(() => {
        throw new Error("gateway did not stop after SIGTERM");
      }),
    ]);
  } catch {
    throw new Error("gateway did not stop after SIGTERM");
  }
}

async function postJSON(path: string, body: unknown): Promise<Response> {
  return fetch(`${gatewayBaseUrl}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function issueChallenge(): Promise<string> {
  const response = await postJSON("/v1/attest/challenge", { keyId });
  expect(response.status).toBe(200);
  const body = (await response.json()) as Record<string, unknown>;
  expect(body).toMatchObject({ schemaVersion: 1 });
  expect(body.challenge).toEqual(expect.any(String));
  return body.challenge as string;
}

describe("FondGateway production process", () => {
  it("uses the real HTTP, SQLite, security, and App Attest adapters without service doubles", async () => {
    const directory = mkdtempSync(join(tmpdir(), "fond-gateway-process-"));
    const databasePath = join(directory, "security.sqlite");
    let gateway: RunningGateway | undefined;
    const processOutputs: RunningGateway["output"][] = [];
    const secrets: string[] = [keyId];

    try {
      gateway = startGateway(databasePath);
      processOutputs.push(gateway.output);
      await waitForGateway(gateway);

      const health = await fetch(`${gatewayBaseUrl}/health`);
      expect(health.status).toBe(200);
      await expect(health.json()).resolves.toEqual({ status: "ok" });

      const readiness = await fetch(`${gatewayBaseUrl}/ready`);
      expect(readiness.status).toBe(503);
      await expect(readiness.json()).resolves.toEqual({ status: "unready" });

      const persistedChallenge = await issueChallenge();
      const rejectedChallenge = await issueChallenge();
      const invalidAttestation = Buffer.alloc(128, 0x42).toString("base64");
      secrets.push(persistedChallenge, rejectedChallenge, invalidAttestation);

      const attestationResponse = await postJSON("/v1/attest", {
        keyId,
        challenge: rejectedChallenge,
        attestation: invalidAttestation,
      });
      expect(attestationResponse.status).toBe(401);
      await expect(attestationResponse.json()).resolves.toMatchObject({
        error: { code: "attestation_invalid" },
      });

      await stopGateway(gateway);
      expect(gateway.child.exitCode).toBe(0);
      gateway = undefined;

      const persistedBytes = readFileSync(databasePath);
      expect(persistedBytes.includes(Buffer.from(persistedChallenge, "utf8"))).toBe(false);
      expect(persistedBytes.includes(Buffer.from(rejectedChallenge, "utf8"))).toBe(false);

      const database = new DatabaseSync(databasePath, { readOnly: true });
      try {
        const challengeState = database
          .prepare(
            "SELECT count(*) AS total, sum(CASE WHEN consumed_at IS NULL THEN 1 ELSE 0 END) AS available FROM challenges",
          )
          .get();
        expect(challengeState).toMatchObject({ total: 2, available: 1 });
      } finally {
        database.close();
      }

      gateway = startGateway(databasePath);
      processOutputs.push(gateway.output);
      await waitForGateway(gateway);
      const postRestartChallenge = await issueChallenge();
      secrets.push(postRestartChallenge);
      await stopGateway(gateway);
      expect(gateway.child.exitCode).toBe(0);
      gateway = undefined;

      const logs = processOutputs
        .map((output) => `${output.stdout}\n${output.stderr}`)
        .join("\n");
      for (const secret of secrets) {
        expect(logs).not.toContain(secret);
      }
    } finally {
      if (gateway !== undefined) {
        if (gateway.child.exitCode === null) {
          gateway.child.kill("SIGKILL");
        }
        await gateway.closed;
      }
      rmSync(directory, { force: true, recursive: true });
    }
  });
});
