import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryIxMedia } from '@/src/gallery-ix-media';

type DemoName =
  | 'ix-blur-up-image'
  | 'ix-skeleton-swap'
  | 'ix-logo-marquee'
  | 'ix-logo-marquee-loop';

const route = (name: DemoName) =>
  Html.component({
    name: `GalleryIxMediaTest-${name}`,
    model: Schema.Null,
    message: UiSchema.TaggedEnum({}),
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryIxMedia(h)[name](),
  });

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web ix-blur-up-image reserves dimensions, handles load/error, and reloads', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-blur-up-image'), {});
      const dusk = Locator.make('dusk image', (root) =>
        Locator.elements(root).filter((node) => node.attrs?.['alt'] === 'Mountains at dusk'),
      );
      const broken = Locator.make('broken image', (root) =>
        Locator.elements(root).filter((node) => node.attrs?.['alt'] === 'Broken image preview'),
      );
      const img = play.root.get(dusk);
      expect(img.attrs?.['width']).toBe('400');
      expect(img.attrs?.['height']).toBe('250');

      const busyContainers = Locator.make('busy containers', (root) =>
        Locator.elements(root).filter((node) => node.attrs?.['aria-busy'] === 'true'),
      );
      expect(play.root.all(busyContainers)).toHaveLength(3);

      yield* play.fire(dusk, 'load');
      yield* play.fire(broken, 'error');
      const readyContainers = Locator.make('ready containers', (root) =>
        Locator.elements(root).filter((node) => node.attrs?.['data-status'] === 'ready'),
      );
      const errorContainers = Locator.make('error containers', (root) =>
        Locator.elements(root).filter((node) => node.attrs?.['data-status'] === 'error'),
      );
      expect(play.root.all(readyContainers)).toHaveLength(1);
      expect(play.root.all(errorContainers)).toHaveLength(1);

      yield* play.click(HtmlLocator.role('button', { name: 'Reload first image' }));
      expect(play.root.all(readyContainers)).toHaveLength(0);
    }),
  ));

test('web ix-skeleton-swap toggles between skeleton and content without layout shift', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-skeleton-swap'), {});
      const shell = Locator.make('skeleton shell', (root) =>
        Locator.elements(root).filter((node) => node.attrs?.['aria-label'] === 'Unit summary'),
      );
      expect(play.root.get(shell).attrs?.['aria-busy']).toBe('true');
      expect(play.root.get(shell).attrs?.['data-state']).toBe('skeleton');

      yield* play.click(HtmlLocator.role('button', { name: 'Show content' }));
      expect(play.root.get(shell).attrs?.['aria-busy']).toBe('false');
      expect(play.root.get(shell).attrs?.['data-state']).toBe('content');
      expect(play.root.all(HtmlLocator.role('status'))).toHaveLength(1);
      expect(play.root.text()).toContain('Unit summary loaded');

      yield* play.click(HtmlLocator.role('button', { name: 'Show skeleton' }));
      expect(play.root.get(shell).attrs?.['aria-busy']).toBe('true');
      expect(play.root.get(shell).attrs?.['data-state']).toBe('skeleton');
    }),
  ));

test('web ix-logo-marquee selects customer logos and renders press links', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-logo-marquee'), {});
      expect(play.root.text()).toContain('Selected: none');
      yield* play.click(HtmlLocator.role('button', { name: 'Umbrella' }));
      expect(play.root.text()).toContain('Selected: Umbrella');
      const dailyLink = play.root.get(HtmlLocator.role('link', { name: 'The Daily' }));
      expect(dailyLink.attrs?.['href']).toBe('#daily');
    }),
  ));

test('web ix-logo-marquee-loop mounts on Start and toggles pause', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-logo-marquee-loop'), {});
      const marquees = Locator.make('marquee sections', (root) =>
        Locator.elements(root).filter((node) => node.attrs?.['data-direction'] !== undefined),
      );
      expect(play.root.all(marquees)).toHaveLength(0);

      yield* play.click(HtmlLocator.role('button', { name: 'Start' }));
      expect(play.root.all(marquees)).toHaveLength(2);
      expect(play.root.all(marquees).map((node) => node.attrs?.['data-paused'])).toEqual([
        'false',
        'false',
      ]);

      yield* play.click(HtmlLocator.role('button', { name: 'Pause' }));
      expect(play.root.all(marquees).map((node) => node.attrs?.['data-paused'])).toEqual([
        'true',
        'true',
      ]);
    }),
  ));
