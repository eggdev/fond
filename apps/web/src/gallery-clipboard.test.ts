import { expect, test } from 'bun:test';

import { copyButton } from '@repo/design-system/ui/web/copy-button';
import { inputCopy } from '@repo/design-system/ui/web/input-copy';
import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlPlay, HtmlLocator } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

const Root = Html.component({
  name: 'ClipboardTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => copyButton(h, { key: 'copy', value: 'copied text', timeout: 70 }),
});
const InputRoot = Html.component({
  name: 'InputClipboardTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    inputCopy(h, {
      key: 'endpoint',
      label: 'Endpoint',
      value: 'https://example.test',
      copiedTimeoutMs: 30,
    }),
});
test('web copy button writes on click and restarts its Effect timer on repeated copy', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  let copied = '';
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      clipboard: {
        writeText: (value: string) => {
          copied = value;
          return Promise.resolve();
        },
      },
    },
  });
  try {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const play = yield* HtmlPlay.make(Root, {});
          yield* play.click(HtmlLocator.role('button', { name: 'Copy to clipboard' }));
          yield* play.expect(HtmlLocator.role('button', { name: 'Copied' })).toExist();
          expect(copied).toBe('copied text');
          yield* Effect.sleep(45);
          yield* play.click(HtmlLocator.role('button', { name: 'Copied' }));
          yield* Effect.sleep(40);
          yield* play.expect(HtmlLocator.role('button', { name: 'Copied' })).toExist();
          yield* Effect.sleep(40);
          yield* play.expect(HtmlLocator.role('button', { name: 'Copy to clipboard' })).toExist();
        }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
      ),
    );
  } finally {
    if (original) {
      Object.defineProperty(globalThis, 'navigator', original);
    } else {
      Reflect.deleteProperty(globalThis, 'navigator');
    }
  }
});

test('web input copy writes on click and shows timed confirmation', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  let copied = '';
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      clipboard: {
        writeText: (value: string) => {
          copied = value;
          return Promise.resolve();
        },
      },
    },
  });
  try {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const play = yield* HtmlPlay.make(InputRoot, {});
          yield* play.click(HtmlLocator.role('button', { name: 'Copy to clipboard' }));
          yield* play.expect(HtmlLocator.role('button', { name: 'Copied' })).toExist();
          expect(copied).toBe('https://example.test');
          yield* Effect.sleep(40);
          yield* play.expect(HtmlLocator.role('button', { name: 'Copy to clipboard' })).toExist();
        }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
      ),
    );
  } finally {
    if (original) {
      Object.defineProperty(globalThis, 'navigator', original);
    } else {
      Reflect.deleteProperty(globalThis, 'navigator');
    }
  }
});
