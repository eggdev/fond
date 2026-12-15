import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const ixHideOnScrollMessage = UiSchema.TaggedEnum({
  Scrolled: { scrollTop: Schema.Number, maxScroll: Schema.Number },
  FocusedWithin: {},
  BlurredWithin: {},
});

export const ixHideOnScrollEvents = UiSchema.TaggedEnum({
  HiddenChanged: { hidden: Schema.Boolean },
});

export const ixHideOnScrollSpec = {
  name: 'IxHideOnScroll',
  props: Schema.Struct({
    hideAfter: Schema.Number,
    revealAfter: Schema.Number,
    topGuard: Schema.Number,
    pinned: Schema.Boolean,
  }),
  model: Schema.Struct({
    hidden: Schema.Boolean,
    atTop: Schema.Boolean,
    focusWithin: Schema.Boolean,
    lastY: Schema.Number,
    accum: Schema.Number,
  }),
  message: ixHideOnScrollMessage,
  events: ixHideOnScrollEvents,
} as const;

export type IxHideOnScrollProps = typeof ixHideOnScrollSpec.props.Type;
export type IxHideOnScrollModel = typeof ixHideOnScrollSpec.model.Type;

export function stepIxHideOnScroll(
  model: IxHideOnScrollModel,
  props: IxHideOnScrollProps,
  sample: { readonly scrollTop: number; readonly maxScroll: number },
): IxHideOnScrollModel {
  const down = Math.max(1, props.hideAfter);
  const up = Math.max(1, props.revealAfter);
  const guard = Math.max(0, props.topGuard);
  const held = props.pinned || model.focusWithin;
  const y = sample.scrollTop;
  const max = sample.maxScroll;

  if (max <= guard) {
    return { ...model, hidden: false, atTop: true, lastY: y, accum: 0 };
  }
  if (y < 0 || y > max) {
    return model;
  }

  const dy = y - model.lastY;
  const atTop = y <= guard;

  if (held || atTop) {
    return { ...model, hidden: false, atTop, lastY: y, accum: 0 };
  }
  if (dy === 0) {
    return { ...model, atTop, lastY: y };
  }

  let accum = dy > 0 === model.accum > 0 ? model.accum : 0;
  accum += dy;

  if (accum >= down) {
    return { ...model, hidden: true, atTop, lastY: y, accum: 0 };
  }
  if (accum <= -up) {
    return { ...model, hidden: false, atTop, lastY: y, accum: 0 };
  }
  return { ...model, atTop, lastY: y, accum };
}
