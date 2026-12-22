import * as WorkoutModel from '@features/workout/model/workout';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as GearRack from '@features/workout/native/gear-rack';
import { draftSheet } from '@features/workout/native/presentation/draft-sheet';
import { studioField } from '@features/workout/native/studio-field';
import * as Studio from '@features/workout/native/studio-layout';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Check, Plus, Trash2 } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;
const slotTitles = { tension: 'Band tensions', inch: 'Box heights', lb: 'Weights (lb)' };

function renderWeightSection<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  gear: Helpers.GearDisplayEntry,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const add =
    model.gearCustomWeightInput.trim() === ''
      ? undefined
      : mapMsg(
          Message.SubmittedGearCustomWeight({
            item: gear.item,
            count: Math.max(1, gear.count),
            currentWeights: [...gear.weightsLb],
            note: gear.note,
          }),
        );

  return h.view.style({ gap: m.spacing * 4 }).children(
    h.view
      .style({ gap: m.spacing })
      .children(
        Typography.h3(h).children(slotTitles[gear.slotUnit]),
        Typography.metric(h, { size: 'body' }).children(Helpers.formatGearSlotsSummary(gear)),
      ),
    gear.weightPresets.length > 0 &&
      h.view.style({ gap: m.spacing * 2 }).children(
        Typography.muted(h).children('Replace the selection with a set'),
        Studio.choices(h).children(
          gear.weightPresets.map((preset) =>
            button(h, {
              label: preset.label,
              variant: 'outline',
              element: h.view.style({ minHeight: m.controlHeight }),
              onPress: mapMsg(
                Message.UpdatedEquipment({
                  item: gear.item,
                  count: Math.max(1, gear.count),
                  weightsJson: JSON.stringify(preset.weightsLb),
                  note: gear.note,
                }),
              ),
            }).key(preset.label),
          ),
        ),
      ),
    Studio.choices(h).children(
      GearRack.rackSlots(gear).map((slot) =>
        Studio.choice(h, {
          label: gear.slotUnit === 'lb' ? String(slot.value) : slot.label,
          accessibleName: slot.label,
          selected: gear.weightsLb.includes(slot.value),
          onPress: mapMsg(GearRack.toggleSlot(gear, slot.value)),
        }).key(String(slot.value)),
      ),
    ),
    gear.slotUnit === 'lb' &&
      h.view.style({ gap: m.spacing * 2 }).children(
        studioField(h, {
          label: 'Add exact weight (lb)',
          placeholder: 'e.g. 17.5 or 52.5',
          decimal: true,
          error: model.errorMessage,
          value: model.gearCustomWeightInput,
          onUpdate: (text) => mapMsg(Message.UpdatedGearCustomWeight({ text })),
          onSubmit: add,
        }),
        button(h, {
          label: 'Add weight',
          accessibleName: `Add custom weight to ${gear.label}`,
          variant: 'secondary',
          element: h.view.style({ minHeight: m.rowHeight }),
          icon: Plus,
          disabled: add === undefined,
          onPress: add,
        }),
      ),
  );
}

export function nativeGearEditorSheet<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  gear: Helpers.GearDisplayEntry,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const enabled = gear.count > 0;
  const weightsJson = JSON.stringify(gear.weightsLb);
  const showWeights =
    gear.rackSlots.length > 0 || Helpers.supportsWeights(gear.item, gear.weightsLb);
  const setQuantity = (count: number) =>
    mapMsg(Message.UpdatedEquipment({ item: gear.item, count, weightsJson, note: gear.note }));
  const done = mapMsg(
    Message.SavedGearNoteDraft({
      item: gear.item,
      count: Math.max(1, gear.count),
      weightsJson,
      style: gear.style,
    }),
  );

  return draftSheet(h, {
    title: gear.label,
    draft: [model.gearNoteDraft, model.gearCustomWeightInput],
    onClose: mapMsg(Message.ClosedGearEditor()),
    children: h.view.style({ gap: m.spacing * 6, paddingBottom: m.spacing * 4 }).children(
      Studio.panel(h)
        .style({ backgroundColor: h.reads.theme.surfaceRaised })
        .children(
          Studio.switchRow(h, {
            label: 'In your gym',
            description: 'Include in daily workout planning',
            checked: enabled,
            onToggle: (checked) => setQuantity(checked ? Math.max(1, gear.defaultCount) : 0),
          }),
          enabled &&
            Studio.row(h).children(
              Typography.large(h).children('Quantity'),
              Studio.stepper(h, {
                name: gear.label,
                value: gear.count,
                min: 1,
                onChange: setQuantity,
              }),
            ),
        ),
      h.view
        .style({ gap: m.spacing * 2 })
        .children(Typography.h4(h).children('Style'), GearRack.styleChoices(h, gear, mapMsg)),
      showWeights && renderWeightSection(h, model, gear, mapMsg),
      studioField(h, {
        label: 'Notes (optional)',
        value: model.gearNoteDraft,
        placeholder: 'e.g. Garage rack or model name',
        onUpdate: (text) => mapMsg(Message.UpdatedGearNoteDraft({ text })),
        onSubmit: done,
      }),
      h.view.style({ gap: m.spacing * 2 }).children(
        button(h, {
          label: 'Done',
          variant: 'primary',
          element: h.view.style({ minHeight: m.rowHeight }),
          icon: Check,
          onPress: done,
        }),
        enabled &&
          button(h, {
            label: 'Remove from gym',
            variant: 'ghost',
            element: h.view.style({ minHeight: m.controlHeight }),
            icon: Trash2,
            onPress: setQuantity(0),
          }),
      ),
    ),
  });
}
