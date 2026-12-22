import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { field } from '@repo/design-system/ui/web/field';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { progress } from '@repo/design-system/ui/web/progress';
import { separator } from '@repo/design-system/ui/web/separator';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import { toggleGroup } from '@repo/design-system/ui/web/toggle-group';
import * as Typography from '@repo/design-system/ui/web/typography';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Heart, Lock, Play, Sparkles, Users, Zap } from 'lucide';

import * as Data from '@/src/proposals/workout-today-data';

type CheckInMode = 'ready' | 'gentle' | 'short-pass';

const Message = UiSchema.TaggedEnum({
  SelectedMode: { mode: Schema.Literals(['ready', 'gentle', 'short-pass']) },
  SelectedStep: { index: Schema.Number },
  ToggledSlowMo: {},
  UpdatedPrompt: { text: Schema.String },
  Noop: {},
});

function parseCheckInMode(raw: string | ReadonlyArray<string>, fallback: CheckInMode): CheckInMode {
  const first = (typeof raw === 'string' ? raw : (raw[0] ?? '')).trim();
  if (first.length === 0) {
    return fallback;
  }
  if (first === 'gentle' || first === 'short-pass') {
    return first;
  }
  return 'ready';
}

function parseStepIdx(raw: string | ReadonlyArray<string>, fallback: number): number {
  const first = (typeof raw === 'string' ? raw : (raw[0] ?? '')).trim();
  if (first.length === 0) {
    return fallback;
  }
  const parsed = Math.trunc(Number(first));
  return Number.isNaN(parsed) ? fallback : parsed;
}

function resolveAuraMeta(mode: CheckInMode) {
  if (mode === 'short-pass') {
    return {
      minutes: Data.SAMPLE_WORKOUT.shortPassMinutes,
      stepCount: 3,
      warmAura: true,
      auraLabel: 'Ember short pass · 12m',
      buttonLabel: 'Start 12m ember flow',
      summary: 'Spends 1 banked pass to protect your 11-day rhythm with zero guilt.',
    };
  }
  if (mode === 'gentle') {
    return {
      minutes: Data.SAMPLE_WORKOUT.gentleMinutes,
      stepCount: 4,
      warmAura: false,
      auraLabel: 'Zone 1–2 restorative light',
      buttonLabel: 'Start 20m gentle flow',
      summary: 'Lowers load and impact while keeping breath cadence and hip mobility.',
    };
  }
  return {
    minutes: Data.SAMPLE_WORKOUT.durationMinutes,
    stepCount: Data.SAMPLE_STEPS.length,
    warmAura: false,
    auraLabel: 'Zone 2 aerobic horizon · 134–148 bpm',
    buttonLabel: 'Start 28m session',
    summary: Data.SAMPLE_HR.rationale,
  };
}

function renderAuraEmberBank(h: Html.H<typeof Message.Type>, warmAura: boolean) {
  const banked = warmAura ? Data.SAMPLE_WORKOUT.tokensBanked - 1 : Data.SAMPLE_WORKOUT.tokensBanked;
  const pct = Math.round(
    (Data.SAMPLE_WORKOUT.towardNextToken / Data.SAMPLE_WORKOUT.perToken) * 100,
  );
  return h.div
    .class('flex flex-col gap-2.5 rounded-surface border border-line bg-surface p-4')
    .children(
      h.div.class('flex items-center justify-between gap-2').children(
        h.div
          .class('flex items-center gap-2')
          .children(
            h.span.class('shrink-0 text-warning-fg').children(icon(h, { icon: Zap, size: 15 })),
            Typography.small(h).children('Forgiving rhythm & passes'),
          ),
        badge(h, {
          variant: warmAura ? 'warning-light' : 'success-light',
          label: `${banked} of ${Data.SAMPLE_WORKOUT.maxTokens} banked`,
          className: 'tabular-nums',
        }),
      ),
      h.div.class('flex flex-col gap-1.5').children(
        Typography.muted(h, { className: 'tabular-nums' }).children(
          `${Data.SAMPLE_WORKOUT.towardNextToken} of ${Data.SAMPLE_WORKOUT.perToken} scheduled sessions toward your next pass`,
        ),
        progress(h, {
          value: pct,
          max: 100,
          size: 'sm',
          label: `Short pass progress: ${Data.SAMPLE_WORKOUT.towardNextToken} of ${Data.SAMPLE_WORKOUT.perToken}`,
        }),
      ),
      separator(h),
      h.div
        .class('flex flex-col gap-1.5 text-caption text-fg-muted')
        .children(
          h.div
            .class('flex items-start gap-2')
            .children(
              h.span
                .class('shrink-0 pt-0.5 text-accent-text')
                .children(icon(h, { icon: Heart, size: 14 })),
              h.span.children(Data.SAMPLE_WORKOUT.healthCreditNote),
            ),
          h.div
            .class('flex items-start gap-2')
            .children(
              h.span
                .class('shrink-0 pt-0.5 text-accent-text')
                .children(icon(h, { icon: Users, size: 14 })),
              h.span.children(Data.SAMPLE_WORKOUT.householdNote),
            ),
        ),
    );
}

function resolveWaveCols(count: number): string {
  if (count === 3) {
    return 'grid-cols-3';
  }
  if (count === 4) {
    return 'grid-cols-4';
  }
  return 'grid-cols-5';
}

function renderAuraWaveSelector(
  h: Html.H<typeof Message.Type>,
  width: Data.ProposalWidth,
  state: Data.ProposalState,
  activeIdx: number,
  steps: ReadonlyArray<(typeof Data.SAMPLE_STEPS)[number]>,
) {
  const colsClass = resolveWaveCols(steps.length);
  return toggleGroup(h, {
    key: `aura-wave-${width}-${state}-${steps.length}`,
    type: 'single',
    value: String(activeIdx),
    attrs: { 'aria-label': 'Preview session movement' },
    onValueChange: (val) => Message.SelectedStep({ index: parseStepIdx(val, activeIdx) }),
    view: (g) =>
      g.root({ className: `grid w-full ${colsClass} gap-1.5` }).children(
        steps.map((step, idx) => {
          const barH = Data.STEP_INTENSITY_BARS[step.index] ?? 'h-4';
          const shortName = Data.STEP_SHORT_LABELS[step.index] ?? `0${idx + 1}`;
          return g
            .item(String(idx), {
              label: `${idx + 1}. ${step.title}`,
              className: 'min-h-control w-full justify-center px-1 py-2 text-caption tabular-nums',
            })
            .key(step.id)
            .children(
              h.span
                .class('flex flex-col items-center gap-1')
                .children(
                  h.span.attr('aria-hidden', 'true').class(`w-1.5 rounded-pill bg-current ${barH}`),
                  h.span.children(shortName),
                ),
            );
        }),
      ),
  });
}

function renderAuraFallback(
  h: Html.H<typeof Message.Type>,
  width: Data.ProposalWidth,
  state: Data.ProposalState,
) {
  if (state === 'loading') {
    if (width === 'desktop') {
      return h.div
        .attrs({ role: 'status', 'aria-label': 'Loading today’s workout' })
        .class('grid grid-cols-12 gap-6 p-6')
        .children(
          h.div.class('col-span-7').children(skeleton(h, { height: 132 })),
          h.div
            .class('col-span-5 flex flex-col justify-between gap-4')
            .children(
              skeleton(h, { height: 16 }),
              skeleton(h, { height: 14 }),
              skeleton(h, { height: 36 }),
              skeleton(h, { height: 14 }),
            ),
        );
    }
    return h.div
      .attrs({ role: 'status', 'aria-label': 'Loading today’s workout' })
      .class('flex flex-col gap-4 p-5')
      .children(
        skeleton(h, { height: 72 }),
        skeleton(h, { height: 14 }),
        skeleton(h, { height: 32 }),
        skeleton(h, { height: 12 }),
      );
  }
  if (state === 'empty') {
    return h.div.class('p-6').children(
      emptyState(h, {
        title: Data.PROPOSAL_COPY.emptyTitle,
        description: Data.PROPOSAL_COPY.emptyBody,
        action: button(h, {
          label: 'Build light flow',
          variant: 'secondary',
          size: 'sm',
          icon: Sparkles,
          onPress: Message.Noop(),
        }),
      }),
    );
  }
  if (state === 'error') {
    return h.div.class('p-6').children(
      emptyState(h, {
        tone: 'error',
        title: Data.PROPOSAL_COPY.loadErrorTitle,
        description: Data.PROPOSAL_COPY.loadErrorBody,
        action: button(h, {
          label: 'Retry loading',
          variant: 'secondary',
          size: 'sm',
          onPress: Message.Noop(),
        }),
      }),
    );
  }
  if (state === 'no-access') {
    return h.div.class('p-6').children(
      emptyState(h, {
        icon: icon(h, { icon: Lock, size: 24 }),
        title: Data.PROPOSAL_COPY.noAccessTitle,
        description: Data.PROPOSAL_COPY.noAccessBody,
        action: button(h, {
          label: 'Switch space',
          variant: 'secondary',
          size: 'sm',
          onPress: Message.Noop(),
        }),
      }),
    );
  }
  return null;
}

export const DirectionCFrame = Html.component({
  name: 'DirectionCFrame',
  props: Schema.Struct({
    width: Schema.Literals(['phone', 'desktop']),
    state: Schema.Literals(['default', 'empty', 'loading', 'error', 'refused', 'no-access']),
  }),
  model: Schema.Struct({
    mode: Schema.Literals(['ready', 'gentle', 'short-pass']),
    selectedStepIndex: Schema.Number,
    slowMo: Schema.Boolean,
    prompt: Schema.String,
  }),
  message: Message,
}).make({
  init: ($) => ({
    mode: 'ready',
    selectedStepIndex: 1,
    slowMo: false,
    prompt: $.props.state === 'refused' ? Data.PROPOSAL_COPY.refusedInput : '',
  }),
  update: {
    SelectedMode: ($, { mode }) => $.evolve({ mode }),
    SelectedStep: ($, { index }) => $.evolve({ selectedStepIndex: index }),
    ToggledSlowMo: ($) => $.evolve({ slowMo: !$.model.slowMo }),
    UpdatedPrompt: ($, { text }) => $.evolve({ prompt: text }),
    Noop: ($) => $.model,
  },
  view: (h, model) => {
    const fallback = renderAuraFallback(h, h.props.width, h.props.state);
    if (fallback !== null) {
      return Data.proposalFrame(h, {
        width: h.props.width,
        studioTheme: 'aura',
        children: fallback,
      });
    }

    const meta = resolveAuraMeta(model.mode);
    const refused = h.props.state === 'refused';
    const promptValue = model.prompt;
    const visibleSteps = Data.SAMPLE_STEPS.slice(0, meta.stepCount);
    const activeIdx = Math.min(model.selectedStepIndex, visibleSteps.length - 1);
    const leadStep = visibleSteps[activeIdx] ?? visibleSteps[0];
    const nextStep = visibleSteps[activeIdx + 1] ?? null;
    const isDesktop = h.props.width === 'desktop';

    const checkInToggle = toggleGroup(h, {
      key: `aura-mode-${h.props.width}-${h.props.state}`,
      type: 'single',
      value: model.mode,
      attrs: { 'aria-label': 'How your body feels today' },
      onValueChange: (val) => Message.SelectedMode({ mode: parseCheckInMode(val, model.mode) }),
      view: (g) =>
        g.root({ className: 'grid w-full grid-cols-3 gap-1.5' }).children(
          g
            .item('ready', { className: 'min-h-control w-full justify-center px-2 tabular-nums' })
            .children('Ready · 28m'),
          g
            .item('gentle', { className: 'min-h-control w-full justify-center px-2 tabular-nums' })
            .children('Gentle · 20m'),
          g
            .item('short-pass', {
              className: 'min-h-control w-full justify-center px-2 tabular-nums',
            })
            .children('Pass · 12m'),
        ),
    });

    const primaryAction = button(h, {
      label: meta.buttonLabel,
      variant: 'primary',
      icon: Play,
      className: 'w-full tabular-nums',
      onPress: Message.Noop(),
    });

    const stagePanel = h.div.class('relative flex flex-col').children(
      leadStep !== undefined &&
        Data.artDirectedStageCanvas(h, {
          step: leadStep,
          nextStep: isDesktop ? nextStep : null,
          variant: 'aura',
          warmAura: meta.warmAura,
          heightClass: isDesktop ? 'h-100' : 'h-64',
          slowMo: model.slowMo,
          onToggleSlowMo: Message.ToggledSlowMo(),
          rounded: false,
        }),
      h.div
        .class(
          'pointer-events-none absolute top-4 right-4 left-4 flex items-center justify-between gap-2',
        )
        .children(
          badge(h, {
            variant: meta.warmAura ? 'warning-light' : 'success-light',
            label: meta.auraLabel,
            className: 'tabular-nums',
          }),
          h.span
            .class(
              'rounded-pill border border-line bg-surface px-2.5 py-1 text-caption text-fg tabular-nums',
            )
            .children(`${Data.SAMPLE_WORKOUT.streakConsecutive}d rhythm`),
        ),
      leadStep !== undefined &&
        h.div
          .class('flex flex-col gap-2.5 border-t border-line bg-surface px-5 py-3.5')
          .children(
            h.div
              .class('flex items-end justify-between gap-3')
              .children(
                h.div
                  .class('min-w-0 flex-1')
                  .children(
                    Typography.large(h).children(leadStep.title),
                    Typography.muted(h).children(Data.SAMPLE_WORKOUT.title),
                  ),
                h.span
                  .class(
                    'shrink-0 text-display font-semibold tracking-display text-fg tabular-nums',
                  )
                  .children(Data.formatHeroMetric(leadStep)),
              ),
            renderAuraWaveSelector(h, h.props.width, h.props.state, activeIdx, visibleSteps),
          ),
    );

    const rightControls = h.div.class('flex flex-col justify-between gap-4 p-5 @4xl:p-6').children(
      h.div
        .class('flex flex-col gap-3.5')
        .children(
          h.div
            .class('flex flex-col gap-1')
            .children(
              Typography.h1(h).children('How does your body feel?'),
              Typography.muted(h).children(meta.summary),
            ),
          checkInToggle,
          primaryAction,
        ),
      h.div.class('flex flex-col gap-3.5').children(
        renderAuraEmberBank(h, meta.warmAura),
        h.form
          .class('flex flex-col gap-2')
          .on('submit', Message.Noop(), { preventDefault: true })
          .children(
            field(h, {
              label: 'Adapt around soreness or gear',
              htmlFor: `aura-prompt-${h.props.width}-${h.props.state}`,
              error: refused ? Data.PROPOSAL_COPY.refusedBody : undefined,
              children: input(h)
                .attr('aria-invalid', refused ? 'true' : undefined)
                .attr('type', 'text')
                .attr('placeholder', 'Tight calf or dumbbells only')
                .value(promptValue)
                .on('input', ({ value }) => Message.UpdatedPrompt({ text: value })),
            }),
            h.div.class('flex justify-end').children(
              button(h, {
                label: 'Apply swap',
                variant: 'secondary',
                size: 'sm',
                disabled: promptValue.trim().length === 0,
                onPress: Message.Noop(),
              }),
            ),
          ),
      ),
    );

    if (isDesktop) {
      return Data.proposalFrame(h, {
        width: 'desktop',
        studioTheme: 'aura',
        children: h.div
          .class('grid grid-cols-12 items-stretch')
          .children(
            h.div.class('col-span-7 border-r border-line').children(stagePanel),
            h.div.class('col-span-5').children(rightControls),
          ),
      });
    }

    return Data.proposalFrame(h, {
      width: 'phone',
      studioTheme: 'aura',
      children: h.div.class('flex flex-col').children(stagePanel, rightControls),
    });
  },
});
