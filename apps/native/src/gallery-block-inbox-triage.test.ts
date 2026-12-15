import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockInboxTriage } from '@/src/gallery-block-inbox-triage';

const Inner = Native.component({
  name: 'NativeInboxTriageInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockInboxTriage(h)['block-inbox-triage'](),
});

const Root = Native.component({
  name: 'NativeInboxTriageTest',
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

const buttonLabelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter(
      (n) =>
        n.props?.['accessibilityRole'] === 'button' &&
        String(n.props?.['accessibilityLabel']) === label,
    ),
  );

test('native inbox triage opens message, archives, undoes, and switches folders', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Harbour Street inbox');
      expect(play.root.text()).toContain('3unread');

      yield* play.fire(labelled('Grace Whitfield'), 'press');
      expect(play.root.text()).toContain('2unread');

      yield* play.fire(buttonLabelled('Archive'), 'press');
      expect(play.root.text()).toContain("Archived: Can I move Thursday's physio?");

      yield* play.fire(labelled('Undo'), 'press');
      expect(play.root.text()).toContain("Undone: Can I move Thursday's physio?");

      yield* play.fire(labelled('Snoozed'), 'press');
      expect(play.root.text()).toContain('Ines Varga');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
