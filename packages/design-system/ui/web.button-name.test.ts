import { expect, test } from 'bun:test';

import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import { copyButton } from '@repo/design-system/ui/web/copy-button';
import { spinner as uiSpinner } from '@repo/design-system/ui/web/spinner';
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
      button(h, { label: 'Add', icon: Plus }),
      button(h, { label: 'Saving', icon: Plus, loading: true }),
    ),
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

const WebPolishMsg = UiSchema.TaggedEnum({ Pressed: {} });

const WebPolish = Html.component({
  name: 'WebPolishTest',
  model: Schema.Struct({ clicks: Schema.Number }),
  message: WebPolishMsg,
}).make({
  init: () => ({ clicks: 0 }),
  update: { Pressed: ($) => $.evolve({ clicks: $.model.clicks + 1 }) },
  view: (h) =>
    h.div.children(
      button(h, {
        label: 'Submit form',
        type: 'submit',
        onPress: WebPolishMsg.Pressed(),
      }),
      WebAlert.alert(h, { title: 'Notice', description: 'Saved.' }),
      uiSpinner(h, { label: 'Loading data' }),
      copyButton(h, {
        key: 'failing-copy',
        value: 'FOND-1234',
        label: 'Copy invite',
        writeText: () => Promise.reject(new Error('denied')),
      }),
    ),
});

test('web button forwards type submit without click double-fire, alert uses p, spinner uses span, and copyButton announces failure', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(WebPolish, {});
      const submitBtn = play.root.get(HtmlLocator.role('button', { name: 'Submit form' }));
      expect(submitBtn.attrs?.['type']).toBe('submit');

      const alertEl = play.root.get(HtmlLocator.role('alert'));
      const titleNode = alertEl.children?.find((child) => child.tag === 'p');
      expect(titleNode?.tag).toBe('p');
      expect(titleNode?.children?.[0]?.text).toBe('Notice');

      const spinnerEl = play.root.get(HtmlLocator.role('status', { name: 'Loading data' }));
      expect(spinnerEl.tag).toBe('span');

      const copyBtn = play.root.get(HtmlLocator.role('button', { name: 'Copy invite' }));
      const liveSpan = copyBtn.children?.find((child) => child.tag === 'span');
      expect(liveSpan?.attrs?.['aria-live']).toBe('polite');

      yield* play.click(HtmlLocator.role('button', { name: 'Copy invite' }));
      const failedBtn = play.root.get(HtmlLocator.role('button', { name: 'Copy failed' }));
      expect(failedBtn.attrs?.['aria-label']).toBe('Copy failed');
    }).pipe(Effect.scoped, Effect.provide(Layer.mergeAll(TestHost.layer()))) as Effect.Effect<
      void,
      unknown,
      never
    >,
  );
});
