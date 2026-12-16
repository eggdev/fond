import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';

const { measureLoad } = await import(new URL('load.mjs', import.meta.url));

const spec = {
  levels: [1, 3],
  requestsPerUser: 4,
  timeoutMs: 2000,
  paths: ['/items', '/profile'],
  maxP95Ms: 1500,
};

async function listen(t, handle) {
  const server = createServer(handle);
  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  return `http://127.0.0.1:${server.address().port}`;
}

test('runs concurrent users and accounts for warmup separately', async (t) => {
  let peak = 0;
  let pending = 0;
  const seen = [];
  const origin = await listen(t, (req, res) => {
    const userId = req.headers['x-user-id'];
    seen.push([userId, req.url]);
    peak = Math.max(peak, ++pending);
    setTimeout(() => {
      pending--;
      res.end(JSON.stringify({ userId }));
    }, 8);
  });
  const report = await measureLoad(origin, spec);
  assert.equal(report.passed, true);
  assert.equal(peak, 3);
  assert.equal(seen.length, 18);
  assert.deepEqual(
    seen.filter(([id]) => id === 'user-3').map(([, path]) => path),
    [...spec.paths, ...spec.paths],
  );
  assert.deepEqual(report.warmup, { requests: 2, errors: 0, isolationFailures: 0 });
  for (const level of report.levels) {
    assert.equal(level.requests, level.users * spec.requestsPerUser);
    assert.ok(level.p50Ms > 0 && level.p50Ms <= level.p95Ms && level.p95Ms <= level.p99Ms);
    assert.ok(level.requestsPerSecond > 0);
  }
});

test('fails on missing identity, leaks, invalid JSON and redirects without following them', async (t) => {
  let redirects = 0;
  const origin = await listen(t, (req, res) => {
    if (req.url === '/leak') {
      return res.end('{"userId":"user-1"}');
    }
    if (req.url === '/missing') {
      return res.end('{}');
    }
    if (req.url === '/bad') {
      return res.end('invalid');
    }
    if (req.url === '/redirect') {
      return res.writeHead(302, { location: '/outside' }).end();
    }
    redirects++;
    res.end();
  });
  const report = await measureLoad(origin, {
    ...spec,
    levels: [2],
    paths: ['/leak', '/missing', '/bad', '/redirect'],
  });
  assert.equal(redirects, 0);
  assert.equal(report.passed, false);
  assert.equal(report.levels[0].isolationFailures, 3);
  assert.equal(report.levels[0].errors, 4);
});

test('counts timeouts during response bodies and rejects slow successes', async (t) => {
  const origin = await listen(t, (req, res) => {
    res.write('{"userId":');
    if (req.url === '/slow') {
      setTimeout(() => res.end('"user-1"}'), 15);
    }
  });
  const single = { ...spec, levels: [1], requestsPerUser: 1, maxP95Ms: 1 };
  const slow = await measureLoad(origin, { ...single, paths: ['/slow'] });
  assert.equal(slow.levels[0].errors, 0);
  assert.equal(slow.levels[0].passed, false);
  const stalled = await measureLoad(origin, { ...single, paths: ['/stalled'], timeoutMs: 50 });
  assert.equal(stalled.levels[0].errors, 1);
});

test('rejects unsafe origins, paths and workloads before connecting', async () => {
  for (const origin of [
    'http://example.com:80',
    'http://127.0.0.1:80@evil:80',
    'http://127.0.0.1:80/path',
  ]) {
    await assert.rejects(measureLoad(origin, spec), /loopback/u);
  }
  for (const paths of [['//example.com'], ['/\\example.com'], ['https://example.com']]) {
    await assert.rejects(measureLoad('http://127.0.0.1:80', { ...spec, paths }), /path/u);
  }
  for (const bad of [
    { levels: [101] },
    { levels: [] },
    { timeoutMs: -2 },
    { requestsPerUser: 1 },
    { paths: [] },
  ]) {
    await assert.rejects(measureLoad('http://127.0.0.1:80', { ...spec, ...bad }), /limits/u);
  }
});

test('an identity echo alone does not prove useful work', async (t) => {
  const { validResponse } = await import(new URL('workspace/journey.mjs', import.meta.url));
  const origin = await listen(t, (req, res) =>
    res.end(JSON.stringify({ userId: req.headers['x-user-id'] })),
  );
  const result = await measureLoad(origin, spec, validResponse);
  assert.equal(result.passed, false);
  assert.equal(result.levels[1].errors, 12);
});
