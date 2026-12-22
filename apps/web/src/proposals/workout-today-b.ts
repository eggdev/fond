import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { separator } from '@repo/design-system/ui/web/separator';
import * as StatusIndicator from '@repo/design-system/ui/web/status-indicator';
import { toggleGroup } from '@repo/design-system/ui/web/toggle-group';
import * as Typography from '@repo/design-system/ui/web/typography';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Check, CircleAlert, HeartPulse, Pause, Play, SkipBack, SkipForward, Tv } from 'lucide';

import * as Data from '@/src/proposals/workout-today-data';

const Message = UiSchema.TaggedEnum({
  ToggledActive: { desktop: Schema.Boolean },
  ToggledSlowMo: {},
  Stepped: { delta: Schema.Number },
  ScrubbedStep: { index: Schema.Number },
  ToggledSwap: { id: Schema.String },
  Noop: {},
});

const REMOTE_SWAPS = [
  { id: 'calf', label: 'Swap calf' },
  { id: 'impact', label: 'No jump' },
  { id: 'short', label: '12m pass' },
] as const;

function parseStepIndex(raw: string | ReadonlyArray<string>, fallback: number): number {
  const text = (typeof raw === 'string' ? raw : (raw[0] ?? '')).trim();
  if (text.length === 0) {
    return fallback;
  }
  const parsed = Math.trunc(Number(text));
  return Number.isNaN(parsed) ? fallback : parsed;
}

function formatActiveSwaps(ids: ReadonlyArray<string>): string {
  return ids.map((id) => REMOTE_SWAPS.find((swap) => swap.id === id)?.label ?? id).join(' · ');
}

function renderChronoStepScrubber(
  h: Html.H<typeof Message.Type>,
  width: Data.ProposalWidth,
  state: Data.ProposalState,
  idx: number,
  steps: ReadonlyArray<(typeof Data.SAMPLE_STEPS)[number]>,
) {
  const total = steps.length;
  return toggleGroup(h, {
    key: `chrono-scrub-${width}-${state}-${total}`,
    type: 'single',
    value: String(idx),
    attrs: { 'aria-label': 'Jump to workout step' },
    onValueChange: (val) => Message.ScrubbedStep({ index: parseStepIndex(val, idx) }),
    view: (g) =>
      g
        .root({ className: `grid w-full ${total === 3 ? 'grid-cols-3' : 'grid-cols-5'} gap-1.5` })
        .children(
          steps.map((step, sIdx) =>
            g
              .item(String(sIdx), {
                label: `0${sIdx + 1} · ${step.title}`,
                className:
                  'min-h-control w-full justify-center font-mono text-caption tabular-nums',
              })
              .key(step.id)
              .children(`0${sIdx + 1}`),
          ),
        ),
  });
}

function renderChronoRoomStageDesktop(
  h: Html.H<typeof Message.Type>,
  state: Data.ProposalState,
  isDark: boolean,
  model: {
    readonly stepIndex: number;
    readonly playing: boolean;
    readonly stagePaused: boolean;
    readonly slowMo: boolean;
    readonly activeSwaps: ReadonlyArray<string>;
  },
  primaryControl: ReturnType<typeof button<typeof Message.Type>>,
) {
  const shortPass = model.activeSwaps.includes('short');
  const steps = shortPass ? Data.SAMPLE_STEPS.slice(0, 3) : Data.SAMPLE_STEPS;
  const total = steps.length;
  const idx = Math.max(0, Math.min(model.stepIndex, total - 1));
  const current = steps[idx] ?? steps[0];
  const next = steps[idx + 1] ?? null;
  const mins = shortPass
    ? Data.SAMPLE_WORKOUT.shortPassMinutes
    : Data.SAMPLE_WORKOUT.durationMinutes;
  const refused = state === 'refused';

  return h.div.class('grid grid-cols-12 items-stretch').children(
    h.div.class('relative col-span-8 flex flex-col border-r border-line').children(
      current !== undefined &&
        Data.artDirectedStageCanvas(h, {
          step: current,
          nextStep: next,
          variant: 'chrono',
          darkMode: isDark,
          heightClass: 'h-116',
          paused: model.stagePaused,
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
              'flex items-center gap-2 rounded-control border border-line bg-surface px-3 py-1.5 font-mono text-caption text-fg',
            )
            .children(
              StatusIndicator.statusIndicator(h, { status: 'online', pulse: true, size: 'sm' }),
              h.span.children('Remote linked · iPhone'),
            ),
          h.div
            .class(
              'flex items-center gap-2 rounded-control border border-line bg-surface px-3 py-1.5 font-mono text-caption text-accent-text tabular-nums',
            )
            .children(
              icon(h, { icon: HeartPulse, size: 14 }),
              h.span.children(`${Data.SAMPLE_WORKOUT.liveBpm} bpm · Zone 2 lock`),
            ),
        ),
      next !== null &&
        h.div
          .class(
            'flex items-center justify-between gap-3 border-t border-line bg-surface px-5 py-3',
          )
          .children(
            h.span
              .class('font-mono text-caption text-fg-muted tabular-nums')
              .children(`Rear ghost · Step 0${idx + 2}`),
            h.span.class('truncate text-label font-medium text-fg').children(next.title),
          ),
    ),
    h.div.class('col-span-4 flex flex-col justify-between gap-5 p-6').children(
      h.div.class('flex flex-col gap-4').children(
        h.div
          .class(
            'flex items-center justify-between font-mono text-caption text-fg-muted tabular-nums',
          )
          .children(h.span.children(`Step 0${idx + 1} / 0${total}`), h.span.children(`${mins}:00`)),
        refused &&
          WebAlert.alert(h, {
            variant: 'destructive',
            size: 'sm',
            icon: CircleAlert,
            title: Data.PROPOSAL_COPY.refusedTitle,
            description: Data.PROPOSAL_COPY.refusedStageBody,
          }),
        current !== undefined &&
          h.div
            .class('flex flex-col gap-1')
            .children(
              h.div
                .class('font-mono text-hero font-semibold tracking-display text-fg tabular-nums')
                .children(Data.formatHeroMetric(current)),
              h.div
                .class('font-mono text-caption text-accent-text tabular-nums')
                .children(Data.formatStepLoad(current)),
            ),
        Typography.h1(h).children(current ? current.title : Data.SAMPLE_WORKOUT.title),
        current !== undefined &&
          Typography.muted(h).children(current.cues[0] ?? current.audio.introCue),
        renderChronoStepScrubber(h, 'desktop', state, idx, steps),
        model.activeSwaps.length > 0 &&
          badge(h, {
            variant: 'secondary',
            label: `Adapted: ${formatActiveSwaps(model.activeSwaps)}`,
          }),
      ),
      h.div
        .class('flex flex-col gap-4')
        .children(
          h.div
            .class('flex flex-col gap-1.5 rounded-surface border border-line bg-surface p-3.5')
            .children(
              h.div
                .class(
                  'flex items-center justify-between font-mono text-caption text-fg-muted tabular-nums',
                )
                .children(
                  h.span.class('uppercase tracking-sidebar-label').children('Zone 2 corridor'),
                  h.span.children('134–148 bpm'),
                ),
              Data.renderHrZoneCorridorSvg(h),
            ),
          primaryControl,
        ),
    ),
  );
}

function renderChronoPhoneRemote(
  h: Html.H<typeof Message.Type>,
  state: Data.ProposalState,
  model: {
    readonly stepIndex: number;
    readonly playing: boolean;
    readonly stagePaused: boolean;
    readonly slowMo: boolean;
    readonly activeSwaps: ReadonlyArray<string>;
  },
  primaryControl: ReturnType<typeof button<typeof Message.Type>>,
) {
  const shortPass = model.activeSwaps.includes('short');
  const steps = shortPass ? Data.SAMPLE_STEPS.slice(0, 3) : Data.SAMPLE_STEPS;
  const total = steps.length;
  const idx = Math.max(0, Math.min(model.stepIndex, total - 1));
  const current = steps[idx] ?? steps[0];
  const next = steps[idx + 1] ?? null;
  const mins = shortPass
    ? Data.SAMPLE_WORKOUT.shortPassMinutes
    : Data.SAMPLE_WORKOUT.durationMinutes;
  const refused = state === 'refused';

  return h.div.class('flex flex-col gap-4 p-5').children(
    h.div
      .class(
        'flex items-center justify-between gap-2 rounded-control border border-line bg-surface px-3 py-2 font-mono text-caption tabular-nums',
      )
      .children(
        h.div
          .class('flex min-w-0 items-center gap-2 text-fg')
          .children(
            StatusIndicator.statusIndicator(h, { status: 'online', pulse: true, size: 'sm' }),
            icon(h, { icon: Tv, size: 14 }),
            h.span.class('truncate').children('iPad stage'),
          ),
        h.span
          .class('shrink-0 text-accent-text')
          .children(`${Data.SAMPLE_WORKOUT.liveBpm} bpm · Zone 2`),
      ),
    h.div.class('flex flex-col gap-3 rounded-surface border border-line bg-surface p-4').children(
      h.div
        .class(
          'flex items-center justify-between gap-2 font-mono text-caption text-fg-muted tabular-nums',
        )
        .children(
          h.span
            .class('truncate')
            .children(
              model.playing
                ? `Active · Step 0${idx + 1}/0${total}`
                : `${Data.SAMPLE_WORKOUT.title} · ${mins}m`,
            ),
          h.span.class('shrink-0').children(`0${idx + 1}/0${total}`),
        ),
      h.div
        .class('flex items-baseline justify-between gap-3')
        .children(
          h.span
            .class('font-mono text-hero font-semibold tracking-display text-fg tabular-nums')
            .children(current ? Data.formatHeroMetric(current) : `${mins}:00`),
          h.span
            .class('font-mono text-caption text-accent-text tabular-nums')
            .children(current ? Data.formatStepLoad(current) : 'Bodyweight'),
        ),
      Typography.h1(h).children(current ? current.title : Data.SAMPLE_WORKOUT.title),
      model.activeSwaps.length > 0 &&
        badge(h, {
          variant: 'secondary',
          label: `Adapted: ${formatActiveSwaps(model.activeSwaps)}`,
        }),
      Data.renderHrZoneCorridorSvg(h),
      Typography.muted(h).children(next ? `Up next · ${next.title}` : 'Up next · Cool-down'),
    ),
    renderChronoStepScrubber(h, 'phone', state, idx, steps),
    h.div.class('flex items-center gap-2').children(
      button(h, {
        variant: 'secondary',
        size: 'icon',
        icon: SkipBack,
        accessibleName: 'Previous movement',
        disabled: idx === 0,
        onPress: Message.Stepped({ delta: -1 }),
      }),
      h.div.class('min-w-0 flex-1').children(primaryControl),
      button(h, {
        variant: 'secondary',
        size: 'icon',
        icon: SkipForward,
        accessibleName: 'Skip movement',
        disabled: idx >= total - 1,
        onPress: Message.Stepped({ delta: 1 }),
      }),
    ),
    separator(h),
    h.div.class('flex flex-col gap-2').children(
      h.div
        .attrs({ role: 'group', 'aria-label': 'Quick adaptations' })
        .class('grid grid-cols-3 gap-2')
        .children(
          REMOTE_SWAPS.map((swap) => {
            const active = model.activeSwaps.includes(swap.id);
            return h.div
              .key(`chrono-swap-${state}-${swap.id}`)
              .class(
                active
                  ? 'rounded-control border border-line-strong bg-selected'
                  : 'rounded-control border border-fg-muted',
              )
              .children(
                button(h, {
                  label: swap.label,
                  variant: 'ghost',
                  size: 'sm',
                  icon: active ? Check : undefined,
                  className: 'w-full tabular-nums',
                  onPress: Message.ToggledSwap({ id: swap.id }),
                }).attr('aria-pressed', active ? 'true' : 'false'),
              );
          }),
        ),
      refused &&
        WebAlert.alert(h, {
          variant: 'destructive',
          size: 'sm',
          icon: CircleAlert,
          title: Data.PROPOSAL_COPY.refusedTitle,
          description: Data.PROPOSAL_COPY.refusedRemoteBody,
        }),
    ),
  );
}

function resolveChronoPrimary(
  isDesktop: boolean,
  playing: boolean,
  stagePaused: boolean,
  isLastStep: boolean,
) {
  if (isDesktop) {
    if (!playing) {
      return { label: 'Start room stage', icon: Play };
    }
    return stagePaused
      ? { label: 'Resume room stage', icon: Play }
      : { label: 'Pause room stage', icon: Pause };
  }
  if (!playing) {
    return { label: 'Start on iPad stage', icon: Play };
  }
  return isLastStep
    ? { label: 'Finish session', icon: Check }
    : { label: 'Complete set · Next', icon: Check };
}

export const DirectionBFrame = Html.component({
  name: 'DirectionBFrame',
  props: Schema.Struct({
    width: Schema.Literals(['phone', 'desktop']),
    state: Schema.Literals(['default', 'empty', 'loading', 'error', 'refused', 'no-access']),
    scheme: Schema.Literals(['light', 'dark']),
  }),
  model: Schema.Struct({
    stepIndex: Schema.Number,
    playing: Schema.Boolean,
    stagePaused: Schema.Boolean,
    slowMo: Schema.Boolean,
    activeSwaps: Schema.Array(Schema.String),
  }),
  message: Message,
}).make({
  init: () => ({
    stepIndex: 1,
    playing: false,
    stagePaused: false,
    slowMo: false,
    activeSwaps: [],
  }),
  update: {
    ToggledActive: ($, { desktop }) => {
      if (desktop) {
        if (!$.model.playing) {
          return $.evolve({ playing: true, stagePaused: false });
        }
        return $.evolve({ stagePaused: !$.model.stagePaused });
      }
      return $.evolve({ playing: !$.model.playing });
    },
    ToggledSlowMo: ($) => $.evolve({ slowMo: !$.model.slowMo }),
    Stepped: ($, { delta }) => {
      const maxIdx = $.model.activeSwaps.includes('short') ? 2 : Data.SAMPLE_STEPS.length - 1;
      const currentIdx = Math.min(maxIdx, Math.max(0, $.model.stepIndex));
      const clamped = Math.min(maxIdx, Math.max(0, currentIdx + delta));
      return $.evolve({ stepIndex: clamped });
    },
    ScrubbedStep: ($, { index }) => $.evolve({ stepIndex: index }),
    ToggledSwap: ($, { id }) => {
      const nextSwaps = $.model.activeSwaps.includes(id)
        ? $.model.activeSwaps.filter((entry) => entry !== id)
        : [...$.model.activeSwaps, id];
      const nextMax = nextSwaps.includes('short') ? 2 : Data.SAMPLE_STEPS.length - 1;
      return $.evolve({
        activeSwaps: nextSwaps,
        stepIndex: Math.min(nextMax, Math.max(0, $.model.stepIndex)),
      });
    },
    Noop: ($) => $.model,
  },
  view: (h, model) => {
    const isDark = h.props.scheme === 'dark';
    const studioTheme: Data.StudioThemeName = isDark ? 'chrono' : 'chrono-light';
    const fallback = Data.renderStudioStateFallback(
      h,
      h.props.width,
      h.props.state,
      Message.Noop(),
    );
    if (fallback !== null) {
      return Data.proposalFrame(h, {
        width: h.props.width,
        studioTheme,
        children: fallback,
      });
    }
    const isDesktop = h.props.width === 'desktop';
    const maxIdx = model.activeSwaps.includes('short') ? 2 : Data.SAMPLE_STEPS.length - 1;
    const isLastStep = Math.min(model.stepIndex, maxIdx) >= maxIdx;
    const primary = resolveChronoPrimary(isDesktop, model.playing, model.stagePaused, isLastStep);
    const primaryControl = button(h, {
      label: primary.label,
      variant: 'primary',
      icon: primary.icon,
      className: 'w-full',
      onPress:
        isDesktop || !model.playing || isLastStep
          ? Message.ToggledActive({ desktop: isDesktop })
          : Message.Stepped({ delta: 1 }),
    });
    return Data.proposalFrame(h, {
      width: h.props.width,
      studioTheme,
      children: isDesktop
        ? renderChronoRoomStageDesktop(h, h.props.state, isDark, model, primaryControl)
        : renderChronoPhoneRemote(h, h.props.state, model, primaryControl),
    });
  },
});
