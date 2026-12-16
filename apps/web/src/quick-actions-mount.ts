import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'textarea:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function listFocusable(container: HTMLElement): HTMLElement[] {
  const candidates = container.querySelectorAll(FOCUSABLE_SELECTOR);
  const visible: HTMLElement[] = [];
  for (const el of candidates) {
    if (
      el instanceof HTMLElement &&
      !el.hasAttribute('hidden') &&
      el.getAttribute('aria-hidden') !== 'true' &&
      el.tabIndex >= 0
    ) {
      visible.push(el);
    }
  }
  return visible;
}

/**
 * Manages modal dialog focus entry, Tab focus trapping, body scroll lock,
 * and focus restoration on unmount.
 */
export const quickActionsDialogMount = Mount.make(
  'WebQuickActionsDialog',
  { args: { mode: Schema.String } },
  (node: unknown, _first, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return;
      }
      const doc = node.ownerDocument;
      const previousFocus = doc.activeElement instanceof HTMLElement ? doc.activeElement : null;
      const previousOverflow = doc.body.style.overflow;
      doc.body.style.overflow = 'hidden';

      let frame = 0;
      const focusIntoDialog = () => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          if (doc.activeElement instanceof HTMLElement && node.contains(doc.activeElement)) {
            return;
          }
          const preferred =
            node.querySelector<HTMLElement>('textarea:not([disabled]), input:not([disabled])') ??
            listFocusable(node)[0] ??
            node;
          preferred.focus();
        });
      };

      const abort = new AbortController();
      node.addEventListener(
        'keydown',
        (event: KeyboardEvent) => {
          if (event.key !== 'Tab') {
            return;
          }
          const focusables = listFocusable(node);
          const first = focusables[0];
          const last = focusables.at(-1);
          if (!first || !last) {
            event.preventDefault();
            node.focus();
            return;
          }
          const active = doc.activeElement;
          if (event.shiftKey) {
            if (active === first || active === node || !node.contains(active)) {
              event.preventDefault();
              last.focus();
            }
            return;
          }
          if (active === last || !node.contains(active)) {
            event.preventDefault();
            first.focus();
          }
        },
        { signal: abort.signal },
      );

      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          cancelAnimationFrame(frame);
          abort.abort();
          doc.body.style.overflow = previousOverflow;
          if (previousFocus?.isConnected) {
            previousFocus.focus();
          }
        }),
      );

      focusIntoDialog();
      yield* Stream.runForEach(changes, () => Effect.sync(focusIntoDialog));
    }).pipe(Effect.scoped, Effect.as(Component.noop)),
);

/** Keeps the Quick Actions chat scroll container pinned to the latest message. */
export const stickChatToBottom = Mount.make(
  'WebQuickActionsChatStick',
  { args: { count: Schema.Number } },
  (node: unknown, _first, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return;
      }
      let frame = 0;
      const scroll = (smooth: boolean) => {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          node.scrollTo({
            top: node.scrollHeight,
            behavior: !smooth || reduce ? 'auto' : 'smooth',
          });
        });
      };
      yield* Effect.addFinalizer(() => Effect.sync(() => cancelAnimationFrame(frame)));
      scroll(false);
      yield* Stream.runForEach(changes, () => Effect.sync(() => scroll(true)));
    }).pipe(Effect.scoped, Effect.as(Component.noop)),
);
