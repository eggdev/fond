import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as BlockAiSetupWizardData from '@repo/design-system/ui/block-ai-setup-wizard-data';
import type { BlockAiSetupWizardOptions } from '@repo/design-system/ui/block-ai-setup-wizard-options';
import * as BlockAiSetupWizardState from '@repo/design-system/ui/block-ai-setup-wizard-state';
import type { WizardModel } from '@repo/design-system/ui/block-ai-setup-wizard-state';
import { icon } from '@repo/design-system/ui/native/icon';
import * as AgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import * as BlockAiSetupWizardSteps from '@repo/design-system/ui/native/internal/block-ai-setup-wizard-steps';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { blockAiSetupWizard as blockAiSetupWizardStyles } from '@repo/design-system/ui/native/styles/block-ai-setup-wizard';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, Sparkles } from 'lucide';

type H = ThemedH<typeof BlockAiSetupWizardState.WizardMessage.Type>;

const textOf = (s: { readonly view: object; readonly text: object }) => ({ ...s.view, ...s.text });

const markFills = {
  current: { backgroundColor: nativeColor(BlockAiSetupWizardData.WIZARD.blue) },
  done: { backgroundColor: nativeColor(BlockAiSetupWizardData.WIZARD.blueWash) },
  todo: {},
} as const;

const stepMark = (h: H, i: number, step: number) => {
  const s = blockAiSetupWizardStyles(h.reads.theme);
  const kind = BlockAiSetupWizardState.stepKind(i, step);
  const done = kind === 'done';
  const current = kind === 'current';
  return h.view
    .prop('accessibilityElementsHidden', true)
    .style({ ...s.mark.view, ...markFills[kind] })
    .children(
      done
        ? icon(h, {
            icon: Check,
            size: 12,
            color: nativeColor(BlockAiSetupWizardData.WIZARD.blueInk),
          })
        : h.text
            .style({
              ...s.mark.text,
              ...(current ? { color: h.reads.theme.bg } : {}),
            })
            .children(String(i + 1)),
    );
};

const stepper = (h: H, step: number) => {
  const s = blockAiSetupWizardStyles(h.reads.theme);
  return h.view
    .prop('accessibilityLabel', 'Setup steps')
    .style({ ...s.steps.view, flexDirection: 'row' })
    .children(
      BlockAiSetupWizardData.STEPS.map((label, i) =>
        h.view
          .key(`step-${i}`)
          .style({ ...s.step.view, flex: 1 })
          .children(
            h.view
              .prop('accessibilityElementsHidden', true)
              .style(s.track.view)
              .children(
                h.view.style({
                  ...s.fill.view,
                  backgroundColor: nativeColor(BlockAiSetupWizardData.WIZARD.blue),
                  width: `${BlockAiSetupWizardState.ruleFill(i, step)}%`,
                }),
              ),
            Pressable(h, {
              onPress: BlockAiSetupWizardState.WizardMessage.Go({ step: i <= step ? i : step }),
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', `Step ${i + 1}: ${label}`)
              .prop('accessibilityState', { selected: i === step, disabled: i > step })
              .style(s.stepButton.view)
              .children(
                stepMark(h, i, step),
                h.text
                  .style({
                    ...s.stepButton.text,
                    flexShrink: 1,
                    ...(i === step ? s.stepButtonNow.text : {}),
                  })
                  .children(label),
              ),
          ),
      ),
    );
};

const header = (h: H, model: WizardModel) => {
  const s = blockAiSetupWizardStyles(h.reads.theme);
  return h.view.style(s.head.view).children(
    h.view.style(s.headRow.view).children(
      h.view.style({ ...s.who.view, flexShrink: 1 }).children(
        h.view
          .prop('accessibilityElementsHidden', true)
          .style({
            ...s.tile.view,
            backgroundColor: nativeColor(BlockAiSetupWizardData.WIZARD.assistantWash),
          })
          .children(
            icon(h, {
              icon: Sparkles,
              size: 14,
              color: nativeColor(BlockAiSetupWizardData.WIZARD.assistantInk),
            }),
          ),
        h.view
          .style({ flexShrink: 1 })
          .children(
            h.text
              .prop('accessibilityRole', 'header')
              .style(textOf(s.title))
              .children('Front desk assistant'),
            h.text
              .style(textOf(s.subtitle))
              .children('Answers patient questions for Harbour Street'),
          ),
      ),
      h.view
        .style({
          ...s.badge.view,
          ...(model.published
            ? { backgroundColor: nativeColor(BlockAiSetupWizardData.WIZARD.liveWash) }
            : {}),
        })
        .children(
          h.text
            .style({
              ...s.badge.text,
              ...(model.published
                ? { color: nativeColor(BlockAiSetupWizardData.WIZARD.liveInk) }
                : {}),
            })
            .children(model.published ? 'Live' : 'Draft'),
        ),
    ),
    stepper(h, model.step),
    h.view.style(s.headGap.view),
  );
};

const footer = (h: H, model: WizardModel, text: string) => {
  const s = blockAiSetupWizardStyles(h.reads.theme);
  return h.view.style(s.foot.view).children(
    h.text
      .prop('accessibilityLiveRegion', 'polite')
      .style({ ...textOf(s.status), flexShrink: 1 })
      .children(text),
    h.view.style(s.actions.view).children(
      AgentKit.textButton(h, {
        label: 'Back',
        variant: 'outline',
        disabled: model.step === 0,
        onPress: BlockAiSetupWizardState.WizardMessage.Go({ step: model.step - 1 }),
      }).key('back'),
      model.step < BlockAiSetupWizardData.STEPS.length - 1
        ? AgentKit.textButton(h, {
            label: 'Continue',
            variant: 'primary',
            onPress: BlockAiSetupWizardState.WizardMessage.Go({ step: model.step + 1 }),
          }).key('forward')
        : AgentKit.textButton(h, {
            label: model.published ? 'Published' : 'Publish',
            variant: 'primary',
            disabled: model.published,
            onPress: BlockAiSetupWizardState.WizardMessage.Published(),
          }).key('forward'),
    ),
  );
};

const stepBody = (
  h: H,
  model: WizardModel,
  v: ReturnType<typeof BlockAiSetupWizardState.wizardView>,
) => {
  if (model.step === 0) {
    return BlockAiSetupWizardSteps.stepOne(h, model);
  }
  return model.step === 1
    ? BlockAiSetupWizardSteps.stepTwo(h, model)
    : BlockAiSetupWizardSteps.stepThree(h, model, v);
};

const Control = Native.component({
  ...BlockAiSetupWizardState.wizardSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockAiSetupWizardState.wizardState,
  view: (h, model) => {
    const s = blockAiSetupWizardStyles(h.reads.theme);
    const kit = agentKit(h.reads.theme);
    const v = BlockAiSetupWizardState.wizardView(model);
    return h.view
      .prop('accessibilityLabel', 'Assistant setup')
      .style(kit.surface.view)
      .children(
        header(h, model),
        h.scroll
          .prop('nestedScrollEnabled', true)
          .style(s.panel.view)
          .children(stepBody(h, model, v)),
        footer(h, model, v.footer),
      );
  },
});

/**
 * Assistant setup: connect sources, choose how the assistant behaves, and test
 * it with a patient question before publishing. A sync and a test answer are
 * both canned and arrive on their own beat; the send button turns into Stop
 * while an answer is being written. The model cards stack on a phone, and each
 * card, tone and step is a press target with its own spoken label.
 */
export function blockAiSetupWizard<M>(h: ThemedH<M>, options: BlockAiSetupWizardOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.wordMs === undefined ? {} : { wordMs: options.wordMs }),
      ...(options.syncMs === undefined ? {} : { syncMs: options.syncMs }),
      reducedMotion: options.reducedMotion ?? h.reads.theme.reducedMotion,
    },
  });
}
