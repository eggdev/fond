/**
 * Today's pantry intake flow with real data from nutrition/kitchen/pantry.json.
 * Baseline only: shows the batch-overwrite flaw and silent snack mangling.
 */
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { icon } from '@repo/design-system/ui/web/icon';
import * as WebList from '@repo/design-system/ui/web/list';
import { screen as uiScreen } from '@repo/design-system/ui/web/screen';
import { textArea } from '@repo/design-system/ui/web/text-area';
import * as Typography from '@repo/design-system/ui/web/typography';
import { CircleAlert, PackageOpen } from 'lucide';

import type { Content, PantryLot, ProposalH, Width } from '@/src/proposals/pantry-parts';
import {
  itemCountLabel,
  lots,
  press,
  shell,
  todayMangledLots,
  typed,
  zoneLabel,
} from '@/src/proposals/pantry-parts';

export type TodayState = 'list' | 'empty' | 'error';

const allTodayLots: ReadonlyArray<PantryLot> = [...lots, ...todayMangledLots];

function todayRow(h: ProposalH, lot: PantryLot) {
  const detail = lot.rawNote
    ? `${lot.amount} · ${zoneLabel(lot.zone)} · ${lot.rawNote}`
    : `${lot.amount} · ${zoneLabel(lot.zone)} · ${lot.levelNote}`;
  return WebList.listItem(h)
    .key(`today-${lot.id}`)
    .children(
      h.div
        .class('flex min-w-0 flex-1 items-center justify-between gap-3 py-2.5')
        .children(
          h.div
            .class('flex min-w-0 flex-1 flex-col gap-0.5')
            .children(
              h.span.class('break-words text-label text-fg').children(lot.name),
              h.span.class('text-caption text-fg-muted tabular-nums').children(detail),
            ),
          lot.rawNote !== undefined && badge(h, { label: 'Auto-matched', variant: 'outline' }),
        ),
    );
}

function intakeBox(h: ProposalH, id: string) {
  return WebCard.card(h, { size: 'sm' }).children(
    h.div.class('flex flex-col gap-3').children(
      textArea(h, {
        id,
        label: 'Raw grocery intake',
        description:
          'Pressing Preview replaces any unapplied batch. Ambiguous entries auto-save on Apply.',
        value: 'tortilla chips\npopcorn',
        rows: 3,
        onUpdate: typed,
      }),
      h.div
        .class('flex flex-wrap items-center justify-between gap-2')
        .children(
          h.span
            .class('text-caption text-fg-muted')
            .children('Unapplied preview overwritten: chicken breast, ground turkey'),
          h.div
            .class('flex items-center gap-2')
            .children(
              button(h, { label: 'Preview', variant: 'secondary', size: 'sm', onPress: press }),
              button(h, { label: 'Apply', variant: 'primary', size: 'sm', onPress: press }),
            ),
        ),
    ),
  );
}

function todayBody(h: ProposalH, state: TodayState): Content {
  if (state === 'empty') {
    return emptyState(h, {
      icon: icon(h, { icon: PackageOpen, size: 24 }),
      title: 'No pantry items yet',
      description: 'Paste groceries above, press Preview, then press Apply.',
    });
  }
  return WebList.list(h)
    .attr('aria-label', 'Saved pantry lots')
    .children(allTodayLots.map((lot) => todayRow(h, lot)));
}

export function today(h: ProposalH, width: Width, state: TodayState = 'list') {
  if (state === 'error') {
    return shell(
      h,
      width,
      'Pantry',
      uiScreen(h).children(
        WebAlert.alert(h, {
          variant: 'destructive',
          size: 'sm',
          icon: CircleAlert,
          title: 'Could not load pantry',
          description: 'Reload the page to try again.',
        }),
      ),
    );
  }
  const count = state === 'list' ? allTodayLots.length : 0;
  const screen = uiScreen(h).children(
    h.div
      .class('flex flex-col gap-1')
      .children(
        Typography.h1(h).children('Pantry'),
        h.span
          .class('text-caption text-fg-muted tabular-nums')
          .children(`${itemCountLabel(count)} · saved without match review`),
      ),
    intakeBox(h, `today-intake-${width}-${state}`),
    todayBody(h, state),
  );
  return shell(h, width, 'Pantry', screen);
}
