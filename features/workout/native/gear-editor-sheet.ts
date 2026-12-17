import * as WorkoutModel from '@features/workout/model/workout';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { iconButton } from '@repo/design-system/ui/native/icon-button';
import { switchControl } from '@repo/design-system/ui/native/switch';
import { textField } from '@repo/design-system/ui/native/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as Workspace from '@repo/design-system/ui/native/workspace';
import { Check, Minus, Plus, Trash2 } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

function resolveSlotsTitle(slotUnit: 'lb' | 'tension' | 'inch'): string {
  if (slotUnit === 'tension') {
    return 'Band tensions';
  }
  if (slotUnit === 'inch') {
    return 'Box heights';
  }
  return 'Weights (lb)';
}

function buildEditorSlots(gear: Helpers.GearDisplayEntry): ReadonlyArray<Helpers.GearRackSlot> {
  const base: ReadonlyArray<Helpers.GearRackSlot> =
    gear.rackSlots.length > 0
      ? gear.rackSlots
      : Helpers.WEIGHT_INCREMENT_OPTIONS.map((value) => ({
          value,
          label: `${value} lb`,
          shortLabel: `${value}`,
        }));
  const known = new Set(base.map((slot) => slot.value));
  const extra: Helpers.GearRackSlot[] = [];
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

function renderWeightSection<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  gear: Helpers.GearDisplayEntry,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const selected = new Set(gear.weightsLb);
  const allSlots = buildEditorSlots(gear);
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
      borderRadius: m.radiusSurface,
      borderWidth: m.hairline,
      borderColor: t.line,
      paddingHorizontal: m.spacing * 4,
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
          Typography.h4(h).children(resolveSlotsTitle(gear.slotUnit)),
          Typography.muted(h).children(Helpers.formatGearSlotsSummary(gear)),
        ),
      gear.weightPresets.length > 0 &&
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 1.5 }).children(
          gear.weightPresets.map((preset) =>
            button(h, {
              label: preset.label,
              variant: 'ghost',
              size: 'sm',
              onPress: mapMsg(
                Message.UpdatedEquipment({
                  item: gear.item,
                  count: Math.max(1, gear.count),
                  weightsJson: JSON.stringify(preset.weightsLb),
                  note: gear.note,
                }),
              ),
            }).key(`preset-${preset.label}`),
          ),
        ),
      h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 1.5 }).children(
        allSlots.map((slot) => {
          const isSelected = selected.has(slot.value);
          const chipLabel = gear.slotUnit === 'lb' ? `${slot.value}` : slot.label;
          return button(h, {
            label: chipLabel,
            accessibleName: `${slot.label} ${isSelected ? 'selected' : 'not selected'}`,
            variant: isSelected ? 'outline' : 'ghost',
            size: 'sm',
            ...(isSelected ? { icon: Check } : {}),
            onPress: mapMsg(toggleWeight(slot.value)),
          }).key(`sheet-w-${slot.value}`);
        }),
      ),
      gear.slotUnit === 'lb' &&
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'flex-end',
            gap: m.spacing * 2,
            paddingTop: m.spacing * 2,
            borderTopWidth: m.hairline,
            borderTopColor: t.line,
          })
          .children(
            h.view.style({ flex: 1 }).children(
              textField(h, {
                label: 'Add exact weight (lb)',
                value: model.gearCustomWeightInput,
                onUpdate: (text) => mapMsg(Message.UpdatedGearCustomWeight({ text })),
              })
                .prop('placeholder', 'e.g. 17.5 or 52.5')
                .prop('keyboardType', 'decimal-pad'),
            ),
            button(h, {
              label: 'Add',
              accessibleName: `Add custom weight to ${gear.label}`,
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
    );
}

export function nativeGearEditorSheet<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  gear: Helpers.GearDisplayEntry,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const enabled = gear.count > 0;
  const weightsJson = JSON.stringify(gear.weightsLb);
  const showWeights =
    gear.rackSlots.length > 0 || Helpers.supportsWeights(gear.item, gear.weightsLb);
  const inGymTitleId = h.id('gear-in-gym-title');

  return Workspace.detail(h, {
    title: gear.label,
    onClose: mapMsg(Message.ClosedGearEditor()),
    children: h.view.style({ gap: m.spacing * 4 }).children(
      model.errorMessage !== null &&
        NativeAlert.alert(h, {
          variant: 'destructive',
          size: 'sm',
          description: model.errorMessage,
        }),
      h.view
        .style({
          backgroundColor: t.surfaceRaised,
          borderRadius: m.radiusSurface,
          borderWidth: m.hairline,
          borderColor: t.line,
          paddingHorizontal: m.spacing * 4,
          paddingVertical: m.spacing * 3,
          gap: m.spacing * 3,
        })
        .children(
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: m.spacing * 3,
            })
            .children(
              h.view
                .style({ flex: 1, gap: m.spacing / 2 })
                .children(
                  Typography.h4(h).prop('nativeID', inGymTitleId).children('In your gym'),
                  Typography.muted(h).children('Included in daily workout planning'),
                ),
              switchControl(h, {
                checked: enabled,
                attrs: { 'aria-labelledby': inGymTitleId },
                onToggle: (checked) =>
                  mapMsg(
                    Message.UpdatedEquipment({
                      item: gear.item,
                      count: checked ? Math.max(1, gear.defaultCount) : 0,
                      weightsJson,
                      note: gear.note,
                    }),
                  ),
              }),
            ),
          enabled &&
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingTop: m.spacing * 3,
                borderTopWidth: m.hairline,
                borderTopColor: t.line,
              })
              .children(
                Typography.h4(h).children('Quantity'),
                h.view
                  .style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing * 2.5 })
                  .children(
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
                    }).children(icon(h, { icon: Minus, size: m.spacing * 4, color: t.fg })),
                    Typography.h4(h).children(`${gear.count}`),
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
                    }).children(icon(h, { icon: Plus, size: m.spacing * 4, color: t.fg })),
                  ),
              ),
        ),
      h.view
        .style({
          backgroundColor: t.surfaceRaised,
          borderRadius: m.radiusSurface,
          borderWidth: m.hairline,
          borderColor: t.line,
          paddingHorizontal: m.spacing * 4,
          paddingVertical: m.spacing * 3.5,
          gap: m.spacing * 2.5,
        })
        .children(
          Typography.h4(h).children('Style'),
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
                    note: Helpers.formatGearNote(styleOption, model.gearNoteDraft),
                  }),
                ),
              }).key(`sheet-style-${styleOption}`);
            }),
          ),
        ),
      showWeights && renderWeightSection(h, model, gear, mapMsg),
      textField(h, {
        label: 'Notes (optional)',
        value: model.gearNoteDraft,
        onUpdate: (text) => mapMsg(Message.UpdatedGearNoteDraft({ text })),
      }).prop('placeholder', 'e.g. Garage rack, Bowflex 552, medium tension'),
      h.view.style({ gap: m.spacing * 2, paddingBottom: m.spacing * 4 }).children(
        button(h, {
          label: 'Done',
          variant: 'primary',
          icon: Check,
          onPress: mapMsg(
            Message.SavedGearNoteDraft({
              item: gear.item,
              count: Math.max(1, gear.count),
              weightsJson,
              style: gear.style,
            }),
          ),
        }),
        enabled &&
          button(h, {
            label: 'Remove from gym',
            variant: 'ghost',
            icon: Trash2,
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
    ),
  });
}
