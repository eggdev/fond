import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { field } from '@repo/design-system/ui/web/field';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { separator } from '@repo/design-system/ui/web/separator';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as StatusIndicator from '@repo/design-system/ui/web/status-indicator';
import { toggleGroup } from '@repo/design-system/ui/web/toggle-group';
import * as Typography from '@repo/design-system/ui/web/typography';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Lock, Play, SlidersHorizontal, Sparkles, Tv, Zap } from 'lucide';

import * as Data from '@/src/proposals/workout-today-data';

const Message = UiSchema.TaggedEnum({
  ScrubbedStep: { index: Schema.Number },
  ToggledAdjust: {},
  ToggledShortPass: {},
  ToggledSlowMo: {},
  UpdatedNote: { text: Schema.String },
  Noop: {},
});

function parseStepIndex(raw: string | ReadonlyArray<string>, fallback: number): number {
  const text = (typeof raw === 'string' ? raw : (raw[0] ?? '')).trim();
  if (text.length === 0) {
    return fallback;
  }
  const parsed = Math.trunc(Number(text));
  return Number.isNaN(parsed) ? fallback : parsed;
}

function renderPhaseTimelineRibbon(
  h: Html.H<typeof Message.Type>,
  width: Data.ProposalWidth,
  state: Data.ProposalState,
  activeIdx: number,
  steps: ReadonlyArray<(typeof Data.SAMPLE_STEPS)[number]>,
) {
  const colsClass = steps.length === 3 ? 'grid-cols-3' : 'grid-cols-5';
  return h.div.class('flex flex-col gap-2').children(
    h.div
      .class('flex items-center justify-between gap-2')
      .children(
        Typography.small(h).children('Scrub session arc'),
        Typography.muted(h, { className: 'tabular-nums' }).children(
          `Move ${activeIdx + 1} of ${steps.length}`,
        ),
      ),
    toggleGroup(h, {
      key: `sunlit-ribbon-${width}-${state}-${steps.length}`,
      type: 'single',
      value: String(activeIdx),
      attrs: { 'aria-label': 'Scrub workout timeline' },
      onValueChange: (val) => Message.ScrubbedStep({ index: parseStepIndex(val, activeIdx) }),
      view: (g) =>
        g.root({ className: `grid w-full ${colsClass} gap-1.5` }).children(
          steps.map((step, idx) => {
            const barH = Data.STEP_INTENSITY_BARS[step.index] ?? 'h-4';
            const shortName = Data.STEP_SHORT_LABELS[step.index] ?? `0${idx + 1}`;
            return g
              .item(String(idx), {
                label: `${idx + 1}. ${step.title}`,
                className: 'min-h-control w-full justify-center px-1 py-2',
              })
              .key(step.id)
              .children(
                h.span
                  .class('flex flex-col items-center gap-1')
                  .children(
                    h.span
                      .attr('aria-hidden', 'true')
                      .class(`w-1.5 rounded-pill bg-current ${barH}`),
                    h.span.class('text-caption tabular-nums').children(shortName),
                  ),
              );
          }),
        ),
    }),
  );
}

function renderShortPassTokenBar(h: Html.H<typeof Message.Type>, usingShortPass: boolean) {
  const remaining = usingShortPass
    ? Data.SAMPLE_WORKOUT.tokensBanked - 1
    : Data.SAMPLE_WORKOUT.tokensBanked;
  return h.div
    .class(
      'flex items-center justify-between gap-3 rounded-surface border border-line bg-surface px-3.5 py-2.5',
    )
    .children(
      h.div.class('flex min-w-0 flex-col gap-0.5').children(
        h.div.class('flex items-center gap-2').children(
          Typography.small(h, { className: 'tabular-nums' }).children(
            usingShortPass ? '12m pass active' : 'Short passes',
          ),
          h.div
            .attr('aria-hidden', 'true')
            .class('flex items-center gap-1')
            .children(
              [0, 1, 2].map((slot) =>
                h.span
                  .key(`sunlit-dot-${slot}`)
                  .class(
                    slot < remaining
                      ? 'h-2 w-2 rounded-pill bg-success-fill'
                      : 'h-2 w-2 rounded-pill border border-fg-muted',
                  ),
              ),
            ),
        ),
        Typography.muted(h, { className: 'tabular-nums' }).children(
          usingShortPass
            ? `Folded 5 blocks to 3 · ${remaining} left`
            : `${remaining} of ${Data.SAMPLE_WORKOUT.maxTokens} banked · 11d streak`,
        ),
      ),
      button(h, {
        label: usingShortPass ? 'Restore 28m' : 'Fold to 12m',
        variant: 'secondary',
        size: 'sm',
        icon: Zap,
        className: 'tabular-nums',
        onPress: Message.ToggledShortPass(),
      }),
    );
}

function renderSunlitAdjustCard(
  h: Html.H<typeof Message.Type>,
  width: Data.ProposalWidth,
  state: Data.ProposalState,
  note: string,
) {
  const refused = state === 'refused';
  const noteValue = note;
  return WebCard.card(h, { flat: true, size: 'sm', className: 'w-full' }).children(
    WebCard.cardContent(h, { size: 'sm' }).children(
      h.form
        .class('flex flex-col gap-3')
        .on('submit', Message.Noop(), { preventDefault: true })
        .children(
          field(h, {
            label: 'Adapt around soreness or gear',
            htmlFor: `sunlit-adjust-${width}-${state}`,
            error: refused ? Data.PROPOSAL_COPY.refusedBody : undefined,
            children: input(h)
              .attr('aria-invalid', refused ? 'true' : undefined)
              .attr('type', 'text')
              .attr('placeholder', 'Sore calf, no jumping, or dumbbells only')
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
  );
}

function renderSunlitStateFallback(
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
          h.div.class('col-span-8').children(skeleton(h, { height: 132 })),
          h.div
            .class('col-span-4 flex flex-col justify-between gap-4')
            .children(
              skeleton(h, { height: 24 }),
              skeleton(h, { height: 28 }),
              skeleton(h, { height: 16 }),
              skeleton(h, { height: 12 }),
            ),
        );
    }
    return h.div
      .attrs({ role: 'status', 'aria-label': 'Loading today’s workout' })
      .class('flex flex-col gap-4 p-5')
      .children(
        skeleton(h, { height: 12 }),
        skeleton(h, { height: 76 }),
        skeleton(h, { height: 20 }),
        skeleton(h, { height: 12 }),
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
  return null;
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
    usingShortPass: Schema.Boolean,
    slowMo: Schema.Boolean,
    note: Schema.String,
  }),
  message: Message,
}).make({
  init: ($) => ({
    stepIndex: 1,
    adjustOpen: false,
    usingShortPass: false,
    slowMo: false,
    note: $.props.state === 'refused' ? Data.PROPOSAL_COPY.refusedInput : '',
  }),
  update: {
    ScrubbedStep: ($, { index }) => $.evolve({ stepIndex: index }),
    ToggledAdjust: ($) => $.evolve({ adjustOpen: !$.model.adjustOpen }),
    ToggledShortPass: ($) => $.evolve({ usingShortPass: !$.model.usingShortPass }),
    ToggledSlowMo: ($) => $.evolve({ slowMo: !$.model.slowMo }),
    UpdatedNote: ($, { text }) => $.evolve({ note: text }),
    Noop: ($) => $.model,
  },
  view: (h, model) => {
    const fallback = renderSunlitStateFallback(h, h.props.width, h.props.state);
    if (fallback !== null) {
      return Data.proposalFrame(h, {
        width: h.props.width,
        studioTheme: 'sunlit',
        children: fallback,
      });
    }

    const steps = model.usingShortPass ? Data.SAMPLE_STEPS.slice(0, 3) : Data.SAMPLE_STEPS;
    const idx = Math.max(0, Math.min(model.stepIndex, steps.length - 1));
    const current = steps[idx] ?? steps[0];
    const next = steps[idx + 1] ?? null;
    const mins = model.usingShortPass
      ? Data.SAMPLE_WORKOUT.shortPassMinutes
      : Data.SAMPLE_WORKOUT.durationMinutes;
    const showAdjust = model.adjustOpen || h.props.state === 'refused';
    const isDesktop = h.props.width === 'desktop';

    const primaryRow = h.div.class('flex items-center gap-2').children(
      h.div.class('min-w-0 flex-1').children(
        button(h, {
          label: model.usingShortPass ? 'Start 12m studio flow' : 'Start studio session',
          variant: 'primary',
          icon: Play,
          className: 'w-full tabular-nums',
          onPress: Message.Noop(),
        }),
      ),
      button(h, {
        variant: 'secondary',
        size: 'icon',
        icon: SlidersHorizontal,
        accessibleName: 'Adapt today’s workout',
        onPress: Message.ToggledAdjust(),
      }).attr('aria-expanded', showAdjust ? 'true' : 'false'),
    );

    if (isDesktop) {
      return Data.proposalFrame(h, {
        width: 'desktop',
        studioTheme: 'sunlit',
        children: h.div.class('grid grid-cols-12 items-stretch').children(
          h.div.class('relative col-span-8 flex flex-col border-r border-line').children(
            current !== undefined &&
              Data.artDirectedStageCanvas(h, {
                step: current,
                nextStep: next,
                variant: 'sunlit',
                heightClass: 'h-112',
                slowMo: model.slowMo,
                onToggleSlowMo: Message.ToggledSlowMo(),
                rounded: false,
              }),
            h.div
              .class(
                'pointer-events-none absolute top-5 right-5 left-5 flex items-center justify-between gap-3',
              )
              .children(
                h.div
                  .class(
                    'flex items-center gap-2 rounded-pill border border-line bg-surface-raised px-3 py-1.5 text-caption text-fg shadow-card',
                  )
                  .children(
                    StatusIndicator.statusIndicator(h, {
                      status: 'online',
                      pulse: true,
                      size: 'sm',
                    }),
                    icon(h, { icon: Tv, size: 14 }),
                    h.span.children(`${Data.SAMPLE_WORKOUT.roomDeviceName} · Room stage`),
                  ),
                badge(h, {
                  variant: 'info',
                  label: Data.SAMPLE_HR.zoneLabel,
                  className: 'tabular-nums',
                }),
              ),
            current !== undefined &&
              h.div
                .class(
                  'flex items-center justify-between gap-4 border-t border-line bg-surface px-6 py-3.5',
                )
                .children(
                  h.div
                    .class('min-w-0 flex-1')
                    .children(
                      h.div
                        .class('text-caption font-medium text-accent-text tabular-nums')
                        .children(`0${idx + 1} / 0${steps.length} · ${current.title}`),
                      Typography.muted(h).children(current.cues[0] ?? current.audio.introCue),
                    ),
                  next !== null &&
                    h.div
                      .class('shrink-0 text-right')
                      .children(
                        h.div.class('text-caption text-fg-muted').children('Rear stage · Up next'),
                        h.div.class('text-label font-medium text-fg').children(next.title),
                      ),
                ),
          ),
          h.div.class('col-span-4 flex flex-col justify-between gap-5 p-6').children(
            h.div.class('flex flex-col gap-4').children(
              h.div.class('flex items-center justify-between gap-2').children(
                badge(h, {
                  variant: 'success-light',
                  label: Data.SAMPLE_HR.readinessLabel,
                }),
                Typography.muted(h, { className: 'tabular-nums' }).children(
                  `${mins} min · ${Data.SAMPLE_WORKOUT.streakConsecutive}d streak`,
                ),
              ),
              Typography.h1(h).children(Data.SAMPLE_WORKOUT.title),
              current !== undefined &&
                h.div
                  .class('flex items-baseline justify-between gap-3 pt-1')
                  .children(
                    h.span
                      .class('text-hero font-semibold tracking-display text-fg tabular-nums')
                      .children(Data.formatHeroMetric(current)),
                    h.span
                      .class('text-label text-fg-muted tabular-nums')
                      .children(Data.formatStepLoad(current)),
                  ),
              separator(h),
              renderPhaseTimelineRibbon(h, 'desktop', h.props.state, idx, steps),
            ),
            h.div
              .class('flex flex-col gap-3.5')
              .children(
                renderShortPassTokenBar(h, model.usingShortPass),
                showAdjust && renderSunlitAdjustCard(h, 'desktop', h.props.state, model.note),
                primaryRow,
              ),
          ),
        ),
      });
    }

    return Data.proposalFrame(h, {
      width: 'phone',
      studioTheme: 'sunlit',
      children: h.div.class('flex flex-col').children(
        h.div.class('relative').children(
          current !== undefined &&
            Data.artDirectedStageCanvas(h, {
              step: current,
              variant: 'sunlit',
              heightClass: 'h-68',
              slowMo: model.slowMo,
              onToggleSlowMo: Message.ToggledSlowMo(),
              rounded: false,
            }),
          h.div
            .class(
              'pointer-events-none absolute top-3.5 right-3.5 left-3.5 flex items-center justify-between gap-2',
            )
            .children(
              badge(h, { variant: 'success-light', label: Data.SAMPLE_HR.readinessLabel }),
              h.div
                .class(
                  'flex items-center gap-1.5 rounded-pill border border-line bg-surface-raised px-2.5 py-1 text-caption text-fg shadow-card tabular-nums',
                )
                .children(
                  icon(h, { icon: Tv, size: 13 }),
                  h.span.children(`${mins}m · Stage ready`),
                ),
            ),
        ),
        h.div
          .class('flex flex-col gap-4 border-t border-line p-5')
          .children(
            h.div
              .class('flex items-end justify-between gap-3')
              .children(
                h.div
                  .class('min-w-0 flex-1')
                  .children(
                    Typography.h1(h).children(Data.SAMPLE_WORKOUT.title),
                    current !== undefined &&
                      Typography.muted(h, { className: 'tabular-nums' }).children(
                        `${current.title} · ${Data.formatStepLoad(current, true)}`,
                      ),
                  ),
                current !== undefined &&
                  h.span
                    .class(
                      'shrink-0 text-display font-semibold tracking-display text-fg tabular-nums',
                    )
                    .children(Data.formatHeroMetric(current)),
              ),
            renderPhaseTimelineRibbon(h, 'phone', h.props.state, idx, steps),
            primaryRow,
            showAdjust && renderSunlitAdjustCard(h, 'phone', h.props.state, model.note),
            renderShortPassTokenBar(h, model.usingShortPass),
          ),
      ),
    });
  },
});
