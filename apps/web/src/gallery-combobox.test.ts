import { expect, test } from 'bun:test';

import { combobox } from '@repo/design-system/ui/web/combobox';
import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

const options = [
  { value: 'next', label: 'Next.js' },
  { value: 'astro', label: 'Astro' },
];
const Root = Html.component({
  name: 'ComboboxStatesTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.div.children(
      combobox(h, { key: 'starter', label: 'Starter', error: 'Choose a starter.', options }),
      combobox(h, { key: 'team', label: 'Team', defaultValue: 'next', disabled: true, options }),
    ),
});

test('a combobox draws its name, says what is wrong, and stays shut while disabled', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Root, {});
        const text = play.root.text();
        expect(text).toContain('Starter');
        expect(text).toContain('Team');
        // The error: the trigger is invalid and described by the alert under it.
        const starter = play.root.get(HtmlLocator.role('combobox', { name: 'Starter: Select…' }));
        expect(starter.attrs?.['aria-invalid']).toBe('true');
        const alert = Locator.all(play.root.container, Locator.attr('role', 'alert'));
        expect(alert.map((node) => Locator.textOf(node))).toEqual(['Choose a starter.']);
        expect(alert[0]?.attrs?.['id']).toBe(starter.attrs?.['aria-describedby']);
        // The disabled one keeps its pick and does not open.
        const team = HtmlLocator.role('combobox', { name: 'Team: Next.js' });
        yield* play.expect(team).toBeDisabled();
        expect(Locator.all(play.root.container, HtmlLocator.role('listbox'))).toHaveLength(0);
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});
