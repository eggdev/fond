import { expect, test } from 'bun:test';

import { button } from '@repo/design-system/ui/web/button';
import { Effect, Layer, Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';
import { Plus } from 'lucide';

const Row = Html.component({
  name: 'ButtonNameTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.div.children(
      button(h, { label: 'Install', accessibleName: 'Install Linear' }),
      button(h, { label: 'Install', accessibleName: 'Install Figma' }),
      button(h, { label: 'Open' }),
      button(h, { label: 'Save', type: 'submit' }),
      button(h, { label: 'Add', icon: Plus }),
      button(h, { label: 'Saving', icon: Plus, loading: true }),
    ),
});

test('only a submit button triggers native form submission', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Row, {});
      const save = play.root.get(HtmlLocator.role('button', { name: 'Save' }));
      const open = play.root.get(HtmlLocator.role('button', { name: 'Open' }));
      expect(save.attrs?.['type']).toBe('submit');
      expect(open.attrs?.['type']).toBe('button');
    }).pipe(Effect.scoped, Effect.provide(TestHost.layer())),
  );
});

test('repeated web buttons take their own accessible name and keep the visible label', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Row, {});
      const linear = play.root.get(HtmlLocator.role('button', { name: 'Install Linear' }));
      const figma = play.root.get(HtmlLocator.role('button', { name: 'Install Figma' }));
      expect(linear.attrs?.['aria-label']).toBe('Install Linear');
      expect(figma.attrs?.['aria-label']).toBe('Install Figma');
      const open = play.root.get(HtmlLocator.role('button', { name: 'Open' }));
      expect(open.attrs?.['aria-label']).toBeUndefined();
    }).pipe(Effect.scoped, Effect.provide(Layer.mergeAll(TestHost.layer()))) as Effect.Effect<
      void,
      unknown,
      never
    >,
  );
});

test('a web button draws its icon before the label, and a spinner takes its place while loading', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Row, {});
      const add = play.root.get(HtmlLocator.role('button', { name: 'Add' }));
      const [icon, label] = add.children ?? [];
      expect(icon?.tag).toBe('svg');
      expect(icon?.attrs?.['width']).toBe('16');
      expect(icon?.attrs?.['aria-hidden']).toBe('true');
      expect(label?.text).toBe('Add');
      const saving = play.root.get(HtmlLocator.role('button', { name: 'Saving' }));
      expect(saving.attrs?.['aria-busy']).toBe('true');
      expect(saving.children).toHaveLength(2);
      const spinner = saving.children?.[0];
      expect(spinner?.attrs?.['width']).not.toBe('16');
    }).pipe(Effect.scoped, Effect.provide(Layer.mergeAll(TestHost.layer()))) as Effect.Effect<
      void,
      unknown,
      never
    >,
  );
});
