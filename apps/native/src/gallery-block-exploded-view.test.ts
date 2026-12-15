import { Effect } from 'effect';
import { Play } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockExplodedView } from '@/src/gallery-block-exploded-view';
import { galleryRoot, labelled, runNative, wait } from '@/src/gallery-block-testing';

const Root = galleryRoot('NativeExplodedViewTest', (h) =>
  galleryBlockExplodedView(h)['block-exploded-view'](),
);

test('native exploded view renders layers and jumps between steps', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Inside the takings screen');
      expect(play.root.text()).toContain(
        'Screen. The takings screen a clinic owner opens each morning.',
      );
      expect(play.root.text()).toContain('$4,820');

      yield* play.fire(labelled('Spread'), 'press');
      expect(play.root.text()).toContain('Spread. Five layers pull apart, each with its own job.');

      yield* play.fire(labelled('Chart'), 'press');
      expect(play.root.text()).toContain(
        'Chart. The chart gives each day a bar, so a slow day stands out.',
      );

      yield* play.fire(labelled('Together'), 'press');
      expect(play.root.text()).toContain(
        'Together. The layers close and the screen stands up again.',
      );
    }),
  ));

test('native exploded view shows loading, an error that retries and an empty state', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.all(labelled('Loading')).length).toBe(1);
      expect(play.root.text()).toContain('Could not load the takings. Try again.');
      expect(play.root.text()).toContain('Nothing on this screen yet');

      yield* play.fire(labelled('Retry'), 'press');
      yield* wait(700);
      expect(play.root.all(labelled('Together')).length).toBe(2);
    }),
  ));
