import { badge } from '@repo/design-system/ui/web/badge';
import { separator } from '@repo/design-system/ui/web/separator';
import { toggleGroup } from '@repo/design-system/ui/web/toggle-group';
import * as Typography from '@repo/design-system/ui/web/typography';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { DirectionAFrame } from '@/src/proposals/workout-today-a';
import { TodayBaselineFrame } from '@/src/proposals/workout-today-baseline';
import type {
  ProposalState,
  ProposalWidth,
  StudioColorScheme,
} from '@/src/proposals/workout-today-data';

type DirectionKey = 'today' | 'a';

type SectionSpec = {
  readonly key: DirectionKey;
  readonly heading: string;
  readonly thesis: string;
  readonly optimizes?: string;
  readonly givesUp?: string;
  readonly adoptedReason?: string;
};

const Message = UiSchema.TaggedEnum({
  SelectedScheme: { scheme: Schema.Literals(['light', 'dark']) },
});

function parseScheme(
  raw: string | ReadonlyArray<string>,
  fallback: StudioColorScheme,
): StudioColorScheme {
  const first = (typeof raw === 'string' ? raw : (raw[0] ?? '')).trim();
  if (first === 'light' || first === 'dark') {
    return first;
  }
  return fallback;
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
    adoptedReason:
      'Adopted Direction A: pairs Sunlit Light and Nocturne Dark studio themes with a 3D anatomical sculpture, live 12-muscle illumination, and unified solo + Room Stage controls.',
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
  return DirectionAFrame(h, { key, props: { width, state, scheme, presetRevision } });
}

function renderSection(
  h: Html.H<typeof Message.Type>,
  spec: SectionSpec,
  scheme: StudioColorScheme,
  presetRevision: number,
) {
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
              spec.adoptedReason !== undefined &&
                badge(h, { variant: 'success-light', label: 'Adopted' }),
            ),
          Typography.p(h).children(spec.thesis),
          spec.optimizes !== undefined &&
            Typography.muted(h).children(`Optimizes: ${spec.optimizes}`),
          spec.givesUp !== undefined && Typography.muted(h).children(`Gives up: ${spec.givesUp}`),
          spec.adoptedReason !== undefined &&
            h.div.class('text-label font-medium text-accent-text').children(spec.adoptedReason),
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
    scheme: Schema.Literals(['light', 'dark']),
    presetRevision: Schema.Number,
  }),
  message: Message,
}).make({
  init: () => ({ scheme: 'light', presetRevision: 0 }),
  update: {
    SelectedScheme: ($, { scheme }) =>
      $.evolve({ scheme, presetRevision: $.model.presetRevision + 1 }),
  },
  view: (h, model) =>
    h.div.class('flex min-h-dvh flex-col gap-10 bg-bg px-6 py-8 text-fg').children(
      h.header.class('flex max-w-xl flex-col gap-3').children(
        Typography.h1(h).children('Workout Today · Adopted Direction A Spec'),
        Typography.muted(h).children(
          'Baseline comparison of Today and Adopted Direction A (WebGL2 3D raymarched sculpture with live 12-muscle illumination in Sunlit Light and Nocturne Dark modes).',
        ),
        toggleGroup(h, {
          key: 'proposal-appearance-preset',
          type: 'single',
          value: model.scheme,
          attrs: { 'aria-label': 'Preview studio color scheme' },
          onValueChange: (val) =>
            Message.SelectedScheme({
              scheme: parseScheme(val, model.scheme),
            }),
          view: (g) =>
            g
              .root({ className: 'grid w-full max-w-sm grid-cols-2 gap-1.5' })
              .children(
                g
                  .item('light', { className: 'min-h-control justify-center px-3' })
                  .children('Sunlit light'),
                g
                  .item('dark', { className: 'min-h-control justify-center px-3' })
                  .children('Nocturne dark'),
              ),
        }),
      ),
      ...SECTIONS.map((spec) => renderSection(h, spec, model.scheme, model.presetRevision)),
    ),
});
