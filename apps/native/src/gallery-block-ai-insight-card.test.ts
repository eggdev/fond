import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockAiInsightCard } from '@/src/gallery-block-ai-insight-card';

const Inner = Native.component({
  name: 'NativeInsightCardInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAiInsightCard(h)['block-ai-insight-card'](),
});
const Root = Native.component({
  name: 'NativeInsightCardTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).startsWith(label)),
  );
const plot = labelled('Booked visits by day');

const provide = Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'));

test('native insight card explains the figure word by word and answers a follow-up', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('1,284');
      expect(play.root.text()).not.toContain('What moved it');

      yield* play.fire(labelled('Explain why booked visits moved'), 'press');
      expect(play.root.text()).toContain('What moved it');
      yield* TestClock.adjust('300 millis');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Fewer missed slots from Tuesday');
      yield* TestClock.adjust('8 seconds');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Reminder texts went out a day earlier');
      expect(play.root.text()).toContain('+64');
      expect(play.root.text()).toContain('-23');

      yield* play.fire(labelled('Will it last?'), 'press');
      yield* TestClock.adjust('4 seconds');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Mill Lane has booked its evening slots two weeks ahead.');

      yield* play.fire(labelled('Hide the explanation'), 'press');
      expect(play.root.text()).not.toContain('What moved it');
    }).pipe(Effect.scoped, Effect.provide(provide)),
  );
});

test('native insight card reads a day under the finger and steps through days for a screen reader', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.get(plot).props?.['accessibilityValue']).toEqual({
        text: 'No day selected',
      });

      yield* play.fire(plot, 'pointerMove', { offsetX: 150, offsetY: 40 });
      expect(play.root.get(plot).props?.['accessibilityValue']).toEqual({
        text: 'Thu: 226 visits, last week 160',
      });
      expect(play.root.text()).toContain('This week');

      yield* play.fire(plot, 'accessibilityAction', { actionName: 'increment' });
      expect(play.root.get(plot).props?.['accessibilityValue']).toEqual({
        text: 'Fri: 220 visits, last week 177',
      });

      yield* play.fire(plot, 'pointerLeave', {});
      expect(play.root.get(plot).props?.['accessibilityValue']).toEqual({
        text: 'No day selected',
      });
    }).pipe(Effect.scoped, Effect.provide(provide)),
  );
});

test('native insight card stops the explanation with Stop and keeps what had arrived', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(labelled('Explain why booked visits moved'), 'press');
      yield* TestClock.adjust('500 millis');
      yield* TestHost.settle;
      yield* play.fire(labelled('Stop explaining'), 'press');
      const stopped = play.root.text();
      yield* TestClock.adjust('8 seconds');
      yield* TestHost.settle;
      expect(play.root.text()).toBe(stopped);
      expect(play.root.text()).not.toContain('Mill Lane opened evening slots');
    }).pipe(Effect.scoped, Effect.provide(provide)),
  );
});
