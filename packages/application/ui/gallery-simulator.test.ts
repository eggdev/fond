import { expect, test } from 'bun:test';

import { simulator } from '@repo/application/ui/gallery-simulator';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

const Intent = UiSchema.TaggedEnum({
  Saved: { text: Schema.String },
  Streamed: { left: Schema.Number },
});

/** A notes list whose server saves a note in 500 ms and streams a reply a word every 100 ms. */
const notes = simulator({
  name: 'GallerySimulatorTest',
  data: Schema.Struct({ notes: Schema.Array(Schema.String), reply: Schema.String }),
  intent: Intent,
  delayMs: (intent) => (intent._tag === 'Saved' ? 500 : 100),
  asked: (data, intent) => (intent._tag === 'Streamed' ? { ...data, reply: '' } : data),
  answer: (data, intent) =>
    Intent.match(intent, {
      Saved: ({ text }) => ({ data: { ...data, notes: [...data.notes, text] } }),
      Streamed: ({ left }) => ({
        data: { ...data, reply: `${data.reply}word `.trimStart() },
        next: left > 1 ? Intent.Streamed({ left: left - 1 }) : undefined,
      }),
    }),
});

const Demo = Html.component(notes.spec).make({
  ...notes.state,
  view: (h, model) =>
    h.div.children(
      h.button
        .attr('type', 'button')
        .attr('aria-busy', notes.pending(model, (i) => i._tag === 'Saved') ? 'true' : 'false')
        .on('click', notes.ask(Intent.Saved({ text: `Note ${model.data.notes.length + 1}` })))
        .children('Save'),
      h.button
        .attr('type', 'button')
        .on('click', notes.ask(Intent.Streamed({ left: 3 })))
        .children('Reply'),
      h.p.children(`Notes: ${model.data.notes.join(', ') || 'none'}`),
      h.p.children(`Reply: ${model.data.reply.trim() || 'none'}`),
    ),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const button = (name: string) => HtmlLocator.role('button', { name });

test('the simulator answers an intent after its delay, and the intent is pending until then', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {
        initial: { notes: ['Groceries'], reply: '' },
      });
      yield* play.click(button('Save'));
      expect(play.root.get(button('Save')).attrs?.['aria-busy']).toBe('true');
      expect(play.root.text()).toContain('Notes: Groceries');

      yield* TestClock.adjust('499 millis');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Note 2');

      yield* TestClock.adjust('1 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Notes: Groceries, Note 2');
      expect(play.root.get(button('Save')).attrs?.['aria-busy']).toBe('false');
    }),
  ));

test('two intents in flight are each answered once, in the order they were asked', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, { initial: { notes: [], reply: '' } });
      yield* play.click(button('Save'));
      yield* play.click(button('Save'));
      yield* TestClock.adjust('500 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Notes: Note 1, Note 1');
      expect(play.root.get(button('Save')).attrs?.['aria-busy']).toBe('false');
    }),
  ));

test('an answer that chains an intent plays a stream out a step at a time', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, { initial: { notes: [], reply: 'old' } });
      yield* play.click(button('Reply'));
      expect(play.root.text()).toContain('Reply: none');

      yield* TestClock.adjust('100 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Reply: word');
      expect(play.root.text()).not.toContain('word word');

      yield* TestClock.adjust('200 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Reply: word word word');

      yield* TestClock.adjust('1 second');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('word word word word');
    }),
  ));
