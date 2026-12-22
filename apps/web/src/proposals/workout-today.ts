import { badge } from '@repo/design-system/ui/web/badge';
import { separator } from '@repo/design-system/ui/web/separator';
import * as Typography from '@repo/design-system/ui/web/typography';
import { Schema } from 'effect';
import { Html } from 'effect/ui/html';

import { DirectionAFrame } from '@/src/proposals/workout-today-a';
import { DirectionBFrame } from '@/src/proposals/workout-today-b';
import { TodayBaselineFrame } from '@/src/proposals/workout-today-baseline';
import { DirectionCFrame } from '@/src/proposals/workout-today-c';
import type { ProposalState, ProposalWidth } from '@/src/proposals/workout-today-data';

type DirectionKey = 'today' | 'a' | 'b' | 'c';

type SectionSpec = {
  readonly key: DirectionKey;
  readonly heading: string;
  readonly thesis: string;
  readonly optimizes?: string;
  readonly givesUp?: string;
  readonly recommendedReason?: string;
};

const SECTIONS: ReadonlyArray<SectionSpec> = [
  {
    key: 'today',
    heading: 'Today',
    thesis:
      'Competes with itself: four stacked cards, four generator buttons, a debug-boxed 3D preview, and duplicate swap tools bury the decision to start.',
  },
  {
    key: 'a',
    heading: 'A: Kinetic Studio',
    thesis:
      'Let the living 3D figure own the viewport on a quiet studio stage, tucking outline and adjustments beside it so Start flows straight into the set.',
    optimizes: 'Immediate visual form comprehension and a calm, zero-clutter start.',
    givesUp: 'Upfront HRV telemetry and full outline visibility before expanding.',
    recommendedReason:
      'Recommended because Today’s job is starting the session with confidence, and A puts the living movement first while keeping passes and swaps one tap away.',
  },
  {
    key: 'b',
    heading: 'B: Spatial Room Stage',
    thesis:
      'Split by physical posture: desktop/iPad becomes a 6-foot-readable Room Stage, while phone becomes a one-thumb Tactile Remote paired to it.',
    optimizes: 'Living-room and Peloton training at distance with sweat-proof one-thumb control.',
    givesUp: 'Layout parity between devices and browsing the full outline on phone.',
  },
  {
    key: 'c',
    heading: 'C: Kind Companion',
    thesis:
      'Lead with a humane daily check-in and elevate the earned Short-Session Pass into the hero ritual before committing to the session.',
    optimizes: 'Sustainable daily habit on low-energy or sore days with shared household warmth.',
    givesUp: 'Immediate full-stage spectacle; the figure sits second to the check-in.',
  },
];

const STATE_FRAMES: ReadonlyArray<{ readonly state: ProposalState; readonly label: string }> = [
  { state: 'empty', label: 'Empty (rest day)' },
  { state: 'loading', label: 'Loading' },
  { state: 'error', label: 'Load error' },
  { state: 'refused', label: 'Refused swap' },
  { state: 'no-access', label: 'Access ended' },
];

function renderFrame(
  h: Html.H<never>,
  direction: DirectionKey,
  width: ProposalWidth,
  state: ProposalState,
) {
  const key = `${direction}-${width}-${state}`;
  if (direction === 'today') {
    return TodayBaselineFrame(h, { key, props: { width, state } });
  }
  if (direction === 'a') {
    return DirectionAFrame(h, { key, props: { width, state } });
  }
  if (direction === 'b') {
    return DirectionBFrame(h, { key, props: { width, state } });
  }
  return DirectionCFrame(h, { key, props: { width, state } });
}

function renderSection(h: Html.H<never>, spec: SectionSpec) {
  return h.section
    .key(spec.key)
    .class('flex flex-col gap-6')
    .children(
      h.header
        .class('flex max-w-xl flex-col gap-2')
        .children(
          h.div
            .class('flex flex-wrap items-center gap-2')
            .children(
              Typography.h2(h).children(spec.heading),
              spec.recommendedReason !== undefined &&
                badge(h, { variant: 'success-light', label: 'Recommended' }),
            ),
          Typography.p(h).children(spec.thesis),
          spec.optimizes !== undefined &&
            Typography.muted(h).children(`Optimizes: ${spec.optimizes}`),
          spec.givesUp !== undefined && Typography.muted(h).children(`Gives up: ${spec.givesUp}`),
          spec.recommendedReason !== undefined &&
            h.div.class('text-label font-medium text-accent-text').children(spec.recommendedReason),
        ),
      h.div.class('flex flex-wrap items-start gap-8').children(
        h.figure
          .attr('data-proposal-frame', `${spec.key}-phone`)
          .class('flex flex-col gap-2')
          .children(
            h.figcaption
              .class('text-caption text-fg-muted tabular-nums')
              .children(`${spec.heading} · Phone (390 px)`),
            renderFrame(h, spec.key, 'phone', 'default'),
          ),
        h.figure
          .attr('data-proposal-frame', `${spec.key}-desktop`)
          .class('flex flex-col gap-2')
          .children(
            h.figcaption
              .class('text-caption text-fg-muted tabular-nums')
              .children(`${spec.heading} · Desktop (1024 px)`),
            renderFrame(h, spec.key, 'desktop', 'default'),
          ),
      ),
      h.div.class('flex flex-col gap-3').children(
        Typography.muted(h).children(`${spec.heading} · States`),
        h.div.class('flex flex-wrap items-start gap-6').children(
          STATE_FRAMES.map((entry) =>
            h.figure
              .key(`${spec.key}-${entry.state}`)
              .attr('data-proposal-state', `${spec.key}-${entry.state}`)
              .class('flex flex-col gap-2')
              .children(
                h.figcaption.class('text-caption text-fg-muted').children(entry.label),
                renderFrame(h, spec.key, 'phone', entry.state),
              ),
          ),
        ),
      ),
      separator(h),
    );
}

export const WorkoutTodayProposal = Html.component({
  name: 'WorkoutTodayProposal',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.div
      .class('flex min-h-dvh flex-col gap-10 bg-bg px-6 py-8 text-fg')
      .children(
        h.header
          .class('flex max-w-xl flex-col gap-2')
          .children(
            Typography.h1(h).children('Workout Today · Design proposal'),
            Typography.muted(h).children(
              'Compare Today against three directions built on the shared design system and live 3D mannequin, at 390 px phone and 1024 px desktop widths.',
            ),
          ),
        ...SECTIONS.map((spec) => renderSection(h, spec)),
        h.footer
          .class('flex max-w-xl flex-col gap-2 pb-12')
          .children(
            Typography.h2(h).children('Which direction: A, B or C?'),
            Typography.muted(h).children(
              'Reply with one letter, or combine pieces such as “A, with B’s room stage handoff and C’s short-pass check-in”.',
            ),
          ),
      ),
});
