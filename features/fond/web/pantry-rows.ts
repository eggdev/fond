import * as Messages from '@features/fond/model/fond-messages';
import type { FondMessageType } from '@features/fond/model/fond-messages';
import * as PantryState from '@features/fond/model/pantry-state';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { icon } from '@repo/design-system/ui/web/icon';
import { iconButton } from '@repo/design-system/ui/web/icon-button';
import * as WebList from '@repo/design-system/ui/web/list';
import { sectionHeader } from '@repo/design-system/ui/web/section-header';
import * as WebSidebar from '@repo/design-system/ui/web/sidebar';
import type { PantryItem, PantryLevel, PantryStorage } from '@repo/fond/contract/fond';
import type { Html } from 'effect/ui/html';
import { Pencil, ShoppingCart, Trash2 } from 'lucide';

type FondH = Html.H<FondMessageType>;

const LEVEL_VARIANT: Readonly<
  globalThis.Record<
    PantryLevel,
    'success-light' | 'secondary' | 'warning-light' | 'destructive-light'
  >
> = {
  full: 'success-light',
  mostly: 'success-light',
  half: 'secondary',
  low: 'warning-light',
  out: 'destructive-light',
};

function reviewRow(h: FondH, item: PantryItem) {
  const { suggestedItemId: suggestedId, suggestedName } = item;
  return WebList.listItem(h)
    .key(`review-${item.id}`)
    .children(
      h.div.class('flex min-w-0 flex-1 flex-col gap-2 py-2.5').children(
        h.div
          .class('flex flex-wrap items-center justify-between gap-2')
          .children(
            h.span
              .class('break-words text-label font-medium text-fg')
              .children(`“${item.rawInput}”`),
            badge(h, { label: 'Needs review', variant: 'warning-light' }),
          ),
        typeof suggestedName === 'string' &&
          h.span
            .class('break-words text-caption text-fg-muted')
            .children(
              `Closest catalog match: ${suggestedName} (${PantryState.ZONE_LABELS[item.storage]})`,
            ),
        h.div.class('flex flex-wrap items-center gap-2').children(
          button(h, {
            label: 'Keep custom',
            accessibleName: `Keep custom ${item.displayName}`,
            variant: 'secondary',
            size: 'sm',
            onPress: Messages.FondMessage.KeptCustomPantryItem({ id: item.id }),
          }),
          typeof suggestedId === 'string' &&
            typeof suggestedName === 'string' &&
            button(h, {
              label: 'Use catalog match',
              accessibleName: `Use catalog match ${suggestedName}`,
              variant: 'outline',
              size: 'sm',
              onPress: Messages.FondMessage.ConfirmedPantryMatch({
                id: item.id,
                suggestedItemId: suggestedId,
                suggestedName,
              }),
            }),
          iconButton(h, {
            variant: 'ghost',
            size: 'sm',
            ariaLabel: `Remove ${item.displayName}`,
            onPress: Messages.FondMessage.RemovedPantryItem({ id: item.id }),
          }).children(icon(h, { icon: Trash2, size: 16 })),
        ),
      ),
    );
}

export function reviewStrip(h: FondH, items: ReadonlyArray<PantryItem>) {
  const count = items.length;
  const title = count === 1 ? 'Confirm 1 uncertain match' : `Confirm ${count} uncertain matches`;
  return WebCard.card(h, { size: 'sm' }).children(
    h.div.class('flex flex-col gap-3').children(
      sectionHeader(h, {
        size: 'sm',
        title,
        description: 'Added to your pantry without changing names. Choose how to store each item.',
      }),
      WebList.list(h)
        .attr('aria-label', 'Uncertain pantry matches')
        .children(items.map((item) => reviewRow(h, item))),
    ),
  );
}

export function lotRow(h: FondH, item: PantryItem, showZone: boolean) {
  const amount = PantryState.formatLotAmount(item);
  const levelLabel = PantryState.LEVEL_LABELS[item.level];
  const baseMeta = showZone ? `${amount} · ${PantryState.ZONE_LABELS[item.storage]}` : amount;
  const meta = item.useBy ? `${baseMeta} · Use by ${item.useBy}` : baseMeta;

  return WebList.listItem(h)
    .key(`lot-${item.id}`)
    .children(
      h.div
        .class(
          'flex min-w-0 flex-1 flex-col items-start gap-2.5 py-2.5 @md:flex-row @md:items-center @md:justify-between',
        )
        .children(
          h.div
            .class('flex min-w-0 flex-1 flex-col gap-0.5')
            .children(
              h.div
                .class('flex flex-wrap items-center gap-2')
                .children(
                  h.span
                    .class('break-words text-label font-medium text-fg')
                    .children(item.displayName),
                  badge(h, { label: levelLabel, variant: LEVEL_VARIANT[item.level] }),
                  item.matchStatus === 'custom' &&
                    badge(h, { label: 'Custom', variant: 'outline' }),
                ),
              h.span.class('text-caption text-fg-muted tabular-nums').children(meta),
            ),
          h.div.class('flex flex-wrap items-center gap-1.5').children(
            button(h, {
              label: '+ Shop',
              accessibleName: `Add ${item.displayName} to shopping list`,
              icon: ShoppingCart,
              variant: 'outline',
              size: 'sm',
              onPress: Messages.FondMessage.QuickAddPantryToShopping({
                name: item.displayName,
                unit: item.unit,
                amount: item.amount,
              }),
            }),
            button(h, {
              label: 'Edit',
              accessibleName: `Edit ${item.displayName}`,
              icon: Pencil,
              variant: 'ghost',
              size: 'sm',
              onPress: Messages.FondMessage.OpenedPantryEditor({ id: item.id }),
            }),
            iconButton(h, {
              variant: 'ghost',
              size: 'sm',
              ariaLabel: `Remove ${item.displayName}`,
              onPress: Messages.FondMessage.RemovedPantryItem({ id: item.id }),
            }).children(icon(h, { icon: Trash2, size: 16 })),
          ),
        ),
    );
}

export function zoneSection(h: FondH, storage: PantryStorage, items: ReadonlyArray<PantryItem>) {
  const heading = PantryState.ZONE_LABELS[storage];
  return h.div
    .key(`zone-${storage}`)
    .class('flex flex-col gap-2')
    .children(
      h.div
        .class('flex items-center justify-between gap-2 px-1')
        .children(
          WebSidebar.sidebarGroupLabel(h).children(heading),
          h.span
            .class('text-caption text-fg-muted tabular-nums')
            .children(PantryState.itemCountLabel(items.length)),
        ),
      WebList.list(h)
        .attr('aria-label', `${heading} pantry items`)
        .children(items.map((item) => lotRow(h, item, false))),
    );
}
