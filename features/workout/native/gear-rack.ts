import type { GearRackSlot } from '@features/workout/model/gear-catalog';
import * as WorkoutModel from '@features/workout/model/workout';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as Studio from '@features/workout/native/studio-layout';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const { Message } = WorkoutModel;

export function rackSlots(gear: Helpers.GearDisplayEntry): ReadonlyArray<GearRackSlot> {
  const base: ReadonlyArray<GearRackSlot> =
    gear.rackSlots.length > 0
      ? gear.rackSlots
      : Helpers.WEIGHT_INCREMENT_OPTIONS.map((value) => ({
          value,
          label: `${value} lb`,
          shortLabel: `${value}`,
        }));
  const known = new Set(base.map((slot) => slot.value));
  const extra: GearRackSlot[] = [];
  for (const value of gear.weightsLb) {
    if (!known.has(value)) {
      extra.push({
        value,
        label: gear.slotUnit === 'inch' ? `${value}"` : `${value} lb`,
        shortLabel: gear.slotUnit === 'inch' ? `${value}"` : `${value}`,
      });
    }
  }
  return [...base, ...extra].toSorted((a, b) => a.value - b.value);
}

export function toggleSlot(gear: Helpers.GearDisplayEntry, value: number) {
  const next = gear.weightsLb.includes(value)
    ? gear.weightsLb.filter((v) => v !== value)
    : [...gear.weightsLb, value].toSorted((a, b) => a - b);
  return Message.UpdatedEquipment({
    item: gear.item,
    count: Math.max(1, gear.count),
    weightsJson: JSON.stringify(next),
    note: gear.note,
  });
}

export function styleChoices<M>(
  h: ThemedH<M>,
  gear: Helpers.GearDisplayEntry,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  return Studio.choices(h).children(
    gear.styleOptions.map((style) =>
      Studio.choice(h, {
        label: style,
        selected: gear.style === style,
        accessibleName: `Set ${gear.label} style to ${style}`,
        onPress: mapMsg(
          Message.UpdatedEquipment({
            item: gear.item,
            count: Math.max(1, gear.count),
            weightsJson: JSON.stringify(gear.weightsLb),
            note: Helpers.formatGearNote(style, gear.detailNote),
          }),
        ),
      }).key(style),
    ),
  );
}
