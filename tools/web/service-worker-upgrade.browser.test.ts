/// <reference lib="dom" />

import { expect, test } from 'bun:test';

import { chromium } from '@playwright/test';
import * as ServiceWorker from '@tools/web/service-worker';

test('a waiting build preserves offline chunks in both old tabs until they close', async () => {
  let version = 1;
  const server = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    fetch(request) {
      const path = new URL(request.url).pathname;
      const headers = { 'Cache-Control': 'no-store' };
      if (path === '/health') {
        return Response.json({ ok: true }, { headers });
      }
      if (['/sync', '/api/workout/catalog', '/media/motions/squat'].includes(path)) {
        return new Response('Unauthorized', { headers, status: 401 });
      }
      if (path === '/sw.js') {
        return new Response(
          ServiceWorker.serviceWorkerSource(
            ['/', '/index.html', `/lazy-${version}.js`],
            String(version),
          ),
          { headers: { ...headers, 'Content-Type': 'text/javascript' } },
        );
      }
      // Workers Static Assets canonicalizes /index.html to /. A redirected
      // cached response cannot satisfy a navigation on the next visit.
      if (path === '/index.html') {
        return Response.redirect(new URL('/', request.url), 307);
      }
      if (path === '/') {
        return new Response(
          `<script>window.buildVersion=${version};navigator.serviceWorker.register('/sw.js')</script>Build ${version}`,
          { headers: { ...headers, 'Content-Type': 'text/html' } },
        );
      }
      return new Response(path === `/lazy-${version}.js` ? `chunk ${version}` : 'Removed asset', {
        status: path === `/lazy-${version}.js` ? 200 : 404,
        headers,
      });
    },
  });
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext();
    const one = await context.newPage();
    await one.goto(server.url.href);
    await one.evaluate(() => navigator.serviceWorker.ready);
    await one.reload();
    expect(await one.evaluate(() => document.body.textContent)).toBe('Build 1');
    const two = await context.newPage();
    await two.goto(server.url.href);
    version = 2;
    await one.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      await registration.update();
    });
    await one.waitForFunction(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      return !!registration?.waiting;
    });
    await context.setOffline(true);
    for (const page of [one, two]) {
      expect(
        await page.evaluate(() => fetch('/lazy-1.js').then((response) => response.text())),
      ).toBe('chunk 1');
    }
    await context.setOffline(false);
    await one.close();
    expect(await two.evaluate(() => fetch('/lazy-1.js').then((response) => response.text()))).toBe(
      'chunk 1',
    );
    await two.close();
    const next = await context.newPage();
    await next.goto(server.url.href);
    await next.waitForFunction(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      return !registration?.waiting && registration?.active?.state === 'activated';
    });
    await next.reload();
    expect(await next.evaluate(() => document.body.textContent)).toBe('Build 2');
    expect(await next.evaluate(() => caches.keys())).toEqual(['build-2']);
    // Direct navigations must reach the Worker even with a warm app shell.
    for (const path of ['/sync', '/api/workout/catalog', '/media/motions/squat']) {
      const protectedRoute = await next.goto(new URL(path, server.url).href);
      expect(protectedRoute?.status()).toBe(401);
    }
    const health = await next.goto(new URL('/health', server.url).href);
    expect(await health?.json()).toEqual({ ok: true });
  } finally {
    await browser.close();
    await server.stop(true);
  }
}, 20_000);
