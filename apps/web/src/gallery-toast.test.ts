import { expect, test } from 'bun:test';

import * as SonnerStore from '@repo/design-system/ui/sonner-store';
import * as ToastStore from '@repo/design-system/ui/toast-store';
import { toaster } from '@repo/design-system/ui/web/toaster';
import { Effect, Layer, Schema, Stream } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryToast } from '@/src/gallery-toast';

type Route = 'sonner' | 'toast';
const demo = (route: Route) =>
  Html.component({ name: `Toast${route}`, model: Schema.Null, message: Schema.Never }).make({
    init: () => null,
    update: {},
    view: (h) => galleryToast(h)[route](),
  });

/*
 * `TestHost` never runs a mount's body, and the toast hears swipes, the end of
 * its exit animation and a pause in a mount. So the test sends what that mount
 * would have: a definition of the toast's mount name stands in for it, and
 * `mounted` matches the live mount by that name.
 */
type Toast =
  | { readonly _tag: 'Paused' }
  | { readonly _tag: 'Resumed' }
  | { readonly _tag: 'ExitEnded' }
  | { readonly _tag: 'SwipeStart' }
  | { readonly _tag: 'SwipeMove'; readonly x: number; readonly y: number }
  | { readonly _tag: 'SwipeEnd'; readonly x: number; readonly y: number }
  | { readonly _tag: 'SwipeCancel' };
const toastMount = Mount.makeStream(
  'DesignSystemToast',
  {},
  () => Stream.empty as Stream.Stream<Toast>,
);
const run = (body: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    body.pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer())),
    ) as Effect.Effect<void, unknown, never>,
  );

const button = (name: string) => HtmlLocator.role('button', { name });
const item = Locator.and(Locator.tag('li'), Locator.attr('data-state'));
const card = Locator.attr('data-sonner-toast');

test('web toast demo buttons each raise their kind of toast', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('toast'), {});
      const text = () => play.root.text();
      yield* play.click(button('Show toast'));
      expect(text()).toContain('Scheduled: Catch up');
      expect(text()).toContain('Friday, February 10, 2023 at 5:57 PM');
      yield* play.click(button('Destructive'));
      expect(text()).toContain('Uh oh! Something went wrong.');
      yield* play.click(button('With action'));
      expect(text()).toContain('Undo available');
      expect(play.root.get(button('Undo')).attrs?.['data-radix-toast-announce-alt']).toBe(
        'Undo the change',
      );
      yield* play.click(button('Title only'));
      expect(text()).toContain('Title only');
      expect(text()).not.toContain('Scheduled: Catch up');
      yield* play.click(button('Rich content'));
      expect(text()).toContain('Build');
      expect(text()).toContain('v2.4.1');
      yield* play.click(button('Action view'));
      expect(text()).toContain('File shared');
      expect(play.root.get(button('Open')).attrs?.['data-radix-toast-announce-alt']).toBe(
        'Open the file',
      );
      yield* play.click(button('Background'));
      expect(text()).toContain('Background toast');
    }),
  );
});

test('web toast closes on its close button, leaves after its exit and keeps the newest three', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('toast'), {});
      yield* play.click(button('Show toast'));
      expect(play.root.all(item).length).toBe(1);
      expect(play.root.get(item).attrs?.['data-state']).toBe('open');
      yield* play.click(button('Close'));
      expect(play.root.get(item).attrs?.['data-state']).toBe('closed');
      yield* play.mounted(toastMount, { _tag: 'ExitEnded' });
      expect(play.root.all(item).length).toBe(0);
      for (const name of ['Show toast', 'Title only', 'Destructive', 'With action']) {
        yield* play.click(button(name));
      }
      expect(play.root.all(item).length).toBe(3);
      expect(play.root.text()).not.toContain('Scheduled: Catch up');
      expect(play.root.text()).toContain('Undo available');
    }),
  );
});

test('web toast action runs its handler and closes the toast', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('toast'), {});
      let pressed = 0;
      ToastStore.toast({
        title: 'Saved',
        action: {
          altText: 'Undo it',
          label: 'Undo',
          onClick: () => {
            pressed += 1;
          },
        },
      });
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Saved');
      yield* play.click(button('Undo'));
      expect(pressed).toBe(1);
      expect(play.root.get(item).attrs?.['data-state']).toBe('closed');
    }),
  );
});

test('web toast closes by itself after its duration on the Effect clock and waits while paused', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('toast'), {});
      const state = () => play.root.get(item).attrs?.['data-state'];
      yield* play.click(button('Show toast'));
      yield* TestClock.adjust('4900 millis');
      expect(state()).toBe('open');
      yield* TestClock.adjust('200 millis');
      expect(state()).toBe('closed');
      yield* play.mounted(toastMount, { _tag: 'ExitEnded' });

      yield* play.click(button('Title only'));
      yield* TestClock.adjust('3 seconds');
      yield* play.mounted(toastMount, { _tag: 'Paused' });
      yield* TestClock.adjust('30 seconds');
      expect(state()).toBe('open');
      yield* play.mounted(toastMount, { _tag: 'Resumed' });
      yield* TestClock.adjust('1900 millis');
      expect(state()).toBe('open');
      yield* TestClock.adjust('200 millis');
      expect(state()).toBe('closed');
    }),
  );
});

test('web toast demo Background toast lasts its long duration and Dismiss closes the toast', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('toast'), {});
      const state = () => play.root.get(item).attrs?.['data-state'];
      yield* play.click(button('Background'));
      yield* TestClock.adjust('20 seconds');
      expect(state()).toBe('open');
      yield* play.click(button('Dismiss'));
      expect(state()).toBe('closed');
    }),
  );
});

test('web toast swipe past its threshold closes the toast and a short swipe, which the mount reports as a cancel, settles', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('toast'), {});
      const state = () => play.root.get(item).attrs?.['data-state'];
      yield* play.click(button('Show toast'));
      yield* play.mounted(toastMount, { _tag: 'SwipeStart' });
      yield* play.mounted(toastMount, { _tag: 'SwipeMove', x: 20, y: 0 });
      expect(play.root.get(item).attrs?.['data-swipe']).toBe('move');
      yield* play.mounted(toastMount, { _tag: 'SwipeCancel' });
      expect(state()).toBe('open');
      expect(play.root.get(item).attrs?.['data-swipe']).toBe('cancel');

      yield* play.mounted(toastMount, { _tag: 'SwipeStart' });
      yield* play.mounted(toastMount, { _tag: 'SwipeMove', x: 80, y: 0 });
      yield* play.mounted(toastMount, { _tag: 'SwipeEnd', x: 80, y: 0 });
      expect(state()).toBe('closed');
      expect(play.root.get(item).attrs?.['data-swipe']).toBe('end');
    }),
  );
});

test('web sonner demo buttons each raise their kind of toast', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('sonner'), {});
      const text = () => play.root.text();
      yield* play.click(button('Default'));
      expect(text()).toContain('Event has been created');
      yield* play.click(button('Success'));
      expect(text()).toContain('Saved');
      expect(text()).toContain('Your changes were saved.');
      yield* play.click(button('Error'));
      expect(text()).toContain('Something went wrong');
      yield* play.click(button('Info'));
      expect(text()).toContain('Heads up');
      yield* play.click(button('Warning'));
      expect(text()).toContain('Careful');
      yield* play.click(button('Loading'));
      expect(text()).toContain('Uploading');
      yield* play.click(button('Rich toast'));
      expect(text()).toContain('Italic description');
      yield* play.click(button('Element buttons'));
      expect(text()).toContain('Retry');
      yield* play.click(button('Custom'));
      expect(text()).toContain('Dismiss custom');
    }),
  );
});

test('web sonner stacks toasts, closes them on the close button and dismisses them all', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('sonner'), {});
      const count = () => play.root.all(card).length;
      yield* play.click(button('Pinned'));
      yield* play.click(button('Info'));
      yield* play.click(button('With close'));
      expect(count()).toBe(3);
      expect(play.root.all(card).map((node) => node.attrs?.['data-front'])).toContain('true');
      yield* play.click(button('Dismiss all'));
      for (const node of play.root.all(card)) {
        expect(node.attrs?.['data-removed']).toBe('true');
      }
    }),
  );
});

test('web sonner toast closes by itself after four seconds on the Effect clock', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('sonner'), {});
      yield* play.click(button('Default'));
      expect(play.root.text()).toContain('Event has been created');
      yield* TestClock.adjust('3900 millis');
      expect(play.root.get(card).attrs?.['data-removed']).not.toBe('true');
      yield* TestClock.adjust('300 millis');
      const left = play.root.all(card);
      expect(left.every((node) => node.attrs?.['data-removed'] === 'true')).toBe(true);
    }),
  );
});

test('web sonner action runs its handler and closes the toast', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('sonner'), {});
      let pressed = 0;
      SonnerStore.toast('File deleted', {
        duration: 30_000,
        action: {
          label: 'Undo',
          onClick: () => {
            pressed += 1;
          },
        },
      });
      yield* TestHost.settle;
      yield* play.click(button('Undo'));
      expect(pressed).toBe(1);
      expect(play.root.get(card).attrs?.['data-removed']).toBe('true');
    }),
  );
});

test('web sonner close button dismisses its toast', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('sonner'), {});
      yield* play.click(button('With close'));
      expect(play.root.get(card).attrs?.['data-removed']).toBe('false');
      yield* play.click(button('Close toast'));
      expect(play.root.get(card).attrs?.['data-removed']).toBe('true');
    }),
  );
});

test('web toast tones draw their icon, and a promise toast settles into its success', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('toast'), {});
      yield* play.click(button('Success'));
      expect(play.root.text()).toContain('Draft saved');
      yield* play.click(button('Error'));
      expect(play.root.text()).toContain('Preview not made');
      const icons = () =>
        play.root.all(Locator.and(Locator.tag('span'), Locator.attr('aria-hidden', 'true')));
      expect(icons().length).toBeGreaterThanOrEqual(2);
      const { promise: upload, resolve: finish } = Promise.withResolvers<string>();
      const raised = ToastStore.toast.promise(upload, {
        loading: { title: 'Uploading notes.csv' },
        success: (name) => ({ title: `${name} uploaded` }),
        error: { title: 'Upload paused' },
      });
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Uploading notes.csv');
      finish('notes.csv');
      yield* Effect.promise(() => raised.settled);
      yield* TestHost.settle;
      expect(play.root.text()).toContain('notes.csv uploaded');
      // The loading toast leaves: it is closed, and once its exit ends it is gone from the tree.
      const open = play.root
        .all(item)
        .filter((node) => node.attrs?.['data-state'] === 'open')
        .map((node) => Locator.textOf(node));
      expect(open.some((text) => text.includes('Uploading notes.csv'))).toBe(false);
      const closed = Locator.and(Locator.tag('li'), Locator.attr('data-state', 'closed'));
      yield* play.mounted(closed, toastMount, { _tag: 'ExitEnded' });
      expect(play.root.text()).not.toContain('Uploading notes.csv');
      expect(play.root.text()).toContain('notes.csv uploaded');
      // The handle follows the result, so a screen can still dismiss it.
      raised.dismiss();
      yield* TestHost.settle;
      const uploaded = play.root
        .all(item)
        .filter((node) => Locator.textOf(node).includes('notes.csv uploaded'))
        .map((node) => node.attrs?.['data-state']);
      expect(uploaded).toEqual(['closed']);
    }),
  );
});

test('web toaster stacks the older toasts behind the newest until the pointer comes onto them', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('toast'), {});
      for (const name of ['Show toast', 'Title only', 'Destructive']) {
        yield* play.click(button(name));
      }
      const classes = () => play.root.all(item).map((node) => node.attrs?.['class'] ?? '');
      const stacked = classes();
      expect(stacked.length).toBe(3);
      expect(new Set(stacked).size).toBe(3);
      yield* play.fire(HtmlLocator.role('region'), 'pointerenter');
      const spread = classes();
      expect(spread[1]).not.toBe(stacked[1]);
      yield* play.fire(HtmlLocator.role('region'), 'pointerleave');
      expect(classes()[1]).toBe(stacked[1]);
    }),
  );
});

const DefaultToaster = Html.component({
  name: 'DefaultToasterTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({ init: () => null, update: {}, view: (h) => h.div.children(toaster(h)) });

test('a default Toaster keeps one toast: a second replaces the first', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(DefaultToaster, {});
      ToastStore.toast({ title: 'First toast' });
      yield* TestHost.settle;
      ToastStore.toast({ title: 'Second toast' });
      yield* TestHost.settle;
      expect(
        play.root.all(item).filter((node) => node.attrs?.['data-state'] === 'open'),
      ).toHaveLength(1);
      expect(play.root.text()).toContain('Second toast');
    }),
  );
});

test('a promise toast shows its result even after a newer toast pushed it out', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(DefaultToaster, {});
      const { promise: upload, resolve: finish } = Promise.withResolvers<string>();
      const raised = ToastStore.toast.promise(upload, {
        loading: { title: 'Uploading notes.csv' },
        success: (name) => ({ title: `${name} uploaded` }),
        error: { title: 'notes.csv not uploaded' },
      });
      yield* TestHost.settle;
      ToastStore.toast({ title: 'Draft saved' });
      yield* TestHost.settle;
      finish('notes.csv');
      yield* Effect.promise(() => raised.settled);
      yield* TestHost.settle;
      expect(play.root.text()).toContain('notes.csv uploaded');
    }),
  );
});
