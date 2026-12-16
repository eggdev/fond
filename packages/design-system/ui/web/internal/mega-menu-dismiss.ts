import * as MegaMenuState from '@repo/design-system/ui/mega-menu-state';
import { Effect, Queue, Stream } from 'effect';
import { Mount } from 'effect/ui';

/** Close the menu when a pointer press lands outside its root. */
export const closeMegaMenuOutside = Mount.makeStream(
  'DesignSystemMegaMenuOutsidePress',
  {},
  (node: unknown) =>
    Stream.callback<typeof MegaMenuState.megaMenuMessage.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          if (!(node instanceof HTMLElement)) {
            return null;
          }
          const handler = (event: PointerEvent) => {
            if (event.target instanceof Node && !node.contains(event.target)) {
              Queue.offerUnsafe(queue, MegaMenuState.megaMenuMessage.Close());
            }
          };
          node.ownerDocument.addEventListener('pointerdown', handler, true);
          return handler;
        }),
        (handler) =>
          Effect.sync(() => {
            if (handler !== null && node instanceof HTMLElement) {
              node.ownerDocument.removeEventListener('pointerdown', handler, true);
            }
          }),
      ),
    ),
);
