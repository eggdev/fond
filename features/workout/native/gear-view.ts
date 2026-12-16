import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import { nativeDestinations } from '@features/workout/native/nav';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { iconButton } from '@repo/design-system/ui/native/icon-button';
import { screen } from '@repo/design-system/ui/native/screen';
import { switchControl } from '@repo/design-system/ui/native/switch';
import { textField } from '@repo/design-system/ui/native/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as Workspace from '@repo/design-system/ui/native/workspace';
import { Minus, Plus, SlidersHorizontal } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

function renderGearSummary<M>(h: ThemedH<M>, gearList: ReadonlyArray<Helpers.GearDisplayEntry>) {
  const t = h.reads.theme;
  const activeItems = gearList.filter((item) => item.count > 0);
  let maxLoad = 0;
  for (const entry of activeItems) {
    for (const weight of entry.weightsLb) {
      if (weight > maxLoad) {
        maxLoad = weight;
      }
    }
  }
  const hasPeloton = activeItems.some((item) => item.item === 'bike_erg');

  return h.view
    .style({
      backgroundColor: t.surface,
      borderRadius: m.radiusSurface,
      borderWidth: m.hairline,
      borderColor: t.line,
      paddingHorizontal: m.spacing * 4,
      paddingVertical: m.spacing * 3.5,
      gap: m.spacing * 2.5,
    })
    .children(
      Typography.muted(h).children(
        'Shared across your household. Every daily workout builds directly from this rack.',
      ),
      h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 2 }).children(
        badge(h, {
          variant: 'secondary',
          label: `${activeItems.length} active ${activeItems.length === 1 ? 'item' : 'items'}`,
        }),
        maxLoad > 0 &&
          badge(h, {
            variant: 'outline',
            label: `Up to ${maxLoad} lb`,
          }),
        hasPeloton &&
          badge(h, {
            variant: 'success-light',
            label: 'Peloton ready',
          }),
      ),
    );
}

function renderGearRow<M>(
  h: ThemedH<M>,
  gear: Helpers.GearDisplayEntry,
  index: number,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const enabled = gear.count > 0;
  const weightsJson = JSON.stringify(gear.weightsLb);
  const hasWeights = Helpers.supportsWeights(gear.item, gear.weightsLb);
  const detailLine =
    gear.weightsLb.length > 0 ? `${gear.note} · ${gear.weightsLb.join(', ')} lb` : gear.note;

  return h.view
    .key(gear.item)
    .style({
      paddingHorizontal: m.spacing * 4,
      paddingVertical: m.spacing * 3.5,
      gap: m.spacing * 2,
      ...(index > 0 ? { borderTopWidth: m.hairline, borderTopColor: t.line } : {}),
    })
    .children(
      h.view.style({ gap: m.spacing / 2 }).children(
        switchControl(h, {
          label: gear.label,
          checked: enabled,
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
        Typography.muted(h).prop('numberOfLines', 2).children(detailLine),
      ),
      enabled &&
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: m.spacing * 2,
          })
          .children(
            h.view
              .style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing * 2 })
              .children(
                iconButton(h, {
                  variant: 'outline',
                  size: 'sm',
                  ariaLabel: `Decrease ${gear.label}`,
                  onPress: mapMsg(
                    Message.UpdatedEquipment({
                      item: gear.item,
                      count: Math.max(0, gear.count - 1),
                      weightsJson,
                      note: gear.note,
                    }),
                  ),
                }).children(icon(h, { icon: Minus, size: m.spacing * 4, color: t.fg })),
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
                }).children(icon(h, { icon: Plus, size: m.spacing * 4, color: t.fg })),
              ),
            hasWeights &&
              button(h, {
                label: 'Weights',
                accessibleName: `Edit ${gear.label} weights`,
                variant: 'secondary',
                size: 'sm',
                icon: SlidersHorizontal,
                onPress: mapMsg(Message.OpenedGearEditor({ item: gear.item })),
              }),
          ),
    );
}

function renderGearEditorSheet<M>(
  h: ThemedH<M>,
  gear: Helpers.GearDisplayEntry,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const selectedWeights = new Set(gear.weightsLb);
  const toggleWeight = (lb: number) => {
    const next = selectedWeights.has(lb)
      ? gear.weightsLb.filter((value) => value !== lb)
      : [...gear.weightsLb, lb].toSorted((a, b) => a - b);
    return Message.UpdatedEquipment({
      item: gear.item,
      count: Math.max(1, gear.count),
      weightsJson: JSON.stringify(next),
      note: gear.note,
    });
  };

  return Workspace.detail(h, {
    title: `${gear.label} weights`,
    onClose: mapMsg(Message.ClosedGearEditor()),
    children: h.view.style({ gap: m.spacing * 4 }).children(
      Typography.muted(h).children(
        'Tap every weight you have available so strength blocks match your rack.',
      ),
      h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 2 }).children(
        Helpers.WEIGHT_INCREMENT_OPTIONS.map((lb) =>
          button(h, {
            label: `${lb} lb`,
            variant: selectedWeights.has(lb) ? 'secondary' : 'outline',
            size: 'sm',
            onPress: mapMsg(toggleWeight(lb)),
          }).key(`w-${lb}`),
        ),
      ),
      Typography.small(h).children(
        gear.weightsLb.length > 0
          ? `Selected: ${gear.weightsLb.join(', ')} lb`
          : 'No specific weights selected (default range will be used).',
      ),
    ),
  });
}

function renderAddGearSheet<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  return Workspace.detail(h, {
    title: 'Add household gear',
    onClose: mapMsg(Message.ToggledAddGear({ open: false })),
    children: h.view.style({ gap: m.spacing * 4 }).children(
      Typography.muted(h).children(
        'Add extra equipment in your home gym (TRX, rowing machine, slam ball, boxes).',
      ),
      textField(h, {
        label: 'Equipment name',
        value: model.customGearName,
        onUpdate: (name) => mapMsg(Message.UpdatedCustomGearName({ name })),
      }).prop('placeholder', 'e.g. TRX straps, Plyo box, Rowing machine'),
      textField(h, {
        label: 'Note (optional)',
        value: model.customGearNote,
        onUpdate: (note) => mapMsg(Message.UpdatedCustomGearNote({ note })),
      }).prop('placeholder', 'e.g. Mounted in garage, 20 inch box'),
      button(h, {
        label: 'Add to household gear',
        variant: 'primary',
        icon: Plus,
        disabled: model.customGearName.trim().length === 0,
        onPress: mapMsg(Message.SubmittedCustomGear()),
      }),
    ),
  });
}

export function nativeGearView<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const gearList = Helpers.buildGearDisplayList(derived.snapshot?.equipment ?? []);
  const editingGear =
    model.editingGearItem === null
      ? null
      : (gearList.find((entry) => entry.item === model.editingGearItem) ?? null);

  const content = h.scroll.style({ flex: 1 }).children(
    h.view
      .style({
        paddingHorizontal: m.spacing * 5,
        paddingTop: m.spacing * 4,
        paddingBottom: m.spacing * 6,
        gap: m.spacing * 4,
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
            Typography.h1(h).children('Gear'),
            button(h, {
              label: 'Add gear',
              variant: 'secondary',
              size: 'sm',
              icon: Plus,
              onPress: mapMsg(Message.ToggledAddGear({ open: true })),
            }),
          ),
        model.errorMessage !== null &&
          NativeAlert.alert(h, {
            variant: 'destructive',
            size: 'sm',
            description: model.errorMessage,
          }),
        model.statusNotice !== null &&
          NativeAlert.alert(h, {
            tone: 'accent',
            size: 'sm',
            description: model.statusNotice,
          }),
        renderGearSummary(h, gearList),
        h.view.style({ gap: m.spacing * 2 }).children(
          Typography.h3(h).children('Household rack'),
          h.view
            .style({
              backgroundColor: t.surface,
              borderRadius: m.radiusSurface,
              borderWidth: m.hairline,
              borderColor: t.line,
              overflow: 'hidden',
            })
            .children(gearList.map((gear, index) => renderGearRow(h, gear, index, mapMsg))),
        ),
      ),
  );

  return screen(h).children(
    Workspace.workspace(h, {
      name: 'Fond',
      destinations: nativeDestinations('gear', mapMsg),
      content,
    }),
    editingGear !== null && renderGearEditorSheet(h, editingGear, mapMsg),
    model.addGearOpen && renderAddGearSheet(h, model, mapMsg),
  );
}
