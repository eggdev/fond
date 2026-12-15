import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryIxLive } from '@/src/gallery-ix-live';

const route = (name: 'ix-live-activity' | 'ix-new-items-pill' | 'ix-presence-avatars') =>
  Html.component({
    name: `GalleryIxLiveTest-${name}`,
    model: Schema.Null,
    message: UiSchema.TaggedEnum({}),
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryIxLive(h)[name](),
  });

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web ix-live-activity starts compact, toggles expanded, handles fail/retry and dismiss', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-live-activity'), {});
      const region = play.root.get(HtmlLocator.role('region', { name: 'Activity' }));
      expect(region.attrs?.['data-state']).toBe('idle');

      yield* play.click(HtmlLocator.role('button', { name: 'Start' }));
      const expandButton = play.root.get(
        HtmlLocator.role('button', { name: 'Expand Uploading report' }),
      );
      expect(expandButton.attrs?.['aria-expanded']).toBe('false');
      expect(play.root.text()).toContain('35%');

      yield* play.click(HtmlLocator.role('button', { name: 'Expand Uploading report' }));
      const collapseButton = play.root.get(
        HtmlLocator.role('button', { name: 'Collapse Uploading report' }),
      );
      expect(collapseButton.attrs?.['aria-expanded']).toBe('true');
      expect(play.root.text()).toContain('quarterly-report.pdf · 4.2 MB');

      yield* play.click(HtmlLocator.role('button', { name: 'Progress' }));
      expect(play.root.get(HtmlLocator.role('progressbar')).attrs?.['aria-valuenow']).toBe('65');

      yield* play.click(HtmlLocator.role('button', { name: 'Fail' }));
      expect(play.root.text()).toContain('Upload failed');
      expect(play.root.text()).toContain('The connection dropped');
      yield* play.click(HtmlLocator.role('button', { name: 'Retry' }));
      expect(play.root.text()).toContain('Uploading report');

      yield* play.click(HtmlLocator.role('button', { name: 'Succeed' }));
      expect(play.root.get(HtmlLocator.role('progressbar')).attrs?.['aria-valuenow']).toBe('100');
      yield* play.click(HtmlLocator.role('button', { name: 'Dismiss activity' }));
      expect(
        play.root.get(HtmlLocator.role('region', { name: 'Activity' })).attrs?.['data-state'],
      ).toBe('idle');
    }),
  ));

test('web ix-new-items-pill counts queued items and flushes them on pill press', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-new-items-pill'), {});
      expect(play.root.text()).toContain('Caught up · 12 shown');

      yield* play.click(HtmlLocator.role('button', { name: 'Add item' }));
      expect(play.root.get(HtmlLocator.role('button', { name: '1 new item' }))).toBeDefined();

      yield* play.click(HtmlLocator.role('button', { name: 'Add item' }));
      yield* play.click(HtmlLocator.role('button', { name: '2 new items' }));

      expect(play.root.text()).toContain('Caught up · 14 shown (last flushed 2)');
      expect(play.root.text()).toContain('Message 14');
      expect(play.root.all(HtmlLocator.role('button', { name: '2 new items' }))).toHaveLength(0);
    }),
  ));

test('web ix-presence-avatars supports join, leave, and overflow selection', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-presence-avatars'), {});
      expect(play.root.get(HtmlLocator.role('group', { name: 'Viewing this page' }))).toBeDefined();
      expect(play.root.get(HtmlLocator.role('status')).attrs?.['aria-live']).toBe('polite');
      expect(play.root.text()).toContain('Ada Lovelace, Grace Hopper and 1 other are here');

      yield* play.click(HtmlLocator.role('button', { name: 'Join' }));
      yield* play.click(HtmlLocator.role('button', { name: 'Join' }));
      yield* play.click(HtmlLocator.role('button', { name: 'Join' }));

      yield* play.click(HtmlLocator.role('button', { name: 'Show 2 more' }));
      expect(play.root.text()).toContain('Hidden: Margaret Hamilton, Linus Torvalds');

      yield* play.click(HtmlLocator.role('button', { name: 'Leave' }));
      yield* play.click(HtmlLocator.role('button', { name: 'Leave' }));
      expect(play.root.all(HtmlLocator.role('button', { name: 'Show 2 more' }))).toHaveLength(0);
    }),
  ));
