import type { IxSwipeChoice } from '@repo/design-system/ui/ix-swipe-deck-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const ixSwipeChoiceSchema = Schema.Literals(['left', 'right']);

export const ixSwipeDeckMessage = UiSchema.TaggedEnum({
  Decide: { choice: ixSwipeChoiceSchema },
  Undo: {},
  Reset: {},
  DragMoved: { dx: Schema.Number },
  DragReleased: { dx: Schema.Number, vx: Schema.Number },
  Clear: {},
});

export const ixSwipeDeckEvents = UiSchema.TaggedEnum({
  Decided: { index: Schema.Number, choice: ixSwipeChoiceSchema },
  Undone: { index: Schema.Number },
  Reset: {},
});

export const ixSwipeDeckSpec = {
  name: 'IxSwipeDeck',
  props: Schema.Struct({
    count: Schema.Number,
    threshold: Schema.Number,
    peek: Schema.Number,
  }),
  model: Schema.Struct({
    decisions: Schema.Array(ixSwipeChoiceSchema),
    dragX: Schema.Number,
    dragging: Schema.Boolean,
  }),
  message: ixSwipeDeckMessage,
  events: ixSwipeDeckEvents,
} as const;

export type IxSwipeDeckProps = typeof ixSwipeDeckSpec.props.Type;
export type IxSwipeDeckModel = typeof ixSwipeDeckSpec.model.Type;

export function initialIxSwipeDeckModel(): IxSwipeDeckModel {
  return {
    decisions: [],
    dragX: 0,
    dragging: false,
  };
}

export function ixSwipeDeckScene(props: IxSwipeDeckProps, model: IxSwipeDeckModel) {
  const total = Math.max(0, Math.floor(props.count));
  const index = Math.min(model.decisions.length, total);
  const remaining = total - index;
  const done = index >= total;
  const peek = Math.max(1, Math.floor(props.peek));
  const reach = Math.max(1, props.threshold);
  const progress = Math.min(1, Math.abs(model.dragX) / reach);
  let intentDir = 0;
  if (progress >= 0.08) {
    intentDir = model.dragX > 0 ? 1 : -1;
  }
  const visible: { readonly at: number; readonly depth: number; readonly active: boolean }[] = [];
  for (let i = index; i < Math.min(total, index + peek); i += 1) {
    visible.push({ at: i, depth: i - index, active: i === index });
  }
  return {
    total,
    index,
    remaining,
    done,
    canUndo: model.decisions.length > 0,
    canReset: model.decisions.length > 0,
    dragX: model.dragX,
    dragging: model.dragging,
    progress,
    intentDir,
    visible,
  };
}

export function resolveIxSwipeRelease(
  props: IxSwipeDeckProps,
  dx: number,
  vx: number,
): IxSwipeChoice | undefined {
  const reach = Math.max(1, props.threshold);
  const far = Math.abs(dx) >= reach;
  const fast = Math.abs(vx) >= 0.45 && Math.abs(dx) >= reach * 0.35;
  if (!far && !fast) {
    return undefined;
  }
  return (far ? dx : vx) > 0 ? 'right' : 'left';
}
