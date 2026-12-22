import * as Helpers from '@features/workout/model/workout-helpers';
import { mannequinStage } from '@features/workout/web/mannequin-stage';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { field } from '@repo/design-system/ui/web/field';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { separator } from '@repo/design-system/ui/web/separator';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as Typography from '@repo/design-system/ui/web/typography';
import * as Workspace from '@repo/design-system/ui/web/workspace';
import type { PlaybackStep } from '@repo/workout/types/workout';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Dumbbell,
  Flame,
  HeartPulse,
  Lock,
  Play,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide';

import * as Data from '@/src/proposals/workout-today-data';

const Message = UiSchema.TaggedEnum({
  CycledPreview: { delta: Schema.Number },
  UpdatedDraft: { text: Schema.String },
  Noop: {},
});

type PhaseGroup = {
  readonly id: string;
  readonly label: string;
  readonly steps: ReadonlyArray<PlaybackStep>;
};

function groupBaselineSteps(steps: ReadonlyArray<PlaybackStep>): ReadonlyArray<PhaseGroup> {
  const groups: PhaseGroup[] = [];
  for (const step of steps) {
    const label = `${Helpers.formatPhaseLabel(step.blockKind)} · ${step.blockTitle}`;
    const last = groups.at(-1);
    if (last && last.id === step.blockId) {
      groups[groups.length - 1] = { ...last, steps: [...last.steps, step] };
    } else {
      groups.push({ id: step.blockId, label, steps: [step] });
    }
  }
  return groups;
}

function renderBaselineState(
  h: Html.H<typeof Message.Type>,
  width: Data.ProposalWidth,
  state: Data.ProposalState,
  previewIndex: number,
  draft: string,
) {
  if (state === 'loading') {
    return h.div
      .attr('role', 'status')
      .class('flex flex-col gap-4 p-5')
      .children(
        skeleton(h, { height: 10, width: 32 }),
        skeleton(h, { height: 28 }),
        skeleton(h, { height: 48 }),
        skeleton(h, { height: 14 }),
        skeleton(h, { height: 14 }),
      );
  }
  if (state === 'empty') {
    return h.div.class('p-5').children(
      emptyState(h, {
        title: Data.PROPOSAL_COPY.emptyTitle,
        description: Data.PROPOSAL_COPY.emptyBody,
        action: button(h, {
          label: 'Generate workout',
          variant: 'secondary',
          size: 'sm',
          icon: Sparkles,
          onPress: Message.Noop(),
        }),
      }),
    );
  }
  if (state === 'error') {
    return h.div.class('p-5').children(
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
    return h.div.class('p-5').children(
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

  const total = Data.SAMPLE_STEPS.length;
  const idx = ((previewIndex % total) + total) % total;
  const step = Data.SAMPLE_STEPS[idx] ?? Data.SAMPLE_STEPS[0];
  const groups = groupBaselineSteps(Data.SAMPLE_STEPS);
  const refused = state === 'refused';
  const inputValue = draft;

  return h.div.class('flex flex-col gap-4 p-5').children(
    h.div.class('flex flex-wrap items-center justify-between gap-2').children(
      h.div
        .class('flex items-baseline gap-2')
        .children(
          Typography.h1(h).children('Today'),
          Typography.small(h, { className: 'tabular-nums' }).children(String(total)),
        ),
      button(h, {
        label: 'Start workout',
        variant: 'primary',
        icon: Play,
        onPress: Message.Noop(),
      }),
    ),
    h.div.class('flex flex-wrap items-center justify-between gap-2').children(
      h.div.class('flex flex-wrap items-center gap-1.5').children(
        badge(h, {
          variant: 'success-light',
          label: `${Data.SAMPLE_WORKOUT.tokensBanked}/${Data.SAMPLE_WORKOUT.maxTokens} short sessions`,
          className: 'tabular-nums',
        }),
        badge(h, {
          variant: 'outline',
          label: `${Data.SAMPLE_WORKOUT.towardNextToken}/${Data.SAMPLE_WORKOUT.perToken} toward next`,
          className: 'tabular-nums',
        }),
      ),
      h.div.class('flex flex-wrap items-center gap-1.5').children(
        button(h, {
          label: 'Join live session',
          variant: 'secondary',
          size: 'sm',
          icon: Flame,
          onPress: Message.Noop(),
        }),
        button(h, {
          label: 'New session',
          variant: 'ghost',
          size: 'sm',
          icon: RefreshCw,
          onPress: Message.Noop(),
        }),
        button(h, {
          label: 'Quick actions',
          variant: 'secondary',
          size: 'sm',
          icon: Sparkles,
          onPress: Message.Noop(),
        }),
        button(h, {
          label: 'Gear & streak',
          variant: 'secondary',
          size: 'sm',
          icon: SlidersHorizontal,
          onPress: Message.Noop(),
        }),
      ),
    ),
    refused &&
      WebAlert.alert(h, {
        variant: 'destructive',
        size: 'sm',
        icon: CircleAlert,
        title: Data.PROPOSAL_COPY.refusedTitle,
        description: Data.PROPOSAL_COPY.refusedBody,
      }),
    h.div.class('grid grid-cols-1 items-start gap-5 @4xl:grid-cols-12').children(
      h.div.class('flex min-w-0 flex-col gap-4 @4xl:col-span-7').children(
        WebCard.card(h, { flat: true, size: 'sm', className: 'w-full' }).children(
          WebCard.cardContent(h, { size: 'sm' }).children(
            h.div
              .class('flex flex-col gap-2')
              .children(
                h.div
                  .class('flex flex-wrap items-baseline justify-between gap-2')
                  .children(
                    Typography.h2(h).children(Data.SAMPLE_WORKOUT.title),
                    Typography.small(h, { className: 'tabular-nums' }).children(
                      `${Data.SAMPLE_WORKOUT.archetypeLabel} · ${Data.SAMPLE_WORKOUT.durationMinutes} min`,
                    ),
                  ),
                Typography.muted(h).children(`Gear: ${Data.SAMPLE_WORKOUT.gearSummary}`),
              ),
          ),
        ),
        WebCard.card(h, { flat: true, size: 'sm', className: 'w-full' }).children(
          WebCard.cardContent(h, { size: 'sm' }).children(
            h.div.class('flex flex-col gap-2.5').children(
              h.div.class('flex flex-wrap items-center justify-between gap-2').children(
                h.div
                  .class('flex items-center gap-2')
                  .children(
                    icon(h, { icon: HeartPulse, size: 16 }),
                    Typography.small(h).children('Heart Rate & Readiness'),
                  ),
                h.div.class('flex flex-wrap items-center gap-1.5').children(
                  badge(h, {
                    variant: 'success-light',
                    size: 'sm',
                    label: Data.SAMPLE_HR.readinessLabel,
                  }),
                  badge(h, {
                    variant: 'info',
                    size: 'sm',
                    label: Data.SAMPLE_HR.zoneLabel,
                    className: 'tabular-nums',
                  }),
                ),
              ),
              Typography.muted(h).children(Data.SAMPLE_HR.rationale),
              h.div
                .class('flex flex-wrap items-center justify-between gap-2')
                .children(
                  Typography.muted(h).children(Data.SAMPLE_HR.weeklyBudget),
                  Typography.small(h, { className: 'tabular-nums' }).children(
                    Data.SAMPLE_HR.vitals,
                  ),
                ),
              h.div.class('flex flex-wrap items-center gap-1.5').children(
                button(h, {
                  label: 'Zone 2 Ride',
                  variant: 'outline',
                  size: 'sm',
                  icon: Activity,
                  onPress: Message.Noop(),
                }),
                button(h, {
                  label: '4x4 VO2max',
                  variant: 'outline',
                  size: 'sm',
                  icon: Flame,
                  onPress: Message.Noop(),
                }),
                button(h, {
                  label: 'Zone 1 Recovery',
                  variant: 'outline',
                  size: 'sm',
                  onPress: Message.Noop(),
                }),
                button(h, {
                  label: 'Auto HR Plan',
                  variant: 'secondary',
                  size: 'sm',
                  icon: Sparkles,
                  onPress: Message.Noop(),
                }),
              ),
            ),
          ),
        ),
        step !== undefined &&
          WebCard.card(h, { flat: true, size: 'sm', className: 'w-full' }).children(
            WebCard.cardContent(h, { size: 'sm' }).children(
              h.div.class('flex flex-col gap-3').children(
                mannequinStage(h, { step, paused: false, compact: true }),
                h.div.class('flex items-center justify-between gap-2').children(
                  h.div
                    .class('min-w-0 flex-1')
                    .children(
                      Typography.h3(h).children(step.title),
                      Typography.muted(h, { className: 'tabular-nums' }).children(
                        `Preview ${idx + 1}/${total} · ${Data.formatStepBrief(step)}`,
                      ),
                    ),
                  h.div.class('flex items-center gap-1.5').children(
                    button(h, {
                      label: 'Prev',
                      accessibleName: 'Previous preview',
                      variant: 'secondary',
                      size: 'sm',
                      icon: ChevronLeft,
                      onPress: Message.CycledPreview({ delta: -1 }),
                    }),
                    button(h, {
                      label: 'Next',
                      accessibleName: 'Next preview',
                      variant: 'secondary',
                      size: 'sm',
                      icon: ChevronRight,
                      onPress: Message.CycledPreview({ delta: 1 }),
                    }),
                  ),
                ),
              ),
            ),
          ),
        h.div.class('flex flex-col gap-2.5').children(
          h.div.class('flex flex-col gap-2 @xl:flex-row @xl:items-end').children(
            h.div.class('min-w-0 grow').children(
              field(h, {
                label: "Adjust today's workout",
                htmlFor: `today-baseline-adjust-${width}-${state}`,
                error: refused ? Data.PROPOSAL_COPY.refusedBody : undefined,
                children: input(h)
                  .attr('aria-invalid', refused ? 'true' : undefined)
                  .attr('type', 'text')
                  .attr('placeholder', 'My calf is sore, no jumping, or only dumbbells')
                  .value(inputValue)
                  .on('input', ({ value }) => Message.UpdatedDraft({ text: value })),
              }),
            ),
            button(h, {
              label: 'Apply adjustment',
              variant: 'secondary',
              disabled: inputValue.trim().length === 0,
              onPress: Message.Noop(),
            }),
          ),
          h.div.class('flex flex-wrap items-center gap-1.5').children(
            Helpers.QUICK_ADJUSTMENTS.map((preset) =>
              button(h, {
                label: preset.label,
                variant: 'outline',
                size: 'sm',
                onPress: Message.UpdatedDraft({ text: preset.prompt }),
              }).key(preset.label),
            ),
          ),
        ),
      ),
      h.div.class('flex min-w-0 flex-col gap-4 @4xl:col-span-5').children(
        groups.map((group) =>
          h.section
            .key(group.id)
            .class('flex flex-col gap-1')
            .children(
              h.div
                .class('flex items-center justify-between pt-1')
                .children(
                  Typography.small(h).children(group.label),
                  Typography.small(h, { className: 'tabular-nums' }).children(
                    `${group.steps.length} ${group.steps.length === 1 ? 'step' : 'steps'}`,
                  ),
                ),
              separator(h),
              h.div.attrs({ role: 'list', 'aria-label': group.label }).children(
                group.steps.map((item) =>
                  h.div
                    .key(item.id)
                    .attr('role', 'listitem')
                    .children(
                      Workspace.row(h, {
                        title: item.title,
                        icon: Dumbbell,
                        meta: h.span
                          .class('truncate tabular-nums')
                          .children(Data.formatStepBrief(item)),
                        updated:
                          item.pacing === 'self_paced'
                            ? 'Reps'
                            : `${Math.round(item.plannedSeconds)}s`,
                        onOpen: Message.Noop(),
                      }),
                    ),
                ),
              ),
            ),
        ),
      ),
    ),
  );
}

export const TodayBaselineFrame = Html.component({
  name: 'TodayBaselineFrame',
  props: Schema.Struct({
    width: Schema.Literals(['phone', 'desktop']),
    state: Schema.Literals(['default', 'empty', 'loading', 'error', 'refused', 'no-access']),
  }),
  model: Schema.Struct({
    previewIndex: Schema.Number,
    draft: Schema.String,
  }),
  message: Message,
}).make({
  init: ($) => ({
    previewIndex: 1,
    draft: $.props.state === 'refused' ? Data.PROPOSAL_COPY.refusedInput : '',
  }),
  update: {
    CycledPreview: ($, { delta }) => $.evolve({ previewIndex: $.model.previewIndex + delta }),
    UpdatedDraft: ($, { text }) => $.evolve({ draft: text }),
    Noop: ($) => $.model,
  },
  view: (h, model) =>
    Data.proposalFrame(h, {
      width: h.props.width,
      children: renderBaselineState(
        h,
        h.props.width,
        h.props.state,
        model.previewIndex,
        model.draft,
      ),
    }),
});
