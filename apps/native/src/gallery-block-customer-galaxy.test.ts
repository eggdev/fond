import { Effect } from 'effect';
import { Locator, Play } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockCustomerGalaxy } from '@/src/gallery-block-customer-galaxy';
import { first, galleryRoot, labelled, runNative, wait } from '@/src/gallery-block-testing';

const Root = galleryRoot('NativeCustomerGalaxyTest', (h) =>
  galleryBlockCustomerGalaxy(h)['block-customer-galaxy'](),
);

const starting = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).startsWith(label)),
  );

test('native customer galaxy groups accounts, flies into cluster, and switches rank', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Every account at a glance');
      expect(play.root.text()).toContain('$413,874');
      expect(play.root.text()).toContain('1,800');
      expect(play.root.text()).toContain('1,800 accounts in 3 clusters by plan.');

      yield* play.fire(starting('Group $200,740 a month'), 'press');
      expect(play.root.text()).toContain('Group: 233 accounts, $200,740 a month.');

      yield* play.fire(first(labelled('Health')), 'press');
      expect(play.root.text()).toContain('1,800 accounts in 4 clusters by health.');

      yield* play.fire(first(labelled('Accounts')), 'press');
      expect(play.root.text()).toContain('936');
    }),
  ));

test('native customer galaxy shows loading, an error that retries and an empty state', () =>
  runNative(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.all(labelled('Loading')).length).toBe(1);
      expect(play.root.text()).toContain('Could not load the accounts. Try again.');
      expect(play.root.text()).toContain('No accounts yet');

      yield* play.fire(labelled('Retry'), 'press');
      yield* wait(700);
      expect(play.root.all(labelled('Zoom in')).length).toBe(2);
    }),
  ));
