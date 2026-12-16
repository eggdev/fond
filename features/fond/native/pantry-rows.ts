import * as Messages from '@features/fond/model/fond-messages';
import * as PantryState from '@features/fond/model/pantry-state';
import type { NativeFondH } from '@features/fond/native/confirm';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import * as NativeList from '@repo/design-system/ui/native/list';
import { swipeRow } from '@repo/design-system/ui/native/swipe-row';
import { text } from '@repo/design-system/ui/native/text';
import * as Typography from '@repo/design-system/ui/native/typography';
import type { PantryItem, PantryLevel, PantryStorage } from '@repo/fond/contract/fond';
import { AlertTriangle, Check, PackageX, Pencil, ShoppingCart, Trash2 } from 'lucide';

const LEVEL_BADGE_VARIANT: Readonly<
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

export function reviewCard(h: NativeFondH, items: ReadonlyArray<PantryItem>) {
  const gap = NativeTokens.nativeMetrics.spacing * 2;
  const count = items.length;
  const heading = count === 1 ? 'Confirm 1 uncertain match' : `Confirm ${count} uncertain matches`;

  return NativeCard.card(h, { size: 'sm' }).children(
    h.view.style({ gap }).children(
      Typography.h4(h).children(heading),
      Typography.muted(h).children(
        'Added without changing names. Keep the original name or use the catalog match.',
      ),
      NativeList.list(h).children(
        items.map((item) => {
          const { suggestedItemId: suggestedId, suggestedName } = item;
          return NativeList.listItem(h)
            .key(`native-review-${item.id}`)
            .children(
              h.view.style({ flex: 1, gap }).children(
                h.view
                  .style({
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap,
                  })
                  .children(
                    h.view
                      .style({ flex: 1, minWidth: 0 })
                      .children(text(h).children(`“${item.rawInput}”`)),
                    badge(h, { label: 'Needs review', variant: 'warning-light' }),
                  ),
                typeof suggestedName === 'string' &&
                  Typography.muted(h).children(`Closest catalog match: ${suggestedName}`),
                h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap }).children(
                  button(h, {
                    label: `Keep as ${item.displayName}`,
                    variant: 'secondary',
                    size: 'sm',
                    onPress: Messages.FondMessage.KeptCustomPantryItem({ id: item.id }),
                  }),
                  typeof suggestedId === 'string' &&
                    typeof suggestedName === 'string' &&
                    button(h, {
                      label: `Match ${suggestedName}`,
                      variant: 'outline',
                      size: 'sm',
                      onPress: Messages.FondMessage.ConfirmedPantryMatch({
                        id: item.id,
                        suggestedItemId: suggestedId,
                        suggestedName,
                      }),
                    }),
                  button(h, {
                    accessibleName: `Remove ${item.displayName}`,
                    icon: Trash2,
                    variant: 'ghost',
                    size: 'icon-sm',
                    onPress: Messages.FondMessage.RemovedPantryItem({ id: item.id }),
                  }),
                ),
              ),
            );
        }),
      ),
    ),
  );
}

export function lotSwipeItem(h: NativeFondH, item: PantryItem, showZone: boolean) {
  const gap = NativeTokens.nativeMetrics.spacing * 2;
  const amount = PantryState.formatLotAmount(item);
  const zone = PantryState.ZONE_LABELS[item.storage];
  const levelLabel = PantryState.LEVEL_LABELS[item.level];
  const baseMeta = showZone ? `${amount} · ${zone}` : amount;
  const meta = item.useBy ? `${baseMeta} · Use by ${item.useBy}` : baseMeta;

  return swipeRow(h, {
    key: `native-lot-${item.id}`,
    leadingPrimary: {
      label: 'Low',
      icon: AlertTriangle,
      tone: 'warning',
      onTrigger: Messages.FondMessage.SetPantryLevel({ id: item.id, level: 'low' }),
    },
    leadingSecondary: {
      label: 'Out',
      icon: PackageX,
      tone: 'danger',
      onTrigger: Messages.FondMessage.SetPantryLevel({ id: item.id, level: 'out' }),
    },
    trailingPrimary: {
      label: 'Full',
      icon: Check,
      tone: 'success',
      onTrigger: Messages.FondMessage.SetPantryLevel({ id: item.id, level: 'full' }),
    },
    children: NativeList.listItem(h).children(
      h.view.style({ flex: 1, gap }).children(
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap,
          })
          .children(
            h.view
              .style({ flex: 1, minWidth: 0 })
              .children(text(h).children(item.displayName), Typography.muted(h).children(meta)),
            badge(h, {
              label: levelLabel,
              variant: LEVEL_BADGE_VARIANT[item.level],
            }),
          ),
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap }).children(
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
          button(h, {
            accessibleName: `Remove ${item.displayName}`,
            icon: Trash2,
            variant: 'ghost',
            size: 'icon-sm',
            onPress: Messages.FondMessage.RemovedPantryItem({ id: item.id }),
          }),
        ),
      ),
    ),
  });
}

export function nativeZoneSection(
  h: NativeFondH,
  storage: PantryStorage,
  items: ReadonlyArray<PantryItem>,
) {
  const space = NativeTokens.nativeMetrics.spacing;
  const heading = PantryState.ZONE_LABELS[storage];
  return h.view
    .key(`native-zone-${storage}`)
    .style({ gap: space * 1.5 })
    .children(
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: space,
        })
        .children(
          Typography.h4(h).children(heading),
          Typography.muted(h).children(PantryState.itemCountLabel(items.length)),
        ),
      NativeList.list(h).children(items.map((item) => lotSwipeItem(h, item, false))),
    );
}
