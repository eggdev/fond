import { expect, test } from 'bun:test';

import { agentChat } from '@repo/design-system/ui/web/agent-chat';
import { imageGeneration } from '@repo/design-system/ui/web/image-generation';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryAgentChat } from '@/src/gallery-agent-chat';

const ChatRoot = Html.component({
  name: 'GalleryAgentChatTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryAgentChat(h)['agent-chat'](),
});

const FastChatRoot = Html.component({
  name: 'FastAgentChatTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => agentChat(h, { key: 'fast-chat', pace: 0 }),
});

const ImageGalleryRoot = Html.component({
  name: 'GalleryImageGenerationTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryAgentChat(h)['image-generation'](),
});

const SingleImageRoot = Html.component({
  name: 'SingleImageGenerationTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => imageGeneration(h, { key: 'single-image' }),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web agent chat switches tabs, submits prompts, and accepts suggestions', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(ChatRoot, {});
      expect(play.root.text()).toContain('Compare mint chip to last summer');
      expect(play.root.text()).toContain('Sales History');

      const suppliers = HtmlLocator.role('button', { name: 'Suppliers' });
      expect(play.root.get(suppliers).attrs?.['aria-pressed']).toBe('false');
      yield* play.click(suppliers);
      expect(play.root.get(suppliers).attrs?.['aria-pressed']).toBe('true');

      const suggestion = HtmlLocator.role('button', { name: 'Which flavor sold best in June?' });
      yield* play.click(suggestion);
      expect(play.root.text()).toContain('Which flavor sold best in June?');
    }),
  ));

test('web agent chat composer types and submits a custom prompt', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(FastChatRoot, {});
      for (const name of ['Flavors', 'Suppliers', 'New chat', 'History', 'More options']) {
        expect(play.root.all(HtmlLocator.role('button', { name }))).toHaveLength(0);
      }
      const input = HtmlLocator.role('textbox', { name: 'Chat prompt' });
      const send = HtmlLocator.role('button', { name: 'Send' });

      expect(play.root.get(send).attrs?.['disabled']).toBe('');
      yield* play.fire(input, 'input', { value: 'Compare vanilla to pistachio' });
      expect(play.root.get(send).attrs?.['disabled']).toBeUndefined();
      yield* play.click(send);
      expect(play.root.text()).toContain('Compare vanilla to pistachio');
    }),
  ));

test('web image generation renders shimmer, progress, and revealed states', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(ImageGalleryRoot, {});
      expect(play.root.text()).toContain('Generating image');
      expect(play.root.text()).toContain('Rendering \u00B7 64%');
      expect(play.root.text()).toContain('Image ready');
      expect(play.root.all(HtmlLocator.role('progressbar'))).toHaveLength(1);
    }),
  ));

test('web image generation transitions through shimmer, progress, reveal, and regenerate', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(SingleImageRoot, {});
      expect(play.root.text()).toContain('Generating image');

      yield* play.click(HtmlLocator.role('button', { name: 'Render' }));
      expect(play.root.text()).toContain('Rendering \u00B7 35%');
      expect(play.root.get(HtmlLocator.role('progressbar')).attrs?.['aria-valuenow']).toBe('35');

      yield* play.click(HtmlLocator.role('button', { name: 'Reveal' }));
      expect(play.root.text()).toContain('Image ready');
      expect(play.root.text()).toContain('Generated');

      yield* play.click(HtmlLocator.role('button', { name: 'Regenerate' }));
      expect(play.root.text()).toContain('Generating image');
    }),
  ));
