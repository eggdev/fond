import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import { nativeAddGearSheet } from '@features/workout/native/gear-add-sheet';
import { nativeGearEditorSheet } from '@features/workout/native/gear-editor-sheet';
import { nativeDestinations } from '@features/workout/native/nav';
import * as NativeRack from '@repo/design-system/ui/native-rack';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import { emptyState } from '@repo/design-system/ui/native/empty-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { iconButton } from '@repo/design-system/ui/native/icon-button';
import { screen } from '@repo/design-system/ui/native/screen';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as Workspace from '@repo/design-system/ui/native/workspace';
import { Plus, SlidersHorizontal } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

function buildGymSubtitle(activeItems: ReadonlyArray<Helpers.GearDisplayEntry>): string {
  let maxLoad = 0;
  for (const entry of activeItems) {
    if (entry.slotUnit !== 'lb') {
      continue;
    }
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

function mergeRackSlots(gear: Helpers.GearDisplayEntry): ReadonlyArray<Helpers.GearRackSlot> {
  const known = new Set(gear.rackSlots.map((slot) => slot.value));
  const extra: Helpers.GearRackSlot[] = [];
  for (const val of gear.weightsLb) {
    if (!known.has(val)) {
      extra.push({
        value: val,
        label: gear.slotUnit === 'inch' ? `${val}"` : `${val} lb`,
        shortLabel: gear.slotUnit === 'inch' ? `${val}"` : `${val}`,
      });
    }
  }
  return [...gear.rackSlots, ...extra].toSorted((a, b) => a.value - b.value);
}

function resolveFooterAction(slotUnit: 'lb' | 'tension' | 'inch'): string {
  if (slotUnit === 'lb') {
    return '+ Exact lb';
  }
  if (slotUnit === 'tension') {
    return 'Edit bands';
  }
  return 'Details';
}

function renderTwoColumnGrid<M, T>(
  h: ThemedH<M>,
  items: ReadonlyArray<T>,
  renderItem: (item: T) => ReturnType<typeof NativeRack.accessoryTile<M>>,
) {
  const pairs: [T, T | undefined][] = [];
  for (let i = 0; i < items.length; i += 2) {
    const left = items[i];
    if (left !== undefined) {
      pairs.push([left, items[i + 1]]);
    }
  }
  return h.view.style({ gap: m.spacing * 2.5 }).children(
    pairs.map(([left, right], rowIndex) =>
      h.view
        .key(`grid-row-${rowIndex}`)
        .style({ flexDirection: 'row', gap: m.spacing * 2.5 })
        .children(
          renderItem(left),
          right === undefined ? h.view.style({ flex: 1 }) : renderItem(right),
        ),
    ),
  );
}

function renderPhysicalRackCard<M>(
  h: ThemedH<M>,
  gear: Helpers.GearDisplayEntry,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const rackKind: NativeRack.RackGlyphKind =
    gear.rackKind === 'accessory' ? 'dumbbell' : gear.rackKind;
  const slots = mergeRackSlots(gear);
  const selectedSet = new Set(gear.weightsLb);
  const maxVal = slots.at(-1)?.value ?? 60;
  const minVal = slots[0]?.value ?? 5;
  const span = Math.max(1, maxVal - minVal);
  const weightsJson = JSON.stringify(gear.weightsLb);
  const summaryText = Helpers.formatGearSlotsSummary(gear);
  const metaText = gear.count > 1 ? `×${gear.count} · ${summaryText}` : summaryText;
  const footerAction = resolveFooterAction(gear.slotUnit);

  const toggleSlot = (value: number) => {
    const next = selectedSet.has(value)
      ? gear.weightsLb.filter((v) => v !== value)
      : [...gear.weightsLb, value].toSorted((a, b) => a - b);
    return Message.UpdatedEquipment({
      item: gear.item,
      count: Math.max(1, gear.count),
      weightsJson: JSON.stringify(next),
      note: gear.note,
    });
  };

  return h.view
    .key(`rack-${gear.item}`)
    .style({
      backgroundColor: t.surface,
      borderRadius: m.radiusSurface,
      borderWidth: m.hairline,
      borderColor: t.line,
      paddingHorizontal: m.spacing * 3.5,
      paddingVertical: m.spacing * 3.5,
      gap: m.spacing * 3,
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
              Typography.h4(h).children(gear.label),
              Typography.muted(h).prop('numberOfLines', 1).children(metaText),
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
      NativeRack.styleRail(h, {
        items: gear.styleOptions.map((styleOption) => ({
          label: styleOption,
          active: gear.style === styleOption,
          accessibleName: `Set ${gear.label} style to ${styleOption}`,
          onPress: mapMsg(
            Message.UpdatedEquipment({
              item: gear.item,
              count: Math.max(1, gear.count),
              weightsJson,
              note: Helpers.formatGearNote(styleOption, gear.detailNote),
            }),
          ),
        })),
      }),
      h.view
        .style({
          borderBottomWidth: m.spacing / 2,
          borderBottomColor: t.line,
          paddingBottom: m.spacing,
        })
        .children(
          h.scroll
            .prop('horizontal', true)
            .prop('showsHorizontalScrollIndicator', false)
            .children(
              h.view
                .style({
                  flexDirection: 'row',
                  alignItems: 'flex-end',
                  gap: m.spacing,
                  paddingHorizontal: m.spacing / 2,
                })
                .children(
                  slots.map((slot) => {
                    const ratio = 0.25 + 0.75 * ((slot.value - minVal) / span);
                    const isOn = selectedSet.has(slot.value);
                    return NativeRack.rackSlot(h, {
                      key: `slot-${gear.item}-${slot.value}`,
                      kind: rackKind,
                      ratio,
                      label: slot.shortLabel,
                      accessibleName: `${gear.label} ${slot.label} ${isOn ? 'racked' : 'not racked'}`,
                      active: isOn,
                      tone: slot.tone,
                      onPress: mapMsg(toggleSlot(slot.value)),
                    });
                  }),
                ),
            ),
        ),
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: m.spacing * 2,
        })
        .children(
          Typography.muted(h).children('Tap silhouettes to rack'),
          button(h, {
            label: footerAction,
            accessibleName: `Open ${gear.label} form`,
            variant: 'ghost',
            size: 'sm',
            onPress: mapMsg(
              Message.OpenedGearEditor({
                item: gear.item,
                detailNote: gear.detailNote,
              }),
            ),
          }),
        ),
    );
}

function renderActiveAccessories<M>(
  h: ThemedH<M>,
  accessories: ReadonlyArray<Helpers.GearDisplayEntry>,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  if (accessories.length === 0) {
    return null;
  }
  return h.view.style({ gap: m.spacing * 2.5 }).children(
    Typography.h3(h).children('Machines & accessories'),
    renderTwoColumnGrid(h, accessories, (gear) => {
      const nextStyle = Helpers.nextGearStyle(gear.style, gear.styleOptions);
      return NativeRack.accessoryTile(h, {
        key: `acc-${gear.item}`,
        title: gear.label,
        subtitle: `${gear.style} ↻`,
        active: true,
        accessibleName: `Cycle ${gear.label} style (${gear.style})`,
        onPress: mapMsg(
          Message.UpdatedEquipment({
            item: gear.item,
            count: gear.count,
            weightsJson: JSON.stringify(gear.weightsLb),
            note: Helpers.formatGearNote(nextStyle, gear.detailNote),
          }),
        ),
        onEdit: mapMsg(
          Message.OpenedGearEditor({
            item: gear.item,
            detailNote: gear.detailNote,
          }),
        ),
        editAriaLabel: `Edit ${gear.label}`,
      });
    }),
  );
}

function renderCatalogSection<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  availableGear: ReadonlyArray<Helpers.GearDisplayEntry>,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  if (availableGear.length === 0) {
    return null;
  }
  const filtered =
    model.gearCategory === 'all'
      ? availableGear
      : availableGear.filter((item) => item.category === model.gearCategory);

  return h.view.style({ gap: m.spacing * 3 }).children(
    Typography.h3(h).children('Add to your gym'),
    NativeRack.styleRail(h, {
      items: Helpers.GEAR_CATEGORY_FILTERS.map((cat) => ({
        label: cat.label,
        active: model.gearCategory === cat.id,
        accessibleName: `Filter catalog by ${cat.label}`,
        onPress: mapMsg(Message.SelectedGearCategory({ category: cat.id })),
      })),
    }),
    filtered.length === 0
      ? Typography.muted(h).children('Everything in this category is already in your gym.')
      : renderTwoColumnGrid(h, filtered, (gear) =>
          NativeRack.accessoryTile(h, {
            key: `avail-${gear.item}`,
            title: gear.label,
            subtitle: `+ Add · ${gear.style}`,
            active: false,
            accessibleName: `Add ${gear.label} to gym`,
            onPress: mapMsg(
              Message.UpdatedEquipment({
                item: gear.item,
                count: Math.max(1, gear.defaultCount),
                weightsJson: JSON.stringify(gear.weightsLb),
                note: gear.note,
              }),
            ),
          }),
        ),
  );
}

export function nativeGearView<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const gearList = Helpers.buildGearDisplayList(derived.snapshot?.equipment ?? []);
  const activeGear = gearList.filter((item) => item.count > 0);
  const activeRacks = activeGear.filter((item) => item.rackSlots.length > 0);
  const activeAccessories = activeGear.filter((item) => item.rackSlots.length === 0);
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
          gap: m.spacing * 4,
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
          activeGear.length === 0
            ? emptyState(h, {
                title: 'Bodyweight only',
                description: 'Tap any equipment below to rack it in your home gym.',
              })
            : h.view
                .style({ gap: m.spacing * 3.5 })
                .children(
                  ...activeRacks.map((gear) => renderPhysicalRackCard(h, gear, mapMsg)),
                  renderActiveAccessories(h, activeAccessories, mapMsg),
                ),
          renderCatalogSection(h, model, availableGear, mapMsg),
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
