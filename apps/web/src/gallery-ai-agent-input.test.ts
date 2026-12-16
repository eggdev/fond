import { expect, test } from 'bun:test';

import * as AiAgentInput from '@repo/design-system/ui/web/ai-agent-input';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryAiAgentInput } from '@/src/gallery-ai-agent-input';

const DemoRoot = (name: 'ai-agent-input' | 'ai-agent-input-failing') =>
  Html.component({
    name: `GalleryAiAgentInputTest-${name}`,
    model: Schema.Null,
    message: UiSchema.TaggedEnum({}),
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryAiAgentInput(h)[name](),
  });

const FastEnhanceRoot = Html.component({
  name: 'FastAiAgentInputTest',
  model: Schema.Struct({ submitted: Schema.String }),
  message: UiSchema.TaggedEnum({ Submitted: { value: Schema.String } }),
}).make({
  init: () => ({ submitted: '' }),
  update: {
    Submitted: ($, { value }) => $.evolve({ submitted: value }),
  },
  view: (h, model) =>
    h.div.children(
      AiAgentInput.promptInput(h, {
        key: 'fast-agent-input',
        enhanceDelayMs: 40,
        onSubmit: ({ value }) => ({ _tag: 'Submitted' as const, value }),
      }),
      h.div.attr('data-submitted', 'true').children(model.submitted),
    ),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web ai-agent-input menu inserts skills, attachments, and switches models', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(DemoRoot('ai-agent-input'), {});
      const plus = HtmlLocator.role('button', { name: 'Add attachment or switch model' });
      const send = HtmlLocator.role('button', { name: 'Send' });

      expect(play.root.get(send).attrs?.['disabled']).toBe('');
      expect(play.root.get(plus).attrs?.['aria-expanded']).toBe('false');

      yield* play.click(plus);
      expect(play.root.get(plus).attrs?.['aria-expanded']).toBe('true');

      yield* play.click(HtmlLocator.role('menuitem', { name: 'Skills' }));
      yield* play.click(HtmlLocator.role('menuitem', { name: 'Code Review' }));
      expect(play.root.text()).toContain('/Code Review');
      expect(play.root.get(send).attrs?.['disabled']).toBeUndefined();

      yield* play.click(plus);
      yield* play.click(HtmlLocator.role('menuitem', { name: 'Add photos' }));
      expect(play.root.text()).toContain('photo-1.png');

      yield* play.click(HtmlLocator.role('button', { name: 'Remove photo-1.png' }));
      expect(play.root.text()).not.toContain('photo-1.png');

      yield* play.click(plus);
      const gpt = HtmlLocator.role('menuitemradio', { name: 'GPT-5.6' });
      expect(play.root.get(gpt).attrs?.['aria-checked']).toBe('false');
      yield* play.click(gpt);

      yield* play.click(plus);
      expect(play.root.get(gpt).attrs?.['aria-checked']).toBe('true');
      yield* play.click(plus);

      yield* play.click(HtmlLocator.role('button', { name: 'Remove Code Review' }));
      expect(play.root.text()).not.toContain('/Code Review');
      expect(play.root.get(send).attrs?.['disabled']).toBe('');
    }),
  ));

test('web ai-agent-input handles slash commands, enhance/stop/revert, and keyboard submit', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(FastEnhanceRoot, {});
      const editor = HtmlLocator.role('textbox', { name: 'Ask AI Agent' });

      yield* play.fire(editor, 'input', { value: '/de' });
      expect(play.root.get(HtmlLocator.role('listbox', { name: 'Skills' }))).toBeDefined();
      expect(play.root.text()).toContain('Deep Research');

      yield* play.fire(editor, 'keydown', { key: 'ArrowDown' });
      yield* play.fire(editor, 'keydown', { key: 'ArrowUp' });
      yield* play.fire(editor, 'keydown', { key: 'Enter' });
      expect(play.root.text()).toContain('/Deep Research');

      yield* play.fire(editor, 'input', { value: 'audit the auth module' });
      yield* play.click(HtmlLocator.role('button', { name: 'Enhance Prompt' }));
      expect(play.root.text()).toContain('Stop');

      yield* play.click(HtmlLocator.role('button', { name: 'Stop' }));
      expect(play.root.all(HtmlLocator.role('status'))).toHaveLength(1);
      expect(play.root.text()).toContain('Stopped. Your prompt is unchanged.');

      yield* play.click(HtmlLocator.role('button', { name: 'Enhance Prompt' }));
      yield* Effect.sleep(80);
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Revert');
      expect(play.root.get(editor).props?.['value']).toContain('This is an example prompt');

      yield* play.click(HtmlLocator.role('button', { name: 'Revert' }));
      expect(play.root.get(editor).props?.['value']).toBe('audit the auth module');
      expect(play.root.text()).toContain('/Deep Research');

      yield* play.fire(editor, 'keydown', { key: 'Enter', shiftKey: false });
      expect(play.root.text()).toContain('/Deep Research audit the auth module');
      expect(play.root.get(editor).props?.['value']).toBe('');
    }),
  ));

test('web ai-agent-input-failing shows error alert, retries on Try again, and clears on edit', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(DemoRoot('ai-agent-input-failing'), {});
      const editor = HtmlLocator.role('textbox', { name: 'Ask AI Agent' });

      yield* play.fire(editor, 'input', { value: 'write a haiku about rent' });
      yield* play.click(HtmlLocator.role('button', { name: 'Enhance Prompt' }));
      yield* Effect.sleep(200);
      yield* TestHost.settle;

      const alert = HtmlLocator.role('alert');
      expect(play.root.all(alert)).toHaveLength(1);
      expect(play.root.text()).toContain(
        'The prompt could not be enhanced. Your prompt is unchanged.',
      );
      expect(play.root.get(editor).props?.['value']).toBe('write a haiku about rent');

      yield* play.click(HtmlLocator.role('button', { name: 'Try again' }));
      yield* Effect.sleep(200);
      yield* TestHost.settle;
      expect(play.root.all(alert)).toHaveLength(1);
      expect(play.root.text()).toContain(
        'The prompt could not be enhanced. Your prompt is unchanged.',
      );

      yield* play.fire(editor, 'input', { value: 'write a haiku about rent now' });
      expect(play.root.all(alert)).toHaveLength(0);
    }),
  ));

test('web AiAgentInput and PromptInput are identical exports', () => {
  expect(AiAgentInput.promptInput).toBe(AiAgentInput.aiAgentInput);
});
