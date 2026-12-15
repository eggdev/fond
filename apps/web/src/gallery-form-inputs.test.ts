import { expect, test } from 'bun:test';

import * as FileInputState from '@repo/design-system/ui/file-input-state';
import * as PhoneInputState from '@repo/design-system/ui/phone-input-state';
import { FileZone } from '@repo/design-system/ui/web/internal/file-input-zone';
import { OutsidePress } from '@repo/design-system/ui/web/internal/phone-input-outside';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryFormInputs } from '@/src/gallery-form-inputs';

/*
 * `TestHost` never runs a mount's body, so the zone's drops and the document's
 * presses come from the messages those mounts would send: `mounted` matches the
 * live mount by its name.
 */
type Route = keyof ReturnType<typeof galleryFormInputs>;
const routeOf = (route: Route) =>
  Html.component({
    name: `FormInputsGalleryTest-${route}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryFormInputs(h)[route]() });

const run = (body: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(body.pipe(Effect.scoped, Effect.provide(Layer.mergeAll(TestHost.layer()))));

const where = (name: string, matches: (node: Locator.Node) => boolean, limit = 1) =>
  Locator.make(name, (root) => Locator.elements(root).filter(matches).slice(0, limit));
const button = (name: string) =>
  where(name, (el) => el.tag === 'button' && el.attrs?.['aria-label'] === name);
const named = (text: string, nth = 0) =>
  Locator.make(text, (root) =>
    Locator.elements(root)
      .filter((el) => el.tag === 'button' && Locator.textOf(el) === text)
      .slice(nth, nth + 1),
  );
const selector = (nth: number) =>
  Locator.make(`selector ${nth}`, (root) =>
    Locator.elements(root)
      .filter((el) => el.attrs?.['aria-haspopup'] === 'true')
      .slice(nth, nth + 1),
  );
const firstZone = where('zone', (el) => el.attrs?.['role'] === 'button');
const firstPhone = where(
  'phone input',
  (el) =>
    el.tag === 'div' && (el.children ?? []).some((c) => c.attrs?.['aria-haspopup'] === 'true'),
);
/** Real files, since the field hands the application only what is a `File`. */
const files = (...sizes: ReadonlyArray<readonly [string, number]>) =>
  sizes.map(([name, size]) => new File([new Uint8Array(size)], name));

test('web file input lists dropped files, leaves out the ones over the limit and removes on demand', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(routeOf('file-input'), {});
      expect(play.root.text()).toContain('Files: 0');
      expect(play.root.text()).toContain('Max 5MB');
      yield* play.mounted(firstZone, FileZone, {
        _tag: 'Added',
        files: files(['a.png', 2048], ['huge.png', 6 * 1024 * 1024], ['b.jpg', 1024]),
      });
      expect(play.root.text()).toContain('Files: 2');
      expect(play.root.text()).toContain('a.png');
      expect(play.root.text()).toContain('2.0 KB');
      expect(play.root.text()).not.toContain('huge.png');
      yield* play.click(button('Remove a.png'));
      expect(play.root.text()).toContain('Files: 1');
      expect(play.root.text()).not.toContain('a.png');
    }),
  ));

test('web file input highlights the zone under a drag and keeps the disabled zone out of the tab order', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(routeOf('file-input'), {});
      const zones = () =>
        Locator.elements(play.root.container).filter((el) => el.attrs?.['role'] === 'button');
      expect(zones().length).toBe(3);
      const idle = zones()[0]?.attrs?.['class'];
      yield* play.mounted(firstZone, FileZone, { _tag: 'DraggedOver' });
      expect(zones().some((zone) => zone.attrs?.['class'] !== idle)).toBe(true);
      yield* play.mounted(firstZone, FileZone, { _tag: 'DragLeft' });
      expect(zones()[0]?.attrs?.['class']).toBe(idle);
      expect(zones()[2]?.attrs?.['aria-disabled']).toBe('true');
      expect(zones()[2]?.attrs?.['tabindex']).toBe('-1');
      expect(zones()[0]?.attrs?.['tabindex']).toBe('0');
      expect(FileInputState.FileMessage.DragLeft()._tag).toBe('DragLeft');
    }),
  ));

test('web phone input picks a country, reports the typed number and closes on a press outside', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(routeOf('phone-input'), {});
      const listed = () =>
        Locator.elements(play.root.container).filter((el) => el.tag === 'button');
      expect(listed().length).toBe(3);
      yield* play.click(selector(0));
      expect(listed().length).toBe(13);
      yield* play.click(named('+81Japan'));
      expect(listed().length).toBe(3);
      expect(Locator.textOf(play.root.get(selector(0)))).toBe('+81');
      const field = where('phone', (el) => el.tag === 'input' && el.attrs?.['type'] === 'tel');
      yield* play.type(field, '5551234');
      expect(play.root.text()).toContain('Number: 5551234');
      yield* play.click(selector(0));
      expect(listed().length).toBe(13);
      yield* play.mounted(firstPhone, OutsidePress, PhoneInputState.PhoneMessage.PressedOutside());
      expect(listed().length).toBe(3);
      expect(play.root.get(selector(0)).attrs?.['aria-expanded']).toBe('false');
    }),
  ));

test('web phone input starts on its default country and locks while disabled', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(routeOf('phone-input'), {});
      expect(Locator.textOf(play.root.get(selector(1)))).toBe('+44');
      const buttons = Locator.elements(play.root.container).filter((el) => el.tag === 'button');
      expect(buttons[2]?.attrs?.['disabled']).toBeDefined();
    }),
  ));

test('web inline edit confirms with Enter, cancels with Escape and stays shut while disabled', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(routeOf('inline-edit'), {});
      const field = where('field', (el) => el.tag === 'input');
      yield* play.click(named('Quarterly report'));
      yield* play.type(field, 'Quarterly report v2');
      yield* play.keydown(field, 'Enter');
      expect(play.root.text()).toContain('Last: confirmed Quarterly report v2');
      yield* play.click(named('Quarterly report v2'));
      yield* play.type(field, 'XYZ');
      yield* play.keydown(field, 'Escape');
      expect(play.root.text()).toContain('Last: cancelled');
      yield* play.click(named('Quarterly report v2'));
      expect(Locator.elements(play.root.container).some((el) => el.tag === 'input')).toBe(true);
      yield* play.click(named('Cancel'));
      expect(Locator.elements(play.root.container).some((el) => el.tag === 'input')).toBe(false);
      yield* play.click(named('Add a subtitle'));
      yield* play.type(field, 'Draft');
      yield* play.click(named('Confirm'));
      expect(play.root.text()).toContain('Draft');
      const locked = Locator.elements(play.root.container).find(
        (el) => el.tag === 'button' && Locator.textOf(el) === 'Locked title',
      );
      expect(locked?.attrs?.['disabled']).toBeDefined();
    }),
  ));
