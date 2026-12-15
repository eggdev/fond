import type { ToastSwipeDirection } from '@repo/design-system/ui/toast-options';
import * as ToastState from '@repo/design-system/ui/toast-state';
import * as ToastSwipe from '@repo/design-system/ui/toast-swipe';
import * as ToastViewportMount from '@repo/design-system/ui/web/internal/toast-viewport-mount';
import type { Cause } from 'effect';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

type Message = typeof ToastState.ToastMessage.Type;
type Send = (message: Message) => void;
type Args = {
  readonly open: boolean;
  readonly swipeDirection: ToastSwipeDirection;
  readonly swipeThreshold: number;
  readonly label: string;
  readonly announce: 'assertive' | 'polite';
};

const sender =
  (queue: Queue.Queue<Message, Cause.Done>): Send =>
  (next) =>
    Queue.offerUnsafe(queue, next);

/** Radix's `getAnnounceTextContent`: the text a screen reader should hear. */
function announceText(container: HTMLElement): string[] {
  const text: string[] = [];
  for (const node of container.childNodes) {
    if (node.nodeType === Node.TEXT_NODE && node.textContent) {
      text.push(node.textContent);
    }
    if (!(node instanceof HTMLElement) || node.ariaHidden === 'true' || node.hidden) {
      continue;
    }
    if (node.style.display === 'none') {
      continue;
    }
    if (node.dataset['radixToastAnnounceExclude'] === '') {
      const alt = node.dataset['radixToastAnnounceAlt'];
      if (alt) {
        text.push(alt);
      }
    } else {
      text.push(...announceText(node));
    }
  }
  return text;
}

const swallow = (event: Event) => {
  event.preventDefault();
  event.stopPropagation();
};

/**
 * The swipe of Radix's toast: a drag along the swipe direction starts after a
 * small buffer, follows the pointer, and either ends the toast past the
 * threshold or lets it settle. The distance goes to the model, which draws it.
 */
function swipeGesture(li: HTMLElement, read: () => Args, send: Send) {
  let start: { readonly x: number; readonly y: number } | undefined;
  let delta: { readonly x: number; readonly y: number } | undefined;
  const onDown = (event: PointerEvent) => {
    if (event.button === 0) {
      start = { x: event.clientX, y: event.clientY };
    }
  };
  const onMove = (event: PointerEvent) => {
    if (start === undefined) {
      return;
    }
    const { swipeDirection: direction } = read();
    const x = event.clientX - start.x;
    const y = event.clientY - start.y;
    const next = ToastSwipe.swipeDelta(direction, x, y);
    const buffer = event.pointerType === 'touch' ? 10 : 2;
    if (delta !== undefined) {
      delta = next;
      send(ToastState.ToastMessage.SwipeMove(next));
    } else if (ToastSwipe.swipeInDirection(next, direction, buffer)) {
      delta = next;
      send(ToastState.ToastMessage.SwipeStart());
      if (event.target instanceof Element) {
        event.target.setPointerCapture(event.pointerId);
      }
    } else if (Math.abs(x) > buffer || Math.abs(y) > buffer) {
      // Swiping the wrong way turns the gesture off for this press.
      start = undefined;
    }
  };
  const onUp = (event: PointerEvent) => {
    const moved = delta;
    if (event.target instanceof Element && event.target.hasPointerCapture(event.pointerId)) {
      event.target.releasePointerCapture(event.pointerId);
    }
    delta = undefined;
    start = undefined;
    if (moved === undefined) {
      return;
    }
    const { swipeDirection, swipeThreshold } = read();
    send(
      ToastSwipe.swipeInDirection(moved, swipeDirection, swipeThreshold)
        ? ToastState.ToastMessage.SwipeEnd(moved)
        : ToastState.ToastMessage.SwipeCancel(),
    );
    // A click that ends a swipe is not a click on what is inside.
    li.addEventListener('click', swallow, { capture: true, once: true });
  };
  li.addEventListener('pointerdown', onDown);
  li.addEventListener('pointermove', onMove);
  li.addEventListener('pointerup', onUp);
  return () => {
    li.removeEventListener('pointerdown', onDown);
    li.removeEventListener('pointermove', onMove);
    li.removeEventListener('pointerup', onUp);
    li.removeEventListener('click', swallow, { capture: true });
  };
}

/** The frame of an animation, as an effect that ends with the browser's next paint. */
const nextFrame = Effect.callback<number>((resume) => {
  const frame = requestAnimationFrame((time) => resume(Effect.succeed(time)));
  return Effect.sync(() => cancelAnimationFrame(frame));
});

/** Radix's announcement: after two frames the text is read from a hidden span, which stays a second. */
const announce = (li: HTMLElement, read: () => Args) =>
  Effect.gen(function* () {
    const text = announceText(li);
    if (text.length === 0) {
      return;
    }
    yield* nextFrame;
    yield* nextFrame;
    const { label, announce: live } = read();
    const span = document.createElement('span');
    span.setAttribute('role', 'status');
    span.setAttribute('aria-live', live);
    Object.assign(span.style, {
      position: 'absolute',
      border: '0',
      width: '1px',
      height: '1px',
      padding: '0',
      margin: '-1px',
      overflow: 'hidden',
      clip: 'rect(0px, 0px, 0px, 0px)',
      whiteSpace: 'nowrap',
      overflowWrap: 'normal',
    });
    span.textContent = `${label} ${text.join('')}`;
    yield* Effect.acquireRelease(
      Effect.sync(() => document.body.append(span)),
      () => Effect.sync(() => span.remove()),
    );
    yield* Effect.sleep('1 second');
  }).pipe(Effect.scoped);

/**
 * One toast's DOM work, as Radix's `Toast` does it: it holds its clock while
 * the viewport is paused, closes on Escape, moves focus to the viewport when a
 * button inside closes it, follows a swipe, reports the end of its exit
 * animation, and announces itself.
 */
export const toastMount = Mount.makeStream(
  'DesignSystemToast',
  {
    args: {
      open: Schema.Boolean,
      swipeDirection: Schema.Literals(['up', 'down', 'left', 'right']),
      swipeThreshold: Schema.Number,
      label: Schema.String,
      announce: Schema.Literals(['assertive', 'polite']),
    },
  },
  (node: unknown, first, changes) =>
    Stream.callback<Message>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const li = node;
        const send = sender(queue);
        let current: Args = first;
        const read = () => current;
        const viewport = () => li.parentElement;

        const close = () => {
          if (li.contains(document.activeElement)) {
            viewport()?.focus();
          }
          send(ToastState.ToastMessage.Closed());
        };
        const onPause = () => send(ToastState.ToastMessage.Paused());
        const onResume = () => send(ToastState.ToastMessage.Resumed());
        const ol = viewport();
        ol?.addEventListener(ToastViewportMount.VIEWPORT_PAUSE, onPause);
        ol?.addEventListener(ToastViewportMount.VIEWPORT_RESUME, onResume);
        if (ol?.dataset['paused'] === 'true') {
          onPause();
        }

        // Escape closes the toast it is pressed on, and elsewhere the newest toast.
        const onKeyDown = (event: KeyboardEvent) => {
          if (event.key === 'Escape' && !event.defaultPrevented) {
            close();
          }
        };
        const onDocumentKeyDown = (event: KeyboardEvent) => {
          if (event.key !== 'Escape' || event.defaultPrevented || ol?.firstElementChild !== li) {
            return;
          }
          const items = [...ol.querySelectorAll(':scope > li')];
          if (!items.some((item) => event.target instanceof Node && item.contains(event.target))) {
            close();
          }
        };
        // Pressing the action or the close button moves focus to the viewport first.
        const onClick = (event: MouseEvent) => {
          const target = event.target instanceof Element ? event.target : null;
          const excluded = target?.closest('[data-radix-toast-announce-exclude]');
          const inside = excluded && li.contains(excluded);
          if (!event.defaultPrevented && inside && li.contains(document.activeElement)) {
            viewport()?.focus();
          }
        };
        li.addEventListener('keydown', onKeyDown);
        document.addEventListener('keydown', onDocumentKeyDown, true);
        li.addEventListener('click', onClick);
        const unswipe = swipeGesture(li, read, send);

        // Presence: a closed toast leaves once its exit animation ends.
        let closing = false;
        const onAnimationEnd = (event: AnimationEvent) => {
          if (closing && event.target === li) {
            closing = false;
            send(ToastState.ToastMessage.ExitEnded());
          }
        };
        li.addEventListener('animationend', onAnimationEnd);
        li.addEventListener('animationcancel', onAnimationEnd);

        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            ol?.removeEventListener(ToastViewportMount.VIEWPORT_PAUSE, onPause);
            ol?.removeEventListener(ToastViewportMount.VIEWPORT_RESUME, onResume);
            li.removeEventListener('keydown', onKeyDown);
            document.removeEventListener('keydown', onDocumentKeyDown, true);
            li.removeEventListener('click', onClick);
            unswipe();
            li.removeEventListener('animationend', onAnimationEnd);
            li.removeEventListener('animationcancel', onAnimationEnd);
          }),
        );
        yield* announce(li, read).pipe(Effect.forkScoped);

        const beginExit = Effect.gen(function* () {
          // The change arrives with the render that set `data-state="closed"`.
          yield* Effect.yieldNow;
          if (!li.isConnected || current.open) {
            return;
          }
          const styles = getComputedStyle(li);
          if (styles.display === 'none' || styles.animationName === 'none') {
            send(ToastState.ToastMessage.ExitEnded());
          } else {
            closing = true;
          }
        });
        yield* Stream.runForEach(changes, (next) =>
          Effect.gen(function* () {
            const before = current;
            current = next;
            if (before.open && !next.open) {
              yield* beginExit;
            }
            if (!before.open && next.open) {
              closing = false;
            }
          }),
        ).pipe(Effect.forkScoped);
      }),
    ),
);
