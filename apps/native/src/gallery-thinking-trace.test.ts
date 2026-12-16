import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as ThinkingTrace from '@repo/design-system/ui/native/thinking-trace';
import type { ThinkingTraceVariant } from '@repo/design-system/ui/thinking-trace-options';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryThinkingTrace } from '@/src/gallery-thinking-trace';

type Demo = 'thinking-steps' | 'thinking-trace';

const Samples = (demo: Demo) =>
  Native.component({
    name: `ThinkingTraceGallery-${demo}`,
    model: Schema.Null,
    message: Schema.Never,
    reads: Theme.nativeThemeReads,
  }).make({ init: () => null, update: {}, view: (h) => galleryThinkingTrace(h)[demo]() });
const Pinned = (variant: ThinkingTraceVariant, stage: number) =>
  Native.component({
    name: `ThinkingTracePinned-${variant}-${String(stage)}`,
    model: Schema.Null,
    message: Schema.Never,
    reads: Theme.nativeThemeReads,
  }).make({
    init: () => null,
    update: {},
    view: (h) => ThinkingTrace.thinkingTrace(h, { variant, stage, autoplay: false }),
  });
const Root = (name: string, inner: ReturnType<typeof Samples> | ReturnType<typeof Pinned>) =>
  Native.component({
    name: `ThinkingTraceRoot-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => inner(h, {}) }),
  });

const run = <A, E>(body: Effect.Effect<A, E, never>) => Effect.runPromise(body);
const env = Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'));
const byLabel = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );
const withState = (key: string, value: boolean) =>
  Locator.make(`${key}=${String(value)}`, (root) =>
    Locator.elements(root).filter((node) => {
      const state = node.props?.['accessibilityState'];
      return (
        typeof state === 'object' &&
        state !== null &&
        key in state &&
        Object.entries(state).some(([k, v]) => k === key && v === value)
      );
    }),
  );

test('native thinking steps mark done, active and pending steps and walk forward', () =>
  run(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(Root('steps', Samples('thinking-steps')), {});
        yield* TestHost.settle;
        const done = byLabel('Reading project spec, complete');
        yield* play.expect(done).toExist();
        yield* play.expect(byLabel('Generating component, in progress')).toExist();
        yield* play.expect(byLabel('Saving result, pending')).toExist();
        expect(play.root.all(withState('selected', true))).toHaveLength(1);
        expect(play.root.text()).toContain('Found 12 files in 3 folders');
        expect(play.root.text()).toContain('spec.md');
        expect(play.root.text()).not.toContain('Writing to the project');
        yield* play.fire(Locator.text('Advance'), 'press');
        yield* play.expect(byLabel('Saving result, in progress')).toExist();
        expect(play.root.text()).toContain('Writing to the project');
        yield* play.fire(Locator.text('Reset'), 'press');
        yield* play.expect(byLabel('Reading project spec, in progress')).toExist();
        expect(play.root.text()).not.toContain('spec.md');
      }),
    ).pipe(Effect.provide(env)),
  ));

test('native thinking trace gallery renders four collapsed traces and a finished item', () =>
  run(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(Root('gallery', Samples('thinking-trace')), {});
        yield* TestHost.settle;
        expect(play.root.all(withState('expanded', false))).toHaveLength(4);
        expect(play.root.text()).toContain('Checked the cone inventory');
        expect(play.root.text()).toContain('3 SKUs');
      }),
    ).pipe(Effect.provide(env)),
  ));

test('native thinking trace shows two rows at stage 2 and all rows once it settles', () =>
  run(
    Effect.scoped(
      Effect.gen(function* () {
        const working = yield* Play.make(Root('s2', Pinned('Steps', 2)), {});
        yield* TestHost.settle;
        yield* working.expect(byLabel('Thinking')).toExist();
        expect(working.root.text()).toContain('Scanning supplier lists');
        expect(working.root.text()).not.toContain('Comparing tasting notes');
        const settled = yield* Play.make(Root('s3', Pinned('Steps', 3)), {});
        yield* TestHost.settle;
        yield* settled.expect(byLabel('Thought for 4 seconds')).toExist();
        expect(settled.root.text()).toContain('Writing the scoop report');
        expect(settled.root.text()).toContain('6 flavors');
      }),
    ).pipe(Effect.provide(env)),
  ));

test('native thinking trace header is a button that collapses and reopens the panel', () =>
  run(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(Root('toggle', Pinned('Reasoning', 3)), {});
        yield* TestHost.settle;
        const header = byLabel('Thought for 4 seconds');
        expect(play.root.get(header).props?.['accessibilityRole']).toBe('button');
        expect(play.root.all(withState('expanded', true))).toHaveLength(1);
        expect(play.root.text()).toContain('check cone inventory');
        yield* play.fire(header, 'press');
        expect(play.root.all(withState('expanded', false))).toHaveLength(1);
        expect(play.root.text()).not.toContain('check cone inventory');
        yield* play.fire(header, 'press');
        expect(play.root.all(withState('expanded', true))).toHaveLength(1);
      }),
    ).pipe(Effect.provide(env)),
  ));

test('native thinking trace search shows the query, the sources and the rest', () =>
  run(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(Root('search', Pinned('Search', 3)), {});
        yield* TestHost.settle;
        yield* play.expect(byLabel('Searched the web')).toExist();
        expect(play.root.text()).toContain('best waffle cone supplier');
        expect(play.root.text()).toContain('joycone.com');
        expect(play.root.text()).toContain('+7 more');
      }),
    ).pipe(Effect.provide(env)),
  ));

test('native thinking trace coding rows toggle selection and show a diff badge', () =>
  run(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(Root('coding', Pinned('Coding', 3)), {});
        yield* TestHost.settle;
        expect(play.root.text()).toContain('+74');
        expect(play.root.text()).toContain('-41');
        expect(play.root.all(withState('selected', true))).toHaveLength(0);
        yield* play.fire(Locator.text('Edit'), 'press');
        expect(play.root.all(withState('selected', true))).toHaveLength(1);
        yield* play.fire(Locator.text('Edit'), 'press');
        expect(play.root.all(withState('selected', true))).toHaveLength(0);
      }),
    ).pipe(Effect.provide(env)),
  ));
