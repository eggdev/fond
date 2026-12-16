import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { agentOrchestrator } from '@repo/design-system/ui/native/block-agent-orchestrator';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const Inner = Native.component({
  name: 'NativeOrchestratorInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => agentOrchestrator(h, { key: 'orchestrator', beatMs: 0 }),
});
const Root = Native.component({
  name: 'NativeOrchestratorTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).startsWith(label)),
  );

test('native orchestrator picks the worker limit, expands a worker and runs to a summary', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(Locator.textOf(play.root.get(Locator.text('Ready to plan')))).toBe('Ready to plan');

      yield* play.fire(labelled('4'), 'press');
      expect(play.root.text()).toContain('up to 4 workers at once');

      const toggle = labelled('Check vaccine stock at each site, Waiting');
      yield* play.fire(toggle, 'press');
      expect(play.root.text()).toContain('Reading stock counts');

      yield* play.fire(labelled('Run'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Merged summary');
      expect(play.root.text()).toContain('1,840 invitations queued for Monday morning.');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
