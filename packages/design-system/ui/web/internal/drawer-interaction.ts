import * as DrawerState from '@repo/design-system/ui/drawer-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

function scrollsBeforeDrawer(el: Element, panel: HTMLElement, vertical: boolean) {
  let target: Element | null = el;
  while (target && target !== panel) {
    if (vertical ? target.scrollTop > 0 : target.scrollLeft > 0) {
      return true;
    }
    target = target.parentElement;
  }
  return false;
}
/** vaul's insets: the page steps back 26px across, a nested drawer's parent 16px. */
const pageInset = 26;
const nestedInset = 16;
/** Where the stepped-back background sits as `[x, y]`, `progress` 0 being fully back and 1 in place. */
function backgroundShift(nested: boolean, along: boolean, progress: number): [string, string] {
  const offset = nested
    ? `${-nestedInset * (1 - progress)}px`
    : `calc(env(safe-area-inset-top) + ${14 * (1 - progress)}px)`;
  return along ? ['0', offset] : [offset, '0'];
}
/** vaul moves the page with one `transform`, so its shift is scaled too; a nested parent already has a transform of its own. */
function place(wrapper: HTMLElement, nested: boolean, scale: number, [x, y]: [string, string]) {
  if (nested) {
    wrapper.style.scale = String(scale);
    wrapper.style.translate = `${x} ${y}`;
  } else {
    wrapper.style.transform = `scale(${scale}) translate3d(${x}, ${y}, 0)`;
  }
}
const wrapperKeys = ['scale', 'translate', 'transform', 'transformOrigin', 'borderRadius'] as const;
function scaleDrawerBackground(
  doc: Document,
  width: number,
  args: { parent: string; scale: boolean; body: boolean; background: boolean; direction: string },
) {
  const parent = args.parent
    ? doc.querySelector<HTMLElement>(`[data-vaul-uid="${CSS.escape(args.parent)}"]`)
    : null;
  const wrapper =
    parent ?? (args.scale ? doc.querySelector<HTMLElement>('[data-vaul-drawer-wrapper]') : null);
  const vertical = args.direction === 'bottom' || args.direction === 'top';
  const inset = parent ? nestedInset : pageInset;
  const initial = 1 - inset / width;
  const originalBackground = doc.body.style.backgroundColor;
  const saved = wrapper ? wrapperKeys.map((key) => wrapper.style[key]) : [];
  const along = parent ? true : vertical;
  const darkens = !parent && args.body && args.background;
  if (wrapper) {
    wrapper.style.transformOrigin = along ? 'center top' : 'left center';
    place(wrapper, parent !== null, initial, backgroundShift(parent !== null, along, 0));
    wrapper.style.borderRadius = '8px';
    if (darkens) {
      doc.body.style.backgroundColor = 'black';
    }
  }
  const restore = () => {
    if (wrapper) {
      for (const [index, key] of wrapperKeys.entries()) {
        wrapper.style[key] = saved[index] ?? '';
      }
      if (darkens) {
        doc.body.style.backgroundColor = originalBackground;
      }
    }
  };
  /** The scaled background follows a drag back: `progress` 0 is open, 1 is dragged away (vaul's `onDrag` and `onNestedDrag`). */
  const follow = (progress: number) => {
    if (!wrapper) {
      return;
    }
    place(
      wrapper,
      parent !== null,
      Math.min(1, initial + progress * (1 - initial)),
      backgroundShift(parent !== null, along, progress),
    );
    if (!parent) {
      wrapper.style.borderRadius = `${8 - progress * 8}px`;
    }
  };
  return { restore, follow };
}

export const drawerInteraction = Mount.makeStream(
  'DrawerInteraction',
  {
    args: {
      direction: Schema.String,
      handleOnly: Schema.Boolean,
      touchGripOnly: Schema.Boolean,
      uid: Schema.String,
      parent: Schema.String,
      scale: Schema.Boolean,
      background: Schema.Boolean,
      body: Schema.Boolean,
      lock: Schema.Number,
    },
  },
  (root: unknown, args) =>
    Stream.callback<typeof DrawerState.DrawerMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(root instanceof HTMLElement)) {
          return;
        }
        const panel = root.querySelector<HTMLElement>('[data-vaul-drawer]');
        if (!panel) {
          return;
        }
        const win = panel.ownerDocument.defaultView;
        if (!win) {
          return;
        }
        const doc = panel.ownerDocument;
        const vertical = args.direction === 'bottom' || args.direction === 'top';

        const measure = () => {
          const extent = vertical ? panel.offsetHeight : panel.offsetWidth;
          Queue.offerUnsafe(
            queue,
            DrawerState.DrawerMessage.Measure({
              width: win.innerWidth,
              height: win.innerHeight,
              extent,
            }),
          );
        };
        const observer = new ResizeObserver(measure);
        observer.observe(panel);
        measure();
        const abort = new AbortController();
        const opts = { signal: abort.signal };
        const background = scaleDrawerBackground(doc, win.innerWidth, args);
        let resizeRaf = 0;
        const onResize = () => {
          if (resizeRaf === 0) {
            resizeRaf = win.requestAnimationFrame(() => {
              resizeRaf = 0;
              measure();
            });
          }
        };
        win.addEventListener('resize', onResize, opts);
        abort.signal.addEventListener('abort', () => {
          if (resizeRaf !== 0) {
            win.cancelAnimationFrame(resizeRaf);
            resizeRaf = 0;
          }
        });
        const snaps = panel.dataset['vaulSnapPoints'] === 'true';
        const overlay = () => root.querySelector<HTMLElement>('[data-vaul-overlay]');
        /** The page follows the backdrop's fade while the model drags the drawer, as vaul's `onDrag` does. */
        const follower = new MutationObserver(() => {
          const fade = overlay();
          if (fade && panel.style.transitionDuration === '0s') {
            background.follow(1 - Number(fade.style.opacity || 1));
          }
        });
        follower.observe(root, { subtree: true, attributes: true, attributeFilter: ['style'] });
        /** A released drag brings the page back, except with snap points: vaul leaves it where the drag ended until the drawer closes. */
        const resetBackground = () => {
          if (!snaps) {
            background.follow(0);
          }
        };
        let press:
          | { id: number; at: number; x: number; y: number; dragging: boolean; target: Element }
          | undefined;
        let ignoreClick = false;
        let lastScroll = -Infinity;
        panel.addEventListener(
          'scroll',
          (event) => {
            lastScroll = event.timeStamp;
          },
          { ...opts, capture: true },
        );
        panel.addEventListener(
          'pointerdown',
          (e) => {
            if (!e.isPrimary || e.button !== 0 || !(e.target instanceof Element) || press) {
              return;
            }
            if (
              e.target.closest('[data-vaul-drawer]') !== panel ||
              e.target.closest('[data-vaul-no-drag],input,textarea,select,[contenteditable=true]')
            ) {
              return;
            }
            ignoreClick = false;
            const onGrip = e.target.closest('[data-vaul-grip],[data-vaul-handle]');
            if (!onGrip && (args.handleOnly || (args.touchGripOnly && e.pointerType === 'touch'))) {
              return;
            }
            press = {
              id: e.pointerId,
              at: e.timeStamp,
              x: e.clientX,
              y: e.clientY,
              dragging: false,
              target: e.target,
            };
          },
          opts,
        );
        const delta = (e: PointerEvent, start: { x: number; y: number }) =>
          vertical ? e.clientY - start.y : e.clientX - start.x;
        doc.addEventListener(
          'pointermove',
          (e) => {
            if (!press || press.id !== e.pointerId) {
              return;
            }
            const d = delta(e, press);
            if (!press.dragging) {
              const cross = vertical ? e.clientX - press.x : e.clientY - press.y;
              const threshold = e.pointerType === 'touch' ? 10 : 2;
              if (Math.abs(cross) > Math.max(threshold, Math.abs(d))) {
                press = undefined;
                return;
              }
              if (Math.abs(d) < threshold) {
                return;
              }
              const towardOpen =
                args.direction === 'bottom' || args.direction === 'right' ? d < 0 : d > 0;
              if (vertical && towardOpen && panel.dataset['vaulSnapPoints'] !== 'true') {
                press = undefined;
                return;
              }
              if (
                scrollsBeforeDrawer(press.target, panel, vertical) ||
                e.timeStamp - lastScroll < args.lock
              ) {
                press = undefined;
                return;
              }
              press.dragging = true;
              panel.setPointerCapture(e.pointerId);
            }
            if (e.cancelable) {
              e.preventDefault();
            }
            Queue.offerUnsafe(queue, DrawerState.DrawerMessage.Move({ delta: d }));
          },
          { ...opts, passive: false },
        );
        doc.addEventListener(
          'pointerup',
          (e) => {
            if (!press || e.pointerId !== press.id) {
              return;
            }
            if (press.dragging) {
              const d = delta(e, press);
              Queue.offerUnsafe(
                queue,
                DrawerState.DrawerMessage.Release({
                  delta: d,
                  velocity: Math.abs(d) / Math.max(1, e.timeStamp - press.at),
                }),
              );
              ignoreClick = true;
              resetBackground();
            }
            press = undefined;
          },
          opts,
        );
        doc.addEventListener(
          'pointercancel',
          (e) => {
            if (e.pointerId === press?.id) {
              press = undefined;
              resetBackground();
              Queue.offerUnsafe(queue, DrawerState.DrawerMessage.Cancel());
            }
          },
          opts,
        );
        panel.addEventListener(
          'click',
          (e) => {
            if (ignoreClick) {
              ignoreClick = false;
              e.preventDefault();
              e.stopImmediatePropagation();
            } else if (
              e.target instanceof Element &&
              e.target.closest('[data-vaul-handle]:not([data-vaul-prevent-cycle])')
            ) {
              Queue.offerUnsafe(queue, DrawerState.DrawerMessage.Cycle());
            }
          },
          { ...opts, capture: true },
        );
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            abort.abort();
            observer.disconnect();
            follower.disconnect();
            background.restore();
          }),
        );
      }),
    ),
);
