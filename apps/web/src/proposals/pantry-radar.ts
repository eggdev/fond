/**
 * Direction C (Recipe radar) of the Fond Pantry proposal:
 * leads with the 38 Fond recipes sorted by readiness, with missing ingredients
 * checkable to add straight into the household pantry.
 */
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCheckbox from '@repo/design-system/ui/web/checkbox';
import { emptyState } from '@repo/design-system/ui/web/empty-state';
import { icon } from '@repo/design-system/ui/web/icon';
import * as WebList from '@repo/design-system/ui/web/list';
import { screen as uiScreen } from '@repo/design-system/ui/web/screen';
import * as WebSidebar from '@repo/design-system/ui/web/sidebar';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import { tabs } from '@repo/design-system/ui/web/tabs';
import { ChefHat, CircleAlert } from 'lucide';

import type { FondRecipe, ProposalH, Width } from '@/src/proposals/pantry-parts';
import {
  itemCountLabel,
  lots,
  press,
  recipes,
  reviewMatches,
  shell,
  zoneLabel,
} from '@/src/proposals/pantry-parts';
import type { PantryState } from '@/src/proposals/pantry-states';
import { pantryFailure, reviewStrip, title, titleRow } from '@/src/proposals/pantry-states';

const readyRecipes = recipes.filter((recipe) => recipe.status === 'ready');
const closeRecipes = recipes.filter((recipe) => recipe.status === 'close');

function readyRow(h: ProposalH, recipe: FondRecipe) {
  return WebList.listItem(h)
    .key(recipe.id)
    .children(
      h.div
        .class('flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3 py-2.5')
        .children(
          h.div
            .class('flex min-w-0 flex-1 flex-col gap-0.5')
            .children(
              h.span.class('break-words text-label text-fg').children(recipe.name),
              h.span.class('text-caption text-fg-muted tabular-nums').children(recipe.protein),
            ),
          badge(h, { label: 'Ready now', variant: 'success-light' }),
        ),
    );
}

function closeRow(h: ProposalH, recipe: FondRecipe, prefix: string) {
  const awayLabel = recipe.missing.length === 1 ? '1 away' : `${recipe.missing.length} away`;
  return WebList.listItem(h)
    .key(`${prefix}-${recipe.id}`)
    .children(
      h.div.class('flex min-w-0 flex-1 flex-col gap-2.5 py-2.5').children(
        h.div
          .class('flex flex-wrap items-center justify-between gap-2')
          .children(
            h.div
              .class('flex min-w-0 flex-1 flex-col gap-0.5')
              .children(
                h.span.class('break-words text-label text-fg').children(recipe.name),
                h.span.class('text-caption text-fg-muted tabular-nums').children(recipe.protein),
              ),
            badge(h, { label: awayLabel, variant: 'outline' }),
          ),
        h.div.class('flex flex-wrap items-center gap-3').children(
          recipe.missing.map((ingredient) =>
            WebCheckbox.checkbox(h, {
              key: `${prefix}-${recipe.id}-${ingredient}`,
              label: `Add ${ingredient}`,
              checked: ingredient === 'Linguine',
              onCheckedChange: () => press,
            }),
          ),
        ),
      ),
    );
}

function radarLoading(h: ProposalH) {
  return WebList.list(h)
    .attr('aria-busy', 'true')
    .attr('aria-label', 'Recipe readiness')
    .children(
      ['w-3/4', 'w-2/3', 'w-4/5', 'w-1/2'].map((width) =>
        WebList.listItem(h)
          .key(width)
          .children(
            h.div
              .class('flex flex-1 flex-col items-start gap-2 py-3')
              .children(
                skeleton(h, { height: 4, className: width }),
                skeleton(h, { height: 3, width: 20 }),
              ),
          ),
      ),
    );
}

function staplesPanel(h: ProposalH) {
  return h.div.class('flex flex-col gap-4 pt-4').children(
    reviewStrip(h),
    h.div.class('flex flex-col gap-2').children(
      WebSidebar.sidebarGroupLabel(h).children('Confirmed staples'),
      WebList.list(h)
        .attr('aria-label', 'Confirmed pantry staples')
        .children(
          lots.map((lot) =>
            WebList.listItem(h)
              .key(`c-staple-${lot.id}`)
              .children(
                h.div
                  .class('flex min-w-0 flex-1 items-center justify-between gap-3 py-2.5')
                  .children(
                    h.div
                      .class('flex min-w-0 flex-1 flex-col gap-0.5')
                      .children(
                        h.span.class('break-words text-label text-fg').children(lot.name),
                        h.span
                          .class('text-caption text-fg-muted tabular-nums')
                          .children(`${lot.amount} · ${zoneLabel(lot.zone)}`),
                      ),
                    badge(h, { label: lot.levelNote, variant: 'outline' }),
                  ),
              ),
          ),
        ),
    ),
  );
}

function recipesPanel(h: ProposalH, state: PantryState, prefix: string) {
  if (state === 'empty') {
    return h.div.class('pt-4').children(
      emptyState(h, {
        icon: icon(h, { icon: ChefHat, size: 24 }),
        title: 'No recipes match your pantry yet',
        description:
          'Check off missing ingredients below or switch to Pantry staples to stock your kitchen.',
      }),
    );
  }
  if (state === 'loading') {
    return h.div.class('pt-4').children(radarLoading(h));
  }
  const addBar = h.div.class('flex flex-col gap-3').children(
    h.div
      .class('flex flex-wrap items-center justify-between gap-3')
      .children(
        h.span.class('text-caption text-fg-muted tabular-nums').children('1 ingredient checked'),
        button(h, { label: 'Add checked to pantry', variant: 'primary', onPress: press }),
      ),
    state === 'rejected' &&
      WebAlert.alert(h, {
        variant: 'destructive',
        size: 'sm',
        icon: CircleAlert,
        title: 'Could not add Linguine to pantry',
        description: 'Your selection is still checked. Try again with Add checked to pantry.',
      }),
  );
  const content = h.div.class('flex flex-col gap-5 pt-4').children(
    addBar,
    h.div.class('flex flex-col gap-2').children(
      h.div
        .class('flex items-center justify-between gap-2 px-1')
        .children(
          WebSidebar.sidebarGroupLabel(h).children('Ready now'),
          h.span
            .class('text-caption text-fg-muted tabular-nums')
            .children(`${readyRecipes.length} of 38`),
        ),
      WebList.list(h)
        .attr('aria-label', 'Ready Fond recipes')
        .children(readyRecipes.map((recipe) => readyRow(h, recipe))),
    ),
    h.div.class('flex flex-col gap-2').children(
      h.div
        .class('flex items-center justify-between gap-2 px-1')
        .children(
          WebSidebar.sidebarGroupLabel(h).children('1–2 ingredients away'),
          h.span
            .class('text-caption text-fg-muted tabular-nums')
            .children(`${closeRecipes.length} recipes`),
        ),
      WebList.list(h)
        .attr('aria-label', 'Almost ready Fond recipes')
        .children(closeRecipes.map((recipe) => closeRow(h, recipe, prefix))),
    ),
  );
  if (state === 'error') {
    return h.div
      .class('flex flex-col gap-4 pt-4')
      .children(pantryFailure(h, 'recipe matches'), content);
  }
  return content;
}

/** C: Recipe radar — leads with Fond recipes sorted by readiness, staples in a secondary tab. */
export function radarDirection(h: ProposalH, width: Width, state: PantryState = 'list') {
  const isLoading = state === 'loading';
  const activeTab = state === 'review' ? 'staples' : 'recipes';
  const totalStaples = lots.length + reviewMatches.length;
  const caption =
    state === 'empty'
      ? '38 Fond recipes · 0 ready now'
      : `38 Fond recipes · ${readyRecipes.length} ready now`;
  const screen = uiScreen(h).children(
    titleRow(
      h,
      title(h, 'Pantry', isLoading ? undefined : caption, isLoading),
      state !== 'empty' &&
        !isLoading &&
        button(h, { label: 'Review 2 snacks', variant: 'ghost', size: 'sm', onPress: press }),
    ),
    tabs(h, {
      key: `c-tabs-${width}-${state}`,
      value: activeTab,
      onSelect: () => press,
      tabs: [
        {
          value: 'recipes',
          label: 'Recipes (38)',
          content: recipesPanel(h, state, `c-${width}-${state}`),
        },
        {
          value: 'staples',
          label: `Pantry staples (${itemCountLabel(totalStaples)})`,
          content: staplesPanel(h),
        },
      ],
    }),
  );
  return shell(h, width, 'Pantry', screen);
}
