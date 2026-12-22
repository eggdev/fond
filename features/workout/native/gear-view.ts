import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import { nativeAddGearSheet } from '@features/workout/native/gear-add-sheet';
import { nativeGearEditorSheet } from '@features/workout/native/gear-editor-sheet';
import * as GearRack from '@features/workout/native/gear-rack';
import * as StudioControls from '@features/workout/native/studio-controls';
import * as Studio from '@features/workout/native/studio-layout';
import * as NativeRack from '@repo/design-system/ui/native-rack';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { emptyState } from '@repo/design-system/ui/native/empty-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { iconButton } from '@repo/design-system/ui/native/icon-button';
import * as NativeItem from '@repo/design-system/ui/native/item';
import { skeleton } from '@repo/design-system/ui/native/skeleton';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Plus, RefreshCw, SlidersHorizontal } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

function gymSummary<M>(h: ThemedH<M>, gear: ReadonlyArray<Helpers.GearDisplayEntry>) {
  let maxLoad = 0;
  for (const entry of gear) {
    if (entry.slotUnit === 'lb') {
      for (const weight of entry.weightsLb) {
        maxLoad = Math.max(maxLoad, weight);
      }
    }
  }

  return Studio.row(h).children(
    Studio.choices(h)
      .style({ alignItems: 'baseline' })
      .children(
        StudioControls.heroMetric(h, String(gear.length)),
        Typography.large(h).children('in your gym'),
      ),
    maxLoad > 0 && Typography.metric(h, { size: 'body' }).children(`Up to ${maxLoad} lb`),
  );
}

function editGear<M>(
  h: ThemedH<M>,
  gear: Helpers.GearDisplayEntry,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  return iconButton(h, {
    variant: 'secondary',
    size: 'xl',
    corners: 'circle',
    ariaLabel: `Edit ${gear.label}`,
    onPress: mapMsg(Message.OpenedGearEditor({ item: gear.item, detailNote: gear.detailNote })),
  }).children(icon(h, { icon: SlidersHorizontal, size: m.textTitle, color: h.reads.theme.fg }));
}

function renderPhysicalRackCard<M>(
  h: ThemedH<M>,
  gear: Helpers.GearDisplayEntry,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const slots = GearRack.rackSlots(gear);
  const maxVal = slots.at(-1)?.value ?? 60;
  const minVal = slots[0]?.value ?? 5;
  const span = Math.max(1, maxVal - minVal);
  const summary = Helpers.formatGearSlotsSummary(gear);
  const details = { lb: '+ Exact lb', tension: 'Edit bands', inch: 'Details' };

  return Studio.panel(h)
    .key(`rack-${gear.item}`)
    .style({
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: m.spacing * 84,
    })
    .children(
      h.view
        .style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing * 3 })
        .children(
          h.view
            .style({ flex: 1, gap: m.spacing })
            .children(
              Typography.h3(h).children(gear.label),
              Typography.metric(h, { size: 'body' }).children(
                gear.count > 1 ? `×${gear.count} · ${summary}` : summary,
              ),
            ),
          editGear(h, gear, mapMsg),
        ),
      h.view
        .style({
          backgroundColor: t.surfaceRaised,
          borderRadius: m.radiusControl,
          paddingVertical: m.spacing * 2,
        })
        .children(
          h.scroll.prop('horizontal', true).children(
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'flex-end',
                gap: m.spacing,
                paddingHorizontal: m.spacing,
              })
              .children(
                slots.map((slot) => {
                  const active = gear.weightsLb.includes(slot.value);
                  return NativeRack.rackSlot(h, {
                    key: `slot-${gear.item}-${slot.value}`,
                    kind: gear.rackKind === 'accessory' ? 'dumbbell' : gear.rackKind,
                    ratio: 0.25 + 0.75 * ((slot.value - minVal) / span),
                    label: slot.shortLabel,
                    accessibleName: `${gear.label} ${slot.label} ${active ? 'racked' : 'not racked'}`,
                    active,
                    tone: slot.tone,
                    onPress: mapMsg(GearRack.toggleSlot(gear, slot.value)),
                  }).style({ minWidth: m.controlHeight });
                }),
              ),
          ),
        ),
      GearRack.styleChoices(h, gear, mapMsg),
      Studio.row(h).children(
        Typography.muted(h).children('Tap silhouettes to rack'),
        button(h, {
          label: details[gear.slotUnit],
          accessibleName: `${details[gear.slotUnit]} for ${gear.label}`,
          variant: 'link',
          element: h.view.style({ minHeight: m.controlHeight }),
          onPress: mapMsg(
            Message.OpenedGearEditor({ item: gear.item, detailNote: gear.detailNote }),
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
  return h.view.style({ gap: m.spacing * 3 }).children(
    Typography.h3(h).children('Machines & accessories'),
    Studio.columns(h)
      .style({ gap: m.spacing * 3 })
      .children(
        accessories.map((gear) => {
          const nextStyle = Helpers.nextGearStyle(gear.style, gear.styleOptions);
          const name = `Cycle ${gear.label} style (${gear.style})`;
          return h.view
            .key(gear.item)
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              flexBasis: m.spacing * 76,
              flexShrink: 1,
              flexGrow: 1,
              gap: m.spacing * 2,
              paddingRight: m.spacing * 3,
              backgroundColor: h.reads.theme.surface,
              borderRadius: m.radiusSurface,
            })
            .children(
              h.view.style({ flex: 1 }).children(
                NativeItem.item(h, {
                  title: gear.label,
                  wrap: true,
                  element: h.view.prop('accessibilityLabel', name),
                  content: Typography.muted(h).children(gear.style),
                  trailing: icon(h, {
                    icon: RefreshCw,
                    color: h.reads.theme.accentText,
                    size: m.textBody,
                  }),
                  onPress: mapMsg(
                    Message.UpdatedEquipment({
                      item: gear.item,
                      count: gear.count,
                      weightsJson: JSON.stringify(gear.weightsLb),
                      note: Helpers.formatGearNote(nextStyle, gear.detailNote),
                    }),
                  ),
                }),
              ),
              editGear(h, gear, mapMsg),
            );
        }),
      ),
  );
}

export function nativeGearTab<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const gearList = Helpers.buildGearDisplayList(derived.snapshot?.equipment ?? []);
  const activeGear = gearList.filter((gear) => gear.count > 0);
  const racks = activeGear.filter((gear) => gear.rackSlots.length > 0);
  const accessories = activeGear.filter((gear) => gear.rackSlots.length === 0);
  const availableCount = gearList.filter((gear) => !gear.isCustom && gear.count === 0).length;
  const editing = gearList.find((gear) => gear.item === model.editingGearItem);
  const openCatalog = mapMsg(Message.ToggledAddGear({ open: true }));
  const addGear = button(h, {
    label: 'Add gear',
    variant: 'primary',
    icon: Plus,
    element: h.view.style({ minHeight: m.controlHeight }),
    onPress: openCatalog,
  });
  const content = h.scroll
    .key('gear')
    .style({ flex: 1 })
    .children(
      Studio.page(h).children(
        Studio.row(h).children(
          Typography.h1(h).children('Gear'),
          !derived.loading && activeGear.length > 0 && addGear,
        ),
        !model.addGearOpen && !editing && StudioControls.notice(h, model, mapMsg),
        derived.loading && skeleton(h, { height: 64 }),
        !derived.loading &&
          activeGear.length === 0 &&
          emptyState(h, {
            title: 'Bodyweight only',
            description: 'Add the weights, bands or machines available in your gym.',
            action: addGear,
          }),
        !derived.loading && activeGear.length > 0 && gymSummary(h, activeGear),
        !derived.loading &&
          racks.length > 0 &&
          Studio.columns(h)
            .style({ alignItems: 'stretch', gap: m.spacing * 4 })
            .children(racks.map((gear) => renderPhysicalRackCard(h, gear, mapMsg))),
        !derived.loading && renderActiveAccessories(h, accessories, mapMsg),
        !derived.loading &&
          activeGear.length > 0 &&
          availableCount > 0 &&
          button(h, {
            label: `Add more gear (${availableCount} available)`,
            accessibleName: 'Browse equipment catalog',
            element: h.view.style({ minHeight: m.controlHeight }),
            variant: 'outline',
            icon: Plus,
            onPress: openCatalog,
          }),
      ),
    );
  return {
    content,
    overlays: [
      editing !== undefined && nativeGearEditorSheet(h, model, editing, mapMsg),
      model.addGearOpen && nativeAddGearSheet(h, model, gearList, mapMsg),
    ],
  };
}
