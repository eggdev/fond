/**
 * The parts every direction of the notes-list proposal shares: the composer,
 * the note rows, and the loading, empty and error states.
 */
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import { dropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { field } from '@repo/design-system/ui/web/field';
import { icon } from '@repo/design-system/ui/web/icon';
import { iconButton } from '@repo/design-system/ui/web/icon-button';
import { input } from '@repo/design-system/ui/web/input';
import * as Item from '@repo/design-system/ui/web/item';
import * as WebList from '@repo/design-system/ui/web/list';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as Typography from '@repo/design-system/ui/web/typography';
import { CircleAlert, Ellipsis, NotebookPen } from 'lucide';

import type { Content, Note, ProposalH, Space } from '@/src/proposals/notes-list-parts';
import { countLabel, current, notes, press, typed } from '@/src/proposals/notes-list-parts';

/** The states of a list of notes. */
/** `cold` is a first load that failed: the device holds none of the space's notes. */
export type State = 'list' | 'empty' | 'loading' | 'error' | 'cold';

/**
 * The count is the notes this device holds for the space, the rows the list
 * shows, so it moves at once on every add and delete. Only a first load, with
 * nothing on the device yet, leaves it unknown.
 */
const shownCount = (state: State) => {
  if (state === 'loading' || state === 'cold') {
    return null;
  }
  return state === 'empty' ? 0 : notes.length;
};

/** Mid-phrase, "Yesterday" is lower case. A weekday keeps its capital. */
export const editedLabel = (edited: string) => (edited === 'Yesterday' ? 'yesterday' : edited);

/** B's rows: one item per note, opened on press, its title wrapping. */
function noteItems(h: ProposalH) {
  return Item.itemList(h, { className: '-mx-4' }).children(
    notes.map((note) =>
      // Each note is its own route, so its row is a link.
      Item.item(h, {
        title: note.title,
        wrap: true,
        subtitle: `Edited ${editedLabel(note.edited)}`,
        element: h.a.attr('href', `#note-${note.id}`),
      }).key(note.id),
    ),
  );
}

/**
 * The labelled composer: the screen's one primary action. `rejected` shows a
 * refused add: the typed title stays, and the alert above says what to do.
 */
export function composer(h: ProposalH, id: string, rejected = false) {
  const row = h.div.class('flex items-end gap-2').children(
    h.div.class('min-w-0 flex-1').children(
      field(h, {
        label: 'New note',
        htmlFor: id,
        children: input(h)
          .attr('type', 'text')
          .attr('maxlength', '200')
          .value(rejected ? 'Book the venue walkthrough' : '')
          .on('input', typed),
      }),
    ),
    button(h, { label: 'Add note', variant: 'primary', onPress: press }),
  );
  if (!rejected) {
    return row;
  }
  // The alert sits under the row, so the field and its button stay under the thumb.
  return h.div.class('flex flex-col gap-3').children(
    row,
    WebAlert.alert(h, {
      variant: 'destructive',
      size: 'sm',
      icon: CircleAlert,
      title: 'Could not add the note',
      description: 'Your text is back in the field. Press Add note to try again.',
    }),
  );
}

/** One 44px target holds rename and delete, with delete last after a separator. */
function noteMenu(h: ProposalH, note: Note) {
  return dropdownMenu(h, {
    key: `menu-${note.id}`,
    align: 'end',
    trigger: iconButton(h, {
      variant: 'ghost',
      size: 'xl',
      ariaLabel: `Actions for ${note.title}`,
    }).children(icon(h, { icon: Ellipsis, size: 16 })),
    nodes: [
      MenuNodes.menuItem({ value: 'rename', onSelect: () => press }, 'Rename'),
      MenuNodes.menuSeparator(),
      MenuNodes.menuItem(
        { value: 'delete', destructive: true, onSelect: () => press },
        'Delete note',
      ),
    ],
  });
}

/** Read-only rows: a title that wraps, the time it was edited, and one menu of actions. */
function noteRows(h: ProposalH) {
  return WebList.list(h)
    .attr('aria-label', `Notes in ${current.name}`)
    .children(
      notes.map((note) =>
        WebList.listItem(h)
          .key(note.id)
          .children(
            h.div
              .class('flex min-w-0 flex-1 items-center gap-3 py-2')
              .children(
                h.div
                  .class('flex min-w-0 flex-1 flex-col gap-1')
                  .children(
                    h.span.class('text-label text-fg').children(note.title),
                    h.span.class('text-caption text-fg-muted tabular-nums').children(note.edited),
                  ),
                noteMenu(h, note),
              ),
          ),
      ),
    );
}

const widths = ['w-3/4', 'w-1/2', 'w-2/3', 'w-2/5'] as const;

/**
 * Rows of the same shape as the content, so nothing moves when it arrives:
 * `list` for the bordered note list, `items` for a borderless list of items.
 */
export function loadingRows(h: ProposalH, shape: 'list' | 'items', label: string) {
  if (shape === 'items') {
    return h.div
      .attr('role', 'status')
      .class('-mx-4 flex flex-col')
      .children(
        h.span.class('sr-only').children(label),
        widths.map((width) =>
          h.div
            .key(width)
            .class('flex flex-col gap-0.5 px-4 py-3')
            .children(
              skeleton(h, { height: 5, className: width }),
              skeleton(h, { height: 4, width: 24 }),
            ),
        ),
      );
  }
  return WebList.list(h)
    .attr('aria-busy', 'true')
    .attr('aria-label', label)
    .children(
      widths.map((width) =>
        WebList.listItem(h)
          .key(width)
          .children(
            h.div
              .class('flex flex-1 flex-col items-start gap-2 py-3')
              .children(
                skeleton(h, { height: 4, className: width }),
                skeleton(h, { height: 3, width: 16 }),
              ),
          ),
      ),
    );
}

/** A failed read: what failed, that the list below is this device's copy, the fix and a retry. */
/** `retry` is `primary` when the failed read leaves the view with no other main action. */
export function failure(h: ProposalH, what: string, retry: 'primary' | 'secondary' = 'secondary') {
  return h.div.class('flex flex-col items-start gap-3').children(
    WebAlert.alert(h, {
      variant: 'destructive',
      size: 'sm',
      icon: CircleAlert,
      title: `Could not get the latest ${what}`,
      description: `These are the ${what} on this device. Check your connection, then try again.`,
    }),
    button(h, { label: 'Try again', variant: retry, size: 'sm', onPress: press }),
  );
}

function empty(h: ProposalH) {
  return emptyState(h, {
    icon: icon(h, { icon: NotebookPen, size: 24 }),
    title: `No notes in ${current.name} yet`,
    description: 'A note added here is shared with everyone in the space.',
  });
}

/** The area under the composer, in one state. `shape` picks the loading rows. */
export function notesBody(h: ProposalH, state: State, shape: 'list' | 'items' = 'list'): Content {
  const views: globalThis.Record<State, () => Content> = {
    empty: () => empty(h),
    loading: () => loadingRows(h, shape, 'Loading notes'),
    cold: () =>
      // Nothing is on the device yet, so no count, no list and never an empty state.
      h.div.class('flex flex-col items-start gap-3').children(
        WebAlert.alert(h, {
          variant: 'destructive',
          size: 'sm',
          icon: CircleAlert,
          title: `Could not get the notes in ${current.name}`,
          description: 'Check your connection, then try again.',
        }),
        button(h, { label: 'Try again', variant: 'secondary', size: 'sm', onPress: press }),
      ),
    error: () =>
      // A failed read keeps the notes this device holds, so a note added now still shows.
      h.div
        .class('flex flex-col gap-4')
        .children(failure(h, 'notes'), shape === 'items' ? noteItems(h) : noteRows(h)),
    list: () => (shape === 'items' ? noteItems(h) : noteRows(h)),
  };
  return views[state]();
}

/**
 * The screen title, with the count badge when a state is given. While the count
 * is unknown, a slot of the badge's size holds its place, so nothing moves.
 */
export function title(h: ProposalH, text: string, state?: State) {
  const count = state === undefined ? undefined : shownCount(state);
  const slot = () => {
    if (typeof count === 'number') {
      return h.span
        .class('shrink-0 text-caption text-fg-muted tabular-nums')
        .children(countLabel(count));
    }
    return state === 'loading'
      ? skeleton(h, { height: 4.5, width: 12 })
      : h.span.attr('aria-hidden', 'true').class('inline-block h-4.5 w-12');
  };
  return h.div
    .class('flex min-w-0 flex-1 flex-col gap-1')
    .children(
      h.div.class('min-w-0 break-words').children(Typography.h1(h).children(text)),
      state !== undefined && slot(),
    );
}

export function titleRow(h: ProposalH, heading: Content, action: Content) {
  return h.div
    .class('flex items-start justify-between gap-3')
    .children(heading, h.div.class('shrink-0').children(action));
}

/** A "Join" for a space you are not in, named for its space. */
export const join = (h: ProposalH, candidate: Space) =>
  button(h, {
    label: 'Join',
    variant: 'secondary',
    size: 'sm',
    accessibleName: `Join ${candidate.name}`,
    onPress: press,
  });

/** Everyone is in General, and no one can leave it, so it offers no "Leave". */
export const canLeave = (space: Space) => space.id !== 'general';
