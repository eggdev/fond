import { expect, test } from 'bun:test';

import { blockAiComposer } from '@repo/design-system/ui/web/block-ai-composer';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

const copied: string[] = [];

const Demo = Html.component({
  name: 'BlockAiComposerTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    blockAiComposer(h, {
      key: 'composer',
      writeText: (value) => {
        copied.push(value);
        return Promise.resolve();
      },
    }),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });
const box = HtmlLocator.label('Message Fern');
const key = (k: string, shift = false) => ({ key: k, shift, composing: false });
const typed = (value: string) => ({ value, selectionStart: value.length });

type Typist = {
  readonly fire: (
    locator: Locator.Locator,
    event: string,
    payload?: unknown,
  ) => Effect.Effect<void, unknown>;
};
const type = (play: Typist, value: string) => play.fire(box, 'input', typed(value));

test('web composer fills the box from a suggestion and lists commands and people as you type', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('What should Fern help with today?');
      expect(play.root.get(button('Extended thinking')).attrs?.['aria-pressed']).toBe('true');

      yield* play.click(button("Summarise Priya Nair's last three visits"));
      yield* play.fire(box, 'keydown', key('Enter'));
      expect(play.root.text()).toContain("You asked Summarise Priya Nair's last three visits");
      yield* play.fire(box, 'keydown', key('Escape'));

      yield* type(play, '/dr');
      expect(play.root.get(HtmlLocator.role('listbox', { name: 'Commands' }))).toBeDefined();
      yield* play.fire(box, 'keydown', key('Enter'));
      expect(play.root.all(HtmlLocator.role('listbox', { name: 'Commands' }))).toHaveLength(0);

      yield* type(play, 'Ask @pri');
      expect(play.root.get(HtmlLocator.role('option', { name: /Priya Nair/u }))).toBeDefined();
      yield* play.fire(box, 'keydown', key('ArrowDown'));
      yield* play.fire(box, 'keydown', key('Escape'));
      expect(
        play.root.all(HtmlLocator.role('listbox', { name: 'People and places' })),
      ).toHaveLength(0);
    }),
  ));

test('web composer streams a reply, stops it with Escape and starts a new request', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* type(play, 'Which rooms are free on Wednesday?');
      yield* play.fire(box, 'keydown', key('Enter'));
      expect(play.root.text()).toContain('You asked Which rooms are free on Wednesday?');
      expect(play.root.text()).toContain('Fern is thinking');

      yield* TestClock.adjust('1 second');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Fern is replying');
      yield* play.fire(box, 'keydown', key('Escape'));
      expect(play.root.text()).toContain('Stopped.');

      yield* play.click(button('New request'));
      expect(play.root.all(button('New request'))).toHaveLength(0);
      expect(play.root.text()).toContain("Draft a running-late text for Dr. Osei's patients");
    }),
  ));

test('web composer finishes a reply and copies it, and dictation adds a sample phrase', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* type(play, 'Draft a running-late message');
      yield* play.fire(box, 'keydown', key('Enter'));
      yield* TestClock.adjust('10 seconds');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Your visit is still on.');

      yield* play.click(button('Copy reply'));
      yield* TestHost.settle;
      expect(copied.at(-1)).toContain('Dr. Osei is running about 20 minutes late today.');
      expect(play.root.get(button('Copied: Copy reply'))).toBeDefined();

      yield* play.click(button('Dictate'));
      expect(play.root.text()).toContain('Listening');
      yield* play.click(button('Stop dictating'));
      yield* play.click(button('Web search'));
      expect(play.root.all(Locator.attr('aria-pressed', 'true')).length).toBeGreaterThan(1);
    }),
  ));
