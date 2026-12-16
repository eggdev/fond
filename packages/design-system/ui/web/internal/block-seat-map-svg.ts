import * as BlockSeatMapData from '@repo/design-system/ui/block-seat-map-data';
import type { Seat } from '@repo/design-system/ui/block-seat-map-data';
import * as BlockSeatMapState from '@repo/design-system/ui/block-seat-map-state';
import { blockSeatMapWeb as web } from '@repo/design-system/ui/web/internal/block-seat-map.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import type { Html } from 'effect/ui/html';

type M = typeof BlockSeatMapState.BlockSeatMapMessage.Type;

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const strAttrs = (attrs: globalThis.Record<string, string | number>) =>
  Object.fromEntries(Object.entries(attrs).map(([k, v]) => [k, String(v)]));

const onMapKey = (event: KeyboardEvent) => {
  if (!(event.target instanceof HTMLElement) || !Object.hasOwn(event.target.dataset, 'seat')) {
    return;
  }
  if (BlockSeatMapData.NAV_KEYS.includes(event.key) || event.key === ' ') {
    event.preventDefault();
  }
};

export const MapPointer = Mount.makeStream(
  'BlockSeatMapPointer',
  { args: { focus: Schema.String, tick: Schema.Number } },
  (node: unknown, args, changes) =>
    Stream.callback<M>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        let lastTick = Number(node.dataset['tick'] ?? '0');
        node.dataset['tick'] = String(args.tick);
        if (args.tick !== lastTick) {
          requestAnimationFrame(() =>
            node.querySelector<SVGElement>(`[data-seat="${args.focus}"]`)?.focus(),
          );
        }
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            if (next.tick !== lastTick) {
              lastTick = next.tick;
              node.dataset['tick'] = String(next.tick);
              requestAnimationFrame(() =>
                node.querySelector<SVGElement>(`[data-seat="${next.focus}"]`)?.focus(),
              );
            }
          }),
        ).pipe(Effect.forkScoped);

        const svg = node.querySelector('svg');
        let pointer = -1;
        let startX = 0;
        let startY = 0;
        let origin = { x: 0, y: 0, w: 0, h: 0 };
        let dragging = false;
        let swallow = false;

        const readBox = () => {
          const [x = 0, y = 0, w = 1, h = 1] = (svg?.getAttribute('viewBox') ?? '')
            .split(' ')
            .map(Number);
          return { x, y, w, h };
        };
        const onDown = (event: PointerEvent) => {
          if (svg === null || (event.pointerType === 'mouse' && event.button !== 0)) {
            return;
          }
          pointer = event.pointerId;
          startX = event.clientX;
          startY = event.clientY;
          origin = readBox();
        };
        const onMove = (event: PointerEvent) => {
          if (svg === null || event.pointerId !== pointer) {
            return;
          }
          const dx = event.clientX - startX;
          const dy = event.clientY - startY;
          if (!dragging) {
            if (Math.hypot(dx, dy) < 5) {
              return;
            }
            dragging = true;
            node.setPointerCapture(event.pointerId);
          }
          const perPixel = origin.w / Math.max(1, svg.getBoundingClientRect().width);
          const x = BlockSeatMapData.clamp(
            origin.x - dx * perPixel,
            BlockSeatMapData.FULL_HALL.x,
            BlockSeatMapData.FULL_HALL.x + BlockSeatMapData.FULL_HALL.w - origin.w,
          );
          const y = BlockSeatMapData.clamp(
            origin.y - dy * perPixel,
            BlockSeatMapData.FULL_HALL.y,
            BlockSeatMapData.FULL_HALL.y + BlockSeatMapData.FULL_HALL.h - origin.h,
          );
          svg.setAttribute('viewBox', `${x} ${y} ${origin.w} ${origin.h}`);
        };
        const onUp = (event: PointerEvent) => {
          if (event.pointerId !== pointer) {
            return;
          }
          pointer = -1;
          if (!dragging) {
            return;
          }
          dragging = false;
          swallow = true;
          setTimeout(() => {
            swallow = false;
          }, 0);
          const box = readBox();
          Queue.offerUnsafe(
            queue,
            BlockSeatMapState.BlockSeatMapMessage.PannedTo({
              cx: box.x + box.w / 2,
              cy: box.y + box.h / 2,
            }),
          );
        };
        const onClick = (event: MouseEvent) => {
          if (!swallow) {
            return;
          }
          swallow = false;
          event.stopPropagation();
          event.preventDefault();
        };
        node.addEventListener('pointerdown', onDown);
        node.addEventListener('pointermove', onMove);
        node.addEventListener('pointerup', onUp);
        node.addEventListener('pointercancel', onUp);
        node.addEventListener('click', onClick, true);
        node.addEventListener('keydown', onMapKey);
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            node.removeEventListener('pointerdown', onDown);
            node.removeEventListener('pointermove', onMove);
            node.removeEventListener('pointerup', onUp);
            node.removeEventListener('pointercancel', onUp);
            node.removeEventListener('click', onClick, true);
            node.removeEventListener('keydown', onMapKey);
          }),
        );
      }),
    ),
);

type SeatKind = 'chosen' | 'sold' | 'hold' | 'open';

const seatKindOf = (s: Seat, picked: ReadonlySet<string>, taken: ReadonlySet<string>): SeatKind => {
  if (picked.has(s.id)) {
    return 'chosen';
  }
  if (s.base === 'sold' || taken.has(s.id)) {
    return 'sold';
  }
  if (s.base === 'hold') {
    return 'hold';
  }
  return 'open';
};

const KIND_STATUS: globalThis.Record<SeatKind, string> = {
  chosen: 'chosen',
  sold: 'sold',
  hold: 'on hold for someone else',
  open: 'open',
};

export function renderWebSeatMapSvg(
  h: Html.H<M>,
  model: {
    readonly tier: string;
    readonly zoom: number;
    readonly cx: number;
    readonly cy: number;
    readonly picks: ReadonlyArray<string>;
    readonly taken: ReadonlyArray<string>;
    readonly focus: string;
    readonly hover: string;
  },
) {
  const picked = new Set(model.picks);
  const taken = new Set(model.taken);

  const seatNode = (s: Seat) => {
    const chosen = picked.has(s.id);
    const kind = seatKindOf(s, picked, taken);
    const tier = BlockSeatMapData.tierOf(s.tier);
    const label = `${BlockSeatMapData.seatName(s)}, ${tier.name}, ${BlockSeatMapData.usd0(tier.price)}, ${KIND_STATUS[kind]}`;
    const disabled = kind === 'sold' || kind === 'hold';
    const dim = model.tier !== '' && model.tier !== s.tier && kind === 'open';
    const cls = css(
      web.seatBase,
      disabled ? web.seatDisabled : web.seatInteractive,
      kind === 'hold' && web.seatHold,
      kind === 'sold' && web.seatSold,
      kind === 'chosen' && web.seatChosen,
      dim && web.seatDim,
    );
    const common = {
      'data-seat': s.id,
      role: 'checkbox',
      'aria-checked': chosen ? 'true' : 'false',
      'aria-disabled': disabled ? 'true' : 'false',
      'aria-label': label,
      tabindex: model.focus === s.id ? '0' : '-1',
      'stroke-width': '3',
      class: cls,
    };
    const node =
      s.wheelchair && kind !== 'sold'
        ? h.rect.attrs(
            strAttrs({ ...common, x: s.x - 7, y: s.y - 7, width: 14, height: 14, rx: 3.5 }),
          )
        : h.circle.attrs(strAttrs({ ...common, cx: s.x, cy: s.y, r: kind === 'sold' ? 5 : 7.5 }));
    const filled = kind === 'open' ? node.style({ fill: tier.color }) : node;
    return filled
      .key(s.id)
      .on('click', BlockSeatMapState.BlockSeatMapMessage.ToggledSeat({ id: s.id }))
      .on('keydown', ({ key }: { readonly key: string }) => {
        let msg: M | undefined;
        if (key === 'Enter' || key === ' ') {
          msg = BlockSeatMapState.BlockSeatMapMessage.ToggledSeat({ id: s.id });
        } else if (BlockSeatMapData.NAV_KEYS.includes(key)) {
          msg = BlockSeatMapState.BlockSeatMapMessage.SeatKey({ id: s.id, key });
        } else if (key === 'Escape' && model.hover !== '') {
          msg = BlockSeatMapState.BlockSeatMapMessage.Unhovered();
        }
        return msg;
      })
      .on('pointerenter', BlockSeatMapState.BlockSeatMapMessage.Hovered({ id: s.id }))
      .on('pointerleave', BlockSeatMapState.BlockSeatMapMessage.Unhovered());
  };

  const checkMark = (s: Seat) =>
    h.path.key(`check-${s.id}`).attrs({
      'aria-hidden': 'true',
      d: `M ${s.x - 3.2} ${s.y + 0.2} l 2.2 2.2 l 4.2 -4.6`,
      fill: 'none',
      stroke: 'var(--bg)',
      'stroke-width': '1.8',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      class: css(web.noPointer),
    });

  const tooltip = () => {
    const s = BlockSeatMapData.SEAT_BY_ID.get(model.hover);
    if (s === undefined) {
      return '';
    }
    const kind = seatKindOf(s, picked, taken);
    let kindText: string = kind;
    if (kind === 'open') {
      kindText = BlockSeatMapData.usd0(BlockSeatMapData.tierOf(s.tier).price);
    } else if (kind === 'hold') {
      kindText = 'on hold';
    }
    const text = `${BlockSeatMapData.seatName(s)}, ${kindText}`;
    const w = text.length * 6.4 + 20;
    return h.g
      .key('tooltip')
      .attrs({
        'aria-hidden': 'true',
        class: css(web.noPointer),
        transform: `translate(${s.x} ${s.y - 16})`,
      })
      .children(
        h.rect.attrs(
          strAttrs({
            x: -w / 2,
            y: -26,
            width: w,
            height: 22,
            rx: 6,
            'stroke-width': 1,
            class: css(web.tooltipBox),
          }),
        ),
        h
          .el('text')
          .attrs({ y: '-11', 'text-anchor': 'middle', class: css(web.tooltipText) })
          .children(text),
      );
  };

  return h.svg
    .attrs({
      role: 'group',
      'aria-label':
        'Hall map. Use the arrow keys to move between seats, and Enter or Space to choose one.',
      class: css(web.mapSvg),
      viewBox: BlockSeatMapData.hallViewBox(model.zoom, model.cx, model.cy),
    })
    .children(
      h.g.children(
        h.path.attrs({
          d: 'M 572.27 100.26 A 108 108 0 0 1 427.73 100.26 L 465.21 58.64 A 52 52 0 0 0 534.79 58.64 Z',
          'stroke-width': '1',
          class: css(web.stageShape),
        }),
        h
          .el('text')
          .attrs({ x: '500', y: '108', 'text-anchor': 'middle', class: css(web.svgLabel) })
          .children('Stage'),
        h
          .el('text')
          .attrs({
            'aria-hidden': 'true',
            x: '237',
            y: '376',
            'text-anchor': 'middle',
            class: css(web.svgLabel),
          })
          .children('Left'),
        h
          .el('text')
          .attrs({
            'aria-hidden': 'true',
            x: '500',
            y: '478',
            'text-anchor': 'middle',
            class: css(web.svgLabel),
          })
          .children('Centre'),
        h
          .el('text')
          .attrs({
            'aria-hidden': 'true',
            x: '763',
            y: '376',
            'text-anchor': 'middle',
            class: css(web.svgLabel),
          })
          .children('Right'),
        BlockSeatMapData.SEATS.map(seatNode),
        model.picks.map((id) => {
          const seat = BlockSeatMapData.SEAT_BY_ID.get(id);
          return seat === undefined ? '' : checkMark(seat);
        }),
        tooltip(),
      ),
    );
}
