import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { collapsible } from '@repo/design-system/ui/web/collapsible';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { field } from '@repo/design-system/ui/web/field';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import * as Item from '@repo/design-system/ui/web/item';
import { separator } from '@repo/design-system/ui/web/separator';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as Typography from '@repo/design-system/ui/web/typography';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Lock,
  Play,
  SlidersHorizontal,
  Sparkles,
  Zap,
} from 'lucide';

import * as Data from '@/src/proposals/workout-today-data';

const Message = UiSchema.TaggedEnum({
  SelectedStep: { index: Schema.Number },
  SteppedPreview: { delta: Schema.Number },
  ToggledAdjust: {},
  ToggledOutline: { open: Schema.Boolean },
  ToggledShortPass: {},
  UpdatedNote: { text: Schema.String },
  Noop: {},
});

function renderStudioPasses(h: Html.H<typeof Message.Type>, usingShortPass: boolean) {
  const slots = [0, 1, 2];
  const remaining = usingShortPass
    ? Data.SAMPLE_WORKOUT.tokensBanked - 1
    : Data.SAMPLE_WORKOUT.tokensBanked;
  return h.div.class('flex flex-col gap-2.5').children(
    h.div.class('flex items-center justify-between gap-2').children(
      h.div.class('flex items-center gap-2').children(
        Typography.small(h).children('Short-session passes'),
        h.div
          .attr('aria-hidden', 'true')
          .class('flex items-center gap-1')
          .children(
            slots.map((slot) =>
              h.span
                .key(`studio-dot-${slot}`)
                .class(
                  slot < remaining
                    ? 'h-2 w-2 rounded-pill bg-success-fill'
                    : 'h-2 w-2 rounded-pill border border-line',
                ),
            ),
          ),
      ),
      Typography.muted(h, { className: 'tabular-nums' }).children(
        `${remaining}/${Data.SAMPLE_WORKOUT.maxTokens} banked`,
      ),
    ),
    h.div.class('flex items-center justify-between gap-2').children(
      Typography.muted(h).children(
        usingShortPass
          ? 'Short pass active: 12 min express flow'
          : 'Compress today to 12 min without breaking streak',
      ),
      button(h, {
        label: usingShortPass ? 'Restore full' : 'Use 12m pass',
        variant: 'secondary',
        size: 'sm',
        icon: Zap,
        onPress: Message.ToggledShortPass(),
      }),
    ),
  );
}

function renderStudioHeader(h: Html.H<typeof Message.Type>, usingShortPass: boolean) {
  const mins = usingShortPass
    ? Data.SAMPLE_WORKOUT.shortPassMinutes
    : Data.SAMPLE_WORKOUT.durationMinutes;
  return h.div.class('flex flex-col gap-2').children(
    h.div.class('flex items-center justify-between gap-2').children(
      badge(h, {
        variant: usingShortPass ? 'info' : 'success-light',
        label: usingShortPass ? 'Short pass · 12m' : Data.SAMPLE_HR.readinessLabel,
      }),
      Typography.muted(h, { className: 'tabular-nums' }).children(
        `${mins} min · ${Data.SAMPLE_WORKOUT.streakConsecutive}d streak`,
      ),
    ),
    Typography.h1(h).children(Data.SAMPLE_WORKOUT.title),
    Typography.muted(h).children(Data.SAMPLE_WORKOUT.gearSummary),
  );
}

function renderStudioStage(
  h: Html.H<typeof Message.Type>,
  width: Data.ProposalWidth,
  idx: number,
  steps: ReadonlyArray<(typeof Data.SAMPLE_STEPS)[number]>,
) {
  const total = steps.length;
  const current = steps[idx] ?? steps[0];
  const stageHeight = width === 'desktop' ? 'h-112' : 'h-64';

  return h.div.class('flex min-w-0 flex-col gap-3').children(
    current !== undefined && Data.cleanMannequinCanvas(h, current, stageHeight),
    current !== undefined &&
      h.div.class('flex items-center justify-between gap-3 px-1').children(
        h.div
          .class('min-w-0 flex-1')
          .children(
            Typography.large(h).children(current.title),
            h.div
              .class('flex flex-wrap items-center gap-x-1.5 text-label text-fg-muted tabular-nums')
              .children(
                h.span.class('whitespace-nowrap').children(`${idx + 1} of ${total}`),
                h.span.attr('aria-hidden', 'true').children('·'),
                h.span.class('whitespace-nowrap').children(Data.formatStepBrief(current)),
                h.span.attr('aria-hidden', 'true').children('·'),
                h.span.class('whitespace-nowrap').children(Data.SAMPLE_HR.zoneLabel),
              ),
          ),
        h.div.class('flex shrink-0 items-center gap-2').children(
          button(h, {
            variant: 'secondary',
            size: 'icon',
            icon: ChevronLeft,
            accessibleName: 'Previous movement',
            onPress: Message.SteppedPreview({ delta: -1 }),
          }),
          button(h, {
            variant: 'secondary',
            size: 'icon',
            icon: ChevronRight,
            accessibleName: 'Next movement',
            onPress: Message.SteppedPreview({ delta: 1 }),
          }),
        ),
      ),
  );
}

function renderStudioControls(
  h: Html.H<typeof Message.Type>,
  width: Data.ProposalWidth,
  state: Data.ProposalState,
  idx: number,
  steps: ReadonlyArray<(typeof Data.SAMPLE_STEPS)[number]>,
  model: {
    readonly adjustOpen: boolean;
    readonly outlineOpen: boolean;
    readonly usingShortPass: boolean;
    readonly note: string;
  },
) {
  const total = steps.length;
  const refused = state === 'refused';
  const showAdjust = model.adjustOpen || refused;
  const noteValue = refused ? Data.PROPOSAL_COPY.refusedInput : model.note;

  return h.div.class('flex min-w-0 flex-col gap-5').children(
    h.div.class('flex items-center gap-2').children(
      h.div.class('min-w-0 flex-1').children(
        button(h, {
          label: model.usingShortPass ? 'Start 12m session' : 'Start workout',
          variant: 'primary',
          icon: Play,
          className: 'w-full',
          onPress: Message.Noop(),
        }),
      ),
      button(h, {
        variant: 'secondary',
        size: 'icon',
        icon: SlidersHorizontal,
        accessibleName: 'Adjust today’s workout',
        onPress: Message.ToggledAdjust(),
      }).attr('aria-expanded', showAdjust ? 'true' : 'false'),
    ),
    showAdjust &&
      WebCard.card(h, { flat: true, size: 'sm', className: 'w-full' }).children(
        WebCard.cardContent(h, { size: 'sm' }).children(
          h.div.class('flex flex-col gap-3').children(
            field(h, {
              label: 'What changed today?',
              htmlFor: `studio-adjust-${width}-${state}`,
              error: refused ? Data.PROPOSAL_COPY.refusedBody : undefined,
              children: input(h)
                .attr('aria-invalid', refused ? 'true' : undefined)
                .attr('type', 'text')
                .attr('placeholder', 'Sore calf, no jumping, or 15 min')
                .value(noteValue)
                .on('input', ({ value }) => Message.UpdatedNote({ text: value })),
            }),
            button(h, {
              label: 'Apply swap',
              variant: 'secondary',
              size: 'sm',
              disabled: noteValue.trim().length === 0,
              onPress: Message.Noop(),
            }),
          ),
        ),
      ),
    separator(h),
    renderStudioPasses(h, model.usingShortPass),
    separator(h),
    collapsible(h, {
      key: `studio-outline-${width}-${state}`,
      open: model.outlineOpen,
      onOpenChange: (open) => Message.ToggledOutline({ open }),
      view: (c) =>
        c.root().children(
          c
            .trigger()
            .class(
              'flex min-h-control w-full items-center justify-between gap-2 rounded-control px-0 text-left text-label font-medium text-fg transition-control duration-(--speed-quick) hover:bg-hover active:bg-press focus-visible:outline-none focus-visible:shadow-ring-offset',
            )
            .children(
              h.span.class('tabular-nums').children(`Workout outline (${total} moves)`),
              h.span
                .class(
                  model.outlineOpen
                    ? 'inline-flex rotate-180 transition-transform duration-(--speed-quick) ease-(--ease-out)'
                    : 'inline-flex transition-transform duration-(--speed-quick) ease-(--ease-out)',
                )
                .children(icon(h, { icon: ChevronDown, size: 16 })),
            ),
          c.content().children(
            h.div.class('pt-1').children(
              Item.itemList(h, { divided: true }).children(
                steps.map((item, stepIdx) => {
                  const isActive = stepIdx === idx;
                  return h.div
                    .key(item.id)
                    .class(isActive ? 'rounded-control bg-selected' : undefined)
                    .children(
                      Item.item(h, {
                        title: item.title,
                        wrap: true,
                        subtitle: isActive ? 'On stage' : undefined,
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
        ),
    }),
  );
}

function renderStudioBody(
  h: Html.H<typeof Message.Type>,
  width: Data.ProposalWidth,
  state: Data.ProposalState,
  model: {
    readonly stepIndex: number;
    readonly adjustOpen: boolean;
    readonly outlineOpen: boolean;
    readonly usingShortPass: boolean;
    readonly note: string;
  },
) {
  if (state === 'loading') {
    if (width === 'desktop') {
      return h.div
        .attrs({ role: 'status', 'aria-label': 'Loading today’s workout' })
        .class('grid grid-cols-12 items-start gap-6 p-6')
        .children(
          h.div
            .class('col-span-8 flex flex-col gap-3')
            .children(skeleton(h, { height: 112 }), skeleton(h, { height: 10 })),
          h.div
            .class('col-span-4 flex flex-col gap-4')
            .children(
              skeleton(h, { height: 8, width: 32 }),
              skeleton(h, { height: 12 }),
              skeleton(h, { height: 10 }),
              skeleton(h, { height: 16 }),
              skeleton(h, { height: 40 }),
            ),
        );
    }
    return h.div
      .attrs({ role: 'status', 'aria-label': 'Loading today’s workout' })
      .class('flex flex-col gap-5 p-5')
      .children(
        skeleton(h, { height: 16 }),
        skeleton(h, { height: 64 }),
        skeleton(h, { height: 10 }),
        skeleton(h, { height: 16 }),
      );
  }
  if (state === 'empty') {
    return h.div.class('p-6').children(
      emptyState(h, {
        title: Data.PROPOSAL_COPY.emptyTitle,
        description: Data.PROPOSAL_COPY.emptyBody,
        action: button(h, {
          label: 'Build session',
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

  const steps = model.usingShortPass ? Data.SAMPLE_STEPS.slice(0, 3) : Data.SAMPLE_STEPS;
  const total = steps.length;
  const idx = ((model.stepIndex % total) + total) % total;

  if (width === 'desktop') {
    return h.div
      .class('grid grid-cols-12 items-start gap-6 p-6')
      .children(
        h.div
          .class('col-span-8 flex min-w-0 flex-col')
          .children(renderStudioStage(h, width, idx, steps)),
        h.div
          .class('col-span-4 flex min-w-0 flex-col gap-5')
          .children(
            renderStudioHeader(h, model.usingShortPass),
            renderStudioControls(h, width, state, idx, steps, model),
          ),
      );
  }

  return h.div
    .class('flex flex-col gap-5 p-5')
    .children(
      renderStudioHeader(h, model.usingShortPass),
      renderStudioStage(h, width, idx, steps),
      renderStudioControls(h, width, state, idx, steps, model),
    );
}

export const DirectionAFrame = Html.component({
  name: 'DirectionAFrame',
  props: Schema.Struct({
    width: Schema.Literals(['phone', 'desktop']),
    state: Schema.Literals(['default', 'empty', 'loading', 'error', 'refused', 'no-access']),
  }),
  model: Schema.Struct({
    stepIndex: Schema.Number,
    adjustOpen: Schema.Boolean,
    outlineOpen: Schema.Boolean,
    usingShortPass: Schema.Boolean,
    note: Schema.String,
  }),
  message: Message,
}).make({
  init: ($) => ({
    stepIndex: 1,
    adjustOpen: false,
    outlineOpen: $.props.width === 'desktop',
    usingShortPass: false,
    note: '',
  }),
  update: {
    SelectedStep: ($, { index }) => $.evolve({ stepIndex: index }),
    SteppedPreview: ($, { delta }) => $.evolve({ stepIndex: $.model.stepIndex + delta }),
    ToggledAdjust: ($) => $.evolve({ adjustOpen: !$.model.adjustOpen }),
    ToggledOutline: ($, { open }) => $.evolve({ outlineOpen: open }),
    ToggledShortPass: ($) => $.evolve({ usingShortPass: !$.model.usingShortPass }),
    UpdatedNote: ($, { text }) => $.evolve({ note: text }),
    Noop: ($) => $.model,
  },
  view: (h, model) =>
    Data.proposalFrame(h, {
      width: h.props.width,
      children: renderStudioBody(h, h.props.width, h.props.state, model),
    }),
});
