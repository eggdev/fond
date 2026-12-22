import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { field } from '@repo/design-system/ui/web/field';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import * as Item from '@repo/design-system/ui/web/item';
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
  UpdatedPrompt: { text: Schema.String },
  Noop: {},
});

function parseCheckInMode(raw: string | ReadonlyArray<string>): CheckInMode {
  const first = typeof raw === 'string' ? raw : (raw[0] ?? 'ready');
  if (first === 'gentle' || first === 'short-pass') {
    return first;
  }
  return 'ready';
}

function resolveModeMeta(mode: CheckInMode) {
  if (mode === 'short-pass') {
    return {
      minutes: Data.SAMPLE_WORKOUT.shortPassMinutes,
      stepCount: 3,
      buttonLabel: 'Use short pass',
      summary: 'Keeps your 11-day streak intact using 1 of 2 banked passes.',
    };
  }
  if (mode === 'gentle') {
    return {
      minutes: Data.SAMPLE_WORKOUT.gentleMinutes,
      stepCount: 4,
      buttonLabel: 'Start gentle flow',
      summary: 'Lowers load and impact while keeping hip mobility and Zone 1 recovery.',
    };
  }
  return {
    minutes: Data.SAMPLE_WORKOUT.durationMinutes,
    stepCount: Data.SAMPLE_STEPS.length,
    buttonLabel: 'Start session',
    summary: Data.SAMPLE_HR.rationale,
  };
}

function renderPassRitualCard(h: Html.H<typeof Message.Type>) {
  const slots = [0, 1, 2];
  const progressPct = Math.round(
    (Data.SAMPLE_WORKOUT.towardNextToken / Data.SAMPLE_WORKOUT.perToken) * 100,
  );
  return WebCard.card(h, { flat: true, size: 'sm', className: 'w-full' }).children(
    WebCard.cardContent(h, { size: 'sm' }).children(
      h.div.class('flex flex-col gap-3').children(
        h.div.class('flex items-center justify-between gap-2').children(
          h.div
            .class('flex items-center gap-2')
            .children(
              h.span.class('shrink-0').children(icon(h, { icon: Zap, size: 15 })),
              Typography.small(h).children('Short-session passes'),
            ),
          badge(h, {
            variant: 'success-light',
            label: `${Data.SAMPLE_WORKOUT.tokensBanked} of ${Data.SAMPLE_WORKOUT.maxTokens} ready`,
            className: 'tabular-nums',
          }),
        ),
        h.div.class('grid grid-cols-3 gap-2').children(
          slots.map((slot) => {
            const filled = slot < Data.SAMPLE_WORKOUT.tokensBanked;
            return h.div
              .key(`companion-pass-${slot}`)
              .class(
                filled
                  ? 'flex items-center justify-center gap-1.5 rounded-pill border border-line bg-success-tint px-2 py-1.5 text-caption text-success-fg'
                  : 'flex items-center justify-center gap-1.5 rounded-pill border border-dashed border-line bg-transparent px-2 py-1.5 text-caption text-fg-muted',
              )
              .children(
                h.span.class('shrink-0').children(icon(h, { icon: Zap, size: 13 })),
                h.span.class('whitespace-nowrap').children(filled ? 'Banked' : 'In 1 day'),
              );
          }),
        ),
        h.div.class('flex flex-col gap-1.5').children(
          h.div
            .class('flex items-center justify-between text-caption text-fg-muted tabular-nums')
            .children(
              h.span.children('Next pass earned after 3 scheduled days'),
              h.span.children(
                `${Data.SAMPLE_WORKOUT.towardNextToken}/${Data.SAMPLE_WORKOUT.perToken}`,
              ),
            ),
          progress(h, {
            value: progressPct,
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
                h.span.class('shrink-0 pt-0.5').children(icon(h, { icon: Heart, size: 14 })),
                h.span.children(Data.SAMPLE_WORKOUT.healthCreditNote),
              ),
            h.div
              .class('flex items-start gap-2')
              .children(
                h.span.class('shrink-0 pt-0.5').children(icon(h, { icon: Users, size: 14 })),
                h.span.children(Data.SAMPLE_WORKOUT.householdNote),
              ),
          ),
      ),
    ),
  );
}

function renderCompanionBody(
  h: Html.H<typeof Message.Type>,
  width: Data.ProposalWidth,
  state: Data.ProposalState,
  model: {
    readonly mode: CheckInMode;
    readonly selectedStepIndex: number;
    readonly prompt: string;
  },
) {
  if (state === 'loading') {
    return h.div
      .attrs({ role: 'status', 'aria-label': 'Loading today’s workout' })
      .class('grid grid-cols-1 gap-6 p-5 @4xl:grid-cols-12 @4xl:p-6')
      .children(
        h.div
          .class('flex flex-col gap-4 @4xl:col-span-7')
          .children(
            skeleton(h, { height: 8, width: 48 }),
            skeleton(h, { height: 12 }),
            skeleton(h, { height: 36 }),
            skeleton(h, { height: 14 }),
          ),
        h.div
          .class('flex flex-col gap-4 @4xl:col-span-5')
          .children(
            skeleton(h, { height: 60 }),
            skeleton(h, { height: 12 }),
            skeleton(h, { height: 12 }),
            skeleton(h, { height: 12 }),
          ),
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

  const meta = resolveModeMeta(model.mode);
  const refused = state === 'refused';
  const promptValue = refused ? Data.PROPOSAL_COPY.refusedInput : model.prompt;
  const visibleSteps = Data.SAMPLE_STEPS.slice(0, meta.stepCount);
  const activeIdx = Math.min(model.selectedStepIndex, visibleSteps.length - 1);
  const leadStep = visibleSteps[activeIdx] ?? visibleSteps[0];

  return h.div.class('grid grid-cols-1 items-start gap-6 p-5 @4xl:grid-cols-12 @4xl:p-6').children(
    h.div.class('flex min-w-0 flex-col gap-5 @4xl:col-span-7').children(
      h.div
        .class('flex flex-col gap-2')
        .children(
          Typography.muted(h, { className: 'tabular-nums' }).children(
            `Scheduled day 4 · ${Data.SAMPLE_WORKOUT.totalCompleted} sessions logged`,
          ),
          Typography.h1(h).children('How does your body feel today?'),
          Typography.muted(h).children(meta.summary),
        ),
      toggleGroup(h, {
        key: `companion-mode-${width}-${state}`,
        type: 'single',
        value: model.mode,
        attrs: { 'aria-label': 'Session intensity' },
        onValueChange: (val) => Message.SelectedMode({ mode: parseCheckInMode(val) }),
        view: (g) =>
          g
            .root({ className: 'grid w-full grid-cols-1 gap-2 @md:grid-cols-3' })
            .children(
              g
                .item('ready', { className: 'min-h-control w-full justify-center' })
                .children(`Ready · ${Data.SAMPLE_WORKOUT.durationMinutes}m`),
              g
                .item('gentle', { className: 'min-h-control w-full justify-center' })
                .children(`Gentle · ${Data.SAMPLE_WORKOUT.gentleMinutes}m`),
              g
                .item('short-pass', { className: 'min-h-control w-full justify-center' })
                .children(`Short pass · ${Data.SAMPLE_WORKOUT.shortPassMinutes}m`),
            ),
      }),
      h.div
        .class('flex flex-col gap-2 @md:flex-row @md:flex-wrap @md:items-center @md:gap-3')
        .children(
          button(h, {
            label: meta.buttonLabel,
            variant: 'primary',
            icon: Play,
            className: 'w-full @md:w-auto',
            onPress: Message.Noop(),
          }),
          Typography.muted(h, { className: 'tabular-nums' }).children(
            `${Data.SAMPLE_WORKOUT.title} · ${meta.minutes} min · ${meta.stepCount} moves`,
          ),
        ),
      renderPassRitualCard(h),
      h.div.class('flex flex-col gap-2').children(
        field(h, {
          label: 'Anything tight or off today?',
          htmlFor: `companion-prompt-${width}-${state}`,
          error: refused ? Data.PROPOSAL_COPY.refusedBody : undefined,
          children: input(h)
            .attr('aria-invalid', refused ? 'true' : undefined)
            .attr('type', 'text')
            .attr('placeholder', 'Tight calf, low impact, or dumbbells only')
            .value(promptValue)
            .on('input', ({ value }) => Message.UpdatedPrompt({ text: value })),
        }),
        h.div.class('flex items-center justify-end').children(
          button(h, {
            label: 'Adapt plan',
            variant: 'secondary',
            size: 'sm',
            disabled: promptValue.trim().length === 0,
            onPress: Message.Noop(),
          }),
        ),
      ),
    ),
    h.div.class('flex min-w-0 flex-col gap-4 @4xl:col-span-5').children(
      leadStep !== undefined &&
        h.div
          .class('flex flex-col gap-2')
          .children(
            Data.cleanMannequinCanvas(h, leadStep, 'h-60'),
            h.div
              .class('flex items-baseline justify-between gap-2 px-1')
              .children(
                Typography.small(h).children(leadStep.title),
                Typography.muted(h, { className: 'shrink-0 tabular-nums' }).children(
                  Data.formatStepBrief(leadStep),
                ),
              ),
          ),
      h.div.class('flex flex-col gap-1').children(
        h.div
          .class('flex items-center justify-between')
          .children(
            Typography.small(h).children('Today’s rhythm'),
            Typography.muted(h, { className: 'tabular-nums' }).children(`${meta.minutes} min`),
          ),
        separator(h),
        Item.itemList(h, { divided: true }).children(
          visibleSteps.map((item, stepIdx) => {
            const isActive = stepIdx === activeIdx;
            return h.div
              .key(item.id)
              .class(isActive ? 'rounded-control bg-selected' : undefined)
              .children(
                Item.item(h, {
                  title: item.title,
                  wrap: true,
                  trailing: h.span
                    .class('shrink-0 text-caption text-fg-muted tabular-nums')
                    .children(Data.formatStepBrief(item)),
                  onPress: Message.SelectedStep({ index: stepIdx }),
                }).attr('aria-current', isActive ? 'true' : undefined),
              );
          }),
        ),
      ),
    ),
  );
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
    prompt: Schema.String,
  }),
  message: Message,
}).make({
  init: () => ({ mode: 'ready', selectedStepIndex: 1, prompt: '' }),
  update: {
    SelectedMode: ($, { mode }) => $.evolve({ mode }),
    SelectedStep: ($, { index }) => $.evolve({ selectedStepIndex: index }),
    UpdatedPrompt: ($, { text }) => $.evolve({ prompt: text }),
    Noop: ($) => $.model,
  },
  view: (h, model) =>
    Data.proposalFrame(h, {
      width: h.props.width,
      children: renderCompanionBody(h, h.props.width, h.props.state, model),
    }),
});
