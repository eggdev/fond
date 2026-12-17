import * as WorkoutModel from '@features/workout/model/workout';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as NativeRack from '@repo/design-system/ui/native-rack';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import { textField } from '@repo/design-system/ui/native/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as Workspace from '@repo/design-system/ui/native/workspace';
import { Check, Plus } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

function renderCustomGearCard<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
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
        .style({ gap: m.spacing / 2 })
        .children(
          Typography.h4(h).children('Something else?'),
          Typography.muted(h).children('Add custom equipment not listed in the catalog.'),
        ),
      textField(h, {
        label: 'Equipment name',
        value: model.customGearName,
        onUpdate: (name) => mapMsg(Message.UpdatedCustomGearName({ name })),
      }).prop('placeholder', 'e.g. Landmine, Sled, Grip trainer'),
      h.view.style({ gap: m.spacing * 2 }).children(
        Typography.small(h).children('Style'),
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 1.5 }).children(
          Helpers.CUSTOM_GEAR_STYLES.map((styleOption) => {
            const isSelected = model.customGearStyle === styleOption;
            return button(h, {
              label: styleOption,
              variant: isSelected ? 'outline' : 'ghost',
              size: 'sm',
              ...(isSelected ? { icon: Check } : {}),
              onPress: mapMsg(Message.UpdatedCustomGearStyle({ style: styleOption })),
            }).key(`add-style-${styleOption}`);
          }),
        ),
      ),
      textField(h, {
        label: 'Weights in lb (optional)',
        value: model.customGearWeightsInput,
        onUpdate: (text) => mapMsg(Message.UpdatedCustomGearWeights({ text })),
      }).prop('placeholder', 'e.g. 15, 25, 35'),
      textField(h, {
        label: 'Notes (optional)',
        value: model.customGearNote,
        onUpdate: (note) => mapMsg(Message.UpdatedCustomGearNote({ note })),
      }).prop('placeholder', 'e.g. Mounted in garage, heavy sled'),
      button(h, {
        label: 'Add custom gear',
        variant: 'primary',
        icon: Plus,
        disabled: model.customGearName.trim().length === 0,
        onPress: mapMsg(Message.SubmittedCustomGear()),
      }),
    );
}

export function nativeAddGearSheet<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  gearList: ReadonlyArray<Helpers.GearDisplayEntry>,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const catalogGear = gearList.filter((item) => !item.isCustom);
  const filtered =
    model.gearCategory === 'all'
      ? catalogGear
      : catalogGear.filter((item) => item.category === model.gearCategory);

  return Workspace.detail(h, {
    title: 'Add gear',
    onClose: mapMsg(Message.ToggledAddGear({ open: false })),
    children: h.view.style({ gap: m.spacing * 4, paddingBottom: m.spacing * 6 }).children(
      model.errorMessage !== null &&
        NativeAlert.alert(h, {
          variant: 'destructive',
          size: 'sm',
          description: model.errorMessage,
        }),
      h.view.style({ gap: m.spacing * 3 }).children(
        Typography.muted(h).children(
          'Tap equipment to add or remove it from your gym. Slotted gear gets an interactive rack.',
        ),
        NativeRack.styleRail(h, {
          items: Helpers.GEAR_CATEGORY_FILTERS.map((cat) => ({
            label: cat.label,
            active: model.gearCategory === cat.id,
            accessibleName: `Filter catalog by ${cat.label}`,
            onPress: mapMsg(Message.SelectedGearCategory({ category: cat.id })),
          })),
        }),
        NativeRack.tileGrid(h, filtered, (gear) => {
          const inGym = gear.count > 0;
          return NativeRack.accessoryTile(h, {
            key: `catalog-${gear.item}`,
            title: gear.label,
            subtitle: inGym ? `✓ In gym · ${gear.style}` : `+ Add · ${gear.style}`,
            active: inGym,
            accessibleName: inGym ? `Remove ${gear.label} from gym` : `Add ${gear.label} to gym`,
            onPress: mapMsg(
              Message.UpdatedEquipment({
                item: gear.item,
                count: inGym ? 0 : Math.max(1, gear.defaultCount),
                weightsJson: JSON.stringify(gear.weightsLb),
                note: gear.note,
              }),
            ),
          });
        }),
      ),
      renderCustomGearCard(h, model, mapMsg),
    ),
  });
}
