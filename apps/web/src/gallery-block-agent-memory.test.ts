import { expect, test } from 'bun:test';

import { agentMemory } from '@repo/design-system/ui/web/block-agent-memory';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockAgentMemory } from '@/src/gallery-block-agent-memory';

const Demo = Html.component({
  name: 'BlockAgentMemoryTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAgentMemory(h)['block-agent-memory'](),
});

const Fast = Html.component({
  name: 'BlockAgentMemoryFast',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => agentMemory(h, { key: 'fast', wordMs: 0 }),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });

test('web memory filters by category, searches, edits, forgets and undoes', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('What Fern remembers');
      expect(play.root.text()).toContain('25%');
      expect(play.root.all(HtmlLocator.role('listitem')).length).toBeGreaterThan(7);

      yield* play.click(button(/^Work/u));
      expect(play.root.get(button(/^Work/u)).attrs?.['aria-pressed']).toBe('true');
      expect(play.root.text()).toContain('Runs the front desk');
      expect(play.root.text()).not.toContain('Prefers short replies');
      yield* play.click(button(/^All/u));

      yield* play.click(button('Search'));
      const search = HtmlLocator.role('textbox', { name: 'Search notes' });
      yield* play.fire(search, 'input', { value: 'knee' });
      expect(play.root.text()).toContain('Dr. Amara Osei');
      expect(play.root.text()).not.toContain('Prefers short replies');
      yield* play.fire(search, 'input', { value: 'zzz' });
      expect(play.root.text()).toContain('No notes match.');
      yield* play.click(button('Close search'));
      expect(play.root.text()).toContain('Prefers short replies');

      const edit = button('Edit note: Room 3 is kept free on Wednesdays for physiotherapy.');
      yield* play.click(edit);
      const editor = HtmlLocator.role('textbox', { name: 'Edit note' });
      yield* play.fire(editor, 'input', { value: 'Room 3 is kept free on Tuesdays.' });
      yield* play.click(button('Save'));
      expect(play.root.text()).toContain('Updated: Room 3 is kept free on Tuesdays.');

      yield* play.click(button('Forget note: Room 3 is kept free on Tuesdays.'));
      expect(play.root.text()).toContain('Forgot: Room 3 is kept free on Tuesdays.');
      expect(play.root.text()).toContain('21%');
      yield* play.click(button('Undo'));
      expect(play.root.text()).toContain('Restored: Room 3 is kept free on Tuesdays.');
    }),
  ));

test('web memory adds a note from the form and pauses the saved notes with the switch', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      const draft = HtmlLocator.role('textbox', { name: 'A note for Fern to remember' });
      yield* play.fire(draft, 'input', { value: 'Uses the blue pen for consent forms.' });
      yield* play.fire(HtmlLocator.role('form', { name: 'Add a note' }), 'submit', {});
      expect(play.root.text()).toContain('Saved: Uses the blue pen for consent forms.');
      expect(play.root.text()).toContain('Added by you today');

      yield* play.click(HtmlLocator.role('switch', { name: 'Use saved memories' }));
      expect(play.root.text()).toContain('Fern will not use your saved notes.');
      expect(play.root.text()).toContain('0%');
    }),
  ));

test('web memory writes the suggested note word by word and saves it', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Fast, {});
      yield* play.click(button(/^Save from today's chat/u));
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Saved: Books Friday follow-ups before 11 a.m.');
      expect(play.root.text()).toContain("From today's chat");
      expect(() => play.root.get(button(/^Save from today's chat/u))).toThrow();
    }),
  ));

test('web memory stops the suggested note and saves nothing', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button(/^Save from today's chat/u));
      expect(play.root.text()).toContain("Reading today's chat");
      yield* play.click(button(/^Reading today's chat/u));
      expect(play.root.text()).toContain('Stopped. Nothing was saved.');
      expect(play.root.text()).not.toContain('Saved:');
    }),
  ));
