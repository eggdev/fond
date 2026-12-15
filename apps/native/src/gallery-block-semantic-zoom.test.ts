import { Effect } from 'effect';
import { Play } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockSemanticZoom } from '@/src/gallery-block-semantic-zoom';
import { galleryRoot, labelled, runNative, wait } from '@/src/gallery-block-testing';

const Root = galleryRoot('NativeSemanticZoomTest', (h) =>
  galleryBlockSemanticZoom(h)['block-semantic-zoom'](),
);

test('native semantic zoom zooms, flies into teams, and runs tour', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Fernhill at every scale');
      expect(play.root.text()).toContain('1.0x');

      yield* play.fire(labelled('Zoom in'), 'press');
      expect(play.root.text()).toContain('1.4x');

      yield* play.fire(labelled('Take the tour'), 'press');
      expect(play.root.text()).toContain('Stop tour');
      expect(play.root.text()).toContain('Platform');
    }),
  ));

test('native semantic zoom shows loading, an error that retries and an empty state', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.all(labelled('Loading')).length).toBe(1);
      expect(play.root.text()).toContain('Could not load the work. Try again.');
      expect(play.root.text()).toContain('No work on the map yet');

      yield* play.fire(labelled('Retry'), 'press');
      yield* wait(700);
      expect(play.root.all(labelled('Take the tour')).length).toBe(2);
    }),
  ));
