import * as IxOnboardingOptions from '@repo/design-system/ui/ix-onboarding-options';
import type { OnboardingStepperOptions } from '@repo/design-system/ui/ix-onboarding-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const OnboardingFlowMessage = UiSchema.TaggedEnum({
  Move: { index: Schema.Number, intent: Schema.Literals(['list', 'panel']) },
  Next: {},
  Previous: {},
  Complete: {},
  Reset: {},
  Skip: {},
  /** The panel on screen finished its exit, so the current step's panel takes its place. */
  ExitedPanel: {},
});

const OnboardingFlowEvents = UiSchema.TaggedEnum({
  ChangedIndex: { index: Schema.Number, direction: Schema.Literals([1, -1]) },
  Completed: {},
  Skipped: {},
});

const OnboardingFlowModel = Schema.Struct({
  index: Schema.Number,
  furthest: Schema.Number,
  complete: Schema.Boolean,
  /** Finish ended the flow, so the completion group takes focus as it mounts. */
  completionRequested: Schema.Boolean,
  /** The step whose panel is on screen: behind `index` while that panel exits. */
  shown: Schema.Number,
  /** The way the shown panel entered: 1 forward, -1 back. */
  direction: Schema.Literals([1, -1]),
  /** No panel has left yet, so the first one skips its enter animation. */
  first: Schema.Boolean,
  /** Back or Next asked for panel focus and no panel has taken it yet. */
  focusPending: Schema.Boolean,
  /** The shown panel takes focus as it mounts. */
  focusPanel: Schema.Boolean,
});

const onboardingInitialState = (index: number, total: number) => {
  const start = IxOnboardingOptions.clampOnboardingIndex(index, total);
  return {
    index: start,
    furthest: start,
    complete: false,
    completionRequested: false,
    shown: start,
    direction: 1 as const,
    first: true,
    focusPending: false,
    focusPanel: false,
  };
};

export const onboardingSpec = {
  name: 'OnboardingStepper',
  props: Schema.Struct({
    index: Schema.optional(Schema.Number),
    defaultIndex: Schema.Number,
    total: Schema.Number,
    complete: Schema.optional(Schema.Boolean),
    incomplete: Schema.Array(Schema.Boolean),
  }),
  model: OnboardingFlowModel,
  message: OnboardingFlowMessage,
  events: OnboardingFlowEvents,
} as const;
type Props = typeof onboardingSpec.props.Type;
type Model = typeof OnboardingFlowModel.Type;
type Update = Component.Update<
  Model,
  typeof OnboardingFlowMessage.Type,
  typeof OnboardingFlowEvents.Type,
  Props
>;
/**
 * What the views draw. The panel follows `shown`, not `index`: when the step
 * changes, the old panel stays (`present` false) and exits, and the new one
 * mounts only after `ExitedPanel`, as the source's `AnimatePresence
 * mode="wait"` does. `direction` is the way the shown panel entered, or,
 * while it exits, the way the step moved.
 */
export function onboardingScene(p: Props, m: Model) {
  const index = IxOnboardingOptions.clampOnboardingIndex(p.index ?? m.index, p.total);
  const shown = IxOnboardingOptions.clampOnboardingIndex(m.shown, p.total);
  const present = shown === index;
  let { direction } = m;
  if (!present) {
    direction = index > shown ? 1 : -1;
  }
  return {
    index,
    furthest: Math.max(m.furthest, index),
    complete: p.complete ?? m.complete,
    completionRequested: m.completionRequested,
    shown,
    present,
    direction,
    /** The shown panel animates in as it mounts (every panel but the first). */
    enter: !m.first,
    focusPanel: m.focusPanel,
  };
}
export const onboardingBehavior = {
  init: Component.define(onboardingSpec).init(($) =>
    onboardingInitialState($.props.index ?? $.props.defaultIndex, $.props.total),
  ),
  update: ($: Update, msg: typeof OnboardingFlowMessage.Type) => {
    const p = $.props;
    const scene = onboardingScene(p, $.model);
    if (msg._tag === 'Skip') {
      return $.emit(OnboardingFlowEvents.Skipped());
    }
    if (msg._tag === 'ExitedPanel') {
      if (scene.present) {
        return $.model;
      }
      return $.evolve({
        shown: scene.index,
        direction: scene.direction,
        first: false,
        focusPanel: $.model.focusPending,
        focusPending: false,
      });
    }
    if (msg._tag === 'Reset') {
      return onboardingInitialState(p.defaultIndex, p.total);
    }
    if (scene.complete || (msg._tag === 'Next' && p.incomplete[scene.index])) {
      return $.model;
    }
    if (msg._tag === 'Complete' || (msg._tag === 'Next' && scene.index === p.total - 1)) {
      return $.evolve({ complete: p.complete ?? true, completionRequested: true }).emit(
        OnboardingFlowEvents.Completed(),
      );
    }
    let target = scene.index - 1;
    if (msg._tag === 'Move') {
      target = msg.intent === 'list' ? Math.min(scene.furthest, msg.index) : msg.index;
    }
    if (msg._tag === 'Next') {
      target = scene.index + 1;
    }
    const index = IxOnboardingOptions.clampOnboardingIndex(target, p.total);
    if (index === scene.index) {
      return $.model;
    }
    const panelIntent = msg._tag !== 'Move' || msg.intent === 'panel';
    return $.evolve({
      index: p.index === undefined ? index : $.model.index,
      furthest: Math.max(scene.furthest, index),
      focusPending: $.model.focusPending || panelIntent,
    }).emit(OnboardingFlowEvents.ChangedIndex({ index, direction: index > scene.index ? 1 : -1 }));
  },
};
export function onboardingBindings<M, C>(o: OnboardingStepperOptions<M, C>) {
  return {
    key: o.key,
    props: {
      index: o.index,
      defaultIndex: o.defaultIndex ?? 0,
      total: o.steps.length,
      complete: o.complete,
      incomplete: o.steps.map((s) => s.complete === false),
    },
    onEmit: {
      ChangedIndex: ({ index, direction }: { index: number; direction: 1 | -1 }) =>
        o.onIndexChange?.(index, direction),
      Completed: () => o.onComplete?.(),
      Skipped: () => o.onSkip?.(),
    },
  };
}
