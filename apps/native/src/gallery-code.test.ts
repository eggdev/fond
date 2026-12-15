import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryCode } from '@/src/gallery-code';

const Inner = Native.component({
  name: 'NativeCodeGalleryInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => h.view.children(galleryCode(h)['code-block'](), galleryCode(h)['code-tabs']()),
});

const Gallery = Native.component({
  name: 'NativeCodeGalleryRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

test('native code block and code tabs render their listings and tab labels', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(Gallery, {});
        yield* TestHost.settle;
        const text = play.root.text();
        expect(text).toContain('program.ts');
        expect(text).toContain('bun add effect');
        expect(text).toContain('TypeScript');
        expect(text).toContain('Python');
        expect(text).toContain('fetchUser');
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')))),
  ));
