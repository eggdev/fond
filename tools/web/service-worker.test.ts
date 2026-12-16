import { expect, test } from 'bun:test';

import { inRepo } from '@tools/testing/in-repo';
import * as ServiceWorker from '@tools/web/service-worker';
import type { Manifest } from '@tools/web/service-worker';

const manifest: Manifest = {
  'virtual:entry': {
    file: 'assets/entry-a.js',
    imports: ['_react-b.js'],
  },
  '_react-b.js': { file: 'assets/react-b.js' },
  '../../packages/sync/runtime/transport.ts': {
    file: 'assets/transport-e.js',
    isDynamicEntry: true,
    imports: ['_effect-f.js', '_react-b.js'],
  },
  '_effect-f.js': { file: 'assets/effect-f.js' },
};

/** A built page that loads the entry chunk. */
const page = `<script>${ServiceWorker.syncChunksMarker}</script><script type="module" src="/assets/entry-a.js" async=""></script>`;

/** The cache name that a generated worker uses. */
const cacheNameOf = (source: string) => /const cacheName = '([^']+)'/u.exec(source)?.[1];

test('the built files are each file to serve, without build data and the worker itself', async () => {
  const files = await inRepo(
    {
      'index.html': '',
      'notes.html': '',
      'assets/entry-a.js': '',
      '.vite/manifest.json': '{}',
      'sw.js': '',
    },
    (dist) => ServiceWorker.builtFiles(dist).toSorted(),
  );
  expect(files).toEqual(['assets/entry-a.js', 'index.html', 'notes.html']);
});

test('the precache list holds each page and file of the build once, and `/` for the home page', () => {
  expect(ServiceWorker.precacheList(['index.html', 'notes.html', 'assets/entry-a.js'])).toEqual([
    '/',
    '/assets/entry-a.js',
    '/index.html',
    '/notes.html',
  ]);
  expect(ServiceWorker.precacheList(['assets/entry-a.js'])).toEqual(['/assets/entry-a.js']);
});

test('the sync chunks are the transport and its imports, without first-screen chunks', () => {
  expect(ServiceWorker.syncChunks(manifest, page)).toEqual([
    '/assets/effect-f.js',
    '/assets/transport-e.js',
  ]);
});

test('a new build gets a new cache name, and the worker caches the list it was given', () => {
  const one = ServiceWorker.serviceWorkerSource(['/', '/assets/a.js'], 'one');
  const two = ServiceWorker.serviceWorkerSource(['/', '/assets/b.js'], 'two');
  expect(cacheNameOf(one)).not.toBe(cacheNameOf(two));
  expect(one).toContain('const urls = ["/","/assets/a.js"]');
});

test('a navigation gets the page of its path, or the home page', () => {
  const urls = ['/', '/index.html', '/notes.html', '/team/index.html'];
  expect(ServiceWorker.serviceWorkerSource(urls, 'version')).toContain(
    'pageFor(urls, url.pathname)',
  );
  expect(
    ['/', '/notes', '/notes/', '/team', '/missing'].map((path) =>
      ServiceWorker.pageFor(urls, path),
    ),
  ).toEqual(['/index.html', '/notes.html', '/notes.html', '/team/index.html', '/index.html']);
});

test('the build writes the sync chunks into the boot script, and needs the marker', () => {
  const html = `<script>${ServiceWorker.syncChunksMarker}</script>`;
  expect(ServiceWorker.withSyncChunks(html, ['/assets/transport-e.js'])).toBe(
    '<script>const syncChunks = ["/assets/transport-e.js"];</script>',
  );
  expect(() => ServiceWorker.withSyncChunks('<script></script>', [])).toThrow(
    'Restore it from the template',
  );
});

const version = (html: string) =>
  inRepo({ 'index.html': html }, (root) => ServiceWorker.buildVersion(root, ['index.html']));

test('HTML contents change the worker even when the asset URLs do not change', async () => {
  expect(await version('first')).not.toBe(await version('second'));
  const worker = ServiceWorker.serviceWorkerSource(['/index.html'], 'new');
  expect(worker).not.toContain('skipWaiting');
  expect(worker).not.toContain('clients.claim');
  expect(worker).toContain('caches.open(cacheName).then((cache) => cache.match(key))');
});
