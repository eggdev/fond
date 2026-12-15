import { Effect, Stream } from 'effect';
import { Mount } from 'effect/ui';

const frames = 2;
const pressEvents = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'] as const;

/**
 * What Radix's select does as it opens, which the kit does not:
 * - It focuses the selected item, or else the first. The kit does that for a keyboard
 *   open only, so after two frames, with focus in the popup and no item highlighted,
 *   the ArrowDown the kit would have seen is sent for it.
 * - It arms its outside-press listener late, so a press in the first moments is not an
 *   outside press. Such a press, from its pointerdown to its click, does not reach the
 *   kit either, and the popup stays open.
 */
export const selectOpening = Mount.makeStream('DesignSystemSelectOpening', {}, (node: unknown) =>
  Stream.callback<never>(() => {
    if (!(node instanceof HTMLElement)) {
      return Effect.void;
    }
    // Radix arms its outside-press listener moments after the content mounts: here, two frames.
    let armed = false;
    const view = node.ownerDocument.defaultView;
    const popup = () => node.querySelector('[role=listbox]')?.parentElement;
    let ignoring = false;
    const swallow = (event: Event) => {
      if (event.type === 'pointerdown') {
        ignoring = false;
        if (armed || (event.target instanceof Node && popup()?.contains(event.target))) {
          return;
        }
        ignoring = true;
      }
      if (!ignoring) {
        return;
      }
      if (event.type === 'click') {
        ignoring = false;
      }
      if (event.type === 'mousedown') {
        event.preventDefault();
      }
      event.stopImmediatePropagation();
    };
    let frame = 0;
    let seen = 0;
    const highlight = () => {
      seen += 1;
      if (seen < frames) {
        frame = requestAnimationFrame(highlight);
        return;
      }
      armed = true;
      const active = node.ownerDocument.activeElement;
      if (
        active instanceof HTMLElement &&
        node.contains(active) &&
        node.querySelector('[data-highlighted]') === null
      ) {
        active.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
        );
      }
    };
    return Effect.acquireRelease(
      Effect.sync(() => {
        for (const type of pressEvents) {
          view?.addEventListener(type, swallow, true);
        }
        frame = requestAnimationFrame(highlight);
      }),
      () =>
        Effect.sync(() => {
          for (const type of pressEvents) {
            view?.removeEventListener(type, swallow, true);
          }
          cancelAnimationFrame(frame);
        }),
    );
  }),
);
