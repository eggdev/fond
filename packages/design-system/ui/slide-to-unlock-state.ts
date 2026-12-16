import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** Past this share of the travel, letting go unlocks. */
export const SLIDE_THRESHOLD = 0.5;
/** A key moves the handle this share of the travel. */
export const SLIDE_KEY_STEP = 0.2;
/** The handle is this many `--spacing` steps wide, 56 px on web and 56 points on native. */
export const SLIDE_HANDLE_STEPS = 14;

export const slideToUnlockMessage = UiSchema.TaggedEnum({
  Grabbed: {},
  /** Web: the handle follows the pointer to `fraction` of the travel. */
  Dragged: { fraction: Schema.Number },
  /** Native: the finger moved `dx` points since the grab. */
  Panned: { dx: Schema.Number },
  Released: {},
  Cancelled: {},
  Key: { key: Schema.String },
  /** Native: the track is `travel` points long for the handle. */
  Measured: { travel: Schema.Number },
});

export const slideToUnlockEvents = UiSchema.TaggedEnum({ Unlocked: {}, Reset: {} });

export const slideToUnlockSpec = {
  name: 'SlideToUnlock',
  props: Schema.Struct({
    label: Schema.String,
    unlockedLabel: Schema.String,
    /** Controlled lock state. `undefined` lets the control hold it. */
    locked: Schema.optional(Schema.Boolean),
    disabled: Schema.Boolean,
  }),
  model: Schema.Struct({
    progress: Schema.Number,
    origin: Schema.Number,
    travel: Schema.Number,
    dragging: Schema.Boolean,
    unlocked: Schema.Boolean,
  }),
  message: slideToUnlockMessage,
  events: slideToUnlockEvents,
} as const;

export type SlideToUnlockProps = typeof slideToUnlockSpec.props.Type;
export type SlideToUnlockModel = typeof slideToUnlockSpec.model.Type;
export type SlideEvent = 'Unlocked' | 'Reset';
export type SlideStep = { readonly model: SlideToUnlockModel; readonly event?: SlideEvent };

export function slideToUnlockInit(props: SlideToUnlockProps): SlideToUnlockModel {
  const unlocked = props.locked === false;
  return {
    progress: unlocked ? 1 : 0,
    origin: 0,
    travel: 0,
    dragging: false,
    unlocked,
  };
}

const clamp = (fraction: number) => Math.max(0, Math.min(1, fraction));
const unlockedModel = (model: SlideToUnlockModel): SlideToUnlockModel => ({
  ...model,
  progress: 1,
  origin: 1,
  dragging: false,
  unlocked: true,
});
const lockedModel = (model: SlideToUnlockModel): SlideToUnlockModel => ({
  ...model,
  progress: 0,
  origin: 0,
  dragging: false,
  unlocked: false,
});

/** A parent that passes `locked` decides the state, so the handle follows it unless it is held. */
export function settleSlide(props: SlideToUnlockProps, model: SlideToUnlockModel) {
  if (props.locked === undefined || model.dragging) {
    return model;
  }
  const unlocked = !props.locked;
  if (unlocked === model.unlocked) {
    return model;
  }
  return unlocked ? unlockedModel(model) : lockedModel(model);
}

export function grabSlide(model: SlideToUnlockModel, disabled: boolean): SlideToUnlockModel {
  return model.unlocked || disabled ? model : { ...model, dragging: true, origin: model.progress };
}

export function dragSlide(model: SlideToUnlockModel, fraction: number): SlideToUnlockModel {
  return model.dragging ? { ...model, progress: clamp(fraction) } : model;
}

export function panSlide(model: SlideToUnlockModel, dx: number): SlideToUnlockModel {
  return model.dragging && model.travel > 0
    ? dragSlide(model, model.origin + dx / model.travel)
    : model;
}

/** Letting go past the halfway mark runs the handle to the end and unlocks. Sooner, it springs back. */
export function releaseSlide(model: SlideToUnlockModel): SlideStep {
  if (!model.dragging) {
    return { model };
  }
  return model.progress >= SLIDE_THRESHOLD
    ? { model: unlockedModel(model), event: 'Unlocked' }
    : { model: lockedModel(model) };
}

export function cancelSlide(model: SlideToUnlockModel): SlideToUnlockModel {
  return model.dragging ? lockedModel(model) : model;
}

const forward = new Set(['ArrowRight', 'ArrowUp']);
const back = new Set(['ArrowLeft', 'ArrowDown']);
const unlockKeys = new Set(['End', 'Enter', ' ']);
const resetKeys = new Set(['Home', 'Escape', 'ArrowLeft', 'ArrowDown']);

/** Whether the handle takes the key, so the page does not also scroll on it. */
export function slideTakesKey(model: SlideToUnlockModel, key: string): boolean {
  if (model.unlocked) {
    return resetKeys.has(key);
  }
  return forward.has(key) || back.has(key) || unlockKeys.has(key) || key === 'Home';
}

/**
 * The handle is a slider for the keyboard: Right and Left move it a fifth of
 * the way, End, Enter or Space unlock, and Home goes back. Once unlocked,
 * Home, Escape or Left lock it again.
 */
export function keySlide(model: SlideToUnlockModel, key: string, disabled: boolean): SlideStep {
  if (disabled || model.dragging || !slideTakesKey(model, key)) {
    return { model };
  }
  if (model.unlocked) {
    return { model: lockedModel(model), event: 'Reset' };
  }
  if (unlockKeys.has(key)) {
    return { model: unlockedModel(model), event: 'Unlocked' };
  }
  if (key === 'Home') {
    return { model: lockedModel(model) };
  }
  const progress = clamp(model.progress + (forward.has(key) ? SLIDE_KEY_STEP : -SLIDE_KEY_STEP));
  // A step that lands on the end counts as the end, whatever float error says.
  return progress >= 1 - 1e-9
    ? { model: unlockedModel(model), event: 'Unlocked' }
    : { model: { ...model, progress, origin: progress } };
}

export function measureSlide(model: SlideToUnlockModel, travel: number): SlideToUnlockModel {
  return travel === model.travel ? model : { ...model, travel: Math.max(0, travel) };
}

export function deriveSlideToUnlock(props: SlideToUnlockProps, model: SlideToUnlockModel) {
  const settled = settleSlide(props, model);
  return {
    progress: settled.progress,
    unlocked: settled.unlocked,
    dragging: settled.dragging,
    disabled: props.disabled,
    valueNow: Math.round(settled.progress * 100),
    valueText: settled.unlocked ? props.unlockedLabel : props.label,
    /** The label fades as the handle covers it. */
    labelOpacity: Math.round(clamp(1 - settled.progress * 4) * 100) / 100,
    /** The unlocked label appears over the last of the travel. */
    doneOpacity: Math.round(clamp((settled.progress - 0.6) / 0.4) * 100) / 100,
    announcement: settled.unlocked ? props.unlockedLabel : '',
  };
}
