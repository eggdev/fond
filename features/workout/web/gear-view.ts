import * as GearCatalog from '@features/workout/model/gear-catalog';
import type { GearCatalogItem } from '@features/workout/model/gear-catalog';
import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import { webAthPackageCard } from '@features/workout/web/ath-package-card';
import { webHeartRateSettingsCard } from '@features/workout/web/hr-settings-card';
import { studioThemeButton } from '@features/workout/web/studio-theme-button';
import { workoutHistory } from '@features/workout/web/workout-history';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { iconButton } from '@repo/design-system/ui/web/icon-button';
import * as WebList from '@repo/design-system/ui/web/list';
import { progress } from '@repo/design-system/ui/web/progress';
import { sectionHeader } from '@repo/design-system/ui/web/section-header';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as Typography from '@repo/design-system/ui/web/typography';
import * as Workspace from '@repo/design-system/ui/web/workspace';
import type { Html } from 'effect/ui/html';
import { ArrowLeft, HeartPulse, Minus, Plus } from 'lucide';

const { Message } = WorkoutModel;

function streakPanel<M>(
  h: Html.H<M>,
  streak: DerivedWorkoutView['streak'],
  notice: string | null,
  onLog: M,
) {
  return h.section
    .class(
      'grid overflow-hidden rounded-surface border border-line bg-surface-raised shadow-card @4xl:grid-cols-5',
    )
    .children(
      h.div.class('flex flex-col justify-center gap-4 p-5 @4xl:col-span-3 @4xl:p-6').children(
        Typography.h2(h).children('Earned short sessions & streak'),
        h.dl.class('grid grid-cols-3 gap-3').children(
          [
            { label: 'In a row', value: String(streak.consecutive) },
            { label: 'Short passes', value: `${streak.tokens}/${streak.maxTokens}` },
            { label: 'Workouts logged', value: String(streak.totalCompleted) },
          ].map(({ label, value }) =>
            h.div
              .key(label)
              .class('flex min-w-0 flex-col gap-1')
              .children(
                h.dt.class('min-h-10 text-caption text-fg-muted @xl:min-h-5').children(label),
                h.dd
                  .class(
                    'text-heading font-semibold tracking-display text-fg tabular-nums @xl:text-display',
                  )
                  .children(value),
              ),
          ),
        ),
        progress(h, {
          label: 'Progress toward the next short pass',
          value: streak.towardNext,
          max: streak.perToken,
          size: 'sm',
        }),
        Typography.muted(h).children(
          `Complete ${streak.perToken} scheduled workouts in a row to earn a short pass. Bank up to ${streak.maxTokens}.`,
        ),
      ),
      h.div
        .class(
          'flex min-w-0 flex-col items-start justify-center gap-3 border-t border-line bg-surface p-5 @4xl:col-span-2 @4xl:border-t-0 @4xl:border-l @4xl:p-6',
        )
        .children(
          button(h, {
            label: 'Log Apple Health active day',
            variant: 'primary',
            size: 'sm',
            className: 'max-w-full',
            icon: HeartPulse,
            onPress: onLog,
          }),
          h.div
            .attr('role', 'status')
            .class('min-h-12 text-label text-fg-muted')
            .children(
              notice ??
                `${streak.towardNext} of ${streak.perToken} workouts toward your next short pass.`,
            ),
        ),
    );
}

function equipmentList<M>(
  h: Html.H<M>,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const equipmentMap = Helpers.equipmentFromRecords(derived.snapshot?.equipment ?? []);
  const gearRow = (gear: GearCatalogItem) => {
    const spec = equipmentMap[gear.item];
    const count = spec?.count ?? 0;
    const enabled = count > 0;
    const weights = spec?.weightsLb ?? gear.defaultWeightsLb;
    const note = spec?.note ?? gear.defaultNote;
    const update = (nextCount: number) =>
      mapMsg(
        Message.UpdatedEquipment({
          item: gear.item,
          count: nextCount,
          weightsJson: JSON.stringify(weights),
          note,
        }),
      );
    return WebList.listItem(h)
      .key(gear.item)
      .children(
        h.div
          .class('flex w-full min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2')
          .children(
            h.div.class('flex min-w-0 flex-1 basis-40 flex-col gap-1 wrap-anywhere').children(
              switchControl(h, {
                label: gear.label,
                checked: enabled,
                onToggle: (checked) => update(checked ? Math.max(1, gear.defaultCount) : 0),
              }),
              Typography.muted(h, { className: 'tabular-nums' }).children(
                weights.length > 0 ? `${note} · ${weights.join(', ')} lb` : note,
              ),
            ),
            enabled &&
              h.div.class('ml-auto flex shrink-0 items-center gap-1').children(
                iconButton(h, {
                  ariaLabel: `Decrease ${gear.label}`,
                  variant: 'outline',
                  size: 'xl',
                  onPress: update(Math.max(0, count - 1)),
                }).children(icon(h, { icon: Minus, size: 16 })),
                h.span
                  .attr('role', 'status')
                  .class('min-w-6 text-center text-label font-medium tabular-nums')
                  .children(String(count)),
                iconButton(h, {
                  ariaLabel: `Increase ${gear.label}`,
                  variant: 'outline',
                  size: 'xl',
                  onPress: update(count + 1),
                }).children(icon(h, { icon: Plus, size: 16 })),
              ),
          ),
      );
  };
  const split = Math.ceil(GearCatalog.GEAR_CATALOG.length / 2);
  return h.section.class('flex min-w-0 flex-col gap-3').children(
    sectionHeader(h, {
      title: 'Household gear',
      description:
        'Everyone in your household shares this list. Fond uses it to plan your workouts.',
    }),
    h.div
      .class('grid grid-cols-1 items-start gap-3 @4xl:grid-cols-2')
      .children(
        WebList.list(h).children(GearCatalog.GEAR_CATALOG.slice(0, split).map(gearRow)),
        WebList.list(h).children(GearCatalog.GEAR_CATALOG.slice(split).map(gearRow)),
      ),
  );
}

export function gearView<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { snapshot, streak } = derived;
  return h.div
    .attr('data-studio-theme', model.studioDark ? 'nocturne' : 'sunlit')
    .class('@container w-full min-w-0 text-fg')
    .children(
      Workspace.collection(h, {
        title: 'Gear & streak',
        action: h.div.class('ml-auto flex items-center gap-2').children(
          button(h, {
            label: 'Back to Today',
            variant: 'secondary',
            size: 'sm',
            icon: ArrowLeft,
            onPress: mapMsg(Message.SwitchedView({ mode: 'today' })),
          }),
          studioThemeButton(h, model.studioDark, mapMsg(Message.ToggledStudioTheme())),
        ),
        children: h.div.class('flex min-w-0 flex-col gap-6 pt-3').children(
          model.errorMessage !== null &&
            WebAlert.alert(h, {
              variant: 'destructive',
              size: 'sm',
              description: model.errorMessage,
            }),
          derived.loading
            ? h.div
                .attr('role', 'status')
                .class('flex flex-col gap-6')
                .children(
                  h.span.class('sr-only').children('Loading gear and streak…'),
                  skeleton(h, { height: 48 }),
                  skeleton(h, { height: 80 }),
                )
            : h.div.class('flex min-w-0 flex-col gap-6').children(
                streakPanel(
                  h,
                  streak,
                  model.statusNotice,
                  mapMsg(Message.ClickedHealthActiveDay()),
                ),
                webHeartRateSettingsCard(h, model, derived, mapMsg),
                webAthPackageCard(h, model, derived, mapMsg),
                equipmentList(h, derived, mapMsg),
                workoutHistory(h, snapshot?.sessions ?? [], model.historyPage, (page) =>
                  mapMsg(Message.ChangedHistoryPage({ page })),
                ),
              ),
        ),
      }),
    );
}
