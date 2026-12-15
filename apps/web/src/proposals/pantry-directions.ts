/**
 * Directions A (Receipt stream) and B (Kitchen walk) of the Fond Pantry proposal.
 * Direction C (Recipe radar) lives in pantry-radar.ts.
 */
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { iconButton } from '@repo/design-system/ui/web/icon-button';
import { label as uiLabel } from '@repo/design-system/ui/web/label';
import * as WebList from '@repo/design-system/ui/web/list';
import { screen as uiScreen } from '@repo/design-system/ui/web/screen';
import { select } from '@repo/design-system/ui/web/select';
import * as WebSidebar from '@repo/design-system/ui/web/sidebar';
import { toggleGroup } from '@repo/design-system/ui/web/toggle-group';
import { CircleAlert, Minus, Package, Plus, Snowflake, Utensils } from 'lucide';

import type {
  Content,
  LevelId,
  PantryLot,
  ProposalH,
  Width,
  ZoneId,
} from '@/src/proposals/pantry-parts';
import {
  itemCountLabel,
  lots,
  press,
  reviewMatches,
  shell,
  zoneLabel,
  zones,
} from '@/src/proposals/pantry-parts';
import type { PantryState } from '@/src/proposals/pantry-states';
import {
  appendComposer,
  emptyPantry,
  loadingRows,
  lotRow,
  pantryFailure,
  reviewStrip,
  title,
  titleRow,
} from '@/src/proposals/pantry-states';

const zoneFilters: ReadonlyArray<readonly [id: 'all' | ZoneId, label: string]> = [
  ['all', 'All'],
  ['freezer', 'Freezer'],
  ['fridge', 'Fridge'],
  ['pantry', 'Pantry'],
  ['counter', 'Counter'],
];

const freezerLots = lots.filter((lot) => lot.zone === 'freezer');
const pantryLots = lots.filter((lot) => lot.zone === 'pantry');

function zoneGroup(h: ProposalH, heading: string, items: ReadonlyArray<PantryLot>, prefix: string) {
  return h.div.class('flex flex-col gap-2').children(
    h.div
      .class('flex items-center justify-between gap-2 px-1')
      .children(
        WebSidebar.sidebarGroupLabel(h).children(heading),
        h.span
          .class('text-caption text-fg-muted tabular-nums')
          .children(itemCountLabel(items.length)),
      ),
    WebList.list(h)
      .attr('aria-label', `${heading} pantry items`)
      .children(items.map((lot) => lotRow(h, lot, prefix))),
  );
}

function receiptInventory(h: ProposalH, state: PantryState, prefix: string): Content {
  if (state === 'empty') {
    return emptyPantry(h);
  }
  if (state === 'loading') {
    return loadingRows(h, 'Pantry inventory');
  }
  const grouped = h.div.class('flex flex-col gap-4').children(
    h.div.class('max-w-full overflow-x-auto').children(
      toggleGroup(h, {
        key: `${prefix}-zones`,
        type: 'single',
        variant: 'pill',
        value: 'all',
        onValueChange: () => press,
        attrs: { 'aria-label': 'Filter pantry by storage zone' },
        view: (g) =>
          g
            .root()
            .children(zoneFilters.map(([id, label]) => g.item(id, { label }).children(label))),
      }),
    ),
    zoneGroup(h, 'Freezer', freezerLots, `${prefix}-frz`),
    zoneGroup(h, 'Pantry', pantryLots, `${prefix}-pan`),
  );
  if (state === 'error') {
    return h.div.class('flex flex-col gap-4').children(pantryFailure(h, 'pantry items'), grouped);
  }
  return grouped;
}

/** A: Receipt stream — append-only capture + inline match review above zone-grouped inventory. */
export function receiptDirection(h: ProposalH, width: Width, state: PantryState = 'list') {
  const isLoading = state === 'loading';
  const totalCount = state === 'empty' ? 0 : lots.length + reviewMatches.length;
  const caption =
    state === 'empty'
      ? '0 items · 0 recipes ready'
      : `${itemCountLabel(totalCount)} · 2 recipes ready`;
  const showReview = state === 'list' || state === 'review' || state === 'rejected';
  const screen = uiScreen(h).children(
    titleRow(
      h,
      title(h, 'Pantry', isLoading ? undefined : caption, isLoading),
      state !== 'empty' &&
        !isLoading &&
        badge(h, { label: '2 recipes ready', variant: 'success-light' }),
    ),
    appendComposer(h, `a-add-${width}-${state}`, {
      label: 'Add groceries',
      buttonLabel: 'Add groceries',
      description: 'Appends immediately. Prior entries are never overwritten.',
      rejected: state === 'rejected',
    }),
    showReview && reviewStrip(h),
    receiptInventory(h, state, `a-${width}-${state}`),
  );
  return shell(h, width, 'Pantry', screen);
}

const zoneIcons = {
  freezer: Snowflake,
  fridge: Package,
  pantry: Utensils,
  counter: Package,
} as const;

const levelVariant: globalThis.Record<
  LevelId,
  'success-light' | 'secondary' | 'warning-light' | 'destructive-light'
> = {
  full: 'success-light',
  half: 'secondary',
  low: 'warning-light',
  out: 'destructive-light',
};

type WalkZone = ZoneId | 'review';

function walkRail(h: ProposalH, activeZone: WalkZone) {
  return h.nav
    .attr('aria-label', 'Storage zones')
    .class('hidden w-56 shrink-0 flex-col gap-2 @xl:flex')
    .children(
      WebSidebar.sidebarGroup(h).children(
        WebSidebar.sidebarGroupLabel(h).children('Zones'),
        zones.map((zone) =>
          WebSidebar.sidebarItem(h, {
            key: zone.id,
            icon: zoneIcons[zone.id],
            label: `${zone.label} (${zone.count})`,
            href: `#zone-${zone.id}`,
            active: activeZone === zone.id,
            onPress: press,
          }),
        ),
      ),
      WebSidebar.sidebarGroup(h, { spaced: true }).children(
        WebSidebar.sidebarGroupLabel(h).children('Attention'),
        WebSidebar.sidebarItem(h, {
          key: 'review',
          icon: CircleAlert,
          label: `Needs review (${reviewMatches.length})`,
          href: '#zone-review',
          active: activeZone === 'review',
          onPress: press,
        }),
      ),
    );
}

function phoneZonePicker(h: ProposalH, activeZone: WalkZone, id: string) {
  const allItems = [
    ...zones.map((zone) => ({ value: zone.id, label: `${zone.label} (${zone.count})` })),
    { value: 'review', label: `Needs review (${reviewMatches.length})` },
  ];
  return h.div.class('flex flex-col gap-1.5 @xl:hidden').children(
    uiLabel(h, { htmlFor: id }).children('Storage zone'),
    select(h, {
      key: 'zone-select',
      id,
      items: allItems,
      value: activeZone,
      onValueChange: () => press,
      view: (p) => [
        p.trigger({ attrs: { id } }, p.value()),
        p.content(
          {},
          p.group(
            'zones',
            p.label('zones', {}, 'Zones'),
            ...zones.map((zone) => p.item({ value: zone.id }, `${zone.label} (${zone.count})`)),
          ),
          p.group(
            'attention',
            p.label('attention', {}, 'Attention'),
            p.item({ value: 'review' }, `Needs review (${reviewMatches.length})`),
          ),
        ),
      ],
    }),
  );
}

function stepperRow(h: ProposalH, lot: PantryLot, prefix: string) {
  return WebList.listItem(h)
    .key(`${prefix}-${lot.id}`)
    .children(
      h.div
        .class('flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3 py-2.5')
        .children(
          h.div
            .class('flex min-w-0 flex-1 flex-col gap-0.5')
            .children(
              h.span.class('break-words text-label text-fg').children(lot.name),
              h.span.class('text-caption text-fg-muted tabular-nums').children(lot.amount),
            ),
          h.div.class('flex items-center gap-2').children(
            badge(h, { label: lot.levelNote, variant: levelVariant[lot.level] }),
            iconButton(h, {
              variant: 'outline',
              size: 'xl',
              ariaLabel: `Decrease ${lot.name}`,
              onPress: press,
            }).children(icon(h, { icon: Minus, size: 16 })),
            iconButton(h, {
              variant: 'outline',
              size: 'xl',
              ariaLabel: `Increase ${lot.name}`,
              onPress: press,
            }).children(icon(h, { icon: Plus, size: 16 })),
          ),
        ),
    );
}

function walkZoneFor(state: PantryState): WalkZone {
  if (state === 'review') {
    return 'review';
  }
  return state === 'empty' ? 'fridge' : 'freezer';
}

/** B: Kitchen walk — storage zones in a desktop rail / phone select, step quantities in place. */
export function walkDirection(h: ProposalH, width: Width, state: PantryState = 'list') {
  const activeZone = walkZoneFor(state);
  const heading = activeZone === 'review' ? 'Needs review' : zoneLabel(activeZone);
  const isLoading = state === 'loading';
  const caption =
    activeZone === 'review'
      ? `${reviewMatches.length} uncertain matches`
      : itemCountLabel(activeZone === 'fridge' ? 0 : freezerLots.length);
  const zoneRows = WebList.list(h)
    .attr('aria-label', `${heading} inventory`)
    .children(freezerLots.map((lot) => stepperRow(h, lot, `b-${width}-${state}`)));
  const mainBody = (): Content => {
    if (state === 'review') {
      return reviewStrip(h, 'Resolve uncertain matches');
    }
    if (state === 'empty') {
      return emptyPantry(h, 'Fridge');
    }
    if (state === 'loading') {
      return loadingRows(h, 'Freezer inventory');
    }
    return state === 'error'
      ? h.div.class('flex flex-col gap-4').children(pantryFailure(h, 'freezer items'), zoneRows)
      : zoneRows;
  };
  const screen = uiScreen(h)
    .class('@container')
    .children(
      h.div.class('flex gap-8').children(
        walkRail(h, activeZone),
        h.section.class('flex min-w-0 flex-1 flex-col gap-4').children(
          phoneZonePicker(h, activeZone, `b-zone-${width}-${state}`),
          titleRow(
            h,
            title(h, heading, isLoading ? undefined : caption, isLoading),
            activeZone !== 'review' &&
              button(h, { label: 'Mark checked', variant: 'ghost', size: 'sm', onPress: press }),
          ),
          activeZone !== 'review' &&
            appendComposer(h, `b-add-${width}-${state}`, {
              label: `Add to ${heading}`,
              buttonLabel: `Add to ${heading}`,
              rejected: state === 'rejected',
              rejectedValue: 'Frozen peas',
            }),
          mainBody(),
        ),
      ),
    );
  return shell(h, width, 'Pantry', screen);
}
