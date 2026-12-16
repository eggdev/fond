import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { copyButton } from '@repo/design-system/ui/native/copy-button';
import { inputCopy } from '@repo/design-system/ui/native/input-copy';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test, vi } from 'vitest';

const setStringAsync = vi.fn((_value: string) => Promise.resolve(true));

const RootSample = Native.component({
  name: 'ClipboardNativeSample',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    copyButton(h, {
      key: 'clipboard',
      value: 'native copied text',
      timeout: 70,
      writeText: setStringAsync,
    }),
});
const Root = Native.component({
  name: 'ClipboardNativeRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => RootSample(h, {}) }),
});
const InputRootSample = Native.component({
  name: 'InputClipboardNativeSample',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    inputCopy(h, {
      key: 'endpoint',
      label: 'Endpoint',
      value: 'https://example.test',
      copiedTimeoutMs: 30,
      writeText: setStringAsync,
    }),
});
const InputRoot = Native.component({
  name: 'InputClipboardNativeRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => InputRootSample(h, {}) }),
});
const accessible = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

test('native copy button writes on press and restarts its Effect timer on repeated copy', async () => {
  const write = setStringAsync;
  try {
    await Effect.runPromise(
      Effect.gen(function* () {
        const play = yield* Play.make(Root, {});
        yield* play.fire(accessible('Copy to clipboard'), 'press', {});
        yield* TestHost.settle;
        expect(write).toHaveBeenCalledWith('native copied text');
        expect(play.root.get(accessible('Copied'))).toBeDefined();
        yield* Effect.sleep(45);
        yield* play.fire(accessible('Copied'), 'press', {});
        yield* TestHost.settle;
        yield* Effect.sleep(40);
        expect(play.root.get(accessible('Copied'))).toBeDefined();
        yield* Effect.sleep(40);
        yield* TestHost.settle;
        expect(play.root.get(accessible('Copy to clipboard'))).toBeDefined();
      }).pipe(
        Effect.scoped,
        Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
      ),
    );
  } finally {
    write.mockClear();
  }
});

test('native input copy writes on press and shows timed confirmation', async () => {
  setStringAsync.mockClear();
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(InputRoot, {});
      yield* play.fire(accessible('Copy to clipboard'), 'press', {});
      yield* TestHost.settle;
      expect(setStringAsync).toHaveBeenCalledWith('https://example.test');
      expect(play.root.get(accessible('Copied'))).toBeDefined();
      yield* Effect.sleep(40);
      yield* TestHost.settle;
      expect(play.root.get(accessible('Copy to clipboard'))).toBeDefined();
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
