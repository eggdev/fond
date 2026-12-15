/**
 * The choosing view of the Fond Pantry design proposal: today next to three
 * directions, each at phone and desktop width, with its states, a
 * recommendation and one question. Development only, at
 * /gallery/proposal-pantry. The record is docs/design/proposals/pantry.md.
 */
import { badge } from '@repo/design-system/ui/web/badge';
import { text as uiText } from '@repo/design-system/ui/web/text';
import * as Typography from '@repo/design-system/ui/web/typography';
import { Schema } from 'effect';
import { Html } from 'effect/ui/html';

import { receiptDirection, walkDirection } from '@/src/proposals/pantry-directions';
import type { Content, ProposalH, Width } from '@/src/proposals/pantry-parts';
import { ProposalMessage } from '@/src/proposals/pantry-parts';
import { radarDirection } from '@/src/proposals/pantry-radar';
import type { PantryState } from '@/src/proposals/pantry-states';
import type { TodayState } from '@/src/proposals/pantry-today';
import { today } from '@/src/proposals/pantry-today';

type FrameSpec = readonly [caption: string, width: Width, frame: string];

type Direction = {
  readonly id: string;
  readonly heading: string;
  readonly lines: ReadonlyArray<readonly [label: string, text: string]>;
  readonly rows: ReadonlyArray<ReadonlyArray<FrameSpec>>;
  readonly render: (h: ProposalH, width: Width, frame: string) => Content;
};

const widths = ['phone', 'desktop'] as const;
const both = (frame: string, label = ''): ReadonlyArray<FrameSpec> => [
  [`${label}Phone, 390 px`, 'phone', frame],
  [`${label}Desktop, 1024 px`, 'desktop', frame],
];
const todayStates: ReadonlyArray<FrameSpec> = [
  ['Empty', 'phone', 'empty'],
  ['Error', 'phone', 'error'],
];
const directionStates = (reviewLabel: string): ReadonlyArray<FrameSpec> => [
  [reviewLabel, 'phone', 'review'],
  ['Empty', 'phone', 'empty'],
  ['Loading', 'phone', 'loading'],
  ['Error', 'phone', 'error'],
  ['Not saved', 'phone', 'rejected'],
];

const todayFrames: ReadonlyArray<TodayState> = ['list', 'empty', 'error'];
const pantryFrames: ReadonlyArray<PantryState> = [
  'list',
  'review',
  'empty',
  'loading',
  'error',
  'rejected',
];
const pick = <T extends string>(frame: string, ids: ReadonlyArray<T>, fallback: T): T =>
  ids.find((id) => id === frame) ?? fallback;

const recommended = 'a';
const reason =
  'Groceries arrive in mixed bags across multiple trips, and A keeps append-only capture and uncertain-match review right above a calm, zone-grouped inventory.';

const directions: ReadonlyArray<Direction> = [
  {
    id: 'today',
    heading: 'Today',
    lines: [
      [
        'What is wrong',
        'A raw intake textarea with separate Preview and Apply buttons overwrites an unapplied batch on a second Preview, and silently saves “tortilla chips” as Flour tortilla and “popcorn” as Frozen corn with no confirmation.',
      ],
    ],
    rows: [both('list'), todayStates],
    render: (h, width, frame) => today(h, width, pick(frame, todayFrames, 'list')),
  },
  {
    id: 'a',
    heading: 'A. Receipt stream',
    lines: [
      [
        'Thesis',
        'Groceries arrive in mixed bags, so append-only capture and inline match review lead above a calm, zone-grouped inventory.',
      ],
      [
        'Optimizes',
        'Rapid multi-batch pantry entry without ever losing prior adds or silently mangling snack names.',
      ],
      [
        'Gives up',
        'Spatial zone-by-zone kitchen browsing starts one click away behind the zone filter pills.',
      ],
    ],
    rows: [both('list'), directionStates('Needs review')],
    render: (h, width, frame) => receiptDirection(h, width, pick(frame, pantryFrames, 'list')),
  },
  {
    id: 'b',
    heading: 'B. Kitchen walk',
    lines: [
      [
        'Thesis',
        'Storage locations are how you audit a kitchen, so each zone is its own workspace.',
      ],
      [
        'Optimizes',
        'Weekly physical inventory checks (“what is actually left in the freezer?”) with zero clutter from other zones.',
      ],
      [
        'Gives up',
        'Mixed grocery-bag dumping requires switching zones or trusting auto-filing to move items out of sight.',
      ],
    ],
    rows: [both('list'), directionStates('Needs review zone')],
    render: (h, width, frame) => walkDirection(h, width, pick(frame, pantryFrames, 'list')),
  },
  {
    id: 'c',
    heading: 'C. Recipe radar',
    lines: [
      [
        'Thesis',
        'The pantry exists to answer what you can cook tonight, so recipe readiness leads and missing ingredients double as the add flow.',
      ],
      [
        'Optimizes',
        'Closing the 1–2 missing ingredients needed for this week’s household meal ballot.',
      ],
      [
        'Gives up',
        'Tracking standalone snacks and household staples that are not tied to a recipe takes an extra tab switch.',
      ],
    ],
    rows: [both('list'), directionStates('Pantry staples & review')],
    render: (h, width, frame) => radarDirection(h, width, pick(frame, pantryFrames, 'list')),
  },
];

/**
 * Each frame is its own component so stateful controls (select, tabs,
 * toggleGroup, checkbox) keep their keys apart from sibling frames.
 */
const Frame = Html.component({
  name: 'PantryProposalFrame',
  props: Schema.Struct({
    direction: Schema.String,
    width: Schema.Literals(widths),
    frame: Schema.String,
  }),
  model: Schema.Null,
  message: ProposalMessage,
}).make({
  init: () => null,
  update: { Pressed: ($) => $.model },
  view: (h) => {
    const { direction, width, frame } = h.props;
    const found = directions.find((candidate) => candidate.id === direction);
    if (!found) {
      return uiText(h).children(`Unknown direction ${direction}`);
    }
    return h.div.children(found.render(h, width, frame));
  },
});

function frameView(h: ProposalH, direction: string, [label, width, frame]: FrameSpec) {
  const key = `${direction}-${width}-${frame}`;
  return h.figure
    .key(key)
    .class('flex max-w-full shrink-0 flex-col gap-2')
    .children(
      h.figcaption.class('text-caption text-fg-muted').children(label),
      h.div
        .class('overflow-x-auto rounded-surface border border-line')
        .children(
          h.div
            .class(width === 'phone' ? 'w-97.5' : 'w-256')
            .children(Frame(h, { key, props: { direction, width, frame } })),
        ),
    );
}

function section(h: ProposalH, direction: Direction) {
  const isPick = direction.id === recommended;
  return h.section
    .key(direction.id)
    .attr('aria-labelledby', `proposal-${direction.id}`)
    .class('flex flex-col gap-4')
    .children(
      h.header
        .class('flex max-w-xl flex-col gap-2')
        .children(
          h.div
            .class('flex items-center gap-3')
            .children(
              Typography.h2(h).id(`proposal-${direction.id}`).children(direction.heading),
              isPick && badge(h, { label: 'Recommended', variant: 'secondary' }),
            ),
          h.dl
            .class('flex flex-col gap-1 text-label')
            .children(
              direction.lines.map(([label, text]) =>
                h.div
                  .key(label)
                  .class('flex gap-2')
                  .children(
                    h.dt.class('w-20 shrink-0 text-fg-muted').children(label),
                    h.dd.class('min-w-0 text-fg').children(text),
                  ),
              ),
            ),
          isPick && uiText(h).children(`Why A: ${reason}`),
        ),
      direction.rows.map((row, index) =>
        h.div
          .key(`row-${index}`)
          .class('flex flex-wrap items-start gap-6')
          .children(row.map((spec) => frameView(h, direction.id, spec))),
      ),
    );
}

export const PantryProposal = Html.component({
  name: 'PantryProposal',
  model: Schema.Null,
  message: ProposalMessage,
}).make({
  init: () => null,
  update: { Pressed: ($) => $.model },
  view: (h) =>
    h.main.class('flex min-h-dvh flex-col gap-12 bg-bg p-6 text-fg').children(
      h.header
        .class('flex max-w-xl flex-col gap-2')
        .children(
          Typography.h1(h).children('Pantry screen: choose a direction'),
          Typography.muted(h).children(
            'The job: add groceries without losing prior batches or silently mangling names, track stock across kitchen zones, and see which Fond recipes are ready. Today first, then three directions.',
          ),
        ),
      directions.map((direction) => section(h, direction)),
      h.section
        .attr('aria-labelledby', 'proposal-question')
        .class('flex max-w-xl flex-col gap-2 border-t border-line pt-6')
        .children(
          Typography.h2(h).id('proposal-question').children('Which direction: A, B or C?'),
          Typography.muted(h).children('“A, but …” works too.'),
        ),
    ),
});
