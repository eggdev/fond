import { expect, test } from 'bun:test';

import { blockAiChat } from '@repo/design-system/ui/web/block-ai-chat';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

const copied: string[] = [];

const Demo = Html.component({
  name: 'BlockAiChatTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    blockAiChat(h, {
      key: 'chat',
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
/** The nth match of a locator, counted from zero. */
const nth = (locator: Locator.Locator, n: number) =>
  Locator.make(`match ${n}`, (root) => {
    const found = Locator.all(root, locator)[n];
    return found === undefined ? [] : [found];
  });
const box = HtmlLocator.label('Message Fern');
const key = (k: string, shift = false) => ({ key: k, shift, composing: false });

type Typist = {
  readonly fire: (
    locator: Locator.Locator,
    event: string,
    payload?: unknown,
  ) => Effect.Effect<void, unknown>;
};

const ask = (play: Typist, text: string) =>
  Effect.gen(function* () {
    yield* play.fire(box, 'input', { value: text });
    yield* play.fire(box, 'keydown', key('Enter'));
  });

test('web chat opens on a finished answer with a thought, sources and citations', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.all(Locator.tag('header'))).toHaveLength(0);
      const text = play.root.text();
      expect(text.indexOf('How do we cut Monday no-shows at Harbour Street?')).toBeLessThan(
        text.indexOf('Monday no-shows, switch chat'),
      );
      expect(text).toContain('Monday no-shows');
      expect(text).toContain('How do we cut Monday no-shows at Harbour Street?');
      expect(text).toContain('Thought for 4 s');
      expect(text).not.toContain('The person wants fewer Monday no-shows');
      yield* play.click(button('Thought for 4 s'));
      expect(play.root.text()).toContain('The person wants fewer Monday no-shows');

      expect(play.root.text()).not.toContain('Reminder settings');
      yield* play.click(nth(button(/^Source 2/u), 0));
      expect(play.root.text()).toContain('No-shows in October');
    }),
  ));

test('web chat streams a reply to a new question, and Escape stops it where it is', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* ask(play, 'Which rooms are free on Wednesday?');
      expect(play.root.text()).toContain('Fern is thinking');
      expect(play.root.get(button('Stop the reply'))).toBeDefined();

      yield* TestClock.adjust('1100 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Fern is replying');

      yield* play.fire(box, 'keydown', key('Escape'));
      expect(play.root.text()).toContain('Stopped');
      expect(play.root.get(button('Send'))).toBeDefined();
    }),
  ));

test('web chat finishes a reply, copies it, and takes a rating', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* ask(play, 'Write a running-late text for patients');
      yield* TestClock.adjust('20 seconds');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Reply 1 to keep it or 2 to pick another time.');
      expect(play.root.all(button('Stop the reply'))).toHaveLength(0);

      const replies = play.root.all(button('Copy reply'));
      expect(replies.length).toBeGreaterThan(1);
      yield* play.click(nth(button('Copy reply'), 1));
      yield* TestHost.settle;
      expect(copied.at(-1)).toContain('Hi Priya, Dr. Osei is running late');
      expect(play.root.get(button('Copied: Copy reply'))).toBeDefined();
      yield* TestClock.adjust('2 seconds');
      yield* TestHost.settle;
      expect(play.root.all(button('Copied: Copy reply'))).toHaveLength(0);

      yield* play.click(nth(button('Good reply'), 1));
      expect(play.root.all(Locator.attr('aria-pressed', 'true'))).toHaveLength(1);
    }),
  ));

test('web chat edits a question and asks again, and a new chat starts empty', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button('Edit message'));
      const edit = HtmlLocator.label('Edit your message');
      yield* play.fire(edit, 'input', { value: 'Which rooms are free on Wednesday?' });
      yield* play.fire(edit, 'keydown', key('Enter'));
      yield* TestClock.adjust('20 seconds');
      yield* TestHost.settle;
      const text = play.root.text();
      expect(text).toContain('Which rooms are free on Wednesday?');
      expect(text).toContain('Three rooms sit empty on Wednesday afternoons');
      expect(text).not.toContain('How do we cut Monday no-shows');

      yield* play.click(button('New chat'));
      expect(play.root.text()).toContain('Ask Fern about bookings, rooms or patients');
    }),
  ));
