import { expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { getCACertificates } from 'node:tls';

import config, { apiProxyAgent } from '@/vite.config';

test('only the dev server adds the exact tailnet node to Vite allowed hosts', () => {
  const previous = process.env['DEV_TAILNET_HOST'];
  process.env['DEV_TAILNET_HOST'] = 'Review.example.ts.net.';
  try {
    const host = 'review.example.ts.net';
    const dev = config({ command: 'serve', mode: 'development' });
    expect(dev.server?.allowedHosts).toContain(host);
    const preview = config({ command: 'serve', mode: 'production', isPreview: true });
    expect(preview.server?.allowedHosts).not.toContain(host);
    const build = config({ command: 'build', mode: 'production' });
    expect(build.server?.allowedHosts).not.toContain(host);
  } finally {
    if (previous === undefined) {
      delete process.env['DEV_TAILNET_HOST'];
    } else {
      process.env['DEV_TAILNET_HOST'] = previous;
    }
  }
});

test('the local HTTPS proxy appends the portless CA to Node trust when extra roots are configured', () => {
  const folder = mkdtempSync(path.join(tmpdir(), 'vite-proxy-ca-'));
  try {
    writeFileSync(path.join(folder, 'ca.pem'), 'portless public CA');
    const env = { PORTLESS_STATE_DIR: folder, NODE_EXTRA_CA_CERTS: '/other/ca.pem' };
    const options = Reflect.get(
      apiProxyAgent(new URL('https://api.acme.localhost:1355'), env),
      'options',
    );
    expect(options.servername).toBe('api.acme.localhost');
    expect(options.ca).toEqual([...getCACertificates('default'), 'portless public CA']);
    const remote = Reflect.get(apiProxyAgent(new URL('https://api.example.test'), env), 'options');
    expect(remote.ca).toBeUndefined();
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test('prebundles Effect, StyleX, and client runtime entrypoints before the first journey page load', () => {
  const dev = config({ command: 'serve', mode: 'development' });
  const included = dev.optimizeDeps?.include ?? [];
  for (const specifier of [
    '@stylexjs/stylex',
    'effect',
    'effect/reactivity',
    'effect/rpc',
    'effect/socket',
    'effect/ui',
    'effect/ui/html',
    'effect/ui/kit',
    'lucide',
  ]) {
    expect(included).toContain(specifier);
  }
});
