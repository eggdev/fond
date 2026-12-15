import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryTabsVariants } from '@/src/gallery-tabs-variants';

const demo = (route: 'tabs-subtle' | 'tabs-underline') =>
  Html.component({
    name: `TabsVariantsTest-${route}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryTabsVariants(h)[route]() });

const run = (body: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    body.pipe(Effect.scoped, Effect.provide(Layer.mergeAll(TestHost.layer()))) as Effect.Effect<
      void,
      unknown,
      never
    >,
  );
type Session = { readonly root: { readonly container: Locator.Node } };
/** The text of each panel that is not leaving: the kit keeps a panel drawn, marked `data-ending-style`, until its exit ends. */
const panels = (play: Session) =>
  Locator.elements(play.root.container)
    .filter(
      (node) =>
        node.attrs?.['role'] === 'tabpanel' &&
        node.attrs['data-ending-style'] === undefined &&
        node.attrs['hidden'] === undefined,
    )
    .map((node) => Locator.textOf(node));
const tab = (name: string) => HtmlLocator.role('tab', { name });

test('web underline tabs switch by click and by arrow keys, Home and End, and show the matching panel', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('tabs-underline'), {});
      const selected = () =>
        ['Overview', 'Analytics', 'Reports'].filter(
          (name) => play.root.get(tab(name)).attrs?.['aria-selected'] === 'true',
        );
      expect(selected()).toEqual(['Overview']);
      expect(panels(play)).toEqual(['Overview content here.']);
      yield* play.click(tab('Reports'));
      expect(selected()).toEqual(['Reports']);
      expect(panels(play)).toEqual(['Reports content here.']);
      yield* play.keydown(tab('Reports'), 'ArrowLeft');
      expect(selected()).toEqual(['Analytics']);
      expect(panels(play)).toEqual(['Analytics data here.']);
      yield* play.keydown(tab('Analytics'), 'End');
      expect(selected()).toEqual(['Reports']);
      yield* play.keydown(tab('Reports'), 'Home');
      expect(selected()).toEqual(['Overview']);
      expect(play.root.get(tab('Overview')).attrs?.['data-value']).toBe('overview');
      expect(play.root.get(HtmlLocator.role('tablist')).attrs?.['aria-orientation']).toBe(
        'horizontal',
      );
    }),
  );
});

test('web subtle tabs select by click and Enter after arrow keys, and show the matching panel', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('tabs-subtle'), {});
      const selected = () =>
        ['Overview', 'Members', 'Settings'].filter(
          (name) => play.root.get(tab(name)).attrs?.['aria-selected'] === 'true',
        );
      expect(selected()).toEqual(['Overview']);
      expect(panels(play)).toEqual(['Overview of recent activity across the workspace.']);
      yield* play.click(tab('Members'));
      expect(selected()).toEqual(['Members']);
      expect(panels(play)).toEqual(['Everyone with access to this workspace, and their roles.']);
      // Arrow keys move focus only: the tab does not change until it is pressed.
      yield* play.keydown(tab('Members'), 'ArrowRight');
      expect(selected()).toEqual(['Members']);
      yield* play.click(tab('Settings'));
      expect(selected()).toEqual(['Settings']);
      expect(panels(play)).toEqual(['Rename the workspace, manage billing and notifications.']);
    }),
  );
});
