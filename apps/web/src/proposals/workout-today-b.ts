import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { icon } from '@repo/design-system/ui/web/icon';
import { progress } from '@repo/design-system/ui/web/progress';
import { separator } from '@repo/design-system/ui/web/separator';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as StatusIndicator from '@repo/design-system/ui/web/status-indicator';
import { toggle } from '@repo/design-system/ui/web/toggle';
import * as Typography from '@repo/design-system/ui/web/typography';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Check, CircleAlert, Lock, Pause, Play, SkipBack, SkipForward, Sparkles, Tv } from 'lucide';

import * as Data from '@/src/proposals/workout-today-data';

const Message = UiSchema.TaggedEnum({
  ToggledActive: {},
  Stepped: { delta: Schema.Number },
  ToggledSwap: { id: Schema.String },
  Noop: {},
});

const REMOTE_SWAPS = [
  { id: 'calf', label: 'Swap calf moves' },
  { id: 'impact', label: 'Remove jumping' },
  { id: 'short', label: 'Shorten to 12m' },
] as const;

function formatActiveSwaps(ids: ReadonlyArray<string>): string {
  return ids.map((id) => REMOTE_SWAPS.find((swap) => swap.id === id)?.label ?? id).join(', ');
}

function renderRoomStateFallback(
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
          h.div
            .class('col-span-7 flex flex-col gap-3')
            .children(skeleton(h, { height: 128 }), skeleton(h, { height: 3 })),
          h.div
            .class('col-span-5 flex flex-col justify-between gap-4')
            .children(
              h.div
                .class('flex flex-col gap-3')
                .children(
                  skeleton(h, { height: 6, width: 40 }),
                  skeleton(h, { height: 12 }),
                  skeleton(h, { height: 8, width: 32 }),
                ),
              h.div
                .class('flex flex-col gap-3')
                .children(skeleton(h, { height: 24 }), skeleton(h, { height: 12 })),
            ),
        );
    }
    return h.div
      .attrs({ role: 'status', 'aria-label': 'Loading today’s workout' })
      .class('flex flex-col gap-4 p-5')
      .children(
        skeleton(h, { height: 10 }),
        skeleton(h, { height: 40 }),
        skeleton(h, { height: 10 }),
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

function renderRoomStageDesktop(
  h: Html.H<typeof Message.Type>,
  state: Data.ProposalState,
  model: {
    readonly stepIndex: number;
    readonly playing: boolean;
    readonly activeSwaps: ReadonlyArray<string>;
  },
  primaryControl: ReturnType<typeof button<typeof Message.Type>>,
) {
  const total = Data.SAMPLE_STEPS.length;
  const idx = ((model.stepIndex % total) + total) % total;
  const current = Data.SAMPLE_STEPS[idx] ?? Data.SAMPLE_STEPS[0];
  const next = Data.SAMPLE_STEPS[idx + 1] ?? null;
  const refused = state === 'refused';

  return h.div.class('grid grid-cols-12 items-stretch gap-6 p-6').children(
    h.div.class('col-span-7 flex flex-col gap-3').children(
      current !== undefined && Data.cleanMannequinCanvas(h, current, 'h-128', !model.playing),
      progress(h, {
        value: idx + 1,
        max: total,
        size: 'sm',
        label: `Room stage progress: step ${idx + 1} of ${total}`,
      }),
    ),
    h.div.class('col-span-5 flex flex-col justify-between gap-5').children(
      h.div.class('flex flex-col gap-4').children(
        h.div.class('flex items-center justify-between gap-2').children(
          h.div
            .class('flex items-center gap-2 text-label text-fg-muted')
            .children(
              StatusIndicator.statusIndicator(h, { status: 'online', pulse: true, size: 'sm' }),
              h.span.children('Phone remote paired'),
            ),
          badge(h, {
            variant: 'info',
            size: 'lg',
            label: Data.SAMPLE_HR.zoneLabel,
            className: 'tabular-nums',
          }),
        ),
        refused &&
          WebAlert.alert(h, {
            variant: 'destructive',
            size: 'sm',
            icon: CircleAlert,
            title: Data.PROPOSAL_COPY.refusedTitle,
            description: Data.PROPOSAL_COPY.refusedStageBody,
          }),
        h.div
          .class('flex flex-col gap-2 pt-2')
          .children(
            Typography.muted(h, { className: 'tabular-nums' }).children(
              `Step ${idx + 1} of ${total} · ${Data.SAMPLE_WORKOUT.title}`,
            ),
            Typography.h1(h).children(current ? current.title : Data.SAMPLE_WORKOUT.title),
            h.div
              .class('text-heading font-semibold text-fg tabular-nums')
              .children(
                current
                  ? Data.formatStepBrief(current)
                  : `${Data.SAMPLE_WORKOUT.durationMinutes} min`,
              ),
            current !== undefined &&
              Typography.muted(h).children(current.cues[0] ?? current.audio.introCue),
          ),
        model.activeSwaps.length > 0 &&
          badge(h, {
            variant: 'secondary',
            label: `Adapted: ${formatActiveSwaps(model.activeSwaps)}`,
          }),
      ),
      h.div.class('flex flex-col gap-4').children(
        WebCard.card(h, { flat: true, size: 'sm', className: 'w-full' }).children(
          WebCard.cardContent(h, { size: 'sm' }).children(
            h.div
              .class('flex flex-col gap-1')
              .children(
                Typography.muted(h).children('Up next'),
                Typography.large(h).children(next ? next.title : 'Cool-down & log session'),
                next !== null &&
                  Typography.muted(h, { className: 'tabular-nums' }).children(
                    Data.formatStepBrief(next),
                  ),
              ),
          ),
        ),
        h.div.class('flex items-center gap-2').children(
          h.div.class('min-w-0 flex-1').children(primaryControl),
          button(h, {
            label: 'Switch to solo view',
            variant: 'ghost',
            size: 'sm',
            onPress: Message.Noop(),
          }),
        ),
      ),
    ),
  );
}

function renderPhoneRemote(
  h: Html.H<typeof Message.Type>,
  state: Data.ProposalState,
  model: {
    readonly stepIndex: number;
    readonly playing: boolean;
    readonly activeSwaps: ReadonlyArray<string>;
  },
  primaryControl: ReturnType<typeof button<typeof Message.Type>>,
) {
  const total = Data.SAMPLE_STEPS.length;
  const idx = ((model.stepIndex % total) + total) % total;
  const current = Data.SAMPLE_STEPS[idx] ?? Data.SAMPLE_STEPS[0];
  const next = Data.SAMPLE_STEPS[idx + 1] ?? null;
  const refused = state === 'refused';

  return h.div.class('flex flex-col gap-4 p-5').children(
    h.div
      .class(
        'flex items-center justify-between gap-2 rounded-control border border-line bg-surface px-3 py-2.5',
      )
      .children(
        h.div
          .class('flex min-w-0 items-center gap-2')
          .children(
            StatusIndicator.statusIndicator(h, { status: 'online', pulse: true, size: 'sm' }),
            icon(h, { icon: Tv, size: 15 }),
            h.span
              .class('truncate text-label font-medium text-fg')
              .children(Data.SAMPLE_WORKOUT.roomDeviceName),
          ),
        badge(h, {
          variant: model.playing ? 'success-light' : 'outline',
          label: model.playing ? 'Live' : 'Stage ready',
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
    WebCard.card(h, { flat: true, size: 'sm', className: 'w-full' }).children(
      WebCard.cardContent(h, { size: 'sm' }).children(
        h.div.class('flex flex-col gap-2.5').children(
          h.div.class('flex flex-wrap items-center justify-between gap-2').children(
            Typography.muted(h, { className: 'tabular-nums' }).children(
              model.playing
                ? `Step ${idx + 1} of ${total}`
                : `${Data.SAMPLE_WORKOUT.title} · ${Data.SAMPLE_WORKOUT.durationMinutes} min`,
            ),
            badge(h, {
              variant: 'info',
              label: Data.SAMPLE_HR.zoneLabel,
              className: 'tabular-nums',
            }),
          ),
          Typography.h1(h).children(current ? current.title : Data.SAMPLE_WORKOUT.title),
          h.div
            .class('text-title font-semibold text-fg tabular-nums')
            .children(
              current
                ? Data.formatStepBrief(current)
                : `${Data.SAMPLE_WORKOUT.durationMinutes} min`,
            ),
          progress(h, {
            value: idx + 1,
            max: total,
            size: 'sm',
            label: `Remote progress: step ${idx + 1} of ${total}`,
          }),
          Typography.muted(h).children(next ? `Next: ${next.title}` : 'Next: Finish & log'),
        ),
      ),
    ),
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
    h.div.class('flex flex-col gap-2.5').children(
      Typography.small(h).children('One-thumb swaps'),
      h.div
        .attrs({ role: 'group', 'aria-label': 'One-thumb workout swaps' })
        .class('flex flex-col gap-2')
        .children(
          REMOTE_SWAPS.map((swap) =>
            toggle(h, {
              key: `remote-swap-${state}-${swap.id}`,
              variant: 'outline',
              size: 'lg',
              pressed: model.activeSwaps.includes(swap.id),
              className: 'w-full',
              onPressedChange: () => Message.ToggledSwap({ id: swap.id }),
              children: swap.label,
            }),
          ),
        ),
    ),
  );
}

function resolveRoomPrimary(isDesktop: boolean, playing: boolean) {
  if (isDesktop) {
    return playing
      ? { label: 'Pause room stage', icon: Pause }
      : { label: 'Start on room stage', icon: Play };
  }
  return playing ? { label: 'Complete step', icon: Check } : { label: 'Start on iPad', icon: Play };
}

export const DirectionBFrame = Html.component({
  name: 'DirectionBFrame',
  props: Schema.Struct({
    width: Schema.Literals(['phone', 'desktop']),
    state: Schema.Literals(['default', 'empty', 'loading', 'error', 'refused', 'no-access']),
  }),
  model: Schema.Struct({
    stepIndex: Schema.Number,
    playing: Schema.Boolean,
    activeSwaps: Schema.Array(Schema.String),
  }),
  message: Message,
}).make({
  init: () => ({ stepIndex: 1, playing: false, activeSwaps: [] }),
  update: {
    ToggledActive: ($) => $.evolve({ playing: !$.model.playing }),
    Stepped: ($, { delta }) => $.evolve({ stepIndex: Math.max(0, $.model.stepIndex + delta) }),
    ToggledSwap: ($, { id }) =>
      $.evolve({
        activeSwaps: $.model.activeSwaps.includes(id)
          ? $.model.activeSwaps.filter((entry) => entry !== id)
          : [...$.model.activeSwaps, id],
      }),
    Noop: ($) => $.model,
  },
  view: (h, model) => {
    const fallback = renderRoomStateFallback(h, h.props.width, h.props.state);
    if (fallback !== null) {
      return Data.proposalFrame(h, { width: h.props.width, children: fallback });
    }
    const isDesktop = h.props.width === 'desktop';
    const primary = resolveRoomPrimary(isDesktop, model.playing);
    const primaryControl = button(h, {
      label: primary.label,
      variant: 'primary',
      size: 'default',
      icon: primary.icon,
      className: 'w-full',
      onPress:
        isDesktop || !model.playing ? Message.ToggledActive() : Message.Stepped({ delta: 1 }),
    });
    return Data.proposalFrame(h, {
      width: h.props.width,
      children: isDesktop
        ? renderRoomStageDesktop(h, h.props.state, model, primaryControl)
        : renderPhoneRemote(h, h.props.state, model, primaryControl),
    });
  },
});
