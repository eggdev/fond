import { expect, test } from 'bun:test';

import { aiCssCodeBlock } from '@repo/design-system/ui/web/aicss-code-block';
import { Effect, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { aicssSampleText, galleryAicss } from '@/src/gallery-aicss';

const Root = (name: 'aicss-code-block' | 'aicss-data-table' | 'aicss-streaming-text') =>
  Html.component({ name: `Aicss-${name}`, model: Schema.Null, message: Schema.Never }).make({
    init: () => null,
    update: {},
    view: (h) => galleryAicss(h)[name](),
  });

const run = (effect: Effect.Effect<void, unknown, never>) => Effect.runPromise(effect);

test('web gallery exposes the three aicss components', () => {
  const Probe = Html.component({
    name: 'AicssKeys',
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => h.div.children(Object.keys(galleryAicss(h)).join(',')),
  });
  return run(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Probe, {});
        expect(play.root.text()).toBe('aicss-code-block,aicss-data-table,aicss-streaming-text');
      }).pipe(Effect.provide(TestHost.layer())),
    ),
  );
});

test('web code block numbers its lines and copies the code', () => {
  const writes: string[] = [];
  const code = 'const a = 1;\n\nconst b = 2;';
  const Sample = Html.component({
    name: 'AicssCodeSample',
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) =>
      aiCssCodeBlock(h, {
        key: 'sample',
        lang: 'ts',
        code,
        writeText: (value) => {
          writes.push(value);
          return Promise.resolve();
        },
      }),
  });
  return run(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Sample, {});
        expect(play.root.text()).toContain('ts');
        expect(play.root.text()).toContain('3');
        yield* play.click(HtmlLocator.role('button', { name: 'Copy code' }));
        yield* play.expect(HtmlLocator.role('button', { name: 'Copied' })).toExist();
        expect(writes).toEqual([code]);
        yield* Effect.sleep(1300);
        yield* play.expect(HtmlLocator.role('button', { name: 'Copy code' })).toExist();
      }).pipe(Effect.provide(TestHost.layer())),
    ),
  );
});

test('web data table shows headers, rows and aligned figures', () =>
  run(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Root('aicss-data-table'), {});
        yield* play.expect(HtmlLocator.role('columnheader', { name: 'Context' })).toExist();
        yield* play.expect(HtmlLocator.role('columnheader', { name: '$/1M in' })).toExist();
        const text = play.root.text();
        expect(text).toContain('claude-3.5');
        expect(text).toContain('$0.90');
      }).pipe(Effect.provide(TestHost.layer())),
    ),
  ));

test('web streaming text reveals two characters per tick until complete', () =>
  run(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Root('aicss-streaming-text'), {});
        yield* Effect.sleep(60);
        const early = play.root.text();
        expect(early.length).toBeGreaterThan(0);
        expect(early.length).toBeLessThan(aicssSampleText.length);
        expect(early.length % 2).toBe(0);
        yield* Effect.sleep(2000);
        expect(play.root.text()).toBe(aicssSampleText);
      }).pipe(Effect.provide(TestHost.layer())),
    ),
  ));
