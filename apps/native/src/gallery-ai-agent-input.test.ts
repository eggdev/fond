import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as AiAgentInput from '@repo/design-system/ui/native/ai-agent-input';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryAiAgentInput } from '@/src/gallery-ai-agent-input';

const route = (name: 'ai-agent-input' | 'ai-agent-input-failing') => {
  const Inner = Native.component({
    name: `NativeGalleryAiAgentInputInner-${name}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryAiAgentInput(h)[name](),
  });
  return Native.component({
    name: `NativeGalleryAiAgentInputRoot-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};

const fastRoute = () => {
  const Inner = Native.component({
    name: 'NativeFastAiAgentInputInner',
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) =>
      AiAgentInput.promptInput(h, { key: 'native-fast-agent-input', enhanceDelayMs: 40 }),
  });
  return Native.component({
    name: 'NativeFastAiAgentInputRoot',
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};

const run = <A>(
  body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost | TestDevice.TestDevice>,
) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );

const byLabel = (label: string) =>
  Locator.make(`label=${label}`, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

test('native ai-agent-input toggles menu, adds skills and attachments, and switches model', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ai-agent-input'), {});
      yield* TestHost.settle;

      const plus = byLabel('Add attachment or switch model');
      const send = byLabel('Send');
      expect(play.root.get(send).props?.['accessibilityState']).toEqual({ disabled: true });

      yield* play.fire(plus, 'press');
      yield* TestHost.settle;
      expect(play.root.get(plus).props?.['accessibilityState']).toEqual({ expanded: true });

      yield* play.fire(byLabel('Skills'), 'press');
      yield* TestHost.settle;
      yield* play.fire(byLabel('Code Review'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('/Code Review');
      expect(play.root.get(send).props?.['accessibilityState']).toEqual({ disabled: false });

      yield* play.fire(plus, 'press');
      yield* TestHost.settle;
      yield* play.fire(byLabel('Attach files'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('document-1.md');

      yield* play.fire(byLabel('Remove document-1.md'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('document-1.md');

      yield* play.fire(plus, 'press');
      yield* TestHost.settle;
      yield* play.fire(byLabel('GPT-5.6'), 'press');
      yield* TestHost.settle;

      yield* play.fire(plus, 'press');
      yield* TestHost.settle;
      expect(play.root.get(byLabel('GPT-5.6')).props?.['accessibilityState']).toEqual({
        checked: true,
      });
    }),
  ));

test('native ai-agent-input supports slash selection, enhance/stop/revert, and send', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(fastRoute(), {});
      yield* TestHost.settle;

      const editor = byLabel('Ask AI Agent');
      yield* play.fire(editor, 'input', { value: '/de' });
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Deep Research');

      yield* play.fire(byLabel('Deep Research'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('/Deep Research');

      yield* play.fire(editor, 'input', { value: 'audit the auth module' });
      yield* TestHost.settle;

      yield* play.fire(byLabel('Enhance Prompt'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Stop');

      yield* play.fire(byLabel('Stop'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Stopped. Your prompt is unchanged.');

      yield* play.fire(byLabel('Enhance Prompt'), 'press');
      yield* Effect.sleep(80);
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Revert');

      yield* play.fire(byLabel('Revert'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('/Deep Research');

      yield* play.fire(byLabel('Send'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('/Deep Research');
    }),
  ));

test('native ai-agent-input-failing surfaces alert, retries, and clears notice on edit', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ai-agent-input-failing'), {});
      yield* TestHost.settle;

      const editor = byLabel('Ask AI Agent');
      yield* play.fire(editor, 'input', { value: 'write a haiku about rent' });
      yield* TestHost.settle;

      yield* play.fire(byLabel('Enhance Prompt'), 'press');
      yield* Effect.sleep(200);
      yield* TestHost.settle;
      expect(play.root.text()).toContain(
        'The prompt could not be enhanced. Your prompt is unchanged.',
      );

      yield* play.fire(byLabel('Try again'), 'press');
      yield* Effect.sleep(200);
      yield* TestHost.settle;
      expect(play.root.text()).toContain(
        'The prompt could not be enhanced. Your prompt is unchanged.',
      );

      yield* play.fire(editor, 'input', { value: 'write a haiku about rent now' });
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('The prompt could not be enhanced.');
    }),
  ));

test('native AiAgentInput and PromptInput are identical exports', () => {
  expect(AiAgentInput.promptInput).toBe(AiAgentInput.aiAgentInput);
});
