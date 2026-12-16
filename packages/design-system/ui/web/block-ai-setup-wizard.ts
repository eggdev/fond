import * as BlockAiSetupWizardData from '@repo/design-system/ui/block-ai-setup-wizard-data';
import type { BlockAiSetupWizardOptions } from '@repo/design-system/ui/block-ai-setup-wizard-options';
import * as BlockAiSetupWizardState from '@repo/design-system/ui/block-ai-setup-wizard-state';
import type { WizardModel } from '@repo/design-system/ui/block-ai-setup-wizard-state';
import { blockAiSetupWizard as styles } from '@repo/design-system/ui/styles/block-ai-setup-wizard';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { icon } from '@repo/design-system/ui/web/icon';
import * as AgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import * as BlockAiSetupWizardSteps from '@repo/design-system/ui/web/internal/block-ai-setup-wizard-steps';
import { blockAiSetupWizardWeb as web } from '@repo/design-system/ui/web/internal/block-ai-setup-wizard.stylex';
import { Html } from 'effect/ui/html';
import { Check, Sparkles } from 'lucide';

type H = Html.H<typeof BlockAiSetupWizardState.WizardMessage.Type>;

const markColors = {
  current: { backgroundColor: BlockAiSetupWizardData.WIZARD.blue, color: 'var(--bg)' },
  done: {
    backgroundColor: BlockAiSetupWizardData.WIZARD.blueWash,
    color: BlockAiSetupWizardData.WIZARD.blueInk,
  },
  todo: {},
} as const;

const stepMark = (h: H, i: number, step: number) => {
  const kind = BlockAiSetupWizardState.stepKind(i, step);
  return h.span
    .attr('aria-hidden', 'true')
    .class(AgentKit.css(styles.mark))
    .style(markColors[kind])
    .children(kind === 'done' ? icon(h, { icon: Check, size: 12 }) : String(i + 1));
};

const stepper = (h: H, step: number) =>
  h.ol
    .attr('aria-label', 'Setup steps')
    .class(AgentKit.css(styles.steps))
    .children(
      ...BlockAiSetupWizardData.STEPS.map((label, i) =>
        h.li
          .key(`step-${i}`)
          .class(AgentKit.css(styles.step))
          .children(
            h.div
              .attr('aria-hidden', 'true')
              .class(AgentKit.css(styles.track))
              .children(
                h.div.class(AgentKit.css(styles.fill, web.grow)).style({
                  backgroundColor: BlockAiSetupWizardData.WIZARD.blue,
                  width: `${BlockAiSetupWizardState.ruleFill(i, step)}%`,
                }),
              ),
            h.button
              .attr('type', 'button')
              .attr('aria-current', i === step ? 'step' : undefined)
              .attr('aria-disabled', i > step ? 'true' : undefined)
              .class(
                AgentKit.css(
                  styles.stepButton,
                  web.stepButton,
                  i === step && styles.stepButtonNow,
                  i < step && web.stepDone,
                  i > step && web.stepFuture,
                ),
              )
              .on('click', BlockAiSetupWizardState.WizardMessage.Go({ step: i <= step ? i : step }))
              .children(stepMark(h, i, step), label),
          ),
      ),
    );

const header = (h: H, model: WizardModel) =>
  h.div.class(AgentKit.css(styles.head)).children(
    h.div.class(AgentKit.css(styles.headRow)).children(
      h.div.class(AgentKit.css(styles.who)).children(
        h.span
          .attr('aria-hidden', 'true')
          .class(AgentKit.css(styles.tile))
          .style({
            backgroundColor: BlockAiSetupWizardData.WIZARD.assistantWash,
            color: BlockAiSetupWizardData.WIZARD.assistantInk,
          })
          .children(icon(h, { icon: Sparkles, size: 14 })),
        h.div.children(
          h.h2.class(AgentKit.css(styles.title)).children('Front desk assistant'),
          h.p
            .class(AgentKit.css(styles.subtitle))
            .children('Answers patient questions for Harbour Street'),
        ),
      ),
      h.span
        .class(AgentKit.css(styles.badge))
        .style(
          model.published
            ? {
                backgroundColor: BlockAiSetupWizardData.WIZARD.liveWash,
                color: BlockAiSetupWizardData.WIZARD.liveInk,
              }
            : {},
        )
        .children(model.published ? 'Live' : 'Draft'),
    ),
    stepper(h, model.step),
    h.div.class(AgentKit.css(styles.headGap)),
  );

const footer = (h: H, model: WizardModel, text: string) =>
  h.div.class(AgentKit.css(styles.foot)).children(
    h.p.attr('role', 'status').class(AgentKit.css(styles.status)).children(text),
    h.div.class(AgentKit.css(styles.actions)).children(
      AgentKit.agentButton(h, {
        variant: 'outline',
        height: 9,
        pad: 4,
        extra: [model.step === 0 && styles.backOff],
      })
        .key('back')
        .attr('aria-disabled', model.step === 0 ? 'true' : undefined)
        .on('click', BlockAiSetupWizardState.WizardMessage.Go({ step: model.step - 1 }))
        .children('Back'),
      model.step < BlockAiSetupWizardData.STEPS.length - 1
        ? AgentKit.agentButton(h, { variant: 'primary', height: 9, pad: 4 })
            .key('forward')
            .on('click', BlockAiSetupWizardState.WizardMessage.Go({ step: model.step + 1 }))
            .children('Continue')
        : AgentKit.agentButton(h, {
            variant: 'primary',
            height: 9,
            pad: 4,
            extra: [model.published && styles.forwardOff],
          })
            .key('forward')
            .attr('aria-disabled', model.published ? 'true' : undefined)
            .on('click', BlockAiSetupWizardState.WizardMessage.Published())
            .children(model.published ? 'Published' : 'Publish'),
    ),
  );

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

const Control = Html.component(BlockAiSetupWizardState.wizardSpec).make({
  ...BlockAiSetupWizardState.wizardState,
  view: (h, model) => {
    const v = BlockAiSetupWizardState.wizardView(model);
    return h.section
      .attr('aria-label', 'Assistant setup')
      .class(AgentKit.css(blockChrome.card), h.props.className)
      .on(
        'keydown',
        ({ key }) =>
          key === 'Escape' && v.running
            ? BlockAiSetupWizardState.WizardMessage.Stopped()
            : undefined,
        {
          preventDefault: false,
        },
      )
      .children(
        header(h, model),
        h.div.class(AgentKit.css(styles.panel)).children(stepBody(h, model, v)),
        footer(h, model, v.footer),
      );
  },
});

/**
 * Assistant setup: connect sources, choose how the assistant behaves, and test
 * it with a patient question before publishing. A sync and a test answer are
 * both canned; each runs on its own beat that the model asks for only while it
 * has work, so Stop, Escape and the send button end an answer at once. Back
 * and the step names move between the steps, and the model cards are a radio
 * group the arrow keys walk.
 */
export function blockAiSetupWizard<M>(h: Html.H<M>, options: BlockAiSetupWizardOptions = {}) {
  const reducedMotion =
    options.reducedMotion ??
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.wordMs === undefined ? {} : { wordMs: options.wordMs }),
      ...(options.syncMs === undefined ? {} : { syncMs: options.syncMs }),
      reducedMotion,
    },
  });
}
