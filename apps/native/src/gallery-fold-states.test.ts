import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as GalleryDialog from '@repo/application/ui/gallery-dialog';
import { button } from '@repo/design-system/ui/native/button';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { Upload } from 'lucide';
import { expect, test } from 'vitest';

import { buttonStates } from '@/src/gallery-button-states';
import { DialogStates } from '@/src/gallery-dialog-states';

const Root = Native.component({
  name: 'DialogStatesRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => DialogStates(h, { key: 'states' }) }),
});

const byLabel = (label: string) =>
  Locator.make(label, (node) =>
    Locator.elements(node).filter((el) => el.props?.['accessibilityLabel'] === label),
  );
const provide = Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')));
const texts = (root: Locator.Node, text: string) => Locator.all(root, Locator.text(text));

test('native whole dialogs: a small destructive confirm, and a large one only its footer closes', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(byLabel(GalleryDialog.dialogSampleCopy.deleteTrigger), 'press');
      yield* TestHost.settle;
      expect(texts(play.root.container, GalleryDialog.dialogSampleCopy.deleteTitle)).toHaveLength(
        1,
      );
      const modal = Locator.elements(play.root.container).find((el) => el.tag === 'modal');
      expect(modal?.props?.['transparent']).toBe(true);
      const panel = Locator.elements(play.root.container).find(
        (el) => el.props?.['accessibilityViewIsModal'] === true,
      );
      const small = panel?.props?.['maxWidth'];
      expect(
        Locator.all(play.root.container, byLabel(GalleryDialog.dialogSampleCopy.cancel)),
      ).toHaveLength(1);
      const confirms = Locator.all(
        play.root.container,
        byLabel(GalleryDialog.dialogSampleCopy.deleteTrigger),
      );
      yield* play.fire(byLabel(GalleryDialog.dialogSampleCopy.cancel), 'press');
      yield* TestHost.settle;
      expect(texts(play.root.container, GalleryDialog.dialogSampleCopy.deleteTitle)).toHaveLength(
        0,
      );
      expect(confirms.length).toBe(2);

      // A confirmed delete is pending: Cancel takes no press until the server answers.
      yield* play.fire(byLabel(GalleryDialog.dialogSampleCopy.deleteTrigger), 'press');
      yield* TestHost.settle;
      yield* play.fire(
        Locator.make('confirm', (node) =>
          Locator.elements(node)
            .filter(
              (el) =>
                el.props?.['accessibilityLabel'] === GalleryDialog.dialogSampleCopy.deleteTrigger,
            )
            .slice(-1),
        ),
        'press',
      );
      yield* TestHost.settle;
      expect(
        Locator.get(play.root.container, byLabel(GalleryDialog.dialogSampleCopy.cancel)).props?.[
          'accessibilityState'
        ],
      ).toMatchObject({ disabled: true });
      yield* play.fire(byLabel(GalleryDialog.dialogSampleCopy.answer), 'press');
      yield* TestHost.settle;
      expect(texts(play.root.container, GalleryDialog.dialogSampleCopy.deleteTitle)).toHaveLength(
        0,
      );
      expect(texts(play.root.container, GalleryDialog.dialogSampleCopy.deleted)).toHaveLength(1);

      yield* play.fire(byLabel(GalleryDialog.dialogSampleCopy.renameTrigger), 'press');
      yield* TestHost.settle;
      const large = Locator.elements(play.root.container).find(
        (el) => el.props?.['accessibilityViewIsModal'] === true,
      )?.props?.['maxWidth'];
      expect(Number(large)).toBeGreaterThan(Number(small));
      expect(Locator.all(play.root.container, byLabel('Close'))).toHaveLength(0);
      yield* play.fire(byLabel(GalleryDialog.dialogSampleCopy.save), 'press');
      yield* TestHost.settle;
      expect(
        Locator.elements(play.root.container).filter(
          (el) => el.props?.['accessibilityViewIsModal'] === true,
        ),
      ).toHaveLength(0);
      expect(texts(play.root.container, GalleryDialog.dialogSampleCopy.saved)).toHaveLength(1);
    }).pipe(Effect.scoped, provide),
  );
});

const States = Native.component({
  name: 'ButtonStatesSample',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.view.children(
      ...buttonStates(h, undefined as never),
      button(h, {
        variant: 'ghost',
        size: 'icon',
        icon: Upload,
        accessibleName: 'Upload file',
        loading: true,
        loadingLabel: 'Uploading…',
      }).key('upload'),
    ),
});
/** The stroke colors of the icons inside a node. */
const strokes = (node: Locator.Node) =>
  Locator.elements(node).flatMap((el) =>
    el.props?.['stroke'] === undefined ? [] : [el.props['stroke']],
  );
const StatesRoot = Native.component({
  name: 'ButtonStatesRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => States(h, {}) }),
});

test('native button results: the label names the result, and a failure shows the error color', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(StatesRoot, {});
      yield* TestHost.settle;
      const saved = Locator.get(play.root.container, byLabel('Draft saved'));
      const failed = Locator.get(play.root.container, byLabel('Retry save'));
      expect(saved.props?.['accessibilityLiveRegion']).toBe('polite');
      // A success is a status, so it takes no press.
      expect(saved.props?.['accessibilityState']).toMatchObject({ disabled: true });
      expect(failed.props?.['accessibilityLiveRegion']).toBe('polite');
      const savedBorder = saved.props?.['borderColor'];
      const failedBorder = failed.props?.['borderColor'];
      expect(failedBorder).not.toBe(savedBorder);
      expect(strokes(failed)).toContain(failedBorder);
      expect(strokes(saved)).not.toContain(failedBorder);
      // An icon button with an accessible name speaks its loading label and draws no text.
      expect(Locator.all(play.root.container, byLabel('Uploading…'))).toHaveLength(1);
      expect(texts(play.root.container, 'Uploading…')).toHaveLength(0);
    }).pipe(Effect.scoped, provide),
  );
});
