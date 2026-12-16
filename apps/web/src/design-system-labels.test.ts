import { expect, test } from 'bun:test';

import { combobox } from '@repo/design-system/ui/web/combobox';
import { commandSearch } from '@repo/design-system/ui/web/command-search';
import { field } from '@repo/design-system/ui/web/field';
import { inlineEdit } from '@repo/design-system/ui/web/inline-edit';
import { input } from '@repo/design-system/ui/web/input';
import { inputCopy } from '@repo/design-system/ui/web/input-copy';
import { notification } from '@repo/design-system/ui/web/notification';
import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

const Message = UiSchema.TaggedEnum({
  Picked: { value: Schema.String },
  Dismissed: {},
  Renamed: { value: Schema.String },
});
const options = [
  { value: 'oak', label: 'Oak' },
  { value: 'ash', label: 'Ash' },
];
/** Each generic word passed in German, and a combobox whose pick the parent owns. */
const Root = Html.component({
  name: 'LabelsTest',
  model: Schema.Struct({ wood: Schema.String, dismissed: Schema.Boolean }),
  message: Message,
}).make({
  init: () => ({ wood: 'oak', dismissed: false }),
  update: {
    Picked: ($, { value }) => $.evolve({ wood: value }),
    Dismissed: ($) => $.evolve({ dismissed: true }),
    Renamed: ($) => $.model,
  },
  view: (h, model) =>
    h.div.children(
      combobox(h, {
        key: 'wood',
        label: 'Holz',
        options,
        value: model.wood,
        placeholder: 'Holz wählen',
        onChange: (value) => Message.Picked({ value }),
      }),
      h.p.children(`Picked: ${model.wood || 'none'}`),
      commandSearch(h, {
        key: 'search',
        label: 'Aufgaben suchen',
        suggestions: ['Lieferanten finden'],
        labels: {
          suggestions: 'Vorschläge',
          clear: 'Suche leeren',
          noResults: 'Nichts gefunden',
          noResultsHint: 'Andere Wörter versuchen',
        },
      }),
      notification(h, {
        title: 'Sync failed',
        onDismiss: () => Message.Dismissed(),
        labels: { dismiss: 'Schließen' },
      }),
      field(h, {
        label: 'Spitzname',
        optional: true,
        labels: { optional: '(freiwillig)' },
        children: input(h),
      }),
      inlineEdit(h, {
        key: 'title',
        value: 'Plan',
        onConfirm: (value) => Message.Renamed({ value }),
        labels: { confirm: 'Bestätigen', cancel: 'Abbrechen' },
      }),
      inputCopy(h, {
        key: 'key',
        label: 'API-Schlüssel',
        value: 'sk_1',
        labels: { copy: 'Kopieren' },
      }),
    ),
});

const run = (effect: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(effect).pipe(Effect.provide(TestHost.layer())));

test('the generic words of the core components take the caller labels', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Root, {});
      yield* play.expect(HtmlLocator.role('textbox', { name: 'Aufgaben suchen' })).toExist();
      // The search box's name stays drawn above it, and no placeholder repeats it.
      yield* play.expect(Locator.text('Aufgaben suchen')).toExist();
      expect(
        play.root.get(HtmlLocator.role('textbox', { name: 'Aufgaben suchen' })).attrs?.[
          'placeholder'
        ],
      ).toBeUndefined();
      yield* play.expect(HtmlLocator.role('listbox', { name: 'Vorschläge' })).toExist();
      yield* play.expect(HtmlLocator.role('button', { name: 'Schließen' })).toExist();
      expect(play.root.text()).toContain('(freiwillig)');
      yield* play.expect(HtmlLocator.role('button', { name: 'Kopieren' })).toExist();
      yield* play.expect(HtmlLocator.role('textbox', { name: 'API-Schlüssel' })).toExist();
      yield* play.click(HtmlLocator.role('button', { name: 'Schließen' }));
      // A query that finds nothing shows the caller's words, and the clear button speaks theirs.
      yield* play.type(HtmlLocator.role('textbox', { name: 'Aufgaben suchen' }), 'zzz');
      expect(play.root.text()).toContain('Nichts gefunden');
      expect(play.root.text()).toContain('Andere Wörter versuchen');
      yield* play.expect(HtmlLocator.role('button', { name: 'Suche leeren' })).toExist();
      // An inline edit, once open, names its buttons in the caller's words.
      yield* play.click(HtmlLocator.role('button', { name: 'Plan' }));
      yield* play.expect(HtmlLocator.role('button', { name: 'Bestätigen' })).toExist();
      yield* play.expect(HtmlLocator.role('button', { name: 'Abbrechen' })).toExist();
    }),
  ));

test('a combobox the parent controls names itself with its label and reports each pick', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Root, {});
      const trigger = play.root.get(HtmlLocator.role('combobox'));
      expect(trigger.attrs?.['aria-label']).toBe('Holz: Oak');
      yield* play.click(HtmlLocator.role('combobox'));
      yield* play.click(HtmlLocator.role('option', { name: 'Ash' }));
      expect(play.root.text()).toContain('Picked: ash');
      expect(play.root.get(HtmlLocator.role('combobox')).attrs?.['aria-label']).toBe('Holz: Ash');
      expect(Locator.all(play.root.container, Locator.text('Oak'))).toHaveLength(0);
    }),
  ));
