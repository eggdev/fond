/**
 * Sample data from nutrition/kitchen/pantry.json and shared shell for the
 * Fond Pantry design proposal. Development only: see docs/design/proposals/pantry.md.
 */
import { button } from '@repo/design-system/ui/web/button';
import * as WebSidebar from '@repo/design-system/ui/web/sidebar';
import { UiSchema } from 'effect/ui';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { ChefHat, Home as HomeIcon, LayoutGrid, ListChecks, Package } from 'lucide';

/** Static prototype: every press and keystroke sends one no-op message. */
export const ProposalMessage = UiSchema.TaggedEnum({ Pressed: {} });
type ProposalMessageType = typeof ProposalMessage.Type;
export type ProposalH = Html.H<ProposalMessageType>;
export type Content = View.Input<ProposalMessageType>;
export const press = ProposalMessage.Pressed();
export const typed = () => ProposalMessage.Pressed();

export type Width = 'phone' | 'desktop';
export type ZoneId = 'freezer' | 'fridge' | 'pantry' | 'counter';
export type LevelId = 'full' | 'half' | 'low' | 'out';

export type PantryLot = {
  readonly id: string;
  readonly name: string;
  readonly amount: string;
  readonly zone: ZoneId;
  readonly level: LevelId;
  readonly levelNote: string;
  readonly rawNote?: string;
};

export type ReviewMatch = {
  readonly id: string;
  readonly raw: string;
  readonly customName: string;
  readonly customZone: string;
  readonly matchedName: string;
  readonly matchedAmount: string;
  readonly matchedZone: string;
};

export type FondRecipe = {
  readonly id: string;
  readonly name: string;
  readonly protein: string;
  readonly status: 'ready' | 'close';
  readonly missing: ReadonlyArray<string>;
};

export type ZoneInfo = {
  readonly id: ZoneId;
  readonly label: string;
  readonly count: number;
};

export const zones: ReadonlyArray<ZoneInfo> = [
  { id: 'freezer', label: 'Freezer', count: 5 },
  { id: 'fridge', label: 'Fridge', count: 0 },
  { id: 'pantry', label: 'Pantry', count: 1 },
  { id: 'counter', label: 'Counter', count: 0 },
];

export const zoneLabel = (zone: ZoneId) =>
  zones.find((candidate) => candidate.id === zone)?.label ?? zone;

/** Confirmed real lots from nutrition/kitchen/pantry.json (6 clean lots). */
export const lots: ReadonlyArray<PantryLot> = [
  {
    id: 'lot-1',
    name: 'Chicken breast',
    amount: '680 g',
    zone: 'freezer',
    level: 'full',
    levelNote: 'Full',
  },
  {
    id: 'lot-2',
    name: 'Ground turkey',
    amount: '454 g',
    zone: 'freezer',
    level: 'full',
    levelNote: 'Full',
  },
  {
    id: 'lot-3',
    name: 'Shrimp',
    amount: '454 g',
    zone: 'freezer',
    level: 'full',
    levelNote: 'Full',
  },
  {
    id: 'lot-4',
    name: 'Blueberries',
    amount: '170 g',
    zone: 'freezer',
    level: 'half',
    levelNote: 'Half',
  },
  {
    id: 'lot-5',
    name: 'Sheet pan veggies (sweet potato & Brussels sprouts)',
    amount: '680 g',
    zone: 'freezer',
    level: 'full',
    levelNote: 'Full',
  },
  {
    id: 'lot-6',
    name: 'Granola',
    amount: '340 g',
    zone: 'pantry',
    level: 'full',
    levelNote: 'Mostly full',
  },
];

/** The two real mangled rows saved silently in Today's flow. */
export const todayMangledLots: ReadonlyArray<PantryLot> = [
  {
    id: 'lot-7',
    name: 'Flour tortilla',
    amount: '10 ea',
    zone: 'pantry',
    level: 'full',
    levelNote: 'Full',
    rawNote: 'Typed "tortilla chips"',
  },
  {
    id: 'lot-8',
    name: 'Frozen corn',
    amount: '340 g',
    zone: 'freezer',
    level: 'full',
    levelNote: 'Full',
    rawNote: 'Typed "popcorn"',
  },
];

/** The two low-confidence entries held for confirmation instead of silently mangled. */
export const reviewMatches: ReadonlyArray<ReviewMatch> = [
  {
    id: 'rev-1',
    raw: 'tortilla chips',
    customName: 'Tortilla chips',
    customZone: 'Pantry',
    matchedName: 'Flour tortilla',
    matchedAmount: '10 ea',
    matchedZone: 'Pantry',
  },
  {
    id: 'rev-2',
    raw: 'popcorn',
    customName: 'Popcorn',
    customZone: 'Pantry',
    matchedName: 'Frozen corn',
    matchedAmount: '340 g',
    matchedZone: 'Freezer',
  },
];

/** Real Fond recipes sorted by pantry readiness (38 total in household cookbook). */
export const recipes: ReadonlyArray<FondRecipe> = [
  {
    id: 'rec-1',
    name: 'Hot Honey Crispy Chicken Sandwiches',
    protein: '53 g P',
    status: 'ready',
    missing: [],
  },
  {
    id: 'rec-2',
    name: 'Blueberry Granola Protein Bowl',
    protein: '42 g P',
    status: 'ready',
    missing: [],
  },
  {
    id: 'rec-3',
    name: 'Garlic Butter Shrimp Pasta',
    protein: '49 g P',
    status: 'close',
    missing: ['Linguine'],
  },
  {
    id: 'rec-4',
    name: 'Smash Burger Bowls',
    protein: '51 g P',
    status: 'close',
    missing: ['Lean ground beef'],
  },
  {
    id: 'rec-5',
    name: 'Creamy Tuscan Chicken Pasta',
    protein: '53 g P',
    status: 'close',
    missing: ['Spinach', 'Sun-dried tomatoes'],
  },
];

export const itemCountLabel = (count: number) => (count === 1 ? '1 item' : `${count} items`);

/** The Fond app shell around a screen at phone and desktop widths. */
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
              'Fond',
            )
        : h.span.class('truncate text-label font-medium text-fg-muted').children(section),
      h.div
        .class('flex items-center gap-2')
        .children(
          button(h, { label: 'Ballot', variant: 'ghost', size: 'sm', onPress: press }),
          button(h, { label: 'Groceries', variant: 'secondary', size: 'sm', onPress: press }),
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
              WebSidebar.sidebarTitle(h).children('Fond'),
            ),
        ),
        WebSidebar.sidebarContent(h).children(
          WebSidebar.sidebarGroup(h).children(
            WebSidebar.sidebarGroupLabel(h).children('Kitchen'),
            WebSidebar.sidebarItem(h, { icon: HomeIcon, label: 'This week', onPress: press }),
            WebSidebar.sidebarItem(h, {
              icon: Package,
              label: 'Pantry',
              active: true,
              onPress: press,
            }),
            WebSidebar.sidebarItem(h, { icon: ChefHat, label: 'Recipes', onPress: press }),
            WebSidebar.sidebarItem(h, { icon: ListChecks, label: 'Meal ballot', onPress: press }),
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
