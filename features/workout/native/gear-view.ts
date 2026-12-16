import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import { nativeAddGearSheet } from '@features/workout/native/gear-add-sheet';
import { nativeGearEditorSheet } from '@features/workout/native/gear-editor-sheet';
import { nativeDestinations } from '@features/workout/native/nav';
import * as NativeMotion from '@repo/design-system/ui/native-motion';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import { emptyState } from '@repo/design-system/ui/native/empty-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { iconButton } from '@repo/design-system/ui/native/icon-button';
import { screen } from '@repo/design-system/ui/native/screen';
import { textField } from '@repo/design-system/ui/native/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as Workspace from '@repo/design-system/ui/native/workspace';
import { Check, ChevronDown, ChevronUp, Minus, Plus, SlidersHorizontal } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

function buildGymSubtitle(activeItems: ReadonlyArray<Helpers.GearDisplayEntry>): string {
  let maxLoad = 0;
  for (const entry of activeItems) {
    for (const weight of entry.weightsLb) {
      if (weight > maxLoad) {
        maxLoad = weight;
      }
    }
  }
  const parts: string[] = [
    `${activeItems.length} in your gym`,
    ...(maxLoad > 0 ? [`Up to ${maxLoad} lb`] : []),
    ...(activeItems.some((item) => item.item === 'bike_erg') ? ['Peloton synced'] : []),
  ];
  return parts.join(' · ');
}

function renderInlineEditor<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  gear: Helpers.GearDisplayEntry,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const weightsJson = JSON.stringify(gear.weightsLb);
  const showWeights = Helpers.supportsWeights(gear.item, gear.weightsLb);
  const selected = new Set(gear.weightsLb);
  const allWeights = [
    ...new Set([...Helpers.WEIGHT_INCREMENT_OPTIONS, ...gear.weightsLb]),
  ].toSorted((a, b) => a - b);

  const toggleWeight = (lb: number) => {
    const next = selected.has(lb)
      ? gear.weightsLb.filter((v) => v !== lb)
      : [...gear.weightsLb, lb].toSorted((a, b) => a - b);
    return Message.UpdatedEquipment({
      item: gear.item,
      count: Math.max(1, gear.count),
      weightsJson: JSON.stringify(next),
      note: gear.note,
    });
  };

  return h.view
    .style({
      backgroundColor: t.surfaceRaised,
      borderRadius: m.radiusControl,
      borderWidth: m.hairline,
      borderColor: t.line,
      paddingHorizontal: m.spacing * 3,
      paddingVertical: m.spacing * 3,
      gap: m.spacing * 3,
    })
    .pipe(
      NativeMotion.springEnter({
        reducedMotion: t.reducedMotion,
        fromY: -6,
        stiffness: 380,
        damping: 30,
      }),
    )
    .children(
      h.view.style({ gap: m.spacing * 1.5 }).children(
        Typography.muted(h).children('Style'),
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 1.5 }).children(
          gear.styleOptions.map((styleOption) => {
            const isSelected = gear.style === styleOption;
            return button(h, {
              label: styleOption,
              variant: isSelected ? 'outline' : 'ghost',
              size: 'sm',
              ...(isSelected ? { icon: Check } : {}),
              onPress: mapMsg(
                Message.UpdatedEquipment({
                  item: gear.item,
                  count: Math.max(1, gear.count),
                  weightsJson,
                  note: Helpers.formatGearNote(styleOption, gear.detailNote),
                }),
              ),
            }).key(`inline-style-${styleOption}`);
          }),
        ),
      ),
      showWeights &&
        h.view.style({ gap: m.spacing * 2 }).children(
          Typography.muted(h).children('Weights (lb)'),
          h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 1.5 }).children(
            allWeights.map((lb) => {
              const isSelected = selected.has(lb);
              return button(h, {
                label: `${lb}`,
                accessibleName: `${lb} lb`,
                variant: isSelected ? 'outline' : 'ghost',
                size: 'sm',
                ...(isSelected ? { icon: Check } : {}),
                onPress: mapMsg(toggleWeight(lb)),
              }).key(`inline-w-${lb}`);
            }),
          ),
          h.view
            .style({ flexDirection: 'row', alignItems: 'flex-end', gap: m.spacing * 2 })
            .children(
              h.view.style({ flex: 1 }).children(
                textField(h, {
                  label: 'Custom weight (lb)',
                  value: model.gearCustomWeightInput,
                  onUpdate: (text) => mapMsg(Message.UpdatedGearCustomWeight({ text })),
                })
                  .prop('placeholder', 'e.g. 17.5')
                  .prop('keyboardType', 'decimal-pad'),
              ),
              button(h, {
                label: 'Add',
                variant: 'secondary',
                size: 'sm',
                icon: Plus,
                disabled: model.gearCustomWeightInput.trim().length === 0,
                onPress: mapMsg(
                  Message.SubmittedGearCustomWeight({
                    item: gear.item,
                    count: Math.max(1, gear.count),
                    currentWeights: [...gear.weightsLb],
                    note: gear.note,
                  }),
                ),
              }),
            ),
        ),
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: m.spacing * 2,
          borderTopWidth: m.hairline,
          borderTopColor: t.line,
        })
        .children(
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing * 2 }).children(
            iconButton(h, {
              variant: 'outline',
              size: 'sm',
              ariaLabel: `Decrease ${gear.label}`,
              onPress: mapMsg(
                Message.UpdatedEquipment({
                  item: gear.item,
                  count: Math.max(1, gear.count - 1),
                  weightsJson,
                  note: gear.note,
                }),
              ),
            }).children(icon(h, { icon: Minus, size: m.spacing * 3.5, color: t.fg })),
            Typography.small(h).children(`Qty ${gear.count}`),
            iconButton(h, {
              variant: 'outline',
              size: 'sm',
              ariaLabel: `Increase ${gear.label}`,
              onPress: mapMsg(
                Message.UpdatedEquipment({
                  item: gear.item,
                  count: gear.count + 1,
                  weightsJson,
                  note: gear.note,
                }),
              ),
            }).children(icon(h, { icon: Plus, size: m.spacing * 3.5, color: t.fg })),
          ),
          button(h, {
            label: 'Remove',
            variant: 'ghost',
            size: 'sm',
            onPress: mapMsg(
              Message.UpdatedEquipment({
                item: gear.item,
                count: 0,
                weightsJson,
                note: gear.note,
              }),
            ),
          }),
        ),
    );
}

function renderActiveGearRow<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  gear: Helpers.GearDisplayEntry,
  index: number,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const expanded = model.expandedGearItem === gear.item;
  const weightsJson = JSON.stringify(gear.weightsLb);
  const showWeights = Helpers.supportsWeights(gear.item, gear.weightsLb);
  const nextStyle = Helpers.nextGearStyle(gear.style, gear.styleOptions);

  return h.view
    .key(gear.item)
    .style({
      paddingHorizontal: m.spacing * 4,
      paddingVertical: m.spacing * 3.5,
      gap: m.spacing * 2.5,
      ...(index > 0 ? { borderTopWidth: m.hairline, borderTopColor: t.line } : {}),
    })
    .children(
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: m.spacing * 2,
        })
        .children(
          h.view
            .style({ flex: 1, gap: m.spacing / 2 })
            .children(
              h.view
                .style({ flexDirection: 'row', alignItems: 'baseline', gap: m.spacing * 1.5 })
                .children(
                  Typography.h4(h).children(gear.label),
                  gear.count > 1 && Typography.muted(h).children(`×${gear.count}`),
                ),
              gear.detailNote.length > 0 &&
                Typography.muted(h).prop('numberOfLines', 1).children(gear.detailNote),
            ),
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing }).children(
            iconButton(h, {
              variant: 'ghost',
              size: 'sm',
              ariaLabel: `Quick edit ${gear.label}`,
              onPress: mapMsg(Message.ToggledExpandGear({ item: gear.item })),
            }).children(
              icon(h, {
                icon: expanded ? ChevronUp : ChevronDown,
                size: m.spacing * 4.5,
                color: t.fgMuted,
              }),
            ),
            iconButton(h, {
              variant: 'secondary',
              size: 'sm',
              ariaLabel: `Edit ${gear.label}`,
              onPress: mapMsg(
                Message.OpenedGearEditor({
                  item: gear.item,
                  detailNote: gear.detailNote,
                }),
              ),
            }).children(icon(h, { icon: SlidersHorizontal, size: m.spacing * 4, color: t.fg })),
          ),
        ),
      !expanded &&
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 1.5 }).children(
          button(h, {
            label: gear.style,
            accessibleName: `Cycle ${gear.label} style (${gear.style})`,
            variant: 'outline',
            size: 'sm',
            onPress: mapMsg(
              Message.UpdatedEquipment({
                item: gear.item,
                count: gear.count,
                weightsJson,
                note: Helpers.formatGearNote(nextStyle, gear.detailNote),
              }),
            ),
          }),
          showWeights &&
            button(h, {
              label: Helpers.formatWeightRangeSummary(gear.weightsLb),
              accessibleName: `Edit ${gear.label} weights`,
              variant: 'outline',
              size: 'sm',
              onPress: mapMsg(Message.ToggledExpandGear({ item: gear.item })),
            }),
        ),
      expanded && renderInlineEditor(h, model, gear, mapMsg),
    );
}

function renderAvailableGearRow<M>(
  h: ThemedH<M>,
  gear: Helpers.GearDisplayEntry,
  index: number,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  return h.view
    .key(`avail-${gear.item}`)
    .style({
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: m.spacing * 3,
      paddingHorizontal: m.spacing * 4,
      paddingVertical: m.spacing * 3,
      ...(index > 0 ? { borderTopWidth: m.hairline, borderTopColor: t.line } : {}),
    })
    .children(
      h.view
        .style({ flex: 1, gap: m.spacing / 2 })
        .children(
          Typography.small(h).children(gear.label),
          Typography.muted(h).prop('numberOfLines', 1).children(gear.style),
        ),
      button(h, {
        label: 'Add',
        accessibleName: `Add ${gear.label} to gym`,
        variant: 'outline',
        size: 'sm',
        icon: Plus,
        onPress: mapMsg(
          Message.UpdatedEquipment({
            item: gear.item,
            count: Math.max(1, gear.defaultCount),
            weightsJson: JSON.stringify(gear.weightsLb),
            note: gear.note,
          }),
        ),
      }),
    );
}

export function nativeGearView<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const gearList = Helpers.buildGearDisplayList(derived.snapshot?.equipment ?? []);
  const activeGear = gearList.filter((item) => item.count > 0);
  const availableGear = gearList.filter((item) => item.count === 0);
  const editingGear =
    model.editingGearItem === null
      ? null
      : (gearList.find((entry) => entry.item === model.editingGearItem) ?? null);

  const content = h.scroll
    .prop('keyboardShouldPersistTaps', 'handled')
    .style({ flex: 1 })
    .children(
      h.view
        .style({
          paddingHorizontal: m.spacing * 5,
          paddingTop: m.spacing * 4,
          paddingBottom: m.spacing * 6,
          gap: m.spacing * 5,
        })
        .children(
          h.view.style({ gap: m.spacing }).children(
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: m.spacing * 2,
              })
              .children(
                Typography.h1(h).children('Gear'),
                button(h, {
                  label: 'Add gear',
                  variant: 'secondary',
                  size: 'sm',
                  icon: Plus,
                  onPress: mapMsg(Message.ToggledAddGear({ open: true })),
                }),
              ),
            Typography.muted(h).children(buildGymSubtitle(activeGear)),
          ),
          model.errorMessage !== null &&
            model.editingGearItem === null &&
            !model.addGearOpen &&
            NativeAlert.alert(h, {
              variant: 'destructive',
              size: 'sm',
              description: model.errorMessage,
            }),
          h.view.style({ gap: m.spacing * 2 }).children(
            Typography.h3(h).children('In your gym'),
            activeGear.length === 0
              ? emptyState(h, {
                  title: 'Bodyweight only',
                  description: 'Add equipment below so workouts match your home setup.',
                })
              : h.view
                  .style({
                    backgroundColor: t.surface,
                    borderRadius: m.radiusSurface,
                    borderWidth: m.hairline,
                    borderColor: t.line,
                    overflow: 'hidden',
                  })
                  .children(
                    activeGear.map((gear, index) =>
                      renderActiveGearRow(h, model, gear, index, mapMsg),
                    ),
                  ),
          ),
          availableGear.length > 0 &&
            h.view.style({ gap: m.spacing * 2 }).children(
              Typography.h3(h).children('Available to add'),
              h.view
                .style({
                  backgroundColor: t.surface,
                  borderRadius: m.radiusSurface,
                  borderWidth: m.hairline,
                  borderColor: t.line,
                  overflow: 'hidden',
                })
                .children(
                  availableGear.map((gear, index) =>
                    renderAvailableGearRow(h, gear, index, mapMsg),
                  ),
                ),
            ),
        ),
    );

  return screen(h).children(
    Workspace.workspace(h, {
      name: 'Fond',
      destinations: nativeDestinations('gear', mapMsg),
      content,
    }),
    editingGear !== null && nativeGearEditorSheet(h, model, editingGear, mapMsg),
    model.addGearOpen && nativeAddGearSheet(h, model, mapMsg),
  );
}
