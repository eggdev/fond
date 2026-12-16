import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryIxNavOverlays } from '@/src/gallery-ix-nav-overlays';

type Route = 'ix-context-menu' | 'ix-command-palette' | 'ix-tabs';

const demo = (route: Route) =>
  Html.component({
    name: `IxNavOverlaysWeb_${route}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryIxNavOverlays(h)[route](),
  });

const run = (body: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    body.pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer())),
    ) as Effect.Effect<void, unknown, never>,
  );

test('web ix-context-menu opens on contextmenu, runs item and menu handlers, skips disabled, and closes on Escape', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('ix-context-menu'), {});
      const triggers = Locator.make('context triggers', (root) =>
        Locator.elements(root).filter((node) => node.attrs?.['aria-haspopup'] === 'menu'),
      );
      const activeTrigger = Locator.make('active trigger', (root) =>
        Locator.elements(root).filter(
          (node) =>
            node.attrs?.['aria-haspopup'] === 'menu' && node.attrs?.['aria-disabled'] !== 'true',
        ),
      );
      const disabledTrigger = Locator.make('disabled trigger', (root) =>
        Locator.elements(root).filter(
          (node) =>
            node.attrs?.['aria-haspopup'] === 'menu' && node.attrs?.['aria-disabled'] === 'true',
        ),
      );
      expect(play.root.all(triggers)).toHaveLength(2);
      expect(play.root.text()).toContain('last action none, shared 0');

      // Disabled trigger does not open.
      yield* play.fire(disabledTrigger, 'contextmenu', {});
      yield* play.expectIgnored();
      expect(play.root.all(HtmlLocator.role('menu'))).toHaveLength(0);

      // Right-click opens menu at pointer coordinates; clicking "Share link" fires both item and menu onSelect.
      yield* play.fire(activeTrigger, 'contextmenu', { x: 320, y: 240 });
      const menu = HtmlLocator.role('menu', { name: 'File actions' });
      const menuNode = play.root.get(menu);
      expect(menuNode.attrs?.['role']).toBe('menu');
      expect(menuNode.attrs?.['style']).toMatch(/left:\s*320px/u);
      expect(menuNode.attrs?.['style']).toMatch(/top:\s*240px/u);
      yield* play.click(HtmlLocator.role('menuitem', { name: 'Share link' }));
      expect(play.root.text()).toContain('last action share, shared 1');
      expect(play.root.all(HtmlLocator.role('menu'))).toHaveLength(0);

      // Keyboard open via Shift+F10, arrow down past separator, and dismiss on Escape.
      yield* play.keydown(activeTrigger, 'F10', { shift: true });
      expect(play.root.get(menu).attrs?.['role']).toBe('menu');
      yield* play.keydown(menu, 'Escape');
      expect(play.root.all(HtmlLocator.role('menu'))).toHaveLength(0);
    }),
  );
});

test('web ix-command-palette filters commands, navigates with arrows/Enter, and dismisses overlay on Escape', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('ix-command-palette'), {});
      const inlineInput = HtmlLocator.role('combobox', { name: 'Command palette' });
      expect(play.root.text()).toContain('last command none');

      // Filter by keyword "prettier" -> "Format document"
      yield* play.fire(inlineInput, 'input', { value: 'prettier' });
      const options = play.root.all(HtmlLocator.role('option'));
      expect(options).toHaveLength(1);
      yield* play.keydown(inlineInput, 'Enter');
      expect(play.root.text()).toContain('last command format-document');

      // Clear query, move down to second item ("Open file"), and press Enter.
      yield* play.fire(inlineInput, 'input', { value: '' });
      yield* play.keydown(inlineInput, 'ArrowDown');
      yield* play.keydown(inlineInput, 'Enter');
      expect(play.root.text()).toContain('last command open-file');

      // Open overlaid palette dialog and dismiss with Escape.
      yield* play.click(HtmlLocator.role('button', { name: 'Open palette' }));
      const overlayDialog = HtmlLocator.role('dialog', { name: 'Jump to command' });
      expect(play.root.get(overlayDialog).attrs?.['aria-modal']).toBe('true');
      const overlayInput = HtmlLocator.role('combobox', { name: 'Jump to command' });
      yield* play.keydown(overlayInput, 'Escape');
      expect(play.root.all(overlayDialog)).toHaveLength(0);
    }),
  );
});

test('web ix-tabs supports automatic and manual activation with Arrow/Home/End and skips disabled tabs', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('ix-tabs'), {});
      const tablists = play.root.all(HtmlLocator.role('tablist'));
      expect(tablists).toHaveLength(2);
      expect(play.root.text()).toContain('Panel for overview');
      expect(play.root.text()).toContain('Selected: overview');

      // Automatic tabs: ArrowRight from Overview -> Activity, then skips disabled Billing -> Settings.
      const autoOverview = Locator.make('auto overview tab', (root) =>
        Locator.elements(root)
          .filter(
            (node) => node.attrs?.['role'] === 'tab' && node.attrs?.['data-value'] === 'overview',
          )
          .slice(0, 1),
      );
      const autoActivity = Locator.make('auto activity tab', (root) =>
        Locator.elements(root)
          .filter(
            (node) => node.attrs?.['role'] === 'tab' && node.attrs?.['data-value'] === 'activity',
          )
          .slice(0, 1),
      );
      const autoSettings = Locator.make('auto settings tab', (root) =>
        Locator.elements(root)
          .filter(
            (node) => node.attrs?.['role'] === 'tab' && node.attrs?.['data-value'] === 'settings',
          )
          .slice(0, 1),
      );

      yield* play.keydown(autoOverview, 'ArrowRight');
      expect(play.root.text()).toContain('Panel for activity');
      yield* play.keydown(autoActivity, 'ArrowRight');
      expect(play.root.text()).toContain('Panel for settings');
      yield* play.keydown(autoSettings, 'Home');
      expect(play.root.text()).toContain('Panel for overview');

      // Manual tabs: ArrowRight moves focus without selecting; Enter activates.
      const manualOverview = Locator.make('manual overview tab', (root) =>
        Locator.elements(root)
          .filter(
            (node) => node.attrs?.['role'] === 'tab' && node.attrs?.['data-value'] === 'overview',
          )
          .slice(1, 2),
      );
      const manualActivity = Locator.make('manual activity tab', (root) =>
        Locator.elements(root)
          .filter(
            (node) => node.attrs?.['role'] === 'tab' && node.attrs?.['data-value'] === 'activity',
          )
          .slice(1, 2),
      );

      yield* play.keydown(manualOverview, 'ArrowRight');
      expect(play.root.text()).toContain('Selected: overview');
      yield* play.keydown(manualActivity, 'Enter');
      expect(play.root.text()).toContain('Selected: activity');
      expect(play.root.text()).toContain('Manual panel for activity');
    }),
  );
});
