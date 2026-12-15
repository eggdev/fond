/**
 * Today's notes screen, copied from features/notes/web with sample data. It
 * is the baseline, so it keeps every flaw the directions fix.
 */
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { empty } from '@repo/design-system/ui/web/empty';
import * as WebList from '@repo/design-system/ui/web/list';
import { screen as uiScreen } from '@repo/design-system/ui/web/screen';
import * as WebSidebar from '@repo/design-system/ui/web/sidebar';
import { text } from '@repo/design-system/ui/web/text';
import { textField } from '@repo/design-system/ui/web/text-field';

import type { Content, ProposalH, Width } from '@/src/proposals/notes-list-parts';
import {
  countLabel,
  current,
  notes,
  press,
  shell,
  spaces,
  typed,
} from '@/src/proposals/notes-list-parts';

function spacesPanel(h: ProposalH) {
  return h.section
    .attr('aria-label', 'Spaces')
    .class('flex flex-col gap-3')
    .children(
      h.div
        .class('flex items-center justify-between gap-2 px-1')
        .children(
          WebSidebar.sidebarGroupLabel(h).children('Spaces'),
          button(h, { label: 'New space', variant: 'secondary', size: 'sm', onPress: press }),
        ),
      WebList.list(h).children(
        spaces.map((space) => {
          const here = space.id === current.id;
          // The current space's tint spans the row, past the item's side padding.
          return WebList.listItem(h)
            .key(space.id)
            .children(
              h.div
                .class(
                  here
                    ? '-mx-4 flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2 bg-press px-4 py-2'
                    : 'flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2 py-2',
                )
                .children(
                  text(h)
                    .class('min-w-0 grow basis-28')
                    .children(
                      h.span
                        .class(here ? 'font-medium text-accent-text' : 'text-fg')
                        .children(space.name),
                    ),
                  h.div.class('flex gap-1').children(
                    space.member
                      ? [
                          button(h, {
                            label: 'Open',
                            variant: 'ghost',
                            size: 'sm',
                            disabled: here,
                            onPress: press,
                          }),
                          button(h, {
                            label: 'Leave',
                            variant: 'ghost',
                            size: 'sm',
                            onPress: press,
                          }),
                        ]
                      : button(h, {
                          label: 'Join',
                          variant: 'secondary',
                          size: 'sm',
                          onPress: press,
                        }),
                  ),
                ),
            );
        }),
      ),
    );
}

function noteRows(h: ProposalH) {
  return WebList.list(h)
    .attr('aria-label', 'Notes')
    .children(
      notes.map((note) =>
        WebList.listItem(h)
          .key(note.id)
          .children(
            h.div.class('flex min-w-0 flex-1 items-center gap-2').children(
              textField(h, { label: 'Note title', value: note.title, onUpdate: typed }),
              button(h, {
                label: 'Delete',
                variant: 'ghost',
                size: 'sm',
                accessibleName: `Delete note ${note.title}`,
                onPress: press,
              }),
            ),
          ),
      ),
    );
}

/**
 * Today's states: the list, an empty space, and the lazy screen's failure
 * fallback. Its loading fallback is the plain line "Loading notes…", which the
 * design lint keeps out of any frame, so the record states it instead.
 */
export type TodayState = 'list' | 'empty' | 'error';

/** The fallback that `features/notes/web/pages.ts` shows when the screen fails to load. */
function fallback(h: ProposalH) {
  return h.div
    .attr('role', 'status')
    .class('p-6 text-label text-fg-muted')
    .children('Could not load notes. Reload the app to try again.');
}

function body(h: ProposalH, state: TodayState): Content {
  return state === 'empty'
    ? empty(h, {
        title: 'Start writing',
        description: 'No notes yet. Type a title above, then press Add.',
      })
    : noteRows(h);
}

export function today(h: ProposalH, width: Width, state: TodayState = 'list') {
  if (state === 'error') {
    return shell(h, width, 'Overview', fallback(h));
  }
  const count = state === 'list' ? notes.length : 0;
  const screen = uiScreen(h)
    .class('@container')
    .children(
      h.div.class('flex flex-col gap-6 @xl:flex-row-reverse @xl:items-start @xl:gap-8').children(
        h.section.class('flex flex-col gap-4 @xl:min-w-0 @xl:flex-1').children(
          h.div.class('flex items-baseline justify-between gap-3').children(
            // Today's screen draws its title smaller than H1. The frame keeps that look, as a
            // level-1 heading, and the directions use H1.
            h.div
              .attr('role', 'heading')
              .attr('aria-level', '1')
              .class('text-heading font-semibold tracking-heading text-fg')
              .children(current.name),
            badge(h, {
              label: countLabel(count),
              variant: 'outline',
              size: 'sm',
              className: 'tabular-nums',
            }),
          ),
          WebCard.card(h, { layout: 'row', size: 'sm' }).children(
            textField(h, { label: 'New note', value: '', onUpdate: typed }),
            button(h, { label: 'Add', variant: 'primary', size: 'sm', onPress: press }),
          ),
          body(h, state),
        ),
        h.aside.class('@xl:w-64 @xl:shrink-0').children(spacesPanel(h)),
      ),
    );
  return shell(h, width, 'Overview', screen);
}
