import { expect, test } from 'bun:test';

import { ConfigProvider, Effect } from 'effect';
import { HttpServer } from 'effect/http';

import * as Socket from '@/test/socket';

test('GET /health returns 200 and the access mode of the Actors Layer', async () => {
  const status = await Effect.runPromise(
    HttpServer.addressFormattedWith((origin) =>
      Effect.promise(async () => {
        const response = await fetch(new URL('/health', origin));
        return { status: response.status, body: await response.json() };
      }),
    ).pipe(Effect.provide(Socket.testServer)),
  );
  expect(status).toEqual({ status: 200, body: { status: 'ok', access: 'sign-in' } });
});

test('GET /health includes revision when APP_REVISION is configured', async () => {
  const provider = ConfigProvider.fromUnknown({ APP_REVISION: '  abc1234def  ' });
  const status = await Effect.runPromise(
    HttpServer.addressFormattedWith((origin) =>
      Effect.promise(async () => {
        const response = await fetch(new URL('/health', origin));
        return { status: response.status, body: await response.json() };
      }),
    ).pipe(
      Effect.provide(Socket.testServer),
      Effect.provideService(ConfigProvider.ConfigProvider, provider),
    ),
  );
  expect(status).toEqual({
    status: 200,
    body: { status: 'ok', access: 'sign-in', revision: 'abc1234def' },
  });
});
