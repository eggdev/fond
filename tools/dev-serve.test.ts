import { expect, test } from 'bun:test';

import { reconcileServe } from '@tools/dev-serve';

test('Serve recovery rechecks each rule and removes only the recorded private proxy', () => {
  const host = 'builder.example.ts.net';
  const config = {
    TCP: { '443': { HTTPS: true }, '8443': { HTTPS: true }, '8444': { HTTPS: true } },
    Web: {
      [`${host}:443`]: { Handlers: { '/': { Proxy: 'http://127.0.0.1:3000' } } },
      [`${host}:8443`]: { Handlers: { '/': { Proxy: 'http://127.0.0.1:9000' } } },
      [`${host}:8444`]: {
        Handlers: {
          '/': { Proxy: 'http://127.0.0.1:3000' },
          '/other': { Proxy: 'http://127.0.0.1:9000' },
        },
      },
    },
  };
  const calls: string[][] = [];
  reconcileServe(
    [443, 8443, 8444].map((port) => ({
      hostname: 'app.localhost',
      pid: 42,
      port: 3000,
      tailscaleHttpsPort: port,
      tailscaleUrl: `https://${host}:${port}`,
    })),
    (args) => {
      calls.push(args);
      return JSON.stringify(config);
    },
  );
  expect(calls).toEqual([
    ['serve', 'status', '--json'],
    ['serve', '--yes', '--https=443', 'off'],
    ['serve', 'status', '--json'],
    ['serve', 'status', '--json'],
  ]);
});
