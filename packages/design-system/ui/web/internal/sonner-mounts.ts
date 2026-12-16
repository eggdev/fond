import * as SonnerGeometry from '@repo/design-system/ui/sonner-geometry';
import * as SonnerState from '@repo/design-system/ui/sonner-state';
import type { Cause } from 'effect';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

type Message = typeof SonnerState.SonnerMessage.Type;

const sender = (queue: Queue.Queue<Message, Cause.Done>) => (next: Message) =>
  Queue.offerUnsafe(queue, next);

const identity = Schema.Union([Schema.Number, Schema.String]);
/** A press on a toast that cannot be dismissed neither focuses the stack nor presses it. */
const fixed = (event: Event) =>
  event.target instanceof HTMLElement && event.target.dataset['dismissible'] === 'false';
const axisOf = (x: number, y: number) => (Math.abs(x) > Math.abs(y) ? 'x' : 'y');

/**
 * One toast's DOM work: it reports its first frame and its height, follows a
 * press that drags it, and decides whether the drag dismisses it. The swipe
 * follows the library: the axis locks on the first move and applies from the
 * next, a drag against an allowed direction is dampened, and a drag ends the
 * toast at 45 points or at more than 0.11 points a millisecond.
 */
export const sonnerToastMount = Mount.makeStream(
  'DesignSystemSonnerToast',
  {
    args: {
      id: identity,
      mounted: Schema.Boolean,
      rev: Schema.Number,
      dismissible: Schema.Boolean,
      disabled: Schema.Boolean,
      directions: Schema.Array(Schema.String),
      swipeOut: Schema.Boolean,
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
        let current = first;
        let origin: { readonly x: number; readonly y: number } | undefined;
        let startedAt = 0;
        let axis: 'x' | 'y' | undefined;
        let amount = { x: 0, y: 0 };

        // The height with the content at its own size, as the stack's height of the toast.
        const measure = (initial: boolean) => {
          const kept = li.style.height;
          li.style.height = 'auto';
          const { height } = li.getBoundingClientRect();
          li.style.height = kept;
          send(SonnerState.SonnerMessage.Measured({ id: current.id, height, initial }));
        };
        // Reading the layout first gives the enter transition a state to start from.
        li.getBoundingClientRect();
        send(SonnerState.SonnerMessage.Mounted({ id: current.id }));
        send(
          SonnerState.SonnerMessage.Measured({
            id: current.id,
            height: li.getBoundingClientRect().height,
            initial: true,
          }),
        );

        const onDown = (event: PointerEvent) => {
          if (event.button === 2 || current.disabled || !current.dismissible) {
            return;
          }
          startedAt = event.timeStamp;
          send(SonnerState.SonnerMessage.Interacting({ interacting: true }));
          // The toast keeps the pointer, outside it too, while it is dragged.
          if (event.target instanceof Element) {
            event.target.setPointerCapture(event.pointerId);
            if (event.target.tagName === 'BUTTON') {
              return;
            }
          }
          send(SonnerState.SonnerMessage.SwipeStart({ id: current.id }));
          origin = { x: event.clientX, y: event.clientY };
        };
        const onMove = (event: PointerEvent) => {
          if (origin === undefined || !current.dismissible) {
            return;
          }
          if ((window.getSelection()?.toString().length ?? 0) > 0) {
            return;
          }
          const dx = event.clientX - origin.x;
          const dy = event.clientY - origin.y;
          const locked = axis;
          if (axis === undefined && (Math.abs(dx) > 1 || Math.abs(dy) > 1)) {
            axis = axisOf(dx, dy);
          }
          amount = {
            x: locked === 'x' ? SonnerGeometry.sonnerSwipeAmount('x', dx, current.directions) : 0,
            y: locked === 'y' ? SonnerGeometry.sonnerSwipeAmount('y', dy, current.directions) : 0,
          };
          send(SonnerState.SonnerMessage.SwipeMove({ id: current.id, ...amount }));
        };
        const finish = () => {
          origin = undefined;
          axis = undefined;
          amount = { x: 0, y: 0 };
        };
        const onUp = (event: PointerEvent) => {
          send(SonnerState.SonnerMessage.Interacting({ interacting: false }));
          if (current.swipeOut || !current.dismissible || origin === undefined) {
            return;
          }
          const swiped = axis ?? 'y';
          const distance = swiped === 'x' ? amount.x : amount.y;
          const elapsed = event.timeStamp - startedAt;
          if (SonnerGeometry.sonnerSwipeDismisses(swiped, distance, elapsed, current.directions)) {
            send(
              SonnerState.SonnerMessage.SwipedAway({
                id: current.id,
                direction: SonnerGeometry.sonnerSwipeWay(swiped, distance),
              }),
            );
          } else {
            send(SonnerState.SonnerMessage.SwipeCancel({ id: current.id }));
          }
          finish();
        };
        const onCancel = () => {
          if (origin !== undefined) {
            send(SonnerState.SonnerMessage.SwipeCancel({ id: current.id }));
          }
          send(SonnerState.SonnerMessage.Interacting({ interacting: false }));
          finish();
        };
        li.addEventListener('pointerdown', onDown);
        li.addEventListener('pointermove', onMove);
        li.addEventListener('pointerup', onUp);
        li.addEventListener('pointercancel', onCancel);
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            li.removeEventListener('pointerdown', onDown);
            li.removeEventListener('pointermove', onMove);
            li.removeEventListener('pointerup', onUp);
            li.removeEventListener('pointercancel', onCancel);
          }),
        );
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) =>
            Effect.gen(function* () {
              const before = current;
              current = next;
              if (next.mounted && (!before.mounted || next.rev !== before.rev)) {
                // After the render that wrote the new content.
                yield* Effect.yieldNow;
                if (li.isConnected) {
                  measure(false);
                }
              }
            }),
          ),
        );
      }),
    ),
);

/**
 * The `<section>`: the hotkey opens the stack and focuses it, Escape in the
 * stack shuts it, and a hidden page pauses the timers.
 */
export const sonnerRootMount = Mount.makeStream(
  'DesignSystemSonnerRoot',
  { args: { hotkey: Schema.Array(Schema.String) } },
  (node: unknown, first, changes) =>
    Stream.callback<Message>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const section = node;
        const send = sender(queue);
        let { hotkey } = first;
        const list = () => [...section.querySelectorAll('ol')].at(-1);
        const onKey = (event: KeyboardEvent) => {
          const pressed =
            hotkey.length > 0 &&
            hotkey.every((key) => Reflect.get(event, key) === true || event.code === key);
          const stack = list();
          if (pressed) {
            send(SonnerState.SonnerMessage.Expanded({ expanded: true }));
            stack?.focus();
          }
          if (
            event.code === 'Escape' &&
            stack !== undefined &&
            (document.activeElement === stack || stack.contains(document.activeElement))
          ) {
            send(SonnerState.SonnerMessage.Expanded({ expanded: false }));
          }
        };
        const onVisibility = () =>
          send(SonnerState.SonnerMessage.Hidden({ hidden: document.hidden }));
        document.addEventListener('keydown', onKey);
        document.addEventListener('visibilitychange', onVisibility);
        onVisibility();
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            document.removeEventListener('keydown', onKey);
            document.removeEventListener('visibilitychange', onVisibility);
          }),
        );
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) =>
            Effect.sync(() => {
              ({ hotkey } = next);
            }),
          ),
        );
      }),
    ),
);

/**
 * The `<ol>`: the stack opens under the pointer and shuts when it leaves,
 * unless a toast is pressed, and focus goes back to where it came from when it
 * leaves the stack.
 */
export const sonnerListMount = Mount.makeStream(
  'DesignSystemSonnerList',
  { args: { interacting: Schema.Boolean } },
  (node: unknown, first, changes) =>
    Stream.callback<Message>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const ol = node;
        const send = sender(queue);
        let { interacting } = first;
        let within = false;
        let came: HTMLElement | null = null;
        const onFocusIn = (event: FocusEvent) => {
          if (fixed(event) || within) {
            return;
          }
          within = true;
          came = event.relatedTarget instanceof HTMLElement ? event.relatedTarget : null;
        };
        const restore = () => {
          if (came !== null) {
            came.focus({ preventScroll: true });
            came = null;
          }
        };
        const onFocusOut = (event: FocusEvent) => {
          if (
            within &&
            !(event.relatedTarget instanceof Node && ol.contains(event.relatedTarget))
          ) {
            within = false;
            restore();
          }
        };
        const expand = () => send(SonnerState.SonnerMessage.Expanded({ expanded: true }));
        const onLeave = () => {
          // Not while a toast is pressed, as when it is swiped.
          if (!interacting) {
            send(SonnerState.SonnerMessage.Expanded({ expanded: false }));
          }
        };
        ol.addEventListener('focusin', onFocusIn);
        ol.addEventListener('focusout', onFocusOut);
        ol.addEventListener('mouseenter', expand);
        ol.addEventListener('mousemove', expand);
        ol.addEventListener('mouseleave', onLeave);
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            ol.removeEventListener('focusin', onFocusIn);
            ol.removeEventListener('focusout', onFocusOut);
            ol.removeEventListener('mouseenter', expand);
            ol.removeEventListener('mousemove', expand);
            ol.removeEventListener('mouseleave', onLeave);
            restore();
          }),
        );
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) =>
            Effect.sync(() => {
              ({ interacting } = next);
            }),
          ),
        );
      }),
    ),
);
