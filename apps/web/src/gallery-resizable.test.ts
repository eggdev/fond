import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryResizable } from '@/src/gallery-resizable';

const Gallery = Html.component({
  name: 'ResizableGalleryTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryResizable(h).resizable(),
});

const separators = HtmlLocator.role('separator');
const separator = (index: number) =>
  Locator.make(`separator ${index}`, (root) => {
    const found = separators.all(root)[index];
    return found === undefined ? [] : [found];
  });
const button = (name: string) => HtmlLocator.role('button', { name });

test('web resizable moves a handle with the splitter keys and reports aria-valuenow', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Gallery, {});
        yield* TestHost.settle;
        const now = (index: number) => play.root.get(separator(index)).attrs?.['aria-valuenow'];
        expect(now(0)).toBe('50');
        yield* play.keydown(separator(0), 'ArrowRight');
        expect(now(0)).toBe('60');
        yield* play.keydown(separator(0), 'Home');
        expect(now(0)).toBe('0');
        yield* play.keydown(separator(0), 'End');
        expect(now(0)).toBe('100');
        // The nested vertical group takes the up and down arrows.
        yield* play.keydown(separator(1), 'ArrowDown');
        expect(now(1)).toBe('35');
        // The sidebar stops at its min size; Shift moves a whole step.
        yield* play.keydown(separator(2), 'ArrowLeft');
        yield* play.keydown(separator(2), 'ArrowLeft');
        expect(now(2)).toBe('20');
        yield* play.keydown(separator(2), 'ArrowRight', { shift: true });
        expect(now(2)).toBe('100');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ) as Effect.Effect<void, unknown, never>,
  );
});

test('web resizable runs commands, keeps its layout across a remount and paints Enter only', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Gallery, {});
        yield* TestHost.settle;
        const text = () => play.root.text();
        expect(text()).toContain('Layout: 30.0, 70.0');
        yield* play.click(button('Collapse sidebar'));
        yield* TestHost.settle;
        expect(text()).toContain('Layout: 4.0, 96.0');
        expect(text()).toContain('Sidebar: collapsed, last resize 4.0');
        yield* play.click(button('Expand sidebar'));
        yield* TestHost.settle;
        expect(text()).toContain('Layout: 30.0, 70.0');
        yield* play.click(button('Resize to 40'));
        yield* TestHost.settle;
        yield* play.click(button('Read size'));
        expect(text()).toContain('Size: 40.0');
        // Enter collapses the sidebar on screen without the group deciding it.
        yield* play.keydown(separator(3), 'Enter');
        expect(play.root.get(separator(3)).attrs?.['aria-valuenow']).toBe('4');
        expect(text()).toContain('Layout: 40.0, 60.0');
        // The saved layout is the painted one, so it comes back after a remount.
        yield* play.click(button('Hide group'));
        yield* play.expect(Locator.text('Group hidden')).toExist();
        yield* play.click(button('Show group'));
        yield* TestHost.settle;
        expect(text()).toContain('Layout: 4.0, 96.0');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ) as Effect.Effect<void, unknown, never>,
  );
});
