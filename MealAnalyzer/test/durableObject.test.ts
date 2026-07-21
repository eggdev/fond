import { Buffer } from "node:buffer";
import { env, runInDurableObject } from "cloudflare:test";
import { describe, expect, it } from "vitest";

import type { InstallationSecurity } from "../src/InstallationSecurity.js";
import { sha256Hex } from "../src/appAttest.js";

const keyId = Buffer.alloc(32, 0x5a).toString("base64");

interface NameRow extends Record<string, SqlStorageValue> {
  name: string;
}

interface ChallengeRow extends Record<string, SqlStorageValue> {
  challengeHash: string;
  expiresAt: number;
  consumedAt: number | null;
}

describe("InstallationSecurity Durable Object", () => {
  it("creates only the allowlisted security schema and stores challenge hashes", async () => {
    const stub = env.INSTALLATIONS.getByName(keyId);
    const issued = await stub.issueChallenge(keyId);
    expect(issued.ok).toBe(true);
    if (!issued.ok) return;

    await runInDurableObject(
      stub,
      async (_instance: InstallationSecurity, state: DurableObjectState) => {
        const tableNames = state.storage.sql
          .exec<NameRow>(
            "SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE '_cf_%' ORDER BY name",
          )
          .toArray()
          .map((row) => row.name);
        expect(tableNames).toEqual(["challenges", "installation", "recentRequests"]);

        const expectedColumns: Record<string, readonly string[]> = {
          challenges: ["challengeHash", "expiresAt", "consumedAt"],
          installation: [
            "keyId",
            "publicKey",
            "receipt",
            "signCount",
            "createdAt",
            "lastUsedAt",
          ],
          recentRequests: ["requestId", "expiresAt"],
        };
        for (const [table, columns] of Object.entries(expectedColumns)) {
          const actual = state.storage.sql
            .exec<NameRow>(`PRAGMA table_info(${table})`)
            .toArray()
            .map((row) => row.name);
          expect(actual).toEqual(columns);
        }

        const challenges = state.storage.sql
          .exec<ChallengeRow>(
            "SELECT challengeHash, expiresAt, consumedAt FROM challenges",
          )
          .toArray();
        expect(challenges).toEqual([
          {
            challengeHash: sha256Hex(Buffer.from(issued.value.challenge, "utf8")),
            expiresAt: issued.value.expiresAt,
            consumedAt: null,
          },
        ]);
        expect(JSON.stringify(challenges)).not.toContain(issued.value.challenge);
      },
    );
  });
});
