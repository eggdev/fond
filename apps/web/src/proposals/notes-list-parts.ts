/**
 * The sample data and the shared frame of the notes-list design proposal.
 * Development only: see docs/design/proposals/notes-list.md.
 */
import { button } from '@repo/design-system/ui/web/button';
import * as WebSidebar from '@repo/design-system/ui/web/sidebar';
import { UiSchema } from 'effect/ui';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { Home as HomeIcon, LayoutGrid } from 'lucide';

/** The prototype is static: every press and keystroke sends one message that changes nothing. */
export const ProposalMessage = UiSchema.TaggedEnum({ Pressed: {} });
type ProposalMessageType = typeof ProposalMessage.Type;
export type ProposalH = Html.H<ProposalMessageType>;
export type Content = View.Input<ProposalMessageType>;
export const press = ProposalMessage.Pressed();
export const typed = () => ProposalMessage.Pressed();

export type Space = {
  readonly id: string;
  readonly name: string;
  readonly notes: number;
  readonly member: boolean;
  /** The title of the space's newest note. */
  readonly latest: string;
  /** False for a space this device has never opened, so it holds none of its notes. */
  readonly opened?: boolean;
};
export type Note = { readonly id: string; readonly title: string; readonly edited: string };

export const spaces: ReadonlyArray<Space> = [
  { id: 'general', name: 'General', notes: 3, member: true, latest: 'Office closed on the 24th' },
  {
    id: 'launch',
    name: 'Launch week',
    notes: 6,
    member: true,
    latest: 'Confirm the venue deposit with Dana',
  },
  {
    id: 'design',
    name: 'Design reviews',
    notes: 14,
    member: true,
    latest: 'Settings page: second pass on empty states',
  },
  {
    id: 'design-system',
    name: 'Design reviews for the shared component library and the new settings pages',
    notes: 0,
    member: true,
    latest: '',
  },
  { id: 'research', name: 'Product research', notes: 9, member: true, latest: '', opened: false },
  { id: 'hiring', name: 'Support hiring', notes: 2, member: false, latest: 'Interview loop' },
];
export const current = spaces[1] ?? {
  id: 'launch',
  name: 'Launch week',
  notes: 6,
  member: true,
  latest: '',
};
/** The space you are not in, for the "not joined" state. */
export const outside = spaces[5] ?? {
  id: 'hiring',
  name: 'Support hiring',
  notes: 2,
  member: false,
  latest: '',
};

export const notes: ReadonlyArray<Note> = [
  { id: 'n1', title: 'Confirm the venue deposit with Dana', edited: '9:40 AM' },
  { id: 'n2', title: 'Press kit: final logo files and two product shots', edited: '9:12 AM' },
  {
    id: 'n3',
    title: 'Draft the onboarding checklist for the three support hires who start on the 14th',
    edited: 'Yesterday',
  },
  { id: 'n4', title: 'Book the livestream rehearsal', edited: 'Yesterday' },
  { id: 'n5', title: 'Pricing page copy review', edited: 'Mon' },
  { id: 'n6', title: 'Send the beta list the launch date', edited: 'Mon' },
];

export const countLabel = (count: number) => (count === 1 ? '1 note' : `${count} notes`);

export type Width = 'phone' | 'desktop';

/** The app shell around a screen, as `apps/web/src/app.ts` draws it at each width. */
export function shell(h: ProposalH, width: Width, section: string, screen: Content) {
  const header = h.header
    .class('flex h-14 items-center justify-between gap-4 border-b border-line bg-bg px-4')
    .children(
      width === 'phone'
        ? h.span
            .class('flex items-center gap-2 text-label font-semibold text-fg')
            .children(
              h.span
                .attr('aria-hidden', 'true')
                .class('inline-block size-2 rounded-pill bg-accent'),
              'Clutch',
            )
        : h.span.class('truncate text-label font-medium text-fg-muted').children(section),
      h.div
        .class('flex items-center gap-2')
        .children(
          button(h, { label: 'Sign in', variant: 'ghost', size: 'sm', onPress: press }),
          button(h, { label: 'Sign up', variant: 'secondary', size: 'sm', onPress: press }),
        ),
    );
  const body = h.div.class('flex min-w-0 flex-1 flex-col').children(header, screen);
  if (width === 'phone') {
    return h.div.class('flex min-h-180 flex-col bg-bg text-fg').children(body);
  }
  return h.div.class('flex min-h-160 bg-bg text-fg').children(
    h.div.class('w-60 shrink-0').children(
      WebSidebar.sidebar(h).children(
        WebSidebar.sidebarHeader(h).children(
          h.span
            .class('flex items-center gap-2.5 text-fg')
            .children(
              h.span
                .attr('aria-hidden', 'true')
                .class('inline-block size-2.5 rounded-pill bg-accent'),
              WebSidebar.sidebarTitle(h).children('Clutch'),
            ),
        ),
        WebSidebar.sidebarContent(h).children(
          WebSidebar.sidebarGroup(h).children(
            WebSidebar.sidebarGroupLabel(h).children('Workspace'),
            WebSidebar.sidebarItem(h, {
              icon: HomeIcon,
              label: 'Overview',
              active: true,
              onPress: press,
            }),
          ),
          WebSidebar.sidebarGroup(h, { spaced: true }).children(
            WebSidebar.sidebarGroupLabel(h).children('System'),
            WebSidebar.sidebarItem(h, { icon: LayoutGrid, label: 'Gallery', onPress: press }),
          ),
        ),
      ),
    ),
    body,
  );
}
