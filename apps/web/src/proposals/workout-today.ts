import { badge } from '@repo/design-system/ui/web/badge';
import { separator } from '@repo/design-system/ui/web/separator';
import { toggleGroup } from '@repo/design-system/ui/web/toggle-group';
import * as Typography from '@repo/design-system/ui/web/typography';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { DirectionAFrame } from '@/src/proposals/workout-today-a';
import { DirectionBFrame } from '@/src/proposals/workout-today-b';
import { TodayBaselineFrame } from '@/src/proposals/workout-today-baseline';
import { DirectionCFrame } from '@/src/proposals/workout-today-c';
import type {
  ProposalState,
  ProposalWidth,
  StudioColorScheme,
} from '@/src/proposals/workout-today-data';

type DirectionKey = 'today' | 'a' | 'b' | 'c';
type AppearancePreset = 'signature' | 'light' | 'dark';

type SectionSpec = {
  readonly key: DirectionKey;
  readonly heading: string;
  readonly thesis: string;
  readonly optimizes?: string;
  readonly givesUp?: string;
  readonly recommendedReason?: string;
};

const Message = UiSchema.TaggedEnum({
  SelectedAppearance: { preset: Schema.Literals(['signature', 'light', 'dark']) },
});

function parseAppearancePreset(
  raw: string | ReadonlyArray<string>,
  fallback: AppearancePreset,
): AppearancePreset {
  const first = (typeof raw === 'string' ? raw : (raw[0] ?? '')).trim();
  if (first.length === 0) {
    return fallback;
  }
  if (first === 'light' || first === 'dark') {
    return first;
  }
  return 'signature';
}

function resolveDirectionScheme(
  direction: DirectionKey,
  preset: AppearancePreset,
): StudioColorScheme {
  if (preset === 'light') {
    return 'light';
  }
  if (preset === 'dark') {
    return 'dark';
  }
  return direction === 'a' ? 'light' : 'dark';
}

const SECTIONS: ReadonlyArray<SectionSpec> = [
  {
    key: 'today',
    heading: 'Today (Dark SaaS starter baseline)',
    thesis:
      'Wears B2B developer tokens (#111215 charcoal, #a6aeff periwinkle buttons, hairline cards) around a flat 2D grey capsule dummy.',
  },
  {
    key: 'a',
    heading: 'A: Architectural Studio · Sculpted Porcelain & Obsidian',
    thesis:
      'GPU-raymarched classical anatomical sculpture (bisque porcelain in Sunlit Light, satin bronze-obsidian in Nocturne Dark) with live working-muscle illumination, soft studio shadows, and a scrubbable phase timeline.',
    optimizes:
      'First-class Light and Dark studio warmth, live "where to feel it" muscle cues, and unified phone + Room Stage flow.',
    givesUp: 'X-ray internal tendon lines and multi-button HR generator grids.',
    recommendedReason:
      'Recommended because it pairs first-class Light and Dark studio themes with a museum-grade 3D anatomical sculpture, live muscle-engagement illumination, and unified solo + Room Stage controls.',
  },
  {
    key: 'b',
    heading: 'B: Spatial Room Stage & Remote · Translucent Myofascial Glass',
    thesis:
      'Pair a 6-foot Room Stage rendering a frosted refractive 3D athlete—igniting active unilateral and bilateral muscle bundles inside the glass as they fire—with a tactile phone remote.',
    optimizes:
      'Seeing internal neutral-spine and live working-muscle firing across the room with blind thumb control.',
    givesUp: 'Warm opaque sculptural mass; reads as a technical biomechanical instrument.',
  },
  {
    key: 'c',
    heading: 'C: Adaptive Check-In · Topographic Contour Stone',
    thesis:
      'Lead with a humane readiness check-in while 3D topographic contour isolines ignite over active working muscle bellies in Zone-2 jade or Short-Pass warm ember light.',
    optimizes:
      'Peripheral HR-zone and active-muscle legibility across 3D contour lines plus guilt-free Short-Pass rhythm.',
    givesUp:
      'Smooth unlined stone continuity; stylized contour isolines emphasize posture planes over naturalism.',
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
  h: Html.H<typeof Message.Type>,
  direction: DirectionKey,
  width: ProposalWidth,
  state: ProposalState,
  scheme: StudioColorScheme,
  presetRevision: number,
) {
  const key = `${direction}-${width}-${state}`;
  if (direction === 'today') {
    return TodayBaselineFrame(h, { key, props: { width, state } });
  }
  if (direction === 'a') {
    return DirectionAFrame(h, { key, props: { width, state, scheme, presetRevision } });
  }
  if (direction === 'b') {
    return DirectionBFrame(h, { key, props: { width, state, scheme } });
  }
  return DirectionCFrame(h, { key, props: { width, state, scheme } });
}

function renderSection(
  h: Html.H<typeof Message.Type>,
  spec: SectionSpec,
  preset: AppearancePreset,
  presetRevision: number,
) {
  const scheme = resolveDirectionScheme(spec.key, preset);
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
            renderFrame(h, spec.key, 'phone', 'default', scheme, presetRevision),
          ),
        h.figure
          .attr('data-proposal-frame', `${spec.key}-desktop`)
          .class('flex flex-col gap-2')
          .children(
            h.figcaption
              .class('text-caption text-fg-muted tabular-nums')
              .children(`${spec.heading} · Desktop / Room Stage (1024 px)`),
            renderFrame(h, spec.key, 'desktop', 'default', scheme, presetRevision),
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
                renderFrame(h, spec.key, 'phone', entry.state, scheme, presetRevision),
              ),
          ),
        ),
      ),
      separator(h),
    );
}

export const WorkoutTodayProposal = Html.component({
  name: 'WorkoutTodayProposal',
  model: Schema.Struct({
    preset: Schema.Literals(['signature', 'light', 'dark']),
    presetRevision: Schema.Number,
  }),
  message: Message,
}).make({
  init: () => ({ preset: 'signature', presetRevision: 0 }),
  update: {
    SelectedAppearance: ($, { preset }) =>
      $.evolve({ preset, presetRevision: $.model.presetRevision + 1 }),
  },
  view: (h, model) =>
    h.div.class('flex min-h-dvh flex-col gap-10 bg-bg px-6 py-8 text-fg').children(
      h.header.class('flex max-w-xl flex-col gap-3').children(
        Typography.h1(h).children('Workout Today · 3D Sculpted Stage Proposal'),
        Typography.muted(h).children(
          'Real-time WebGL2 GPU-raymarched 3D anatomical sculptures with first-class Light and Dark studio modes.',
        ),
        toggleGroup(h, {
          key: 'proposal-appearance-preset',
          type: 'single',
          value: model.preset,
          attrs: { 'aria-label': 'Preview studio color scheme' },
          onValueChange: (val) =>
            Message.SelectedAppearance({
              preset: parseAppearancePreset(val, model.preset),
            }),
          view: (g) =>
            g
              .root({ className: 'grid w-full max-w-md grid-cols-3 gap-1.5' })
              .children(
                g
                  .item('signature', { className: 'min-h-control justify-center px-3' })
                  .children('Signature'),
                g
                  .item('light', { className: 'min-h-control justify-center px-3' })
                  .children('All light'),
                g
                  .item('dark', { className: 'min-h-control justify-center px-3' })
                  .children('All dark'),
              ),
        }),
      ),
      ...SECTIONS.map((spec) => renderSection(h, spec, model.preset, model.presetRevision)),
      h.footer
        .class('flex max-w-xl flex-col gap-2 pb-12')
        .children(
          Typography.h2(h).children('Which direction: A, B or C?'),
          Typography.muted(h).children(
            'Recommended: A, because it pairs first-class Light and Dark studio modes with a classical 3D anatomical sculpture and unified solo + Room Stage controls.',
          ),
        ),
    ),
});
