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
    heading: 'Today (Dark SaaS starter baseline)',
    thesis:
      'Wears B2B developer tokens (#111215 charcoal, #a6aeff periwinkle buttons, hairline cards) around a grey crash-test dummy on a wireframe grid.',
  },
  {
    key: 'a',
    heading: 'A: Sunlit Architectural Studio',
    thesis:
      'Unify Kinetic Studio and Room Stage in warm daylight travertine, a volumetric clay-lit figure with terracotta motion-arc trails, and a scrubbable phase ribbon.',
    optimizes:
      'Daylight living-room warmth, instant biomechanical clarity via motion arcs, and tactile timeline scrubbing.',
    givesUp: 'High-density dark telemetry readouts and separate multi-button HR generators.',
    recommendedReason:
      'Recommended because it transforms Fond from a dark SaaS dashboard into a sunlit physical movement studio while unifying solo phone and Room Stage postures.',
  },
  {
    key: 'b',
    heading: 'B: Anodized Chronograph & Tactile Remote',
    thesis:
      'Pair a 6-foot-readable machined titanium Room Stage (3D protractor floor, stroboscopic velocity ticks, HR corridor) with a physical-instrument phone remote.',
    optimizes:
      'Across-the-room legibility during Peloton or floor sets and blind-friendly thumb control.',
    givesUp:
      'Daylight softness; its high-contrast industrial aesthetic feels athletic and intense.',
  },
  {
    key: 'c',
    heading: 'C: Atmospheric Zone Stage',
    thesis:
      'Let physiological state light the room: Zone-2 jade or Short-Pass warm ember horizon light rim-lights the athlete and pulses floor breath rings.',
    optimizes:
      'Peripheral zone awareness from across the room and guilt-free Short-Pass habit sustainability.',
    givesUp: 'Bright daylight contrast; relies on nocturnal atmospheric glow.',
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
              .children(`${spec.heading} · Desktop / Room Stage (1024 px)`),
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
            Typography.h1(h).children('Workout Today · Art-Directed Stage Proposal'),
            Typography.muted(h).children(
              'Stepping outside starter SaaS tokens: compare Today against three unified Kinetic Studio + Room Stage art directions.',
            ),
          ),
        ...SECTIONS.map((spec) => renderSection(h, spec)),
        h.footer
          .class('flex max-w-xl flex-col gap-2 pb-12')
          .children(
            Typography.h2(h).children('Which art direction: A, B or C?'),
            Typography.muted(h).children(
              'Reply with a letter, or blend elements such as “A’s sunlit studio for daytime + C’s zone-lit aura at night, with B’s remote”.',
            ),
          ),
      ),
});
