import type { IxPopoverOptions, IxPopoverSide } from '@repo/design-system/ui/ix-popover-options';
import * as IxPopoverState from '@repo/design-system/ui/ix-popover-state';
import { ixPopover as styles } from '@repo/design-system/ui/styles/ix-popover';
import { ixPopupsWeb as web } from '@repo/design-system/ui/web/internal/ix-popups.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Cause } from 'effect';
import { Effect, Queue, Schema, Stream } from 'effect';
import type { View } from 'effect/ui';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';

const RADIUS = 11;
const MIN_W = 160;
const MIN_H = 88;

const FLIP: globalThis.Record<IxPopoverSide, IxPopoverSide> = {
  top: 'bottom',
  bottom: 'top',
  left: 'right',
  right: 'left',
};
const ARROW_EDGE = {
  bottom: web.arrowBottom,
  top: web.arrowTop,
  right: web.arrowRight,
  left: web.arrowLeft,
} as const;
const clamp = (value: number, low: number, high: number) =>
  high <= low ? low : Math.min(Math.max(value, low), high);
const pxNumber = (raw: string) => Number(raw.replace(/px$/u, '')) || 0;

const aligned = (
  align: 'start' | 'center' | 'end',
  start: number,
  end: number,
  aSpan: number,
  pSpan: number,
) => {
  if (align === 'start') {
    return start;
  }
  return align === 'end' ? end - pSpan : start + (aSpan - pSpan) / 2;
};

const sender =
  (queue: Queue.Queue<typeof IxPopoverState.ixPopoverMessage.Type, Cause.Done>) =>
  (message: typeof IxPopoverState.ixPopoverMessage.Type) =>
    Queue.offerUnsafe(queue, message);

const popoverEffectArgs = {
  side: IxPopoverState.ixPopoverSideSchema,
  align: IxPopoverState.ixPopoverAlignSchema,
  offset: Schema.Number,
  padding: Schema.Number,
  arrowSize: Schema.Number,
  boundary: Schema.String,
  resolved: IxPopoverState.ixPopoverSideSchema,
};

type EffectArgs = {
  readonly side: IxPopoverSide;
  readonly align: 'start' | 'center' | 'end';
  readonly offset: number;
  readonly padding: number;
  readonly arrowSize: number;
  readonly boundary: string;
  readonly resolved: IxPopoverSide;
};

function boundsOf(boundary: string, padding: number) {
  const boundaryEl = boundary === '' ? null : document.querySelector(boundary);
  const b = boundaryEl?.getBoundingClientRect() ?? null;
  const vw = document.documentElement.clientWidth;
  const vh = document.documentElement.clientHeight;
  if (!b) {
    return { left: padding, top: padding, right: vw - padding, bottom: vh - padding };
  }
  return {
    left: Math.max(padding, b.left + padding),
    top: Math.max(padding, b.top + padding),
    right: Math.min(vw - padding, b.right - padding),
    bottom: Math.min(vh - padding, b.bottom - padding),
  };
}

function positionArrow(
  panel: HTMLElement,
  arrow: HTMLElement | undefined,
  side: IxPopoverSide,
  anchor: DOMRect,
  x: number,
  y: number,
  width: number,
  height: number,
  arrowSize: number,
) {
  const horizontal = side === 'top' || side === 'bottom';
  const half = arrowSize / 2;
  const point = horizontal
    ? clamp(anchor.left + anchor.width / 2 - x, RADIUS + half, width - RADIUS - half)
    : clamp(anchor.top + anchor.height / 2 - y, RADIUS + half, height - RADIUS - half);
  panel.style.transformOrigin = horizontal
    ? `${Math.round(point)}px ${side === 'top' ? height : 0}px`
    : `${side === 'left' ? width : 0}px ${Math.round(point)}px`;
  if (!arrow) {
    return;
  }
  if (horizontal) {
    arrow.style.left = `${Math.round(point - half)}px`;
    arrow.style.top = `${Math.round(side === 'top' ? height - half : -half)}px`;
    return;
  }
  arrow.style.left = `${Math.round(side === 'left' ? width - half : -half)}px`;
  arrow.style.top = `${Math.round(point - half)}px`;
}

function placePopover(
  node: HTMLElement,
  panel: HTMLElement,
  anchor: HTMLElement,
  arrow: HTMLElement | undefined,
  content: HTMLElement | undefined,
  current: EffectArgs,
): IxPopoverSide {
  const { side, align, offset, padding, arrowSize } = current;
  panel.style.maxWidth = '';
  if (content) {
    content.style.maxHeight = '';
  }
  const a = anchor.getBoundingClientRect();
  const { left, top, right, bottom } = boundsOf(current.boundary, padding);
  panel.style.maxWidth = `${Math.max(MIN_W, right - left)}px`;
  const room: globalThis.Record<IxPopoverSide, number> = {
    top: a.top - top - offset,
    bottom: bottom - a.bottom - offset,
    left: a.left - left - offset,
    right: right - a.right - offset,
  };
  let next: IxPopoverSide = side;
  const wanted = next === 'top' || next === 'bottom' ? panel.offsetHeight : panel.offsetWidth;
  if (room[next] < wanted && room[FLIP[next]] > room[next]) {
    next = FLIP[next];
  }
  const horizontal = next === 'top' || next === 'bottom';
  if (!horizontal) {
    panel.style.maxWidth = `${Math.max(MIN_W, Math.min(right - left, room[next]))}px`;
  }
  if (content) {
    const chrome = panel.offsetHeight - content.offsetHeight;
    const allowed = horizontal ? room[next] : bottom - top;
    content.style.maxHeight = `${Math.max(MIN_H, allowed - chrome)}px`;
  }
  const width = panel.offsetWidth;
  const height = panel.offsetHeight;
  let rawX = aligned(align, a.left, a.right, a.width, width);
  let rawY = aligned(align, a.top, a.bottom, a.height, height);
  if (horizontal) {
    rawY = next === 'top' ? a.top - offset - height : a.bottom + offset;
  } else {
    rawX = next === 'left' ? a.left - offset - width : a.right + offset;
  }
  const x = clamp(rawX, left, right - width);
  const y = clamp(rawY, top, bottom - height);
  const base = node.getBoundingClientRect();
  node.style.left = `${Math.round(x - (base.left - pxNumber(node.style.left)))}px`;
  node.style.top = `${Math.round(y - (base.top - pxNumber(node.style.top)))}px`;
  positionArrow(panel, arrow, next, a, x, y, width, height, arrowSize);
  return next;
}

/**
 * Measures the trigger anchor, places the floating panel within viewport or
 * boundary bounds, positions the arrow, focuses the dialog, and closes on
 * outside pointerdown, Escape, or focus leaving both panel and trigger.
 */
const IxPopoverEffects = Mount.makeStream(
  'IxPopoverEffects',
  { args: popoverEffectArgs },
  (node: unknown, first, changes) =>
    Stream.callback<typeof IxPopoverState.ixPopoverMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const panel = node.children[0];
        const anchor = node.previousElementSibling;
        if (!(panel instanceof HTMLElement) || !(anchor instanceof HTMLElement)) {
          return;
        }
        const arrow = panel.children[0] instanceof HTMLElement ? panel.children[0] : undefined;
        const content = panel.children[1] instanceof HTMLElement ? panel.children[1] : undefined;
        let current: EffectArgs = first;
        let resolved: IxPopoverSide = first.resolved;
        const send = sender(queue);

        const place = () => {
          const next = placePopover(node, panel, anchor, arrow, content, current);
          if (resolved !== next) {
            resolved = next;
            send(IxPopoverState.ixPopoverMessage.Resolved({ side: next }));
          }
        };

        let frame = 0;
        const schedule = () => {
          if (frame !== 0) {
            return;
          }
          frame = requestAnimationFrame(() => {
            frame = 0;
            place();
          });
        };
        const onPointerDown = (event: PointerEvent) => {
          const { target } = event;
          if (!(target instanceof Node)) {
            return;
          }
          if (panel.contains(target) || anchor.contains(target)) {
            return;
          }
          send(IxPopoverState.ixPopoverMessage.CloseRequested());
        };
        const onKeyDown = (event: KeyboardEvent) => {
          if (event.key !== 'Escape') {
            return;
          }
          event.stopPropagation();
          anchor.focus({ preventScroll: true });
          send(IxPopoverState.ixPopoverMessage.CloseRequested());
        };
        const onFocusOut = (event: FocusEvent) => {
          const next = event.relatedTarget;
          if (!(next instanceof Node)) {
            return;
          }
          if (panel.contains(next) || anchor.contains(next)) {
            return;
          }
          send(IxPopoverState.ixPopoverMessage.CloseRequested());
        };
        const observer =
          typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(schedule);
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            place();
            panel.focus({ preventScroll: true });
            observer?.observe(anchor);
            if (content) {
              observer?.observe(content);
            }
            window.addEventListener('scroll', schedule, { capture: true, passive: true });
            window.addEventListener('resize', schedule);
            document.addEventListener('pointerdown', onPointerDown, true);
            document.addEventListener('keydown', onKeyDown, true);
            node.addEventListener('focusout', onFocusOut);
          }),
          () =>
            Effect.sync(() => {
              if (frame !== 0) {
                cancelAnimationFrame(frame);
              }
              observer?.disconnect();
              window.removeEventListener('scroll', schedule, { capture: true });
              window.removeEventListener('resize', schedule);
              document.removeEventListener('pointerdown', onPointerDown, true);
              document.removeEventListener('keydown', onKeyDown, true);
              node.removeEventListener('focusout', onFocusOut);
            }),
        );
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) =>
            Effect.sync(() => {
              current = next;
              place();
            }),
          ),
        );
      }),
    ),
);

const onEscape = ({ key }: { readonly key: string }) =>
  key === 'Escape' ? IxPopoverState.ixPopoverMessage.CloseRequested() : undefined;

const Control = Html.component(IxPopoverState.ixPopoverSpec).make({
  ...IxPopoverState.ixPopoverState,
  parts: (p, model) => {
    const open = p.props.open ?? model.internal;
    return {
      open,
      resolved: model.resolved,
      trigger: p.part('button', (button) =>
        button.on('click', IxPopoverState.ixPopoverMessage.Toggled()).on('keydown', onEscape),
      ),
      floating: p.part('div', (wrap) =>
        wrap.onMount(
          IxPopoverEffects({
            side: p.props.side,
            align: p.props.align,
            offset: p.props.offset,
            padding: p.props.padding,
            arrowSize: p.props.arrowSize,
            boundary: p.props.boundary,
            resolved: model.resolved,
          }),
        ),
      ),
      panel: p.part('div', (panel) => panel.on('keydown', onEscape)),
    };
  },
});

/**
 * A button that opens a floating panel with an arrow, placed on a side with
 * room, and dismissed by a press outside, Escape, or focus leaving.
 */
export function ixPopover<M, R = never>(
  h: Html.H<M>,
  options: IxPopoverOptions<M, View.Content<M, R>>,
) {
  const uid = h.id('ix-popover', options.key);
  const arrowSize = options.arrowSize ?? 9;
  return Control(h, {
    key: options.key,
    props: {
      open: options.open,
      defaultOpen: options.defaultOpen ?? false,
      side: options.side ?? 'bottom',
      align: options.align ?? 'center',
      offset: options.offset ?? 10,
      padding: options.padding ?? 8,
      arrowSize,
      boundary: options.boundary ?? '',
    },
    onEmit: { OpenChanged: ({ open }) => options.onOpenChange?.(open) },
    view: (parts) => {
      const side = parts.resolved;
      return h.div.class(stylex.props(web.contents).className).children(
        parts
          .trigger(
            h.button
              .attrs({
                type: 'button',
                'aria-haspopup': 'dialog',
                'aria-expanded': `${parts.open}`,
                'aria-controls': parts.open ? uid : undefined,
                'aria-label': options.triggerLabel,
                'data-state': parts.open ? 'open' : 'closed',
              })
              .class(
                stylex.props(styles.trigger, web.triggerInteractive).className,
                options.triggerClassName,
              ),
          )
          .children(options.trigger),
        parts.open &&
          parts
            .floating(h.div.key('popover').class(stylex.props(web.popoverFloating).className))
            .children(
              parts
                .panel(
                  h.div
                    .attrs({
                      id: uid,
                      role: 'dialog',
                      'aria-label': options.label,
                      tabindex: '-1',
                      'data-side': side,
                    })
                    .class(
                      stylex.props(styles.panel, web.popoverPanel).className,
                      options.className,
                    ),
                )
                .children(
                  h.span
                    .attr('aria-hidden', 'true')
                    .class(stylex.props(web.popoverArrow, ARROW_EDGE[side]).className)
                    .style({ width: `${arrowSize}px`, height: `${arrowSize}px` }),
                  h.div
                    .class(stylex.props(styles.content, web.popoverContent).className)
                    .children(options.children ?? null),
                ),
            ),
      );
    },
  });
}
