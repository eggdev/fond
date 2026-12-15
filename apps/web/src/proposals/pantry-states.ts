/**
 * Shared pieces for the Fond Pantry proposal: title, append-only composer,
 * inline match review strip, dense inventory rows, and loading/empty/error states.
 */
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { field } from '@repo/design-system/ui/web/field';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import * as WebList from '@repo/design-system/ui/web/list';
import { sectionHeader } from '@repo/design-system/ui/web/section-header';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import { toggleGroup } from '@repo/design-system/ui/web/toggle-group';
import * as Typography from '@repo/design-system/ui/web/typography';
import { CircleAlert, PackageOpen } from 'lucide';

import type {
  Content,
  LevelId,
  PantryLot,
  ProposalH,
  ReviewMatch,
} from '@/src/proposals/pantry-parts';
import { press, reviewMatches, typed, zoneLabel } from '@/src/proposals/pantry-parts';

export type PantryState = 'list' | 'review' | 'empty' | 'loading' | 'error' | 'rejected';

const levels: ReadonlyArray<readonly [id: LevelId, label: string]> = [
  ['full', 'Full'],
  ['half', 'Half'],
  ['low', 'Low'],
  ['out', 'Out'],
];

/** Screen heading with tabular-nums caption count (never a small badge) and fixed-height loading slot. */
export function title(h: ProposalH, text: string, caption?: string, loading = false) {
  const meta = () => {
    if (loading) {
      return skeleton(h, { height: 4.5, width: 32 });
    }
    if (caption !== undefined) {
      return h.span.class('shrink-0 text-caption text-fg-muted tabular-nums').children(caption);
    }
    return h.span.attr('aria-hidden', 'true').class('inline-block h-4.5 w-24');
  };
  return h.div
    .class('flex min-w-0 flex-1 flex-col gap-1')
    .children(h.div.class('min-w-0 break-words').children(Typography.h1(h).children(text)), meta());
}

export function titleRow(h: ProposalH, heading: Content, action?: Content) {
  return h.div
    .class('flex items-start justify-between gap-3')
    .children(heading, action !== undefined && h.div.class('shrink-0').children(action));
}

/**
 * Append-only capture bar: the screen's one primary action.
 * Never overwrites prior items; on refusal, keeps the typed entry in the field.
 */
export function appendComposer(
  h: ProposalH,
  id: string,
  options: {
    readonly label: string;
    readonly buttonLabel: string;
    readonly description?: string;
    readonly rejected?: boolean;
    readonly rejectedValue?: string;
  },
) {
  const row = h.div.class('flex items-end gap-2').children(
    h.div.class('min-w-0 flex-1').children(
      field(h, {
        label: options.label,
        htmlFor: id,
        description: options.description,
        children: input(h)
          .attr('type', 'text')
          .attr('maxlength', '240')
          .attr('placeholder', 'e.g. chicken breast, blueberries, granola')
          .value(
            options.rejected === true ? (options.rejectedValue ?? 'Greek yogurt, oat milk') : '',
          )
          .on('input', typed),
      }),
    ),
    button(h, { label: options.buttonLabel, variant: 'primary', onPress: press }),
  );
  if (options.rejected !== true) {
    return row;
  }
  return h.div.class('flex flex-col gap-3').children(
    row,
    WebAlert.alert(h, {
      variant: 'destructive',
      size: 'sm',
      icon: CircleAlert,
      title: 'Could not add groceries',
      description: `Your entry is still in the field. Try again with ${options.buttonLabel}.`,
    }),
  );
}

/** One low-confidence match row with explicit Keep custom vs Use catalog match actions. */
function reviewRow(h: ProposalH, entry: ReviewMatch) {
  return WebList.listItem(h)
    .key(entry.id)
    .children(
      h.div.class('flex min-w-0 flex-1 flex-col gap-2 py-2.5').children(
        h.div
          .class('flex flex-wrap items-center justify-between gap-2')
          .children(
            h.span.class('text-label font-medium text-fg').children(`“${entry.raw}”`),
            badge(h, { label: 'Needs review', variant: 'warning-light' }),
          ),
        h.span
          .class('text-caption text-fg-muted')
          .children(
            `Closest catalog match: ${entry.matchedName} (${entry.matchedAmount}, ${entry.matchedZone})`,
          ),
        h.div.class('flex flex-wrap items-center gap-2').children(
          button(h, {
            label: `Keep as ${entry.customName}`,
            variant: 'secondary',
            size: 'sm',
            onPress: press,
          }),
          button(h, {
            label: `Match ${entry.matchedName}`,
            variant: 'outline',
            size: 'sm',
            onPress: press,
          }),
        ),
      ),
    );
}

/** Inline strip holding low-confidence matches so snacks are never silently overwritten. */
export function reviewStrip(h: ProposalH, headingText = 'Confirm 2 uncertain matches') {
  return WebCard.card(h, { size: 'sm' }).children(
    h.div.class('flex flex-col gap-3').children(
      sectionHeader(h, {
        size: 'sm',
        title: headingText,
        description: 'Added to your queue without changing names. Choose how to store each item.',
      }),
      WebList.list(h)
        .attr('aria-label', 'Uncertain pantry matches')
        .children(reviewMatches.map((entry) => reviewRow(h, entry))),
    ),
  );
}

/** Dense inventory row with wrapping title, tabular-nums quantity, and instant level pills. */
export function lotRow(h: ProposalH, lot: PantryLot, keyPrefix: string, showZone = false) {
  const meta = showZone
    ? `${lot.amount} · ${zoneLabel(lot.zone)} · ${lot.levelNote}`
    : `${lot.amount} · ${lot.levelNote}`;
  return WebList.listItem(h)
    .key(`${keyPrefix}-${lot.id}`)
    .class('@container')
    .children(
      h.div
        .class(
          'flex min-w-0 flex-1 flex-col items-start gap-2.5 py-2.5 @md:flex-row @md:items-center @md:justify-between',
        )
        .children(
          h.div
            .class('flex min-w-0 flex-1 flex-col gap-0.5')
            .children(
              h.span.class('break-words text-label text-fg').children(lot.name),
              h.span.class('text-caption text-fg-muted tabular-nums').children(meta),
            ),
          toggleGroup(h, {
            key: `${keyPrefix}-level-${lot.id}`,
            type: 'single',
            variant: 'pill',
            value: lot.level,
            onValueChange: () => press,
            attrs: { 'aria-label': `Level for ${lot.name}` },
            view: (g) =>
              g.root().children(levels.map(([id, label]) => g.item(id, { label }).children(label))),
          }),
        ),
    );
}

const skeletonWidths = ['w-3/4', 'w-1/2', 'w-2/3', 'w-2/5'] as const;

/** Skeleton rows matching the shape of the bordered lot list. */
export function loadingRows(h: ProposalH, label: string) {
  return WebList.list(h)
    .attr('aria-busy', 'true')
    .attr('aria-label', label)
    .children(
      skeletonWidths.map((width) =>
        WebList.listItem(h)
          .key(width)
          .children(
            h.div
              .class('flex flex-1 flex-col items-start gap-2 py-3')
              .children(
                skeleton(h, { height: 4, className: width }),
                skeleton(h, { height: 3, width: 24 }),
              ),
          ),
      ),
    );
}

/** Failed read alert: keeps cached inventory visible below and gives a clear next step. */
export function pantryFailure(h: ProposalH, what: string) {
  return h.div.class('flex flex-col items-start gap-3').children(
    WebAlert.alert(h, {
      variant: 'destructive',
      size: 'sm',
      icon: CircleAlert,
      title: `Could not refresh ${what}`,
      description: `Showing the ${what} saved on this device. Check your connection and try again.`,
    }),
    button(h, { label: 'Try again', variant: 'secondary', size: 'sm', onPress: press }),
  );
}

/** Honest empty state with icon, reason, and clear direction. */
export function emptyPantry(h: ProposalH, zoneName?: string) {
  return emptyState(h, {
    icon: icon(h, { icon: PackageOpen, size: 24 }),
    title: zoneName ? `Nothing in ${zoneName} yet` : 'Your pantry is empty',
    description: zoneName
      ? `Add groceries above to stock ${zoneName} and unlock matching Fond recipes.`
      : 'Add groceries above as bags come in. Each entry appends to your household pantry.',
  });
}
