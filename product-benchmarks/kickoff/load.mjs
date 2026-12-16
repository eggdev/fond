import { Agent, get } from 'node:http';

function bounded(value, max) {
  return Number.isInteger(value) && value >= 1 && value <= max;
}

function targets(origin, { levels, requestsPerUser, timeoutMs, paths, maxP95Ms }) {
  if (
    typeof origin !== 'string' ||
    !/^http:\/\/(?:127\.0\.0\.1|\[::1\]):[1-9]\d{0,4}\/?$/u.test(origin)
  ) {
    throw new Error('Expected an HTTP loopback origin with an explicit port');
  }
  if (
    !Array.isArray(levels) ||
    !bounded(levels.length, 10) ||
    !levels.every((n) => bounded(n, 100)) ||
    !bounded(requestsPerUser, 100) ||
    !bounded(timeoutMs, 10_000) ||
    !bounded(maxP95Ms, 10_000) ||
    !Array.isArray(paths) ||
    !bounded(paths.length, Math.min(16, requestsPerUser))
  ) {
    throw new Error('Invalid load limits. Include at least one request per path and user.');
  }
  const base = new URL(origin);
  return paths.map((path) => {
    if (typeof path !== 'string' || path.length > 2048 || !/^\/(?!\/)[^\\#\s]*$/u.test(path)) {
      throw new Error('Expected a root-relative path');
    }
    const url = new URL(path, base);
    if (url.origin !== base.origin) {
      throw new Error('Expected a same-origin URL');
    }
    return url;
  });
}

// Direct HTTP keeps the probe off proxies and never follows a redirect.
async function probe(agent, url, userId, timeoutMs, validate) {
  try {
    const response = await new Promise((resolve, reject) => {
      get(
        url,
        { agent, headers: { 'x-user-id': userId }, signal: AbortSignal.timeout(timeoutMs) },
        resolve,
      ).on('error', reject);
    });
    const chunks = [];
    let bytes = 0;
    for await (const chunk of response) {
      bytes += chunk.length;
      if (bytes > 2 * 1024 * 1024) {
        return 'errors';
      }
      chunks.push(chunk);
    }
    if (response.statusCode !== 200) {
      return 'errors';
    }
    const body = JSON.parse(Buffer.concat(chunks).toString());
    if (body?.userId !== userId) {
      return 'isolationFailures';
    }
    return validate && !validate(url.pathname, body) ? 'errors' : null;
  } catch {
    return 'errors';
  }
}

/** Closed-loop clients issue one read at a time. Latencies include body parsing and failures. */
export async function measureLoad(origin, spec, validate) {
  const urls = targets(origin, spec);
  const agent = new Agent({ keepAlive: true });
  async function run(users, count) {
    const samples = [];
    const totals = { requests: users * count, errors: 0, isolationFailures: 0 };
    const start = performance.now();
    await Promise.all(
      Array.from({ length: users }, async (_, index) => {
        for (let i = 0; i < count; i++) {
          const before = performance.now();
          const failure = await probe(
            agent,
            urls[i % urls.length],
            `user-${index + 1}`,
            spec.timeoutMs,
            validate,
          );
          samples.push(performance.now() - before);
          if (failure) {
            totals[failure]++;
          }
        }
      }),
    );
    const elapsed = performance.now() - start;
    samples.sort((a, b) => a - b);
    const p = (fraction) => samples[Math.ceil(samples.length * fraction) - 1];
    return {
      users,
      ...totals,
      p50Ms: p(0.5),
      p95Ms: p(0.95),
      p99Ms: p(0.99),
      requestsPerSecond: (samples.length * 1000) / elapsed,
      passed: !totals.errors && !totals.isolationFailures && p(0.95) <= spec.maxP95Ms,
    };
  }
  try {
    const { requests, errors, isolationFailures } = await run(1, urls.length);
    const levels = [];
    for (const users of spec.levels) {
      levels.push(await run(users, spec.requestsPerUser));
    }
    return {
      passed: !errors && !isolationFailures && levels.every((level) => level.passed),
      warmup: { requests, errors, isolationFailures },
      levels,
    };
  } finally {
    agent.destroy();
  }
}
