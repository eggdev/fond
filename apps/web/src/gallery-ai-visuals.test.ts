import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryAiVisuals } from '@/src/gallery-ai-visuals';

const OrbsRoot = Html.component({
  name: 'GalleryOrbsTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryAiVisuals(h).orbs(),
});

const CursorRoot = Html.component({
  name: 'GalleryCursorTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryAiVisuals(h).cursor(),
});

const LivelineRoot = Html.component({
  name: 'GalleryLivelineStatesTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryAiVisuals(h)['liveline-states'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web orbs renders all five families and toggles pill/variant state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(OrbsRoot, {});
      expect(play.root.text()).toContain('Lattice');
      expect(play.root.text()).toContain('Lens');
      expect(play.root.text()).toContain('Ring');
      expect(play.root.text()).toContain('Helix');
      expect(play.root.text()).toContain('Morph');
      expect(play.root.text()).toContain('Searching the web…');

      const togglePill = HtmlLocator.role('button', { name: 'Hide pill' });
      expect(play.root.get(togglePill).attrs?.['aria-pressed']).toBe('true');
      yield* play.click(togglePill);
      expect(
        play.root.get(HtmlLocator.role('button', { name: 'Show pill' })).attrs?.['aria-pressed'],
      ).toBe('false');

      const pickG3 = HtmlLocator.role('button', { name: 'G3' });
      yield* play.click(pickG3);
      expect(play.root.get(pickG3).attrs?.['aria-pressed']).toBe('true');
    }),
  ));

test('web cursor renders variants and reduced-motion immediate text', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(CursorRoot, {});
      expect(play.root.text()).toContain('Agent');
      expect(play.root.text()).toContain('Designer');
      expect(play.root.text()).toContain('Verified reduced motion');
      const carets = Locator.make('cursor carets', (root) =>
        Locator.elements(root).filter((node) => node.attrs?.['data-caret'] !== undefined),
      );
      expect(play.root.all(carets)).toHaveLength(3);
    }),
  ));

test('web liveline-states renders all six states and toggles loading and empty', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(LivelineRoot, {});
      expect(play.root.text()).toContain('showValue');
      expect(play.root.text()).toContain('valueMomentumColor');
      expect(play.root.text()).toContain('Target');
      expect(play.root.text()).toContain('Loading…');
      expect(play.root.text()).toContain('No readings yet');

      const loadingBtn = HtmlLocator.role('button', { name: 'Toggle loading' });
      const emptyBtn = HtmlLocator.role('button', { name: 'Toggle empty' });
      const loadingStates = Locator.make('loading livelines', (root) =>
        Locator.elements(root).filter((node) => node.attrs?.['data-liveline-state'] === 'loading'),
      );
      const emptyStates = Locator.make('empty livelines', (root) =>
        Locator.elements(root).filter((node) => node.attrs?.['data-liveline-state'] === 'empty'),
      );

      expect(play.root.all(loadingStates)).toHaveLength(1);
      expect(play.root.all(emptyStates)).toHaveLength(1);

      yield* play.click(loadingBtn);
      expect(play.root.all(loadingStates)).toHaveLength(2);

      yield* play.click(loadingBtn);
      yield* play.click(emptyBtn);
      expect(play.root.all(emptyStates)).toHaveLength(2);
    }),
  ));
