import { expect, test } from 'bun:test';

import * as GalleryDialog from '@repo/application/ui/gallery-dialog';
import { button as uiButton } from '@repo/design-system/ui/web/button';
import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';
import { Upload } from 'lucide';

import { galleryOverlays } from '@/src/gallery-overlays';
import { galleryPopovers } from '@/src/gallery-popovers';
import { gallerySamples } from '@/src/gallery-samples';

const page = (name: string, view: (h: Html.H<never>) => ReturnType<Html.H<never>['div']['attr']>) =>
  Html.component({ name, model: Schema.Null, message: Schema.Never }).make({
    init: () => null,
    update: {},
    view: (h) => view(h),
  });

const Pressed = UiSchema.TaggedEnum({ Pressed: {} });
const ButtonStates = Html.component({
  name: 'ButtonStatesTest',
  model: Schema.Null,
  message: Pressed,
}).make({
  init: () => null,
  update: { Pressed: ($) => $.model },
  view: (h) => gallerySamples(h, Pressed.Pressed(), false, () => Pressed.Pressed()).button(),
});

const run = (effect: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(effect).pipe(Effect.provide(TestHost.layer())));
const button = (name: string) => HtmlLocator.role('button', { name });

test('a whole dialog of size sm focuses Cancel first and confirms with a destructive button', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(
        page('DialogStatesTest', (h) => galleryOverlays(h).dialog()),
        {},
      );
      yield* play.click(button(GalleryDialog.dialogSampleCopy.deleteTrigger));
      const dialog = play.root.get(
        HtmlLocator.role('dialog', { name: GalleryDialog.dialogSampleCopy.deleteTitle }),
      );
      expect(Locator.textOf(dialog)).toContain(GalleryDialog.dialogSampleCopy.deleteText);
      const cancel = Locator.get(
        dialog,
        HtmlLocator.role('button', { name: GalleryDialog.dialogSampleCopy.cancel }),
      );
      expect(cancel.attrs?.['autofocus']).toBeDefined();
      yield* play.click(
        Locator.inside(
          HtmlLocator.role('dialog'),
          button(GalleryDialog.dialogSampleCopy.deleteTrigger),
        ),
      );
      // The delete is pending: the confirm is busy, and nothing closes the dialog until the answer.
      const pending = play.root.get(
        HtmlLocator.role('dialog', { name: GalleryDialog.dialogSampleCopy.deleteTitle }),
      );
      expect(
        Locator.get(pending, button(GalleryDialog.dialogSampleCopy.cancel)).attrs?.['disabled'],
      ).toBeDefined();
      expect(
        Locator.get(pending, button(GalleryDialog.dialogSampleCopy.deleteTrigger)).attrs?.[
          'aria-busy'
        ],
      ).toBe('true');
      yield* play.click(Locator.attr('data-dialog-backdrop'));
      yield* play
        .expect(HtmlLocator.role('dialog', { name: GalleryDialog.dialogSampleCopy.deleteTitle }))
        .toExist();
      yield* play.click(button(GalleryDialog.dialogSampleCopy.answer));
      yield* play
        .expect(HtmlLocator.role('dialog', { name: GalleryDialog.dialogSampleCopy.deleteTitle }))
        .toBeAbsent();
      expect(play.root.text()).toContain(GalleryDialog.dialogSampleCopy.deleted);
    }),
  ));

test('a dialog that is not dismissible ignores the backdrop and closes from its footer', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(
        page('DialogFooterTest', (h) => galleryOverlays(h).dialog()),
        {},
      );
      yield* play.click(button(GalleryDialog.dialogSampleCopy.renameTrigger));
      yield* play.click(Locator.attr('data-dialog-backdrop'));
      yield* play
        .expect(HtmlLocator.role('dialog', { name: GalleryDialog.dialogSampleCopy.renameTitle }))
        .toExist();
      yield* play.expect(button('Close')).toBeAbsent();
      yield* play.click(button(GalleryDialog.dialogSampleCopy.save));
      yield* play
        .expect(HtmlLocator.role('dialog', { name: GalleryDialog.dialogSampleCopy.renameTitle }))
        .toBeAbsent();
      expect(play.root.text()).toContain(GalleryDialog.dialogSampleCopy.saved);
    }),
  ));

test('a popover with an arrow draws it on the edge that faces the trigger', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(
        page('PopoverArrowTest', (h) => galleryPopovers(h).popover()),
        {},
      );
      yield* play.click(button('With arrow'));
      const popup = Locator.all(play.root.container, Locator.attr('data-state', 'open')).find(
        (node) => node.tag === 'div',
      );
      expect(Locator.textOf(popup ?? play.root.container)).toContain('Points at its trigger');
      const arrow = (popup?.children ?? []).find((node) => node.attrs?.['aria-hidden'] === 'true');
      expect(arrow?.tag).toBe('div');
    }),
  ));

/** The class of the first icon inside a node. */
const iconClass = (node: Locator.Node) =>
  Locator.elements(node).find((el) => el.tag === 'svg')?.attrs?.['class'];

test('a button speaks its loading label and the result of its last action', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(ButtonStates, {});
      // A loading label speaks for itself, so only a bare loading button sets aria-busy.
      const saving = play.root.get(button('Saving draft…'));
      expect(saving.attrs?.['aria-busy']).toBeUndefined();
      expect(play.root.get(button('Saving')).attrs?.['aria-busy']).toBe('true');
      yield* play.expect(button('Saving draft…')).toBeDisabled();
      yield* play.expect(button('Draft saved')).toExist();
      yield* play.expect(button('Retry save')).toExist();
      const live = Locator.all(play.root.container, Locator.attr('aria-live', 'polite')).map(
        (node) => Locator.textOf(node),
      );
      expect(live).toEqual(['Saving', 'Saving draft…', 'Draft saved', 'Retry save']);
      // A failure adds the error color to the border and the icon; a success keeps the variant's.
      const saved = play.root.get(button('Draft saved'));
      const failed = play.root.get(button('Retry save'));
      expect(failed.attrs?.['class']).not.toBe(saved.attrs?.['class']);
      // A success is a status: it keeps its focus but says it takes no press.
      expect(saved.attrs?.['aria-disabled']).toBe('true');
      expect(failed.attrs?.['aria-disabled']).toBeUndefined();
      expect(iconClass(saved)).toBeUndefined();
      expect(iconClass(failed)).toBeDefined();
    }),
  ));

const IconLoading = page('IconLoadingTest', (h) =>
  h.div.children(
    uiButton(h, {
      variant: 'ghost',
      size: 'icon',
      icon: Upload,
      accessibleName: 'Upload file',
      loading: true,
      loadingLabel: 'Uploading…',
    }),
  ),
);

test('an icon-only button speaks its loading label as its name and out of sight', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(IconLoading, {});
      const upload = play.root.get(button('Uploading…'));
      // The live region holds the label in a hidden box, so the icon stays centred.
      const live = Locator.all(upload, Locator.attr('aria-live', 'polite'));
      expect(live.map((node) => Locator.textOf(node))).toEqual(['Uploading…']);
      expect(live[0]?.attrs?.['class']).toBeDefined();
    }),
  ));

const LinkSaved = page('LinkSavedTest', (h) =>
  h.div.children(
    uiButton(h, {
      element: h.a.attr('href', 'https://example.com/report'),
      label: 'Publish',
      status: 'success',
      successLabel: 'Published',
    }),
  ),
);

test('a link button keeps its focus when it shows a success', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(LinkSaved, {});
      const link = Locator.all(play.root.container, Locator.attr('aria-disabled', 'true'));
      expect(
        link.map((node) => [node.tag, node.attrs?.['tabindex'], node.attrs?.['href']]),
      ).toEqual([['a', '0', undefined]]);
    }),
  ));
