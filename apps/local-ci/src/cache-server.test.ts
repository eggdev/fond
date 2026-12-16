import { expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import * as CacheServer from '@/cache-server';

const code = async (p: Promise<Response>) => {
  const r = await p;
  return r.status;
};

test('cache server enforces auth, hash format, immutable PUT/409, GET/HEAD, /health, and LRU eviction', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'nx-cache-srv-'));
  let clock = 10_000;
  const srv = await CacheServer.startCacheServer({
    host: '127.0.0.1',
    port: 0,
    dir,
    token: 'secret-token-123',
    maxBytes: 12,
    now: () => {
      clock += 1000;
      return clock;
    },
  });
  const auth = { authorization: 'Bearer secret-token-123' };
  const req = (hash: string, method = 'GET', headers: globalThis.Record<string, string> = auth) =>
    fetch(`${srv.url}/v1/cache/${hash}`, { method, headers });
  const put = (hash: string, body: Buffer) =>
    fetch(`${srv.url}/v1/cache/${hash}`, {
      method: 'PUT',
      headers: { ...auth, 'content-length': String(body.byteLength) },
      body,
    });

  try {
    expect(await code(req('abcdefgh', 'GET', {}))).toBe(401);
    expect(await code(req('bad..hash'))).toBe(400);
    expect(await code(req('missinghash'))).toBe(404);

    const payloadA = Buffer.from('123456');
    expect(await code(put('hashAAAA11', payloadA))).toBe(201);
    expect(await code(put('hashAAAA11', payloadA))).toBe(409);

    const headA = await req('hashAAAA11', 'HEAD');
    expect(headA.status).toBe(200);
    expect(headA.headers.get('content-length')).toBe('6');

    const getA = await req('hashAAAA11');
    expect(getA.status).toBe(200);
    expect(Buffer.from(await getA.arrayBuffer())).toEqual(payloadA);

    // LRU: A(6B) + B(6B) = 12B, read A to bump mtime, PUT C(6B) -> B evicted, A+C kept.
    expect(await code(put('hashBBBB22', Buffer.from('bbbbbb')))).toBe(201);
    expect(await code(req('hashAAAA11'))).toBe(200);
    expect(await code(put('hashCCCC33', Buffer.from('cccccc')))).toBe(201);

    expect(await code(req('hashBBBB22'))).toBe(404);
    expect(await code(req('hashAAAA11'))).toBe(200);
    expect(await code(req('hashCCCC33'))).toBe(200);

    const healthRes = await fetch(`${srv.url}/health`);
    const health = (await healthRes.json()) as globalThis.Record<string, unknown>;
    expect(health).toMatchObject({ ok: true, entries: 2, bytes: 12, hits: 4, misses: 2, puts: 3 });
  } finally {
    await srv.stop();
    rmSync(dir, { recursive: true, force: true });
  }
});
