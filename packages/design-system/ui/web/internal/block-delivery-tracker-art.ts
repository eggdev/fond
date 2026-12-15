import * as BlockDeliveryTrackerData from '@repo/design-system/ui/block-delivery-tracker-data';
import type { SupplyKind, SupplyPalette } from '@repo/design-system/ui/block-delivery-tracker-data';
import { Effect, Schema } from 'effect';
import { Component, Mount } from 'effect/ui';
import type { Html } from 'effect/ui/html';

/** Moves focus into the courier panel when it opens, and back to the button that opened it when it closes. */
export const ContactFocus = Mount.make(
  'DeliveryTrackerContactFocus',
  { args: { open: Schema.Boolean, token: Schema.Number } },
  (node: unknown, args) =>
    Effect.sync(() => {
      if (!(node instanceof HTMLElement)) {
        return Component.noop;
      }
      const last = Number(node.dataset['token'] ?? '0');
      node.dataset['token'] = String(args.token);
      if (args.open && args.token !== last) {
        requestAnimationFrame(() => node.querySelector<HTMLElement>('[data-first]')?.focus());
      } else if (!args.open && args.token !== last) {
        requestAnimationFrame(() =>
          node.querySelector<HTMLElement>('[data-open-contact]')?.focus(),
        );
      }
      return Component.noop;
    }),
);

type Part =
  | readonly [
      'rect',
      {
        readonly x: string;
        readonly y: string;
        readonly width: string;
        readonly height: string;
        readonly rx: string;
        readonly fill: 'C' | 'L';
      },
    ]
  | readonly ['path', { readonly d: string; readonly fill: 'C' | 'L' }]
  | readonly [
      'circle',
      {
        readonly cx: string;
        readonly cy: string;
        readonly r: string;
        readonly fill: 'C' | 'L' | 'white';
      },
    ];

const SUPPLY_PARTS: Readonly<globalThis.Record<SupplyKind, ReadonlyArray<Part>>> = {
  gloves: [
    ['rect', { x: '22', y: '44', width: '56', height: '44', rx: '4', fill: 'L' }],
    ['rect', { x: '22', y: '44', width: '56', height: '10', rx: '4', fill: 'C' }],
    ['path', { d: 'M44 40 Q44 30 50 30 Q56 30 56 40 V50 H44 Z', fill: 'C' }],
  ],
  thermometer: [
    ['rect', { x: '44', y: '22', width: '12', height: '70', rx: '6', fill: 'L' }],
    ['rect', { x: '47', y: '50', width: '6', height: '40', rx: '3', fill: 'C' }],
    ['circle', { cx: '50', cy: '94', r: '9', fill: 'C' }],
  ],
  bandage: [
    ['circle', { cx: '50', cy: '62', r: '26', fill: 'L' }],
    ['circle', { cx: '50', cy: '62', r: '10', fill: 'white' }],
    ['path', { d: 'M74 70 L90 92 L80 98 L66 78', fill: 'L' }],
  ],
};

function paintSupply(palette: SupplyPalette, fill: 'C' | 'L' | 'white'): string {
  if (fill === 'C') {
    return palette.base;
  }
  if (fill === 'L') {
    return palette.paler;
  }
  return '#ffffff';
}

export function supplyArt<M>(h: Html.H<M>, kind: SupplyKind) {
  const palette = BlockDeliveryTrackerData.SUPPLY_PALETTES[kind];
  const parts = SUPPLY_PARTS[kind];
  return h.svg
    .attrs({
      'aria-hidden': 'true',
      viewBox: '0 0 100 125',
      preserveAspectRatio: 'xMidYMid meet',
      width: '100%',
      height: '100%',
    })
    .children(
      h.rect.attrs({ width: '100', height: '125', fill: palette.tile }),
      h.ellipse.attrs({ cx: '50', cy: '108', rx: '30', ry: '4', fill: palette.floor }),
      h.g
        .attrs({ stroke: palette.outline, 'stroke-width': '1.2', 'stroke-linejoin': 'round' })
        .children(
          parts.map(([tag, attrs], i) => {
            const fill = paintSupply(palette, attrs.fill);
            if (tag === 'rect') {
              return h.rect.key(`p-${i}`).attrs({
                x: attrs.x,
                y: attrs.y,
                width: attrs.width,
                height: attrs.height,
                rx: attrs.rx,
                fill,
              });
            }
            if (tag === 'circle') {
              return h.circle.key(`p-${i}`).attrs({
                cx: attrs.cx,
                cy: attrs.cy,
                r: attrs.r,
                fill,
              });
            }
            return h.path.key(`p-${i}`).attrs({ d: attrs.d, fill });
          }),
        ),
    );
}
