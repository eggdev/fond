import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryIxText } from '@/src/gallery-ix-text';

type DemoName = 'ix-icon-morph' | 'ix-streaming-text' | 'ix-text-reveal' | 'ix-typing-indicator';

const route = (name: DemoName) =>
  Html.component({
    name: `GalleryIxTextTest-${name}`,
    model: Schema.Null,
    message: UiSchema.TaggedEnum({}),
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryIxText(h)[name](),
  });

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web ix-icon-morph toggles aria-pressed and accessible name, and respects disabled', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-icon-morph'), {});
      const playBtn = HtmlLocator.role('button', { name: 'Play' });
      const pauseBtn = HtmlLocator.role('button', { name: 'Pause' });
      expect(play.root.get(playBtn).attrs?.['aria-pressed']).toBe('false');
      expect(play.root.all(pauseBtn)).toHaveLength(1);

      yield* play.click(playBtn);
      expect(play.root.all(pauseBtn)).toHaveLength(2);
      expect(play.root.all(pauseBtn).every((node) => node.attrs?.['aria-pressed'] === 'true')).toBe(
        true,
      );

      const disabled = Locator.make('disabled morph', (root) =>
        Locator.elements(root).filter((node) => node.attrs?.['disabled'] !== undefined),
      );
      expect(play.root.all(disabled)).toHaveLength(1);
    }),
  ));

test('web ix-streaming-text streams incrementally, skips to completion, and replays', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-streaming-text'), {});
      const firstGroup = HtmlLocator.role('group', { name: 'Checklist answer' });
      expect(play.root.get(firstGroup).attrs?.['aria-busy']).toBe('true');

      yield* Effect.sleep(120);
      expect(play.root.text()).toContain('Start');

      const skipButtons = play.root.all(HtmlLocator.role('button', { name: 'Skip to the end' }));
      expect(skipButtons).toHaveLength(2);
      yield* play.click(
        Locator.make('first skip', (root) =>
          Locator.elements(root)
            .filter((node) => node.attrs?.['aria-label'] === 'Skip to the end')
            .slice(0, 1),
        ),
      );
      expect(play.root.get(firstGroup).attrs?.['aria-busy']).toBe('false');
      expect(play.root.text()).toContain('Finished streams: 1');

      const replayBtn = HtmlLocator.role('button', { name: 'Replay Checklist answer' });
      expect(play.root.all(replayBtn)).toHaveLength(1);
      yield* play.click(replayBtn);
      expect(play.root.get(firstGroup).attrs?.['aria-busy']).toBe('true');
    }),
  ));

test('web ix-text-reveal renders staggered units and increments generation on replay', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-text-reveal'), {});
      expect(play.root.text()).toContain(
        'A calm, well lit lobby greets every visitor at the door.',
      );
      expect(play.root.text()).toContain('Quiet hours begin at ten');

      const revealed = Locator.make('revealed nodes', (root) =>
        Locator.elements(root).filter((node) => node.attrs?.['data-state'] === 'revealed'),
      );
      expect(play.root.all(revealed)).toHaveLength(2);
      expect(play.root.all(revealed)[0]?.attrs?.['data-generation']).toBe('0');

      yield* play.click(HtmlLocator.role('button', { name: 'Replay words' }));
      expect(play.root.all(revealed)[0]?.attrs?.['data-generation']).toBe('1');
    }),
  ));

test('web ix-typing-indicator updates typist roster and announces via role=status', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-typing-indicator'), {});
      const status = HtmlLocator.role('status');
      expect(play.root.get(status).attrs?.['aria-live']).toBe('polite');

      yield* play.click(HtmlLocator.role('button', { name: 'Ada types' }));
      expect(play.root.text()).toContain('Ada is typing');

      yield* play.click(HtmlLocator.role('button', { name: 'Ben types' }));
      expect(play.root.text()).toContain('Ada and Ben are typing');

      yield* play.click(HtmlLocator.role('button', { name: 'Cleo types' }));
      expect(play.root.text()).toContain('Ada, Ben and 1 other are typing');

      yield* Effect.sleep(90);
      expect(Locator.textOf(play.root.get(status))).toContain('Ada, Ben and 1 other are typing');

      yield* play.click(HtmlLocator.role('button', { name: 'Reset' }));
      yield* Effect.sleep(90);
      expect(Locator.textOf(play.root.get(status))).toBe('');
      expect(play.root.text()).not.toContain('Ada, Ben and 1 other are typing');
    }),
  ));
