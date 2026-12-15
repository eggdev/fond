import { expect, test } from 'bun:test';

import type { GaugeOptions } from '@repo/design-system/ui/gauge-options';
import { gauge } from '@repo/design-system/ui/web/gauge-chart';
import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

const Root = (options: GaugeOptions) =>
  Html.component({
    name: `GaugeTest-${options.key}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => gauge(h, options),
  });

function run(
  options: GaugeOptions,
  body: (
    play: HtmlPlay.HtmlPlay<null, never, never, globalThis.Record<never, never>>,
  ) => Effect.Effect<void, unknown>,
) {
  return Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        yield* body(yield* HtmlPlay.make(Root(options), {}));
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  );
}
const paths = (root: Parameters<typeof Locator.elements>[0]) =>
  Locator.elements(root).filter((node) => node.tag === 'path');
const svgs = (root: Parameters<typeof Locator.elements>[0]) =>
  Locator.elements(root).filter((node) => node.tag === 'svg');

test('a pinned arc draws every notch at its size and writes its statistic', async () => {
  await run(
    {
      key: 'arc-pinned',
      centerValue: 72,
      defaultLabel: 'Load',
      endAngle: 360,
      height: 190,
      startAngle: 180,
      totalNotches: 30,
      value: 72,
      width: 260,
    },
    (play) =>
      Effect.gen(function* () {
        const [svg] = svgs(play.root.container);
        expect(svg?.attrs?.['viewBox']).toBe('0 0 260 190');
        expect(svg?.attrs?.['aria-label']).toBe('Load: 72');
        // A track of 30 and 22 lit notches over it.
        expect(paths(play.root.container)).toHaveLength(52);
        for (const text of ['72', 'Load']) {
          yield* play.expect(Locator.text(text)).toExist();
        }
      }),
  );
});

test('a notch is hidden at first paint, for its spring to bring in', async () => {
  await run({ key: 'arc-hidden', height: 100, totalNotches: 4, value: 50, width: 100 }, (play) =>
    Effect.sync(() => {
      for (const path of paths(play.root.container)) {
        expect(path.attrs?.['style']).toBe('opacity:0;transform:scale(0.85)');
      }
    }),
  );
});

test('a pinned track keeps its width and puts the label where it is told', async () => {
  await run(
    {
      key: 'linear-pinned',
      centerValue: 72,
      defaultLabel: 'Capacity',
      labelAlign: 'end',
      labelPlacement: 'right',
      orientation: 'linear',
      totalNotches: 24,
      value: 72,
      width: 420,
    },
    (play) =>
      Effect.gen(function* () {
        const [svg] = svgs(play.root.container);
        expect(svg?.attrs?.['viewBox']).toBe('0 0 420 24');
        expect(paths(play.root.container)).toHaveLength(24 + 17);
        yield* play.expect(Locator.text('Capacity')).toExist();
      }),
  );
});

test('a gauge that fills its parent draws once its box is measured, not before', async () => {
  for (const options of [
    { key: 'arc-fluid', centerValue: 72, value: 72 },
    { key: 'linear-fluid', centerValue: 72, orientation: 'linear', value: 72 },
  ] as const) {
    await run(options, (play) =>
      Effect.sync(() => {
        expect(svgs(play.root.container)).toHaveLength(0);
        expect(paths(play.root.container)).toHaveLength(0);
      }),
    );
  }
});
