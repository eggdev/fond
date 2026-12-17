import * as WorkoutModel from '@features/workout/model/workout';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { switchControl } from '@repo/design-system/ui/native/switch';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as Workspace from '@repo/design-system/ui/native/workspace';
import * as Coach from '@repo/workout/types/coach-character';
import { Check, RotateCcw, Sparkles } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

function renderChoiceRow<M, T extends string>(
  h: ThemedH<M>,
  options: {
    readonly title: string;
    readonly value: T;
    readonly items: ReadonlyArray<{ readonly id: T; readonly label: string }>;
    readonly onPick: (id: T) => M;
  },
) {
  return h.view.style({ gap: m.spacing * 2 }).children(
    Typography.h4(h).children(options.title),
    h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 1.5 }).children(
      options.items.map((item) =>
        button(h, {
          label: item.label,
          variant: options.value === item.id ? 'primary' : 'outline',
          size: 'sm',
          ...(options.value === item.id ? { icon: Check } : {}),
          onPress: options.onPick(item.id),
        }).key(item.id),
      ),
    ),
  );
}

function renderSwatchButtons<M>(
  h: ThemedH<M>,
  options: {
    readonly title: string;
    readonly value: string;
    readonly swatches: ReadonlyArray<Coach.CoachSwatch>;
    readonly onPick: (hex: string) => M;
  },
) {
  return h.view.style({ gap: m.spacing * 2 }).children(
    Typography.h4(h).children(options.title),
    h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 1.5 }).children(
      options.swatches.map((swatch) => {
        const selected = options.value.toLowerCase() === swatch.hex.toLowerCase();
        return button(h, {
          label: swatch.label,
          variant: selected ? 'primary' : 'outline',
          size: 'sm',
          ...(selected ? { icon: Check } : {}),
          onPress: options.onPick(swatch.hex),
        }).key(swatch.hex);
      }),
    ),
  );
}

export function nativeCoachCreatorSheet<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const cfg = model.coachCharacter;
  const update = (patch: Partial<Coach.CoachCharacterConfig>) =>
    mapMsg(Message.UpdatedCoachCharacter({ config: { ...cfg, ...patch } }));

  return Workspace.detail(h, {
    title: 'Fond Coach Studio',
    onClose: mapMsg(Message.ToggledCoachCreatorSheet({ open: false })),
    children: h.view.style({ gap: m.spacing * 4 }).children(
      Typography.muted(h).children(
        'Customize your modular Wind Waker cel-shaded coach: base rig, hairstyle, outfit, gear, and motion cadence.',
      ),
      h.view.style({ gap: m.spacing * 2 }).children(
        Typography.h4(h).children('Quick presets'),
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 1.5 }).children(
          Coach.COACH_PRESETS.map((preset) =>
            button(h, {
              label: preset.label,
              variant: 'secondary',
              size: 'sm',
              icon: Sparkles,
              onPress: mapMsg(
                Message.UpdatedCoachCharacter({
                  config: { ...cfg, ...preset.config },
                  notice: `Applied ${preset.label} coach preset.`,
                }),
              ),
            }).key(preset.id),
          ),
        ),
      ),
      renderChoiceRow(h, {
        title: 'Base model',
        value: cfg.baseModel,
        items: [
          { id: 'athlete', label: 'Athletic (Modular)' },
          { id: 'athlete_slim', label: 'Lean (Modular)' },
          { id: 'jay', label: 'Jay Tracksuit' },
          { id: 'sophia', label: 'Sophia Runner' },
        ],
        onPick: (baseModel) => update({ baseModel }),
      }),
      renderChoiceRow(h, {
        title: 'Hairstyle',
        value: cfg.hairStyle,
        items: [
          { id: 'none', label: 'None' },
          { id: 'short', label: 'Short' },
          { id: 'puffs', label: 'Puffs' },
          { id: 'ponytail', label: 'Ponytail' },
          { id: 'spiky', label: 'Spiky' },
          { id: 'bob', label: 'Bob' },
        ],
        onPick: (hairStyle) => update({ hairStyle }),
      }),
      renderChoiceRow(h, {
        title: 'Top style',
        value: cfg.topStyle,
        items: [
          { id: 'ringer', label: 'Ringer tee' },
          { id: 'tank', label: 'Tank' },
          { id: 'hoodie', label: 'Hoodie' },
          { id: 'solid', label: 'Classic tee' },
        ],
        onPick: (topStyle) => update({ topStyle }),
      }),
      renderChoiceRow(h, {
        title: 'Bottoms',
        value: cfg.bottomStyle,
        items: [
          { id: 'shorts', label: 'Shorts' },
          { id: 'joggers', label: 'Joggers' },
          { id: 'leggings', label: 'Leggings' },
        ],
        onPick: (bottomStyle) => update({ bottomStyle }),
      }),
      renderChoiceRow(h, {
        title: 'Headgear',
        value: cfg.headgear,
        items: [
          { id: 'none', label: 'None' },
          { id: 'sweatband', label: 'Sweatband' },
          { id: 'headphones', label: 'Headphones' },
          { id: 'cap', label: 'Cap' },
        ],
        onPick: (headgear) => update({ headgear }),
      }),
      renderChoiceRow(h, {
        title: 'Eyewear',
        value: cfg.eyewear,
        items: [
          { id: 'none', label: 'None' },
          { id: 'shades', label: 'Shades' },
          { id: 'round', label: 'Round' },
        ],
        onPick: (eyewear) => update({ eyewear }),
      }),
      renderChoiceRow(h, {
        title: 'Wrist gear',
        value: cfg.wristgear,
        items: [
          { id: 'none', label: 'None' },
          { id: 'wristbands', label: 'Wristbands' },
          { id: 'watch', label: 'Watch' },
        ],
        onPick: (wristgear) => update({ wristgear }),
      }),
      renderSwatchButtons(h, {
        title: 'Accent color',
        value: cfg.accentColor,
        swatches: Coach.ACCENT_SWATCHES,
        onPick: (accentColor) => update({ accentColor }),
      }),
      switchControl(h, {
        label: 'Spider-Verse stepped cadence (12 fps)',
        checked: cfg.steppedMotion,
        onToggle: (steppedMotion) => update({ steppedMotion }),
      }),
      switchControl(h, {
        label: '3D motion arc ribbon',
        checked: cfg.showMotionArc,
        onToggle: (showMotionArc) => update({ showMotionArc }),
      }),
      switchControl(h, {
        label: 'Peripheral breathing halo',
        checked: cfg.showBreathGuide,
        onToggle: (showBreathGuide) => update({ showBreathGuide }),
      }),
      button(h, {
        label: 'Reset coach defaults',
        variant: 'outline',
        size: 'sm',
        icon: RotateCcw,
        onPress: mapMsg(
          Message.UpdatedCoachCharacter({
            config: Coach.DEFAULT_COACH_CHARACTER,
            notice: 'Reset coach to Sunlit Runner defaults.',
          }),
        ),
      }),
    ),
  });
}
