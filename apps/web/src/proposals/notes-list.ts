import { badge } from '@repo/design-system/ui/web/badge';
/**
 * The choosing view of the notes-list design proposal: today next to three
 * directions, each at phone and desktop width, with its states, a
 * recommendation and one question. Development only, at
 * /gallery/proposal-notes-list. The record is docs/design/proposals/notes-list.md.
 */
import { text as uiText } from '@repo/design-system/ui/web/text';
import * as Typography from '@repo/design-system/ui/web/typography';
import { Schema } from 'effect';
import { Html } from 'effect/ui/html';

import type { ComposerFrame, RailFrame } from '@/src/proposals/notes-list-directions';
import { composerDirection, railDirection } from '@/src/proposals/notes-list-directions';
import type { OverviewFrame } from '@/src/proposals/notes-list-overview';
import { overviewDirection } from '@/src/proposals/notes-list-overview';
import type { Content, ProposalH, Width } from '@/src/proposals/notes-list-parts';
import { ProposalMessage } from '@/src/proposals/notes-list-parts';
import type { State } from '@/src/proposals/notes-list-states';
import type { TodayState } from '@/src/proposals/notes-list-today';
import { today } from '@/src/proposals/notes-list-today';

/** One frame: its caption, its width, and the id its direction draws. */
type FrameSpec = readonly [caption: string, width: Width, frame: string];

type Direction = {
  readonly id: string;
  readonly heading: string;
  readonly lines: ReadonlyArray<readonly [label: string, text: string]>;
  /** Rows of frames. The first row is the default at both widths, the rest are states. */
  readonly rows: ReadonlyArray<ReadonlyArray<FrameSpec>>;
  readonly render: (h: ProposalH, width: Width, frame: string) => Content;
};

const widths = ['phone', 'desktop'] as const;
const both = (frame: string, label = ''): ReadonlyArray<FrameSpec> => [
  [`${label}Phone, 390 px`, 'phone', frame],
  [`${label}Desktop, 1024 px`, 'desktop', frame],
];
const listStates: ReadonlyArray<FrameSpec> = [
  ['Empty', 'phone', 'empty'],
  ['Loading', 'phone', 'loading'],
  ['Error', 'phone', 'error'],
];
/** Today's loading state is the plain line "Loading notes…", which the design lint keeps out of any frame. */
const todayStates: ReadonlyArray<FrameSpec> = [
  ['Empty', 'phone', 'empty'],
  ['Error', 'phone', 'error'],
];
const todayFrames: ReadonlyArray<TodayState> = ['list', 'empty', 'error'];
const pick = <T extends string>(frame: string, ids: ReadonlyArray<T>, fallback: T): T =>
  ids.find((id) => id === frame) ?? fallback;
const stateFrames: ReadonlyArray<State> = ['list', 'empty', 'loading', 'error'];
const composerFrames: ReadonlyArray<ComposerFrame> = [
  ...stateFrames,
  'cold',
  'browse',
  'browse-none',
  'note',
  'rejected',
  'outside',
];
const railFrames: ReadonlyArray<RailFrame> = [...stateFrames, 'cold', 'outside', 'rejected'];
const cold: FrameSpec = ['Error, never loaded', 'phone', 'cold'];
const overviewFrames: ReadonlyArray<OverviewFrame> = [
  'list',
  'loading',
  'error',
  'space',
  'space-empty',
  'space-rejected',
  'space-cold',
  'space-outside',
];

const recommended = 'a';
const reason =
  'Switching spaces is the screen’s second job, and A makes it one press while capture stays one step.';

const directions: ReadonlyArray<Direction> = [
  {
    id: 'today',
    heading: 'Today',
    lines: [
      [
        'What is wrong',
        'Spaces are rows of Open buttons, every note is an open text field, and loading or failure replaces the screen with one line of text.',
      ],
    ],
    rows: [both('list'), todayStates],
    render: (h, width, frame) => today(h, width, pick(frame, todayFrames, 'list')),
  },
  {
    id: 'a',
    heading: 'A. Spaces rail',
    lines: [
      ['Thesis', 'Spaces are navigation, so they live in a rail with the current one marked.'],
      ['Optimizes', 'Switching spaces in one press, with the current space always in view.'],
      [
        'Gives up',
        'The rail takes 224 px of desktop width, and on a phone spaces sit behind a select.',
      ],
    ],
    rows: [
      both('list'),
      [...listStates, cold, ['Not saved', 'phone', 'rejected'], ['Not joined', 'phone', 'outside']],
    ],
    render: (h, width, frame) => railDirection(h, width, pick(frame, railFrames, 'list')),
  },
  {
    id: 'b',
    heading: 'B. Composer first',
    lines: [
      ['Thesis', 'Capture is the job, so the composer leads and spaces step back into a menu.'],
      ['Optimizes', 'Adding a note in one step, above a calm list that only edits when opened.'],
      [
        'Gives up',
        'Switching space takes two presses, joining one takes three, and renaming a note opens it.',
      ],
    ],
    rows: [
      both('list'),
      both('note', 'Note open, '),
      [
        ...listStates,
        cold,
        ['Not saved', 'phone', 'rejected'],
        ['Not joined', 'phone', 'outside'],
        ['Browse spaces', 'phone', 'browse'],
        ['Browse, none left', 'phone', 'browse-none'],
      ],
    ],
    render: (h, width, frame) => composerDirection(h, width, pick(frame, composerFrames, 'list')),
  },
  {
    id: 'c',
    heading: 'C. Spaces overview',
    lines: [
      ['Thesis', 'Spaces are the unit of sharing, so the screen starts from them.'],
      [
        'Optimizes',
        'Every space, its size and your membership at a glance, and joining in one press.',
      ],
      [
        'Gives up',
        'Every note sits one level deeper, so capture takes an extra press. Sizes show only for spaces opened on this device.',
      ],
    ],
    rows: [
      both('list', 'Overview, '),
      both('space', 'In a space, '),
      [
        ['Overview loading', 'phone', 'loading'],
        ['Overview error', 'phone', 'error'],
        ['Empty space', 'phone', 'space-empty'],
        ['Error, never loaded', 'phone', 'space-cold'],
        ['Not saved', 'phone', 'space-rejected'],
        ['Not joined', 'phone', 'space-outside'],
      ],
    ],
    render: (h, width, frame) => overviewDirection(h, width, pick(frame, overviewFrames, 'list')),
  },
];

/**
 * One frame is its own component, so the stateful parts in it, such as a
 * select or a menu, keep their keys apart from the same parts in other frames.
 */
const Frame = Html.component({
  name: 'NotesListFrame',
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

/** A frame keeps its width. In a narrower window it scrolls inside its border, not the page. */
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
              isPick && badge(h, { label: 'Recommended', variant: 'secondary', size: 'sm' }),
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

export const NotesListProposal = Html.component({
  name: 'NotesListProposal',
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
          Typography.h1(h).children('Notes screen: choose a direction'),
          Typography.muted(h).children(
            'The job: capture a note in a space in one step, and find it again. Today first, then three directions.',
          ),
        ),
      directions.map((direction) => section(h, direction)),
      h.section
        .attr('aria-labelledby', 'proposal-question')
        .class('flex max-w-xl flex-col gap-2 border-t border-line pt-6')
        .children(
          Typography.h2(h).id('proposal-question').children('Which direction: A, B or C?'),
          Typography.muted(h).children('“B, but …” works too.'),
        ),
    ),
});
