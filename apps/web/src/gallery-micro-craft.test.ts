import { expect, test } from 'bun:test';

import * as GithubStarsState from '@repo/design-system/ui/github-stars-state';
import * as HoloStickerState from '@repo/design-system/ui/holo-sticker-state';
import * as ScrollFadeListState from '@repo/design-system/ui/scroll-fade-list-state';
import * as SlideToUnlockState from '@repo/design-system/ui/slide-to-unlock-state';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryMicroCraft } from '@/src/gallery-micro-craft';

const route = (name: 'github-stars' | 'holo-sticker' | 'scroll-fade-list' | 'slide-to-unlock') =>
  Html.component({
    name: `GalleryMicroCraftTest-${name}`,
    model: Schema.Null,
    message: UiSchema.TaggedEnum({}),
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryMicroCraft(h)[name](),
  });

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const edge = (name: 'top' | 'bottom') =>
  Locator.make(`${name} fade`, (root) =>
    Locator.elements(root).filter((node) => node.attrs?.['data-edge'] === name),
  );

test('web github stars toggles the star, moves the count by one and names the exact count', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('github-stars'), {});
      const button = HtmlLocator.role('button', { name: 'Star acme/design-system on GitHub' });
      expect(play.root.get(button).attrs?.['aria-pressed']).toBe('false');
      expect(play.root.text()).toContain('82k');
      expect(play.root.text()).toContain('82,400 stars, not starred');
      yield* play.click(button);
      expect(play.root.get(button).attrs?.['aria-pressed']).toBe('true');
      expect(play.root.text()).toContain('82,401 stars, starred');
      expect(play.root.text()).toContain('Starred');
      yield* play.click(button);
      expect(play.root.get(button).attrs?.['aria-pressed']).toBe('false');
      expect(play.root.text()).toContain('82,400 stars, not starred');
    }),
  ));

test('star counts shorten to k and M without ever reading 1000k', () => {
  expect(GithubStarsState.formatStarCount(999)).toBe('999');
  expect(GithubStarsState.formatStarCount(1234)).toBe('1.2k');
  expect(GithubStarsState.formatStarCount(82_400)).toBe('82k');
  expect(GithubStarsState.formatStarCount(999_600)).toBe('1M');
  expect(GithubStarsState.formatStarCount(1_250_000)).toBe('1.3M');
  expect(GithubStarsState.formatStarCount(-5)).toBe('0');
});

test('web holo sticker is one named image whose foil starts flat', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('holo-sticker'), {});
      const sticker = play.root.get(
        HtmlLocator.role('img', { name: 'Company mark as a holographic foil sticker' }),
      );
      expect(sticker.attrs?.['data-slot']).toBe('holo-sticker');
      const foil = Locator.make('foil', (root) =>
        Locator.elements(root).filter((node) => node.attrs?.['data-engaged'] !== undefined),
      );
      expect(play.root.get(foil).attrs?.['data-engaged']).toBe('false');
      expect(play.root.get(foil).attrs?.['aria-hidden']).toBe('true');
    }),
  ));

test('holo sticker tilts toward the pointer, glares opposite the tilt axis, and stays flat when still', () => {
  const box = { left: 100, top: 50, width: 200, height: 100 };
  expect(HoloStickerState.holoPointerAim({ x: 300, y: 150 }, box)).toEqual({ x: 1, y: 1 });
  expect(HoloStickerState.holoPointerAim({ x: 200, y: 100 }, box)).toEqual({ x: 0, y: 0 });
  expect(HoloStickerState.holoPointerAim({ x: -900, y: 50 }, box)).toEqual({ x: -1, y: -1 });
  expect(
    HoloStickerState.holoPointerAim({ x: 5, y: 5 }, { left: 0, top: 0, width: 0, height: 0 }),
  ).toEqual({
    x: 0,
    y: 0,
  });
  const aimed = HoloStickerState.aimHoloSticker(HoloStickerState.holoStickerInit(), 1, -1);
  expect(HoloStickerState.deriveHoloSticker({ still: false }, aimed)).toEqual({
    engaged: true,
    rotateX: 16,
    rotateY: 16,
    glareX: 88,
    glareY: 12,
  });
  expect(HoloStickerState.deriveHoloSticker({ still: true }, aimed)).toEqual({
    engaged: false,
    rotateX: 0,
    rotateY: 0,
    glareX: 50,
    glareY: 50,
  });
  expect(HoloStickerState.aimHoloSticker(aimed, 1, -1)).toBe(aimed);
});

test('web scroll fade list fades the top once the list scrolls and keeps the bottom while more remains', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('scroll-fade-list'), {});
      const region = HtmlLocator.role('region', { name: 'Countries' });
      expect(play.root.get(region).attrs?.['tabindex']).toBe('0');
      expect(play.root.all(HtmlLocator.role('listitem'))).toHaveLength(10);
      expect(play.root.get(edge('top')).attrs?.['data-visible']).toBe('false');
      expect(play.root.get(edge('bottom')).attrs?.['data-visible']).toBe('true');
      yield* play.fire(region, 'scroll', { top: 40, left: 0 });
      expect(play.root.get(edge('top')).attrs?.['data-visible']).toBe('true');
      expect(play.root.get(edge('bottom')).attrs?.['data-visible']).toBe('true');
    }),
  ));

test('scroll fades grow with the distance left to scroll and are gone at each end', () => {
  const list = { content: 1000, view: 250 };
  expect(ScrollFadeListState.scrollFades({ ...list, top: 0 }, 76)).toEqual({ top: 0, bottom: 76 });
  expect(ScrollFadeListState.scrollFades({ ...list, top: 30 }, 76)).toEqual({
    top: 30,
    bottom: 76,
  });
  expect(ScrollFadeListState.scrollFades({ ...list, top: 720 }, 76)).toEqual({
    top: 76,
    bottom: 30,
  });
  expect(ScrollFadeListState.scrollFades({ ...list, top: 750 }, 76)).toEqual({
    top: 76,
    bottom: 0,
  });
  // A list that fits has nothing to scroll to, so no fade shows once it is measured.
  expect(ScrollFadeListState.scrollFades({ content: 200, view: 250, top: 0 }, 76)).toEqual({
    top: 0,
    bottom: 0,
  });
});

test('web slide to unlock moves by keyboard, unlocks at the end and resets with Home', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('slide-to-unlock'), {});
      const handle = HtmlLocator.role('slider', { name: 'Slide to unlock' });
      const now = () => play.root.get(handle).attrs?.['aria-valuenow'];
      expect(now()).toBe('0');
      yield* play.fire(handle, 'keydown', { key: 'ArrowRight' });
      expect(now()).toBe('20');
      yield* play.fire(handle, 'keydown', { key: 'ArrowRight' });
      yield* play.fire(handle, 'keydown', { key: 'ArrowLeft' });
      expect(now()).toBe('20');
      yield* play.fire(handle, 'keydown', { key: 'Enter' });
      expect(now()).toBe('100');
      expect(play.root.get(handle).attrs?.['aria-valuetext']).toBe('Unlocked');
      expect(play.root.get(HtmlLocator.role('status')).children).toHaveLength(1);
      expect(play.root.all(HtmlLocator.role('button', { name: 'Lock again' }))).toHaveLength(1);
      yield* play.fire(handle, 'keydown', { key: 'Home' });
      expect(now()).toBe('0');
      expect(play.root.all(HtmlLocator.role('button', { name: 'Lock again' }))).toHaveLength(0);
    }),
  ));

test('web slide to unlock locks again from the button outside it', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('slide-to-unlock'), {});
      const handle = HtmlLocator.role('slider', { name: 'Slide to unlock' });
      yield* play.fire(handle, 'keydown', { key: 'End' });
      expect(play.root.get(handle).attrs?.['aria-valuenow']).toBe('100');
      yield* play.click(HtmlLocator.role('button', { name: 'Lock again' }));
      expect(play.root.get(handle).attrs?.['aria-valuenow']).toBe('0');
    }),
  ));

test('slide to unlock springs back below halfway and unlocks past it', () => {
  const start = SlideToUnlockState.slideToUnlockInit({
    label: 'Slide to unlock',
    unlockedLabel: 'Unlocked',
    disabled: false,
  });
  const short = SlideToUnlockState.releaseSlide(
    SlideToUnlockState.dragSlide(SlideToUnlockState.grabSlide(start, false), 0.3),
  );
  expect(short.event).toBeUndefined();
  expect(short.model).toMatchObject({ progress: 0, unlocked: false, dragging: false });
  const far = SlideToUnlockState.releaseSlide(
    SlideToUnlockState.dragSlide(SlideToUnlockState.grabSlide(start, false), 0.62),
  );
  expect(far.event).toBe('Unlocked');
  expect(far.model).toMatchObject({ progress: 1, unlocked: true, dragging: false });
  expect(
    SlideToUnlockState.dragSlide(SlideToUnlockState.grabSlide(start, true), 0.9).progress,
  ).toBe(0);
  expect(SlideToUnlockState.dragSlide(SlideToUnlockState.grabSlide(start, false), 4).progress).toBe(
    1,
  );
  expect(
    SlideToUnlockState.cancelSlide(
      SlideToUnlockState.dragSlide(SlideToUnlockState.grabSlide(start, false), 0.4),
    ).progress,
  ).toBe(0);
  expect(SlideToUnlockState.keySlide(far.model, 'ArrowLeft', false).event).toBe('Reset');
  expect(SlideToUnlockState.keySlide(start, 'x', false).model).toBe(start);
  expect(SlideToUnlockState.keySlide(start, 'Enter', true).model).toBe(start);
});
