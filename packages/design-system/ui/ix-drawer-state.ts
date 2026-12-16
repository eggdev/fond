import type { IxDrawerOptions, IxDrawerSide } from '@repo/design-system/ui/ix-drawer-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const DEFAULT_DISMISS_RATIO = 0.35;
const DISMISS_VELOCITY = 520;

export const ixDrawerMessage = UiSchema.TaggedEnum({
  DismissRequested: { reason: Schema.String },
  DragMove: { delta: Schema.Number },
  DragEnd: { delta: Schema.Number, velocity: Schema.Number },
  DragCancel: {},
  Shown: {},
});

export const ixDrawerEvent = UiSchema.TaggedEnum({
  OpenChanged: { open: Schema.Boolean },
});

export const ixDrawerSpec = {
  name: 'IxDrawer',
  props: Schema.Struct({
    open: Schema.Boolean,
    side: Schema.Literals(['left', 'right']),
    width: Schema.Number,
    modal: Schema.Boolean,
    dismissOnScrimClick: Schema.Boolean,
  }),
  model: Schema.Struct({
    dragOffset: Schema.Number,
    dragging: Schema.Boolean,
  }),
  message: ixDrawerMessage,
  events: ixDrawerEvent,
} as const;

export function ixDrawerDefaults<M, C>(options: IxDrawerOptions<M, C>) {
  const container = options.container ?? 'viewport';
  return {
    side: options.side ?? 'right',
    width: options.width ?? 360,
    container,
    modal: container === 'viewport',
    dismissOnScrimClick: options.dismissOnScrimClick ?? true,
    closeLabel: options.closeLabel ?? 'Close drawer',
  } as const;
}

export function clampIxDrawerDrag(side: IxDrawerSide, delta: number): number {
  return side === 'right' ? Math.max(0, delta) : Math.min(0, delta);
}

export function shouldDismissIxDrawerDrag(
  side: IxDrawerSide,
  delta: number,
  velocity: number,
  width: number,
  dismissRatio = DEFAULT_DISMISS_RATIO,
): boolean {
  const sign = side === 'right' ? 1 : -1;
  const travel = sign * delta;
  const speed = sign * velocity;
  return travel > width * dismissRatio || speed > DISMISS_VELOCITY;
}

export function shouldDismissIxDrawerReason(reason: string, dismissOnScrimClick: boolean): boolean {
  if (reason === 'outside-press') {
    return dismissOnScrimClick;
  }
  return true;
}

export function ixDrawerScrimOpacity(offset: number, width: number): number {
  const ratio = Math.abs(offset) / Math.max(1, width);
  return Math.max(0, Math.min(1, 1 - ratio));
}
