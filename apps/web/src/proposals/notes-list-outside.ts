/**
 * The state of a space the member has not joined, in its own file because its
 * primary action is "Join space", and one file holds one view's primary action.
 */
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';

import type { Content, ProposalH, Space } from '@/src/proposals/notes-list-parts';
import { press } from '@/src/proposals/notes-list-parts';
import { title, titleRow } from '@/src/proposals/notes-list-states';

/**
 * A space the member has not joined: "Join space" leads, and a note stands in
 * for the notes. With `titleAction`, such as B's switcher, the title row keeps
 * that way out, and "Join space" sits under the note.
 */
export function notJoined(h: ProposalH, space: Space, titleAction?: Content) {
  const joinSpace = button(h, {
    label: 'Join space',
    variant: 'primary',
    size: 'sm',
    onPress: press,
  });
  const note = WebAlert.alert(h, {
    size: 'sm',
    description: 'You are not in this space. Join it to see and add notes.',
  });
  return titleAction === undefined
    ? [titleRow(h, title(h, space.name), joinSpace), note]
    : [
        titleRow(h, title(h, space.name), titleAction),
        note,
        h.div.class('flex').children(joinSpace),
      ];
}
