import { Effect } from 'effect';
import { Locator, Play } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockChoroplethExplorer } from '@/src/gallery-block-choropleth-explorer';
import { first, galleryRoot, labelled, runNative, wait } from '@/src/gallery-block-testing';

const Root = galleryRoot('NativeChoroplethExplorerTest', (h) =>
  galleryBlockChoroplethExplorer(h)['block-choropleth-explorer'](),
);

const starting = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).startsWith(label)),
  );

test('native choropleth explorer switches metrics, opens region clinics, and returns', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Service regions');
      expect(play.root.text()).toContain('17,301 bookings, last 30 days');
      expect(play.root.text()).toContain('Kestrel Down is highest, Oakhaven lowest.');

      yield* play.fire(first(starting('No-shows')), 'press');
      expect(play.root.text()).toContain('No-shows by region');
      expect(play.root.text()).toContain('Fenshore is highest, Nethercombe lowest.');

      yield* play.fire(starting('Brackenmoor:'), 'press');
      expect(play.root.text()).toContain('All regions');
      expect(play.root.text()).toContain('Copper Row');
      expect(play.root.text()).toContain('Heron Court');

      yield* play.fire(starting('All regions'), 'press');
      expect(play.root.text()).toContain('No-shows by region');
    }),
  ));

test('native choropleth explorer shows loading, an error that retries and an empty state', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.all(labelled('Loading')).length).toBe(1);
      expect(play.root.text()).toContain('Could not load the regions. Try again.');
      expect(play.root.text()).toContain('No regions yet');

      yield* play.fire(labelled('Retry'), 'press');
      yield* wait(700);
      expect(play.root.all(starting('Kestrel Down:')).length).toBe(2);
    }),
  ));
