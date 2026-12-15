import { Effect } from 'effect';
import { Locator, Play } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockLineReplay } from '@/src/gallery-block-line-replay';
import { galleryRoot, labelled, runNative, wait } from '@/src/gallery-block-testing';

const Root = galleryRoot('NativeLineReplayTest', (h) =>
  galleryBlockLineReplay(h)['block-line-replay'](),
);

const including = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).includes(label)),
  );

test('native line replay jumps to key moments and changes speed', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Booking page, Thursday replay');
      expect(play.root.text()).toContain('00:00');

      yield* play.fire(including('Reminder texts sent'), 'press');
      expect(play.root.text()).toContain('07:10');
      expect(play.root.text()).toContain('372');

      yield* play.fire(labelled('2x speed'), 'press');
      yield* play.fire(labelled('Play'), 'press');
      expect(play.root.all(labelled('Pause')).length).toBe(1);
      yield* play.fire(labelled('Pause'), 'press');
    }),
  ));

test('native line replay shows loading, an error that retries and an empty state', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.all(labelled('Loading')).length).toBe(1);
      expect(play.root.text()).toContain('Could not load the visits. Try again.');
      expect(play.root.text()).toContain('No visits yet today');

      yield* play.fire(labelled('Retry'), 'press');
      yield* wait(700);
      expect(play.root.all(labelled('Play')).length).toBe(2);
    }),
  ));
