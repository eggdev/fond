import { afterAll, beforeAll, expect, test } from 'bun:test';

import { chromium, webkit } from '@playwright/test';
import type { Browser } from '@playwright/test';
import * as Journey from '@repo/journeys/testing/journey';
import * as Steps from '@repo/journeys/testing/steps';

/**
 * The clock step in a real Chromium. The page sets a timer of one minute, and
 * the journey moves its clock past it, so the test proves that `advance`
 * fires a timer of the page with no wait of a minute. It needs the Chromium
 * of `playwright install`, so it runs in the `journeys` CI job, not in
 * validate. Run it with
 * `mise exec -- bun test ./packages/journeys/testing/journey.browser.test.ts`.
 */

const minute = 60_000;
const page = `<!doctype html><title>Timer</title><main><p id="out">Waiting</p></main>
<script>setTimeout(() => { document.getElementById('out').textContent = 'The minute passed'; }, ${minute});</script>`;

let browser: Browser;
let server: ReturnType<typeof Bun.serve>;

beforeAll(async () => {
  browser = await chromium.launch();
  server = Bun.serve({
    port: 0,
    fetch: () => new Response(page, { headers: { 'content-type': 'text/html' } }),
  });
});

afterAll(async () => {
  await browser.close();
  await server.stop(true);
});

/** Runs the steps on a new device that opens the timer page, and gives how long the run took. */
async function run(steps: Parameters<typeof Journey.runSteps>[0]): Promise<number> {
  const baseURL = `http://127.0.0.1:${server.port}`;
  const context = await browser.newContext({ baseURL });
  const first = await context.newPage();
  const start = performance.now();
  try {
    await Journey.runSteps(steps, { first, browser, baseURL });
  } finally {
    await context.close();
  }
  return performance.now() - start;
}

test('advance moves the clock of the device past a timer of the page, with no wait', async () => {
  const took = await run([
    Steps.open('/'),
    Steps.advance(minute),
    Steps.see(Steps.text('The minute passed')),
  ]);
  // The timer is a minute long. The run ends in a small part of that.
  expect(took).toBeLessThan(15_000);
}, 30_000);

test('a user can pause browser time around an interaction and resume timers', async () => {
  const took = await run([
    Steps.open('/'),
    Steps.pauseClock(true),
    Steps.see(Steps.text('Waiting')),
    Steps.pauseClock(false),
    Steps.advance(minute),
    Steps.see(Steps.text('The minute passed')),
  ]);
  expect(took).toBeLessThan(15_000);
}, 30_000);

test('a journey with no clock step runs on real time, so the timer does not fire', async () => {
  let message = '';
  try {
    await run([Steps.open('/'), Steps.see(Steps.text('The minute passed'), { within: 500 })]);
  } catch (error) {
    message = error instanceof Error ? error.message : String(error);
  }
  // The step that waits for the text is the one that fails, and for that reason.
  expect(message).toContain('toBeVisible');
  expect(message).toContain('The minute passed');
}, 30_000);

test('a core journey starts without the development identity cookie', async () => {
  const baseURL = `http://127.0.0.1:${server.port}`;
  const context = await browser.newContext({ baseURL });
  try {
    const first = await context.newPage();
    await Journey.runSteps([Steps.open('/')], { first, browser, baseURL, core: true });
    const cookies = await context.cookies();
    expect(cookies.map((cookie) => cookie.name)).not.toContain('dev-organization-id');
  } finally {
    await context.close();
  }
});

test('offline closes an existing WebKit socket and online permits a new connection', async () => {
  let connections = 0;
  const echo = Bun.serve({
    port: 0,
    fetch: (request, serving) => {
      if (serving.upgrade(request)) {
        return;
      }
      return new Response(
        `<p id="state">Waiting</p><button onclick="connect()">Reconnect</button>
<script>function connect() {
  const socket = new WebSocket(location.origin.replace('http', 'ws'));
  socket.onmessage = () => document.getElementById('state').textContent = 'Connected';
  socket.onclose = () => document.getElementById('state').textContent = 'Disconnected';
} connect();</script>`,
        { headers: { 'content-type': 'text/html' } },
      );
    },
    websocket: {
      open: (socket) => {
        connections += 1;
        socket.send('ready');
      },
      message: () => {},
    },
  });
  const kit = await webkit.launch();
  const baseURL = `http://127.0.0.1:${echo.port}`;
  const context = await kit.newContext({ baseURL });
  try {
    const first = await context.newPage();
    await Journey.runSteps(
      [
        Steps.open('/'),
        Steps.see(Steps.text('Connected')),
        Steps.offline(true),
        Steps.see(Steps.text('Disconnected')),
        Steps.offline(false),
        Steps.tap(Steps.button('Reconnect')),
        Steps.see(Steps.text('Connected')),
      ],
      { first, browser: kit, baseURL },
    );
    expect(connections).toBe(2);
  } finally {
    await context.close();
    await kit.close();
    await echo.stop(true);
  }
}, 30_000);

test('offline in WebKit leaves the hot-reload socket of the dev server open', async () => {
  // Vite's client opens its socket at `<base>?token=<token>`, and reloads the page when it closes.
  const connections = { app: 0, hotReload: 0 };
  const sockets = Bun.serve({
    port: 0,
    fetch: (request, serving) => {
      const hotReload = new URL(request.url).searchParams.has('token');
      if (serving.upgrade(request)) {
        connections[hotReload ? 'hotReload' : 'app'] += 1;
        return;
      }
      return new Response(
        `<p id="app">Waiting</p><p id="hot">Waiting</p><button onclick="hot.send('ping')">Ping</button>
<script>function watch(id, name, path) {
  const socket = new WebSocket(location.origin.replace('http', 'ws') + path);
  socket.onmessage = (event) => document.getElementById(id).textContent = name + ' ' + event.data;
  socket.onclose = () => document.getElementById(id).textContent = name + ' disconnected';
  return socket;
}
watch('app', 'App', '/sync');
const hot = watch('hot', 'Hot reload', '/?token=dev');</script>`,
        { headers: { 'content-type': 'text/html' } },
      );
    },
    websocket: {
      open: (socket) => {
        socket.send('connected');
      },
      message: (socket) => {
        socket.send('answered');
      },
    },
  });
  const kit = await webkit.launch();
  const baseURL = `http://127.0.0.1:${sockets.port}`;
  const context = await kit.newContext({ baseURL });
  try {
    const first = await context.newPage();
    await Journey.runSteps(
      [
        Steps.open('/'),
        Steps.see(Steps.text('App connected')),
        Steps.see(Steps.text('Hot reload connected')),
        Steps.offline(true),
        Steps.see(Steps.text('App disconnected')),
        // The hot-reload socket still carries a message both ways, so its client sees no drop.
        Steps.tap(Steps.button('Ping')),
        Steps.see(Steps.text('Hot reload answered')),
        Steps.offline(false),
      ],
      { first, browser: kit, baseURL },
    );
    expect(connections).toEqual({ app: 1, hotReload: 1 });
  } finally {
    await context.close();
    await kit.close();
    await sockets.stop(true);
  }
}, 30_000);

test('email verification repeats cleanly and rejects foreign inbox links before navigation', async () => {
  const { mkdtempSync, readdirSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { default: path } = await import('node:path');
  const { email, field, inboxCode, inboxLink } = await import('@repo/journeys/testing/steps');
  const folder = mkdtempSync(path.join(tmpdir(), 'journey-inbox-'));
  const addresses: string[] = [];
  let foreignLink = false;
  const app = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      if (url.pathname === '/send') {
        const address = url.searchParams.get('email') ?? '';
        expect(addresses).not.toContain(address);
        addresses.push(address);
        await Bun.write(
          path.join(folder, address),
          JSON.stringify({
            code: '654321',
            link: foreignLink ? 'https://foreign.example.test/verified' : `${url.origin}/verified`,
          }),
        );
        return new Response('sent');
      }
      return new Response(
        url.pathname === '/verified'
          ? '<p>Verified</p>'
          : `<label>Email<input id="email"></label><button onclick="fetch('/send?email='+document.getElementById('email').value)">Send</button><label>Code<input id="code"></label><button onclick="document.getElementById('result').textContent = document.getElementById('code').value === '654321' ? 'Code accepted' : 'Wrong code'">Check code</button><p id="result"></p>`,
        { headers: { 'content-type': 'text/html' } },
      );
    },
  });
  const old = process.env['JOURNEY_INBOX'];
  process.env['JOURNEY_INBOX'] = JSON.stringify([
    process.execPath,
    '-e',
    `const fs = require('node:fs'); const file = require('node:path').join(${JSON.stringify(folder)}, process.argv.at(-1)); if (process.argv.includes('--cleanup')) fs.rmSync(file, { force: true }); else console.log(fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '{}');`,
    '--',
  ]);
  try {
    for (const mode of ['success', 'success', 'assertion failure', 'foreign link']) {
      foreignLink = mode === 'foreign link';
      const fail = mode === 'assertion failure';
      const context = await browser.newContext({ baseURL: app.url.toString() });
      try {
        const steps = [
          Steps.open('/'),
          email(field('Email')),
          Steps.tap(Steps.button('Send')),
          inboxCode(field('Code')),
          Steps.tap(Steps.button('Check code')),
          Steps.see(Steps.text('Code accepted')),
          inboxLink(),
          Steps.see(Steps.text(fail ? 'Missing' : 'Verified'), { within: 100 }),
        ];
        const first = await context.newPage();
        const running = Journey.runSteps(steps, {
          first,
          browser,
          core: true,
          baseURL: app.url.toString(),
        });
        if (foreignLink || fail) {
          // Let Playwright finish its I/O before Bun matches the error.
          const failure = await running.then(() => null).catch((error: unknown) => error);
          expect(failure).toBeInstanceOf(Error);
          expect(String(failure)).toContain(
            foreignLink
              ? 'Inbox link origin https://foreign.example.test does not match app origin'
              : 'toBeVisible',
          );
          if (foreignLink) {
            expect(first.url()).toBe(app.url.toString());
          }
        } else {
          await running;
        }
        expect(readdirSync(folder)).toEqual([]);
      } finally {
        await context.close();
      }
    }
    expect(new Set(addresses).size).toBe(4);
  } finally {
    if (old === undefined) {
      delete process.env['JOURNEY_INBOX'];
    } else {
      process.env['JOURNEY_INBOX'] = old;
    }
    await app.stop(true);
    rmSync(folder, { recursive: true, force: true });
  }
}, 60_000);
