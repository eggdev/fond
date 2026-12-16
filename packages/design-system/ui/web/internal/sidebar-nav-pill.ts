import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * Tells a nav list where its target item is. It writes `--pill-y`, `--pill-h`
 * and `--pill-o` on the list, in pixels from the list's top edge, and
 * `sidebar-nav-motion.stylex.ts` glides a pill to them. The first measurement
 * runs in the patch that draws the list, so the pill starts in place.
 *
 * An item shrinks while it is pressed. The pill measures the item at rest, so
 * a press does not move it: the item's own scale is undone.
 */
export const sidebarNavPill = Mount.make(
  'SidebarNavPill',
  { args: { target: Schema.String } },
  (node: unknown, args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return Component.noop;
      }
      const place = (target: string) => {
        const item = [...node.querySelectorAll<HTMLElement>('[data-nav-key]')].find(
          (candidate) => candidate.dataset['navKey'] === target,
        );
        if (item === undefined) {
          return;
        }
        const list = node.getBoundingClientRect();
        const rect = item.getBoundingClientRect();
        const style = getComputedStyle(item);
        const property = style.scale === 'none' ? 1 : Number(style.scale.split(' ').at(-1)) || 1;
        const transform = style.transform === 'none' ? 1 : new DOMMatrix(style.transform).d || 1;
        const height = rect.height / (property * transform);
        const top = rect.top - (height - rect.height) / 2;
        node.style.setProperty('--pill-y', `${round(top - list.top)}px`);
        node.style.setProperty('--pill-h', `${round(height)}px`);
        node.style.setProperty('--pill-o', '1');
      };
      place(args.target);
      yield* Stream.runForEach(changes, (next) => Effect.sync(() => place(next.target)));
      return Component.noop;
    }).pipe(Effect.scoped),
);
