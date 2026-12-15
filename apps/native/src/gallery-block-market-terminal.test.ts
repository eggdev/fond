import { Effect } from 'effect';
import { Locator, Play } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockMarketTerminal } from '@/src/gallery-block-market-terminal';
import { galleryRoot, labelled, runNative, wait } from '@/src/gallery-block-testing';

/** A watchlist row, whose label goes on with the live price. */
const row = (symbol: string) =>
  Locator.make(symbol, (root) =>
    Locator.elements(root).filter((n) =>
      String(n.props?.['accessibilityLabel']).startsWith(`${symbol}, `),
    ),
  );

const Root = galleryRoot('NativeMarketTerminalTest', (h) =>
  galleryBlockMarketTerminal(h)['block-market-terminal'](),
);

test('native market terminal switches watchlist symbol and places order', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Fernhill Health, Northbridge exchange');
      expect(play.root.text()).toContain('Order FERN');

      yield* play.fire(row('MDBK'), 'press');
      expect(play.root.text()).toContain('Order MDBK');

      yield* play.fire(labelled('Place buy order'), 'press');
      expect(play.root.all(labelled('Place buy order'))[0]?.props?.['accessibilityState']).toEqual({
        disabled: true,
        busy: true,
      });
      yield* wait(700);
      expect(play.root.text()).toContain('Buy 10 MDBK');
      expect(play.root.text()).toContain('Buy order for 10 MDBK filled.');
    }),
  ));

test('native market terminal shows loading, an error that retries and an empty state', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.all(labelled('Loading')).length).toBe(1);
      expect(play.root.text()).toContain('Could not load the listings. Try again.');
      expect(play.root.text()).toContain('No listings yet');

      yield* play.fire(labelled('Retry'), 'press');
      yield* wait(700);
      expect(play.root.all(labelled('Place buy order')).length).toBe(2);
    }),
  ));
