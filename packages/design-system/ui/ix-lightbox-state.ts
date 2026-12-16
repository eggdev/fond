import type { IxLightboxItem, IxLightboxOptions } from '@repo/design-system/ui/ix-lightbox-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const IX_LIGHTBOX_DEFAULT_MAX_SCALE = 3;
export const IX_LIGHTBOX_TOGGLE_SCALE = 2.5;
export const IX_LIGHTBOX_ZOOM_STEP = 1.4;

export const ixLightboxMessage = UiSchema.TaggedEnum({
  DismissRequested: { reason: Schema.String },
  Close: {},
  Prev: {},
  Next: {},
  ToggleZoom: {},
  ZoomIn: {},
  ZoomOut: {},
  ResetZoom: {},
  Shown: {},
});

export const ixLightboxEvent = UiSchema.TaggedEnum({
  Closed: {},
  IndexChanged: { index: Schema.Number },
});

export const ixLightboxSpec = {
  name: 'IxLightbox',
  props: Schema.Struct({
    open: Schema.Boolean,
    count: Schema.Number,
    index: Schema.optional(Schema.Number),
    defaultIndex: Schema.Number,
    loop: Schema.Boolean,
    maxScale: Schema.Number,
  }),
  model: Schema.Struct({
    index: Schema.Number,
    scale: Schema.Number,
  }),
  message: ixLightboxMessage,
  events: ixLightboxEvent,
} as const;

export function ixLightboxItems<M>(options: IxLightboxOptions<M>): ReadonlyArray<IxLightboxItem> {
  if (options.items && options.items.length > 0) {
    return options.items;
  }
  if (options.src !== undefined) {
    return [
      {
        src: options.src,
        alt: options.alt ?? '',
        caption: options.caption,
        width: options.width,
        height: options.height,
      },
    ];
  }
  return [];
}

export function clampLightboxIndex(index: number, count: number): number {
  if (count <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(count - 1, Math.trunc(index)));
}

export function stepLightboxIndex(
  index: number,
  delta: -1 | 1,
  count: number,
  loop: boolean,
): number {
  if (count <= 1) {
    return 0;
  }
  const current = clampLightboxIndex(index, count);
  const next = current + delta;
  if (loop) {
    return (next + count) % count;
  }
  return clampLightboxIndex(next, count);
}

export function canStepLightbox(
  index: number,
  delta: -1 | 1,
  count: number,
  loop: boolean,
): boolean {
  if (count <= 1) {
    return false;
  }
  if (loop) {
    return true;
  }
  const current = clampLightboxIndex(index, count);
  return delta < 0 ? current > 0 : current < count - 1;
}

export function clampLightboxScale(scale: number, maxScale: number): number {
  const ceiling = Math.max(1.1, maxScale);
  return Math.max(1, Math.min(ceiling, Math.round(scale * 100) / 100));
}

export function toggleLightboxScale(scale: number, maxScale: number): number {
  return scale > 1.05 ? 1 : Math.min(IX_LIGHTBOX_TOGGLE_SCALE, Math.max(1.1, maxScale));
}

export function ixLightboxDefaults<M>(options: IxLightboxOptions<M>) {
  return {
    defaultIndex: options.defaultIndex ?? 0,
    loop: options.loop ?? false,
    maxScale: options.maxScale ?? IX_LIGHTBOX_DEFAULT_MAX_SCALE,
    closeLabel: options.closeLabel ?? 'Close',
    prevLabel: options.prevLabel ?? 'Previous image',
    nextLabel: options.nextLabel ?? 'Next image',
  } as const;
}
