import * as BlockRevenueExplorerData from '@repo/design-system/ui/block-revenue-explorer-data';
import type { blockRevenueExplorerView } from '@repo/design-system/ui/block-revenue-explorer-state';
import * as BlockRevenueExplorerState from '@repo/design-system/ui/block-revenue-explorer-state';
import { blockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockRevenueExplorerWeb as web } from '@repo/design-system/ui/web/internal/block-revenue-explorer.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { ArrowDown, ArrowUp } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

/** A change against the period before: its arrow, its share, and a status role for good or bad. */
export function deltaBadge<M>(h: Html.H<M>, pctValue: number, good: 'up' | 'down', text: string) {
  const up = pctValue >= 0;
  const favorable = good === 'up' ? up : !up;
  return h.span
    .class(css(web.deltaBadge, blockChromeWeb.tabular, favorable ? web.favorable : web.unfavorable))
    .children(icon(h, { icon: up ? ArrowUp : ArrowDown, size: 12 }), text);
}

export function statCell<M>(
  h: Html.H<M>,
  id: string,
  label: string,
  value: string,
  delta: View.Content<M>,
  note: string,
  last = false,
) {
  return h.div
    .key(id)
    .class(css(web.statCell, !last && web.statCellBorder))
    .children(
      h.span.class(css(web.statLabel)).children(label),
      h.span
        .class(css(web.statValue, blockChromeWeb.tabular))
        .children(rollingNumber(h, { key: `revenue-${id}`, text: value })),
      h.span.class(css(web.statFoot)).children(delta, note),
    );
}

export const BrushDrag = Mount.makeStream(
  'RevenueExplorerBrush',
  { args: { start: Schema.Number, end: Schema.Number, count: Schema.Number } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof BlockRevenueExplorerState.BlockRevenueExplorerMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const root: HTMLElement = node;
        let cur = first;
        let part: 'start' | 'end' | 'body' | null = null;
        let anchor = 0;
        let s0 = 0;
        let e0 = 0;
        const monthAt = (event: PointerEvent) => {
          const box = root.getBoundingClientRect();
          return BlockRevenueExplorerData.clamp(
            Math.round(((event.clientX - box.left) / Math.max(1, box.width)) * (cur.count - 1)),
            0,
            cur.count - 1,
          );
        };
        const down = (event: PointerEvent) => {
          if (event.button !== 0) {
            return;
          }
          const target = event.target instanceof Element ? event.target : null;
          const hitEl = target?.closest('[data-part]');
          const hit = hitEl instanceof HTMLElement ? hitEl.dataset['part'] : undefined;
          const at = monthAt(event);
          if (hit === 'start' || hit === 'end' || hit === 'body') {
            part = hit;
            s0 = cur.start;
            e0 = cur.end;
            anchor = at;
          } else {
            const len = cur.end - cur.start;
            const start = BlockRevenueExplorerData.clamp(
              at - Math.floor(len / 2),
              0,
              cur.count - 1 - len,
            );
            part = 'body';
            s0 = start;
            e0 = start + len;
            anchor = at;
            Queue.offerUnsafe(
              queue,
              BlockRevenueExplorerState.BlockRevenueExplorerMessage.SetWindow({
                start: s0,
                end: e0,
              }),
            );
          }
          root.setPointerCapture(event.pointerId);
          event.preventDefault();
        };
        const move = (event: PointerEvent) => {
          if (part === null) {
            return;
          }
          const delta = monthAt(event) - anchor;
          const next = BlockRevenueExplorerState.nudgeWindow(s0, e0, part, delta, cur.count);
          if (next.start !== cur.start || next.end !== cur.end) {
            Queue.offerUnsafe(
              queue,
              BlockRevenueExplorerState.BlockRevenueExplorerMessage.SetWindow({
                start: next.start,
                end: next.end,
              }),
            );
          }
        };
        const up = (event: PointerEvent) => {
          part = null;
          if (root.hasPointerCapture(event.pointerId)) {
            root.releasePointerCapture(event.pointerId);
          }
        };
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            root.addEventListener('pointerdown', down);
            root.addEventListener('pointermove', move);
            root.addEventListener('pointerup', up);
            root.addEventListener('pointercancel', up);
          }),
          () =>
            Effect.sync(() => {
              root.removeEventListener('pointerdown', down);
              root.removeEventListener('pointermove', move);
              root.removeEventListener('pointerup', up);
              root.removeEventListener('pointercancel', up);
            }),
        );
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            cur = next;
          }),
        );
      }),
    ),
);

export function brushKeydown(
  part: 'start' | 'end' | 'body',
  key: string,
  shift: boolean,
): typeof BlockRevenueExplorerState.BlockRevenueExplorerMessage.Type | undefined {
  const step = shift ? 3 : 1;
  if (key === 'ArrowLeft' || key === 'ArrowDown') {
    return BlockRevenueExplorerState.BlockRevenueExplorerMessage.Nudged({ part, delta: -step });
  }
  if (key === 'ArrowRight' || key === 'ArrowUp') {
    return BlockRevenueExplorerState.BlockRevenueExplorerMessage.Nudged({ part, delta: step });
  }
  if (key === 'Home') {
    return BlockRevenueExplorerState.BlockRevenueExplorerMessage.Nudged({
      part,
      delta: -Number.MAX_SAFE_INTEGER,
    });
  }
  return key === 'End'
    ? BlockRevenueExplorerState.BlockRevenueExplorerMessage.Nudged({
        part,
        delta: Number.MAX_SAFE_INTEGER,
      })
    : undefined;
}

export function brushHandle<M>(
  h: Html.H<M>,
  part: 'start' | 'end',
  index: number,
  at: { readonly count: number; readonly name: string; readonly month: string },
  onKey: (key: string, shift: boolean) => M | undefined,
) {
  return h.div
    .key(part)
    .attrs({
      'data-part': part,
      role: 'slider',
      tabindex: '0',
      'aria-label': at.name,
      'aria-orientation': 'horizontal',
      'aria-valuemin': '0',
      'aria-valuemax': String(at.count - 1),
      'aria-valuenow': String(index),
      'aria-valuetext': at.month,
    })
    .class(css(web.stripHandle))
    .style({ left: `${(index / Math.max(1, at.count - 1)) * 100}%` })
    .on(
      'keydown',
      ({ key, shift }: { readonly key: string; readonly shift: boolean }) => onKey(key, shift),
      { preventDefault: true },
    );
}

/** The range picker; Custom names a window the brush made, so picking it changes nothing. */
export const rangePicker = (
  h: Html.H<typeof BlockRevenueExplorerState.BlockRevenueExplorerMessage.Type>,
  label: string,
  options: ReturnType<typeof blockRevenueExplorerView>['rangeOptions'],
  value: string,
) =>
  blockRangePicker(h, {
    key: 'revenue-explorer-range',
    label,
    options,
    value,
    onChange: (picked) =>
      picked === 'custom'
        ? BlockRevenueExplorerState.BlockRevenueExplorerMessage.Ignored()
        : BlockRevenueExplorerState.BlockRevenueExplorerMessage.PickedRange({
            months: Number(picked),
          }),
  });
