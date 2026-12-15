import * as ResizableState from '@repo/design-system/ui/resizable-state';
import type { Cause } from 'effect';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

// The pointer and keyboard of a react-resizable-panels group on the web. A pointer within a
// handle's hit-area margin takes it, from anywhere on the page, so the document's pointer events
// are read in the capture phase; the cursor shows the direction while a handle is under the
// pointer or dragged. F6 moves focus between handles; the splitter keys are each handle's own.

type HandleData = {
  readonly id: string;
  readonly fine: number;
  readonly coarse: number;
  readonly disabled: boolean;
};

const cursors = new Map<string, string>();
let cursorSheet: HTMLStyleElement | null = null;

/** One stylesheet holds the cursor every group asks for: `move` where two directions meet. */
function showCursor(group: string, cursor: string | null) {
  if (cursor === null) {
    cursors.delete(group);
  } else {
    cursors.set(group, cursor);
  }
  const wanted = new Set(cursors.values());
  const style = wanted.size > 1 ? 'move' : (wanted.values().next().value ?? null);
  if (style === null) {
    cursorSheet?.remove();
    cursorSheet = null;
    return;
  }
  cursorSheet ??= document.createElement('style');
  if (!cursorSheet.isConnected) {
    document.head.append(cursorSheet);
  }
  cursorSheet.textContent = `*{cursor: ${style} !important;}`;
}

const parseHandles = (text: string): ReadonlyArray<HandleData> => JSON.parse(text);
const sender =
  (queue: Queue.Queue<typeof ResizableState.ResizableMessage.Type, Cause.Done>) =>
  (message: typeof ResizableState.ResizableMessage.Type) =>
    Queue.offerUnsafe(queue, message);
const pointerListener =
  (listener: (event: PointerEvent) => void): EventListener =>
  (event) => {
    if (event instanceof PointerEvent) {
      listener(event);
    }
  };
const mouseListener =
  (listener: (event: MouseEvent) => void): EventListener =>
  (event) => {
    if (event instanceof MouseEvent) {
      listener(event);
    }
  };
const cursorFor = (vertical: boolean) => (vertical ? 'ns-resize' : 'ew-resize');

const coarse = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches;

export const ResizablePointer = Mount.makeStream(
  'DesignSystemResizablePointer',
  { args: { group: Schema.String, vertical: Schema.Boolean, handles: Schema.String } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof ResizableState.ResizableMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        let args = first;
        let handles = parseHandles(args.handles);
        let drag: { readonly id: string; readonly start: number } | null = null;
        const offer = sender(queue);
        const ownHandle = (target: EventTarget | null) =>
          target instanceof HTMLElement &&
          target.dataset['resizeHandle'] !== undefined &&
          target.dataset['panelGroupId'] === args.group
            ? target
            : null;
        const elements = () =>
          [...node.querySelectorAll<HTMLElement>('[data-resize-handle]')].filter(
            (element) => ownHandle(element) !== null,
          );
        const elementOf = (id: string) =>
          elements().find((element) => element.dataset['panelResizeHandleId'] === id);
        /** The first enabled handle whose rectangle, grown by its hit-area margin, holds the point. */
        const hit = (x: number, y: number) =>
          handles.find((handle) => {
            const box = handle.disabled ? undefined : elementOf(handle.id)?.getBoundingClientRect();
            const margin = coarse ? handle.coarse : handle.fine;
            return (
              box !== undefined &&
              x >= box.left - margin &&
              x <= box.right + margin &&
              y >= box.top - margin &&
              y <= box.bottom + margin
            );
          });
        const cursor = (active: boolean) =>
          showCursor(args.group, active ? cursorFor(args.vertical) : null);
        const along = (event: PointerEvent) => (args.vertical ? event.clientY : event.clientX);
        const end = () => {
          if (drag !== null) {
            offer(ResizableState.ResizableMessage.DragEnd({ handle: drag.id }));
            drag = null;
          }
        };
        const down = (event: PointerEvent) => {
          const handle = event.isPrimary ? hit(event.clientX, event.clientY) : undefined;
          if (handle === undefined) {
            return;
          }
          event.preventDefault();
          // A press beside the handle, in its margin, does not reach what is under it. Other
          // groups' listeners on the body still run, so crossing handles drag together.
          if (ownHandle(event.target) === null) {
            event.stopPropagation();
          }
          drag = { id: handle.id, start: along(event) };
          cursor(true);
          offer(ResizableState.ResizableMessage.DragStart({ handle: handle.id }));
        };
        const move = (event: PointerEvent) => {
          if (drag !== null && event.buttons === 0) {
            // Released outside the window.
            end();
          }
          if (drag === null) {
            cursor(event.isPrimary && hit(event.clientX, event.clientY) !== undefined);
            return;
          }
          event.preventDefault();
          const box = node.getBoundingClientRect();
          const extent = args.vertical ? box.height : box.width;
          const rtl = !args.vertical && getComputedStyle(node).direction === 'rtl';
          const delta = extent > 0 ? ((along(event) - drag.start) / extent) * 100 : 0;
          offer(
            ResizableState.ResizableMessage.Drag({ handle: drag.id, delta: rtl ? -delta : delta }),
          );
        };
        const up = (event: MouseEvent) => {
          if (drag === null) {
            return;
          }
          event.preventDefault();
          end();
          cursor(hit(event.clientX, event.clientY) !== undefined);
        };
        const key = (event: KeyboardEvent) => {
          const target = ownHandle(event.target);
          if (target === null || event.defaultPrevented) {
            return;
          }
          const id = target.dataset['panelResizeHandleId'] ?? '';
          if (handles.find((handle) => handle.id === id)?.disabled ?? true) {
            return;
          }
          if (event.key === 'F6') {
            event.preventDefault();
            const all = elements();
            const at = all.indexOf(target);
            const step = event.shiftKey ? all.length - 1 : 1;
            all[(at + step) % all.length]?.focus();
          }
        };
        const { body } = node.ownerDocument;
        const listeners: ReadonlyArray<readonly [string, EventListener]> = [
          ['pointerdown', pointerListener(down)],
          ['pointermove', pointerListener(move)],
          ['pointerup', pointerListener(up)],
          ['pointercancel', pointerListener(up)],
          ['contextmenu', mouseListener(up)],
        ];
        for (const [type, listener] of listeners) {
          body.addEventListener(type, listener, { capture: true });
        }
        node.addEventListener('keydown', key);
        offer(
          ResizableState.ResizableMessage.Direction({
            rtl: getComputedStyle(node).direction === 'rtl',
          }),
        );
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            for (const [type, listener] of listeners) {
              body.removeEventListener(type, listener, { capture: true });
            }
            node.removeEventListener('keydown', key);
            drag = null;
            showCursor(args.group, null);
          }),
        );
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            args = next;
            handles = parseHandles(next.handles);
          }),
        );
      }),
    ),
);
