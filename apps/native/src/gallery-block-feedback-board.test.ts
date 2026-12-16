import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockFeedbackBoard } from '@/src/gallery-block-feedback-board';

const Inner = Native.component({
  name: 'NativeFeedbackBoardInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockFeedbackBoard(h)['block-feedback-board'](),
});

const Root = Native.component({
  name: 'NativeFeedbackBoardTest',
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

test('native feedback board votes, comments, and posts a new request', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Requests from clinics');
      expect(play.root.text()).toContain("Two-way sync with the clinic's own calendar");

      yield* play.fire(labelled("Vote for Two-way sync with the clinic's own calendar"), 'press');
      expect(play.root.text()).toContain('419');

      yield* play.fire(
        labelled("Read comments on Two-way sync with the clinic's own calendar"),
        'press',
      );
      expect(play.root.text()).toContain('We keep two calendars at Mill Lane today.');

      yield* play.fire(
        labelled("Add a comment on Two-way sync with the clinic's own calendar"),
        'input',
        { value: 'Big help for us too' },
      );
      yield* play.fire(labelled('Comment'), 'press');
      expect(play.root.text()).toContain('Big help for us too');

      yield* play.fire(labelled('New request'), 'press');
      yield* play.fire(labelled('Your idea'), 'input', { value: 'SMS reminders in Spanish' });
      yield* play.fire(labelled('Post idea'), 'press');
      expect(play.root.text()).toContain('SMS reminders in Spanish');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
