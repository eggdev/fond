import * as WorkoutModel from '@features/workout/model/workout';
import { mannequinStage } from '@features/workout/web/mannequin-stage';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as Typography from '@repo/design-system/ui/web/typography';
import * as Coach from '@repo/workout/types/coach-character';
import type { PlaybackStep } from '@repo/workout/types/workout';
import type { Html } from 'effect/ui/html';
import { ArrowLeft, Check, RotateCcw, Sparkles } from 'lucide';

const { Message } = WorkoutModel;

const PREVIEW_STEPS: globalThis.Record<WorkoutModel.CoachPreviewMotion, PlaybackStep> = {
  squat: {
    index: 0,
    id: 'coach-preview-squat',
    blockId: 'preview',
    blockTitle: 'Strength preview',
    blockKind: 'strength_sets',
    stepKind: 'exercise',
    exerciseId: 'dumbbell-front-squat',
    motionId: 'dumbbell-front-squat',
    animationStatus: 'done',
    title: 'Dumbbell Front Squat',
    pacing: 'timed',
    plannedSeconds: 45,
    side: 'both',
    cues: ['Keep chest tall and elbows forward.'],
    audio: { introCue: 'Dumbbell Front Squat' },
  },
  ride: {
    index: 1,
    id: 'coach-preview-ride',
    blockId: 'preview',
    blockTitle: 'Cardio preview',
    blockKind: 'ride',
    stepKind: 'ride_segment',
    exerciseId: 'peloton-ride',
    motionId: null,
    animationStatus: 'done',
    title: 'Peloton Climb',
    pacing: 'timed',
    plannedSeconds: 60,
    side: null,
    rideTarget: {
      type: 'climb',
      position: 'seated',
      cadenceRpm: [80, 88],
      resistance: [42, 48],
      effort: 'moderate',
      seconds: 60,
    },
    cues: ['Smooth circular pedal strokes.'],
    audio: { introCue: 'Peloton Climb' },
  },
  plank: {
    index: 2,
    id: 'coach-preview-plank',
    blockId: 'preview',
    blockTitle: 'Flow preview',
    blockKind: 'flow',
    stepKind: 'exercise',
    exerciseId: 'downward-dog-to-high-plank',
    motionId: 'downward-dog-to-high-plank',
    animationStatus: 'done',
    title: 'Downward Dog to Plank',
    pacing: 'timed',
    plannedSeconds: 45,
    side: 'both',
    cues: ['Glide smoothly with steady shoulders.'],
    audio: { introCue: 'Downward Dog to Plank' },
  },
};

const TABS: ReadonlyArray<{ readonly id: WorkoutModel.CoachCreatorTab; readonly label: string }> = [
  { id: 'body', label: 'Body' },
  { id: 'hair', label: 'Hair' },
  { id: 'outfit', label: 'Outfit' },
  { id: 'gear', label: 'Gear' },
  { id: 'motion', label: 'Motion' },
];

function renderOptionPills<M, T extends string>(
  h: Html.H<M>,
  options: {
    readonly title: string;
    readonly value: T;
    readonly items: ReadonlyArray<{ readonly id: T; readonly label: string }>;
    readonly onPick: (next: T) => M;
  },
) {
  return h.div.class('flex flex-col gap-2').children(
    Typography.small(h).children(options.title),
    h.div.class('flex flex-wrap gap-1.5').children(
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

function renderSwatchRow<M>(
  h: Html.H<M>,
  options: {
    readonly title: string;
    readonly value: string;
    readonly swatches: ReadonlyArray<Coach.CoachSwatch>;
    readonly onPick: (hex: string) => M;
  },
) {
  return h.div.class('flex flex-col gap-2').children(
    Typography.small(h).children(options.title),
    h.div.class('flex flex-wrap gap-2').children(
      options.swatches.map((swatch) => {
        const selected = options.value.toLowerCase() === swatch.hex.toLowerCase();
        return h.div
          .key(swatch.hex)
          .class(
            'inline-flex items-center gap-1.5 rounded-pill border border-line bg-surface px-1.5 py-0.5',
          )
          .children(
            h.span
              .class('h-4 w-4 shrink-0 rounded-full border border-line')
              .attr('aria-hidden', 'true')
              .style({ backgroundColor: swatch.hex }),
            button(h, {
              label: swatch.label,
              variant: selected ? 'secondary' : 'ghost',
              size: 'sm',
              ...(selected ? { icon: Check } : {}),
              onPress: options.onPick(swatch.hex),
            }).attr('aria-pressed', selected ? 'true' : 'false'),
          );
      }),
    ),
  );
}

function renderTabControls<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const cfg = model.coachCharacter;
  const isModular = Coach.COACH_MODEL_FILES[cfg.baseModel].modularOutfit;
  const update = (patch: Partial<Coach.CoachCharacterConfig>) =>
    mapMsg(Message.UpdatedCoachCharacter({ config: { ...cfg, ...patch } }));

  if (model.coachCreatorTab === 'body') {
    return h.div.class('flex flex-col gap-5').children(
      renderOptionPills(h, {
        title: 'Character base',
        value: cfg.baseModel,
        items: [
          { id: 'athlete', label: 'Athletic (Modular)' },
          { id: 'athlete_slim', label: 'Lean (Modular)' },
          { id: 'jay', label: 'Jay Tracksuit' },
          { id: 'sophia', label: 'Sophia Runner' },
        ],
        onPick: (baseModel) => update({ baseModel }),
      }),
      isModular
        ? renderSwatchRow(h, {
            title: 'Skin tone',
            value: cfg.skinTone,
            swatches: Coach.SKIN_SWATCHES,
            onPick: (skinTone) => update({ skinTone }),
          })
        : Typography.muted(h).children(
            'Preset characters keep their sculpted outfit; switch to Athletic or Lean (Modular) for full skin & outfit customization, or add Gear & Motion tweaks anytime.',
          ),
    );
  }

  if (model.coachCreatorTab === 'hair') {
    return h.div.class('flex flex-col gap-5').children(
      renderOptionPills(h, {
        title: 'Hairstyle',
        value: cfg.hairStyle,
        items: [
          { id: 'none', label: 'None' },
          { id: 'short', label: 'Short crop' },
          { id: 'puffs', label: 'Twin puffs' },
          { id: 'ponytail', label: 'Ponytail' },
          { id: 'spiky', label: 'Spiky' },
          { id: 'bob', label: 'Soft bob' },
        ],
        onPick: (hairStyle) => update({ hairStyle }),
      }),
      renderSwatchRow(h, {
        title: 'Hair color',
        value: cfg.hairColor,
        swatches: Coach.HAIR_SWATCHES,
        onPick: (hairColor) => update({ hairColor }),
      }),
    );
  }

  if (model.coachCreatorTab === 'outfit') {
    if (!isModular) {
      return h.div.class('flex flex-col gap-3').children(
        Typography.muted(h).children(
          'Switch to Athletic (Modular) or Lean (Modular) in the Body tab to customize tops, stripes, bottoms, and sneakers.',
        ),
        button(h, {
          label: 'Switch to Modular Athlete',
          variant: 'secondary',
          size: 'sm',
          onPress: update({ baseModel: 'athlete' }),
        }),
      );
    }
    return h.div.class('flex flex-col gap-5').children(
      renderOptionPills(h, {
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
      renderSwatchRow(h, {
        title: 'Top color',
        value: cfg.topColor,
        swatches: Coach.OUTFIT_SWATCHES,
        onPick: (topColor) => update({ topColor }),
      }),
      renderSwatchRow(h, {
        title: 'Stripe & trim accent',
        value: cfg.topAccent,
        swatches: Coach.OUTFIT_SWATCHES,
        onPick: (topAccent) => update({ topAccent }),
      }),
      renderOptionPills(h, {
        title: 'Bottoms',
        value: cfg.bottomStyle,
        items: [
          { id: 'shorts', label: 'Split shorts' },
          { id: 'joggers', label: 'Joggers' },
          { id: 'leggings', label: 'Leggings' },
        ],
        onPick: (bottomStyle) => update({ bottomStyle }),
      }),
      renderSwatchRow(h, {
        title: 'Bottom color',
        value: cfg.bottomColor,
        swatches: Coach.OUTFIT_SWATCHES,
        onPick: (bottomColor) => update({ bottomColor }),
      }),
      renderSwatchRow(h, {
        title: 'Sneakers',
        value: cfg.shoeColor,
        swatches: Coach.OUTFIT_SWATCHES,
        onPick: (shoeColor) => update({ shoeColor }),
      }),
    );
  }

  if (model.coachCreatorTab === 'gear') {
    return h.div.class('flex flex-col gap-5').children(
      renderOptionPills(h, {
        title: 'Headgear',
        value: cfg.headgear,
        items: [
          { id: 'none', label: 'None' },
          { id: 'sweatband', label: 'Sweatband' },
          { id: 'headphones', label: 'Headphones' },
          { id: 'cap', label: 'Running cap' },
        ],
        onPick: (headgear) => update({ headgear }),
      }),
      renderOptionPills(h, {
        title: 'Eyewear',
        value: cfg.eyewear,
        items: [
          { id: 'none', label: 'None' },
          { id: 'shades', label: 'Sport shades' },
          { id: 'round', label: 'Round frames' },
        ],
        onPick: (eyewear) => update({ eyewear }),
      }),
      renderOptionPills(h, {
        title: 'Wrist gear',
        value: cfg.wristgear,
        items: [
          { id: 'none', label: 'None' },
          { id: 'wristbands', label: 'Wristbands' },
          { id: 'watch', label: 'Sport watch' },
        ],
        onPick: (wristgear) => update({ wristgear }),
      }),
      renderSwatchRow(h, {
        title: 'Gear & sneaker sole accent',
        value: cfg.accentColor,
        swatches: Coach.ACCENT_SWATCHES,
        onPick: (accentColor) => update({ accentColor }),
      }),
    );
  }

  return h.div.class('flex flex-col gap-4').children(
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
      label: 'Peripheral breathing halo & chest breath',
      checked: cfg.showBreathGuide,
      onToggle: (showBreathGuide) => update({ showBreathGuide }),
    }),
    switchControl(h, {
      label: 'Floor contact stability rings',
      checked: cfg.showAnchors,
      onToggle: (showAnchors) => update({ showAnchors }),
    }),
  );
}

export function coachCreatorView<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const cfg = model.coachCharacter;
  const previewStep = PREVIEW_STEPS[model.coachPreviewMotion];

  return h.div
    .class('@container mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-5 @xl:px-6')
    .children(
      h.div.class('flex flex-wrap items-center justify-between gap-3').children(
        h.div.class('flex items-center gap-3').children(
          button(h, {
            label: 'Back to Today',
            variant: 'ghost',
            size: 'sm',
            icon: ArrowLeft,
            onPress: mapMsg(Message.SwitchedView({ mode: 'today' })),
          }),
          h.div
            .class('flex flex-col')
            .children(
              Typography.h2(h).children('Fond Coach Studio'),
              Typography.muted(h).children(
                'Wind Waker cel-shaded 3D · mix modular body, hair, outfits & gear',
              ),
            ),
        ),
        button(h, {
          label: 'Reset defaults',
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
      h.div.class('grid grid-cols-1 gap-6 @2xl:grid-cols-12').children(
        h.div.class('flex flex-col gap-3 @2xl:col-span-6').children(
          mannequinStage(h, { step: previewStep, paused: false }),
          h.div.class('flex flex-wrap items-center justify-between gap-2').children(
            h.div.class('flex flex-wrap gap-1.5').children(
              (
                [
                  { id: 'squat', label: 'Dumbbell Squat' },
                  { id: 'ride', label: 'Peloton Ride' },
                  { id: 'plank', label: 'Dog → Plank' },
                ] as const
              ).map((item) =>
                button(h, {
                  label: item.label,
                  variant: model.coachPreviewMotion === item.id ? 'primary' : 'outline',
                  size: 'sm',
                  onPress: mapMsg(Message.SelectedCoachPreviewMotion({ motion: item.id })),
                }).key(item.id),
              ),
            ),
            badge(h, { variant: 'secondary', label: 'Saved automatically' }),
          ),
        ),
        h.div.class('flex flex-col gap-4 @2xl:col-span-6').children(
          WebCard.card(h, { flat: true, size: 'sm' }).children(
            WebCard.cardHeader(h, { size: 'sm' }).children(
              WebCard.cardTitle(h).children('Quick presets'),
            ),
            WebCard.cardContent(h, { size: 'sm' }).children(
              h.div.class('flex flex-wrap gap-2').children(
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
          ),
          WebCard.card(h, { flat: true }).children(
            WebCard.cardHeader(h).children(
              h.div.class('flex flex-wrap gap-1.5').children(
                TABS.map((tab) =>
                  button(h, {
                    label: tab.label,
                    variant: model.coachCreatorTab === tab.id ? 'primary' : 'ghost',
                    size: 'sm',
                    onPress: mapMsg(Message.SelectedCoachCreatorTab({ tab: tab.id })),
                  }).key(tab.id),
                ),
              ),
            ),
            WebCard.cardContent(h).children(renderTabControls(h, model, mapMsg)),
          ),
        ),
      ),
    );
}
