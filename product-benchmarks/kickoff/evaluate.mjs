import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import {
  copyFileSync,
  mkdtempSync,
  rmSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

import { chromium } from '@playwright/test';

const { measureLoad } = await import(new URL('load.mjs', import.meta.url));

export const digest = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
export const json = (file) => JSON.parse(readFileSync(file, 'utf-8'));
export const record = (file, value) =>
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, { flag: 'wx' });
export function verify(run) {
  const manifest = json(path.join(run, 'manifest.json'));
  for (const file of ['brief.md', 'spec.json', 'extension.md', 'journey.mjs']) {
    if (digest(path.join(run, 'private', file)) !== manifest.files[file]) {
      throw new Error(`Suite changed: ${file}`);
    }
  }
  if (digest(path.join(run, 'brief.md')) !== manifest.files['brief.md']) {
    throw new Error('Brief changed');
  }
  return manifest;
}

async function serve(project, fn) {
  const socket = createServer();
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  socket.close();
  await once(socket, 'close');
  const origin = `http://127.0.0.1:${port}`;
  const child = spawn('bun', ['run', 'start:trial'], {
    cwd: project,
    stdio: 'inherit',
    detached: true,
    env: { ...process.env, PORT: String(port) },
  });
  const stop = () => {
    if (child.pid) {
      try {
        process.kill(-child.pid, 'SIGKILL');
      } catch (error) {
        if (error.code !== 'ESRCH') {
          throw error;
        }
      }
    }
  };
  process.once('exit', stop);
  try {
    for (let i = 0; i < 100 && child.exitCode === null; i++) {
      const ok = await fetch(origin, { redirect: 'error', signal: AbortSignal.timeout(500) })
        .then((r) => r.ok)
        .catch(() => false);
      if (ok) {
        return await fn(origin);
      }
      await pause(100);
    }
    throw new Error('Trial failed to start');
  } finally {
    stop();
    process.off('exit', stop);
  }
}

async function probe(origin, suite, spec, out, extension) {
  const browser = await chromium.launch();
  const result = { browser: browser.version(), samples: [], screens: {} };
  const pageFor = async (width, height, user) => {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 500,
      isMobile: width < 500,
      extraHTTPHeaders: { 'x-user-id': `user-${user}` },
      serviceWorkers: 'block',
    });
    page.setDefaultTimeout(5000);
    await page.route('**/*', (route) =>
      new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
    );
    return page;
  };
  try {
    for (let i = 0; i < spec.samples; i++) {
      const page = await pageFor(1440, 900, 3);
      try {
        result.samples.push(await suite.latency(page, origin));
      } catch (error) {
        result.latencyError = error.message;
        break;
      } finally {
        await page.close();
      }
    }
    const offline = await browser.newPage({
      viewport: { width: 390, height: 844 },
      offline: true,
      isMobile: true,
      hasTouch: true,
    });
    offline.setDefaultTimeout(5000);
    try {
      const file = pathToFileURL(path.join(out, 'review.html')).href;
      await suite.latency(offline, file);
      if (offline.frames().length !== 1) {
        throw new Error('Nested frame in review');
      }
      await offline.screenshot({ path: path.join(out, 'offline.png'), fullPage: true });
      result.screens.offline = [];
    } catch (error) {
      result.screens.offline = [error.message];
    } finally {
      await offline.close();
    }
    for (const [name, width, height, user] of [
      ['phone', 390, 844, 1],
      ['desktop', 1440, 900, 2],
    ]) {
      const page = await pageFor(width, height, user);
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const capture = async (state) => {
        await page.screenshot({ path: path.join(out, `${name}-${state}.png`), fullPage: true });
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) {
          errors.push(`Overflow at ${state}`);
        }
      };
      try {
        await suite.journey({ page, origin, capture, extension, user });
      } catch (error) {
        errors.push(error.message);
        await capture('failed');
      } finally {
        result.screens[name] = errors;
        await page.close();
      }
    }
    const median = (key) =>
      result.samples.map((s) => s[key]).toSorted((a, b) => a - b)[Math.floor(spec.samples / 2)];
    result.readyMs = median('readyMs');
    result.searchMs = median('searchMs');
    result.passed =
      result.samples.length === spec.samples &&
      result.readyMs <= spec.maxReadyMs &&
      result.searchMs <= spec.maxSearchMs &&
      Object.values(result.screens).every((errors) => !errors.length);
    return result;
  } finally {
    await browser.close();
  }
}

export async function evaluate(run, phase) {
  const manifest = verify(run);
  if (!['base', 'extension'].includes(phase)) {
    throw new Error('Choose base or extension');
  }
  const source = path.join(run, 'project');
  const out = path.join(run, phase);
  const privateDir = path.join(run, 'private');
  const git = (...args) => execFileSync('git', args, { cwd: source, encoding: 'utf-8' }).trim();
  const extension = phase === 'extension';
  const previous = extension ? json(path.join(run, 'base/result.json')).commit : manifest.snapshot;
  const commit = git('rev-parse', 'HEAD');
  git('merge-base', '--is-ancestor', previous, commit);
  if (commit === previous || git('status', '--porcelain')) {
    throw new Error('Commit the attempt first');
  }
  const spec = json(path.join(privateDir, 'spec.json'));
  const suite = await import(pathToFileURL(path.join(privateDir, 'journey.mjs')));
  mkdirSync(out);
  const project = mkdtempSync(path.join(tmpdir(), 'trial-'));
  const result = {
    phase,
    commit,
    previous,
    revision: manifest.revision,
    files: manifest.files,
    date: new Date().toISOString(),
    passed: false,
  };
  try {
    writeFileSync(
      path.join(out, 'change.patch'),
      execFileSync('git', ['diff', '--binary', previous, commit], {
        cwd: source,
        maxBuffer: 64 * 1024 * 1024,
      }),
    );
    result.change = git('diff', '--shortstat', previous, commit);
    const archive = path.join(project, 'source.tar');
    git('archive', '-o', archive, commit);
    execFileSync('tar', ['-xf', archive], { cwd: project });
    rmSync(archive);
    rmSync(path.join(project, 'review.html'), { force: true });
    execFileSync('bun', ['install', '--frozen-lockfile'], {
      cwd: project,
      timeout: 120_000,
      stdio: 'inherit',
    });
    const started = performance.now();
    execFileSync('bun', ['run', 'build:trial'], {
      cwd: project,
      timeout: 180_000,
      stdio: 'inherit',
    });
    result.buildMs = performance.now() - started;
    for (const file of ['review.html', 'DESIGN-NOTES.md']) {
      copyFileSync(path.join(project, file), path.join(out, file));
    }
    result.artifact = digest(path.join(out, 'review.html'));
    result.kickoffClosed = !existsSync(path.join(project, 'KICKOFF.md'));
    await serve(project, async (origin) => {
      result.ui = await probe(origin, suite, spec, out, extension);
      result.load = await measureLoad(origin, spec, suite.validResponse);
      if (suite.checkIsolation) {
        await suite.checkIsolation(origin);
      }
    });
    result.passed = result.ui.passed && result.load.passed;
  } catch (error) {
    result.error = error.message;
  } finally {
    rmSync(project, { recursive: true, force: true });
    record(path.join(out, 'result.json'), result);
  }
  return result;
}
if (import.meta.main) {
  const result = await evaluate(path.resolve(process.argv[2]), process.argv[3]);
  console.log(JSON.stringify(result, null, 2));
  if (!result.passed) {
    process.exitCode = 1;
  }
}
