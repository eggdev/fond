import { randomUUID, timingSafeEqual } from 'node:crypto';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { mkdir, readFile, rename, unlink, utimes, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const defaultCacheHost = '0.0.0.0';
const defaultCachePort = 4190;
const defaultMaxCacheBytes = 15 * 1024 ** 3;
const defaultMaxEntryBytes = 512 * 1024 ** 2;

const hashPattern = /^[A-Za-z0-9_-]{8,128}$/u;

export type CacheServerOptions = {
  host?: string;
  port?: number;
  dir: string;
  token: string;
  maxBytes?: number;
  maxEntryBytes?: number;
  now?: () => number;
};

type Entry = { size: number; mtimeMs: number };

async function ignoreMissing(work: Promise<unknown>) {
  try {
    await work;
    return true;
  } catch {
    return false;
  }
}

function authorized(header: string | null, expected: string) {
  if (!header?.startsWith('Bearer ')) {
    return false;
  }
  const actual = Buffer.from(header.slice('Bearer '.length));
  const target = Buffer.from(expected);
  return actual.length === target.length && timingSafeEqual(actual, target);
}

function scanEntries(dir: string) {
  const entries = new Map<string, Entry>();
  let totalBytes = 0;
  for (const name of readdirSync(dir)) {
    if (!hashPattern.test(name)) {
      continue;
    }
    const stat = statSync(path.join(dir, name), { throwIfNoEntry: false });
    if (stat?.isFile()) {
      entries.set(name, { size: stat.size, mtimeMs: stat.mtimeMs });
      totalBytes += stat.size;
    }
  }
  return { entries, totalBytes };
}

/**
 * Starts an Nx 20.8+ HTTP remote cache daemon implementing GET/HEAD/PUT
 * `/v1/cache/:hash` with Bearer authentication, append-only `409`, and LRU eviction.
 */
export async function startCacheServer(options: CacheServerOptions) {
  const dir = path.resolve(options.dir);
  await mkdir(dir, { recursive: true });
  const maxBytes = options.maxBytes ?? defaultMaxCacheBytes;
  const maxEntryBytes = options.maxEntryBytes ?? defaultMaxEntryBytes;
  const nowFn = options.now ?? Date.now;
  const { entries, totalBytes: initialBytes } = scanEntries(dir);
  let totalBytes = initialBytes;
  let hits = 0;
  let misses = 0;
  let puts = 0;
  let evicting = Promise.resolve();

  const evictIfNeeded = () => {
    const run = async () => {
      await evicting;
      if (totalBytes <= maxBytes) {
        return;
      }
      const oldest = [...entries.entries()].toSorted((a, b) => a[1].mtimeMs - b[1].mtimeMs);
      for (const [hash, meta] of oldest) {
        if (totalBytes <= maxBytes) {
          break;
        }
        await ignoreMissing(unlink(path.join(dir, hash)));
        entries.delete(hash);
        totalBytes = Math.max(0, totalBytes - meta.size);
      }
    };
    evicting = run();
    return evicting;
  };

  const handleRead = async (hash: string, headOnly: boolean) => {
    const file = path.join(dir, hash);
    const stat = statSync(file, { throwIfNoEntry: false });
    if (!stat?.isFile()) {
      entries.delete(hash);
      misses += headOnly ? 0 : 1;
      return new Response('Not found', { status: 404 });
    }
    const stamp = new Date(nowFn());
    await ignoreMissing(utimes(file, stamp, stamp));
    entries.set(hash, { size: stat.size, mtimeMs: stamp.getTime() });
    if (headOnly) {
      return new Response(null, { status: 200, headers: { 'Content-Length': String(stat.size) } });
    }
    hits += 1;
    return new Response(Bun.file(file), {
      status: 200,
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Length': String(stat.size),
      },
    });
  };

  const handlePut = async (request: Request, hash: string) => {
    const file = path.join(dir, hash);
    if (existsSync(file)) {
      return new Response('Conflict', { status: 409 });
    }
    const header = request.headers.get('content-length');
    const declared = header === null ? Number.NaN : Number(header);
    if (!Number.isInteger(declared) || declared <= 0) {
      return new Response('Valid Content-Length required', { status: 400 });
    }
    if (declared > maxEntryBytes) {
      return new Response('Artifact exceeds maxEntryBytes', { status: 413 });
    }
    const body = Buffer.from(await request.arrayBuffer());
    if (body.byteLength !== declared) {
      return new Response('Content-Length mismatch', { status: 400 });
    }
    const temp = path.join(dir, `.${hash}.${randomUUID()}.tmp`);
    try {
      await writeFile(temp, body);
      if (existsSync(file)) {
        return new Response('Conflict', { status: 409 });
      }
      await rename(temp, file);
    } finally {
      await ignoreMissing(unlink(temp));
    }
    const mtimeMs = nowFn();
    entries.set(hash, { size: body.byteLength, mtimeMs });
    totalBytes += body.byteLength;
    puts += 1;
    await evictIfNeeded();
    return new Response(null, { status: 201 });
  };

  const stats = () => ({
    ok: true,
    dir,
    entries: entries.size,
    bytes: totalBytes,
    maxBytes,
    hits,
    misses,
    puts,
  });

  const server = Bun.serve({
    hostname: options.host ?? defaultCacheHost,
    port: options.port ?? defaultCachePort,
    maxRequestBodySize: maxEntryBytes + 1024,
    fetch(request) {
      const url = new URL(request.url);
      if (request.method === 'GET' && url.pathname === '/health') {
        return Response.json(stats());
      }
      if (!url.pathname.startsWith('/v1/cache/')) {
        return new Response('Not found', { status: 404 });
      }
      if (!authorized(request.headers.get('authorization'), options.token)) {
        return new Response('Unauthorized', { status: 401 });
      }
      const hash = url.pathname.slice('/v1/cache/'.length);
      if (!hashPattern.test(hash)) {
        return new Response('Invalid cache hash', { status: 400 });
      }
      if (request.method === 'GET' || request.method === 'HEAD') {
        return handleRead(hash, request.method === 'HEAD');
      }
      if (request.method === 'PUT') {
        return handlePut(request, hash);
      }
      return new Response('Method not allowed', { status: 405 });
    },
  });

  return {
    server,
    url: `http://${options.host === '0.0.0.0' || !options.host ? '127.0.0.1' : options.host}:${server.port}`,
    stats,
    stop: () => server.stop(true),
  };
}

function flagValue(args: ReadonlyArray<string>, name: string) {
  const at = args.indexOf(name);
  return at === -1 ? undefined : args[at + 1];
}

/** CLI entrypoint for `local-ci cache`. Waits until SIGINT or SIGTERM. */
export async function runCacheCli(args: ReadonlyArray<string>) {
  const tokenFile =
    flagValue(args, '--token-file') ?? path.join(os.homedir(), '.config/nx-cache/token');
  const rawToken = process.env['NX_CACHE_TOKEN'] ?? (await readFile(tokenFile, 'utf-8'));
  const resolvedToken = rawToken.trim();
  if (!resolvedToken) {
    throw new Error('nx-cache token is empty.');
  }
  const maxGb = Number(flagValue(args, '--max-gb') ?? '15');
  const daemon = await startCacheServer({
    host: flagValue(args, '--host') ?? defaultCacheHost,
    port: Number(flagValue(args, '--port') ?? String(defaultCachePort)),
    dir: flagValue(args, '--dir') ?? path.join(os.homedir(), '.cache/nx-remote-cache'),
    token: resolvedToken,
    maxBytes: maxGb * 1024 ** 3,
  });
  console.log(`nx-cache listening on ${daemon.url} (dir=${daemon.stats().dir}, maxGb=${maxGb})`);
  await new Promise<void>((resolve) => {
    process.once('SIGINT', resolve);
    process.once('SIGTERM', resolve);
  });
  await daemon.stop();
}
