import * as GearCatalog from '@features/workout/model/gear-catalog';
import * as WorkoutModel from '@features/workout/model/workout';
import type * as Helpers from '@features/workout/model/workout-helpers';
import { draftSheet } from '@features/workout/native/presentation/draft-sheet';
import { studioField } from '@features/workout/native/studio-field';
import * as Studio from '@features/workout/native/studio-layout';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import * as NativeItem from '@repo/design-system/ui/native/item';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Check, Plus } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

function renderCustomGearCard<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const add =
    model.customGearName.trim() === '' ? undefined : mapMsg(Message.SubmittedCustomGear());
  return h.view.style({ gap: m.spacing * 4 }).children(
    h.view
      .style({ gap: m.spacing })
      .children(
        Typography.h3(h).children('Something else?'),
        Typography.muted(h).children('Add equipment that isn’t in the catalog.'),
      ),
    studioField(h, {
      label: 'Equipment name',
      value: model.customGearName,
      placeholder: 'e.g. Landmine or sled',
      error: model.errorMessage,
      onUpdate: (name) => mapMsg(Message.UpdatedCustomGearName({ name })),
    }),
    h.view.style({ gap: m.spacing * 2 }).children(
      Typography.large(h).children('Style'),
      Studio.choices(h).children(
        GearCatalog.CUSTOM_GEAR_STYLES.map((style) =>
          Studio.choice(h, {
            label: style,
            selected: model.customGearStyle === style,
            onPress: mapMsg(Message.UpdatedCustomGearStyle({ style })),
          }).key(style),
        ),
      ),
    ),
    studioField(h, {
      label: 'Weights in lb (optional)',
      value: model.customGearWeightsInput,
      placeholder: 'e.g. 15, 25, 35',
      onUpdate: (text) => mapMsg(Message.UpdatedCustomGearWeights({ text })),
    }),
    studioField(h, {
      label: 'Notes (optional)',
      value: model.customGearNote,
      placeholder: 'e.g. Mounted in the garage',
      onUpdate: (note) => mapMsg(Message.UpdatedCustomGearNote({ note })),
      onSubmit: add,
    }),
    button(h, {
      label: 'Add custom gear',
      variant: 'primary',
      element: h.view.style({ minHeight: m.rowHeight }),
      icon: Plus,
      disabled: add === undefined,
      onPress: add,
    }),
  );
}

export function nativeAddGearSheet<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  gearList: ReadonlyArray<Helpers.GearDisplayEntry>,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const filtered = gearList.filter(
    (gear) =>
      !gear.isCustom && (model.gearCategory === 'all' || gear.category === model.gearCategory),
  );
  return draftSheet(h, {
    title: 'Add gear',
    draft: [
      model.customGearName,
      model.customGearStyle,
      model.customGearWeightsInput,
      model.customGearNote,
    ],
    onClose: mapMsg(Message.ToggledAddGear({ open: false })),
    children: h.view.style({ gap: m.spacing * 5, paddingBottom: m.spacing * 4 }).children(
      Typography.muted(h).children(
        'Tap an item to add or remove it. Your gym updates immediately.',
      ),
      Studio.choices(h).children(
        GearCatalog.GEAR_CATEGORY_FILTERS.map((category) =>
          Studio.choice(h, {
            label: category.label,
            selected: model.gearCategory === category.id,
            accessibleName: `Filter catalog by ${category.label}`,
            onPress: mapMsg(Message.SelectedGearCategory({ category: category.id })),
          }).key(category.id),
        ),
      ),
      h.view
        .style({
          backgroundColor: t.surfaceRaised,
          borderRadius: m.radiusSurface,
        })
        .children(
          filtered.map((gear, index) => {
            const inGym = gear.count > 0;
            const name = inGym ? `Remove ${gear.label} from gym` : `Add ${gear.label} to gym`;
            return NativeItem.item(h, {
              element: h.view.prop('accessibilityLabel', name),
              title: gear.label,
              wrap: true,
              divider: index < filtered.length - 1,
              content: Typography.muted(h).children(inGym ? `In gym · ${gear.style}` : gear.style),
              trailing: icon(h, {
                icon: inGym ? Check : Plus,
                size: m.textTitle,
                color: inGym ? t.accentText : t.fgMuted,
              }),
              onPress: mapMsg(
                Message.UpdatedEquipment({
                  item: gear.item,
                  count: inGym ? 0 : Math.max(1, gear.defaultCount),
                  weightsJson: JSON.stringify(gear.weightsLb),
                  note: gear.note,
                }),
              ),
            })
              .key(gear.item)
              .prop('accessibilityState', { selected: inGym });
          }),
        ),
      renderCustomGearCard(h, model, mapMsg),
    ),
  });
}
