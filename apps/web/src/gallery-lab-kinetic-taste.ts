import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import { slider } from '@repo/design-system/ui/web/slider';
import { text } from '@repo/design-system/ui/web/text';
import * as Typography from '@repo/design-system/ui/web/typography';
import * as MuscleMap from '@repo/workout/ui/art-stage-muscle-map';
import * as Cut3dConfig from '@repo/workout/ui/kinetic-cut3d-config';
import type { KineticCut3dConfig } from '@repo/workout/ui/kinetic-cut3d-config';
import * as Vec from '@repo/workout/ui/mannequin-vec';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { Command, Component } from 'effect/ui';
import { Html } from 'effect/ui/html';

import * as LabCanvas from '@/src/gallery-lab-kinetic-canvas';
import { getLabExercise } from '@/src/gallery-lab-kinetic-clips';
import * as LabConfig from '@/src/gallery-lab-kinetic-config';
import { labStyles as styles } from '@/src/gallery-lab-kinetic-styles';

const SavedEntrySchema = Schema.Struct({
  label: Schema.String,
  config: Cut3dConfig.KineticCut3dConfigSchema,
});

const LabModel = Schema.Struct({
  config: Cut3dConfig.KineticCut3dConfigSchema,
  exerciseId: Schema.Literals(LabConfig.KINETIC_EXERCISES),
  cameraView: Schema.Literals(LabConfig.CAMERA_VIEWS),
  targetYawDeg: Schema.Number,
  targetPitchDeg: Schema.Number,
  zoom: Schema.Number,
  cameraNonce: Schema.Number,
  autoOrbit: Schema.Boolean,
  paused: Schema.Boolean,
  slowMo: Schema.Boolean,
  rollStep: Schema.Number,
  savedNotice: Schema.NullOr(Schema.String),
  saved: Schema.Array(SavedEntrySchema),
});

const DEFAULT_META = {
  id: 'studio-clay' as const,
  label: 'Studio Clay',
  tradition: 'Alabaster Tendon & Slate Clay × Crimson',
  summary:
    'Matte studio clay musculature with pale porcelain tendon sheaths, monochromatic satin equipment, and selective crimson prime-mover ignition.',
};

const { LabMessage } = LabCanvas;

function renderAnatomySvgColumn<M>(
  h: Html.H<M>,
  title: string,
  regions: ReadonlyArray<MuscleMap.MuscleMapRegionPath>,
  darkMode: boolean,
) {
  const silFill = MuscleMap.silhouetteFillColor(darkMode);
  const dormFill = MuscleMap.tierFillColor('dormant', darkMode);
  return h.div.class(stylex.props(styles.muscleSvgCol).className).children(
    h.span.class(stylex.props(styles.muscleViewTag).className).children(title),
    h.svg
      .attrs({ viewBox: '0 0 120 260', 'aria-label': `${title} muscle map` })
      .class(stylex.props(styles.muscleSvg).className)
      .children(
        ...MuscleMap.MUSCLE_MAP_SILHOUETTE_PATHS.map((d, idx) =>
          h.path.key(`sil-${idx}`).attrs({ d, fill: silFill, 'data-muscle-sil': 'true' }),
        ),
        ...regions.map((item, idx) =>
          h.path.key(`reg-${item.id}-${idx}`).attrs({
            d: item.d,
            fill: dormFill,
            'data-muscle-region': item.id,
          }),
        ),
      ),
  );
}

const KineticTasteLab = Html.component({
  name: 'KineticCut3dLab',
  model: LabModel,
  message: LabMessage,
})
  .make({
    init: () => ({
      config: Cut3dConfig.CUT3D_PRESETS['studio-clay'],
      exerciseId: 'barbell-squat' as const,
      cameraView: 'three-quarter' as const,
      targetYawDeg: 14,
      targetPitchDeg: 9,
      zoom: 1.16,
      cameraNonce: 1,
      autoOrbit: false,
      paused: false,
      slowMo: false,
      rollStep: 1,
      savedNotice: null,
      saved: [
        { label: 'Harvested prod', config: Cut3dConfig.HARVESTED_CUT3D_CONFIG },
        ...Cut3dConfig.CUT3D_MODES.map((m) => ({
          label: `${m} #${Cut3dConfig.CUT3D_PRESETS[m].seed}`,
          config: Cut3dConfig.CUT3D_PRESETS[m],
        })),
      ],
    }),
    update: {
      SelectedMode: ($, { mode }) => {
        const preset = Cut3dConfig.CUT3D_PRESETS[mode];
        return $.evolve({
          config: { ...preset, darkMode: $.model.config.darkMode },
          savedNotice: null,
        });
      },
      SelectedExercise: ($, { exerciseId }) => $.evolve({ exerciseId }),
      SelectedCameraView: ($, { view }) => {
        const spec =
          LabConfig.CAMERA_VIEW_SPECS.find((item) => item.id === view) ??
          LabConfig.CAMERA_VIEW_SPECS[0];
        return $.evolve({
          cameraView: view,
          targetYawDeg: spec?.yawOffsetDeg ?? 0,
          targetPitchDeg: spec?.pitchDeg ?? 9,
          autoOrbit: false,
          cameraNonce: $.model.cameraNonce + 1,
        });
      },
      AdjustedZoom: ($, { delta }) =>
        $.evolve({ zoom: Vec.clamp($.model.zoom + delta, 0.72, 2.35) }),
      ToggledAutoOrbit: ($) => $.evolve({ autoOrbit: !$.model.autoOrbit }),
      ToggledDarkMode: ($) =>
        $.evolve({ config: { ...$.model.config, darkMode: !$.model.config.darkMode } }),
      ToggledPause: ($) => $.evolve({ paused: !$.model.paused }),
      ToggledSlowMo: ($) => $.evolve({ slowMo: !$.model.slowMo }),
      RolledSeed: ($) => {
        const nextStep = $.model.rollStep + 1;
        const nextSeed = Cut3dConfig.advanceCut3dSeed($.model.config.seed, nextStep);
        return $.evolve({
          rollStep: nextStep,
          config: { ...$.model.config, seed: nextSeed },
          savedNotice: null,
        });
      },
      ChangedKnob: ($, { key, value }) =>
        $.evolve({
          config: { ...$.model.config, [key]: value },
          savedNotice: null,
        }),
      ClickedSave: ($) => {
        const entry = {
          label: `${$.model.config.mode} #${$.model.config.seed}`,
          config: $.model.config,
        };
        const deduped = $.model.saved.filter((item) => item.label !== entry.label);
        return $.evolve({ saved: [entry, ...deduped].slice(0, 8) }).run(
          LabCanvas.SaveKineticConfig.make({ config: $.model.config }).pipe(
            Command.map((notice) => LabMessage.SaveCompleted({ notice })),
          ),
        );
      },
      SaveCompleted: ($, { notice }) => $.evolve({ savedNotice: notice }),
      RecalledConfig: ($, { config }) => $.evolve({ config, savedNotice: null }),
    },
    view: (h, model) => {
      const activeMeta =
        Cut3dConfig.Cut3dModeMeta.find((item) => item.id === model.config.mode) ?? DEFAULT_META;

      return h.div.class(stylex.props(styles.root).className).children(
        h.div.class(stylex.props(styles.header).className).children(
          h.div.children(
            Typography.h1(h).children('3D Studio Clay & Skinned Écorché Lab'),
            text(h).children(
              'Harvested 35k-triangle 22-bone Studio Clay athlete · Drag 3D yaw & pitch · Scroll or +/− to zoom · Click stage to roll seed.',
            ),
          ),
          h.div.class(stylex.props(styles.chipRow).className).children(
            badge(h, {
              variant: 'outline',
              label:
                model.config.mode === Cut3dConfig.HARVESTED_CUT3D_CONFIG.mode
                  ? 'Harvested to workout stage'
                  : '3D lab variant',
            }),
            button(h, {
              label: model.config.darkMode ? 'Nocturne studio' : 'Sunlit studio',
              variant: 'secondary',
              size: 'sm',
              onPress: LabMessage.ToggledDarkMode(),
            }),
            button(h, {
              label: model.autoOrbit ? 'Orbiting 360°' : 'Auto-orbit',
              variant: model.autoOrbit ? 'primary' : 'outline',
              size: 'sm',
              onPress: LabMessage.ToggledAutoOrbit(),
            }),
            button(h, {
              label: model.slowMo ? '0.5× slow' : '1× tempo',
              variant: model.slowMo ? 'primary' : 'outline',
              size: 'sm',
              onPress: LabMessage.ToggledSlowMo(),
            }),
            button(h, {
              label: model.paused ? 'Resume' : 'Pause',
              variant: 'ghost',
              size: 'sm',
              onPress: LabMessage.ToggledPause(),
            }),
          ),
        ),

        h.div.class(stylex.props(styles.stripGrid).className).children(
          Cut3dConfig.Cut3dModeMeta.map((meta) => {
            const isSelected = meta.id === model.config.mode;
            const cardConfig: KineticCut3dConfig = isSelected
              ? model.config
              : { ...Cut3dConfig.CUT3D_PRESETS[meta.id], darkMode: model.config.darkMode };
            return h.div
              .key(meta.id)
              .class(stylex.props(styles.stripCard, isSelected && styles.stripCardActive).className)
              .children(
                h.div.class(stylex.props(styles.stripCanvasWrap).className).children(
                  h.canvas.class(stylex.props(styles.fillCanvas).className).onMount(
                    LabCanvas.LabCanvasMount({
                      config: cardConfig,
                      exerciseId: model.exerciseId,
                      paused: model.paused,
                      slowMo: model.slowMo,
                      autoOrbit: model.autoOrbit,
                      targetYawDeg: model.targetYawDeg,
                      targetPitchDeg: model.targetPitchDeg,
                      zoom: 1.14,
                      cameraNonce: model.cameraNonce,
                      interactive: false,
                    }),
                  ),
                  h.canvas
                    .attrs({
                      'data-kinetic-fallback': 'true',
                      'aria-hidden': 'true',
                      hidden: 'true',
                    })
                    .class(stylex.props(styles.fallbackCanvas).className),
                ),
                h.div.class(stylex.props(styles.stripMeta).className).children(
                  button(h, {
                    label: meta.label,
                    variant: isSelected ? 'primary' : 'outline',
                    size: 'sm',
                    onPress: LabMessage.SelectedMode({ mode: meta.id }),
                  }),
                  h.span.class(stylex.props(styles.stripSub).className).children(meta.tradition),
                ),
              );
          }),
        ),

        h.div.class(stylex.props(styles.workbench).className).children(
          h.div
            .attr('data-kinetic-stage', 'true')
            .class(stylex.props(styles.stageCard).className)
            .children(
              h.div.class(stylex.props(styles.toolbar).className).children(
                h.div.class(stylex.props(styles.chipRow).className).children(
                  LabConfig.KINETIC_EXERCISES.map((exId) => {
                    const ex = getLabExercise(exId);
                    return button(h, {
                      label: ex.label.split(' · ')[0] ?? exId,
                      variant: model.exerciseId === exId ? 'primary' : 'ghost',
                      size: 'sm',
                      onPress: LabMessage.SelectedExercise({ exerciseId: exId }),
                    }).key(exId);
                  }),
                ),
                h.div.class(stylex.props(styles.chipRow).className).children(
                  LabConfig.CAMERA_VIEW_SPECS.map((cam) =>
                    button(h, {
                      label: cam.label,
                      variant:
                        !model.autoOrbit && model.cameraView === cam.id ? 'secondary' : 'ghost',
                      size: 'sm',
                      onPress: LabMessage.SelectedCameraView({ view: cam.id }),
                    }).key(cam.id),
                  ),
                  button(h, {
                    label: '−',
                    variant: 'outline',
                    size: 'sm',
                    onPress: LabMessage.AdjustedZoom({ delta: -0.14 }),
                  }),
                  button(h, {
                    label: '+',
                    variant: 'outline',
                    size: 'sm',
                    onPress: LabMessage.AdjustedZoom({ delta: 0.14 }),
                  }),
                  badge(h, {
                    variant: 'outline',
                    label: `Seed #${model.config.seed}`,
                    className: 'tabular-nums',
                  }),
                  button(h, {
                    label: 'New seed',
                    variant: 'secondary',
                    size: 'sm',
                    onPress: LabMessage.RolledSeed(),
                  }),
                ),
              ),
              h.div.class(stylex.props(styles.stageSplit).className).children(
                h.div.class(stylex.props(styles.mainCanvasWrap).className).children(
                  h.canvas
                    .attrs({
                      role: 'img',
                      tabindex: '0',
                      'aria-label': `${activeMeta.label} 3D WebGL2 movement stage, seed ${model.config.seed}. Drag to orbit 3D, click for a new seed.`,
                    })
                    .class(stylex.props(styles.interactiveCanvas).className)
                    .onMount(
                      LabCanvas.LabCanvasMount({
                        config: model.config,
                        exerciseId: model.exerciseId,
                        paused: model.paused,
                        slowMo: model.slowMo,
                        autoOrbit: model.autoOrbit,
                        targetYawDeg: model.targetYawDeg,
                        targetPitchDeg: model.targetPitchDeg,
                        zoom: model.zoom,
                        cameraNonce: model.cameraNonce,
                        interactive: true,
                      }),
                    ),
                  h.canvas
                    .attrs({
                      'data-kinetic-fallback': 'true',
                      'aria-hidden': 'true',
                      hidden: 'true',
                    })
                    .class(stylex.props(styles.fallbackCanvas).className),
                  h.div
                    .attrs({
                      'data-kinetic-callout-wrap': 'true',
                      'aria-hidden': 'true',
                      hidden: 'true',
                    })
                    .class(stylex.props(styles.calloutSvg).className)
                    .children(
                      h.svg
                        .attr('aria-hidden', 'true')
                        .class(stylex.props(styles.calloutSvg).className)
                        .children(
                          h.path
                            .attrs({
                              'data-kinetic-callout-line': 'true',
                              fill: 'none',
                              'stroke-width': '1.35',
                              'stroke-linecap': 'round',
                              'stroke-linejoin': 'round',
                            })
                            .class('stroke-accent'),
                          h.circle
                            .attrs({ 'data-kinetic-callout-dot': 'true', r: '3.2' })
                            .class('fill-accent'),
                        ),
                      h.span
                        .attr('data-kinetic-callout-label', 'true')
                        .class(stylex.props(styles.calloutPill).className),
                    ),
                ),
                h.div
                  .class(stylex.props(styles.muscleMapPane).className)
                  .children(
                    h.div
                      .class(stylex.props(styles.muscleSvgPair).className)
                      .children(
                        renderAnatomySvgColumn(
                          h,
                          'FRONT',
                          MuscleMap.FRONT_MUSCLE_PATHS,
                          model.config.darkMode,
                        ),
                        renderAnatomySvgColumn(
                          h,
                          'BACK',
                          MuscleMap.BACK_MUSCLE_PATHS,
                          model.config.darkMode,
                        ),
                      ),
                    h.div
                      .class(stylex.props(styles.muscleLegend).className)
                      .children(
                        h.div
                          .class(stylex.props(styles.legendRow).className)
                          .children(
                            h.span.class(stylex.props(styles.legendDotMain).className),
                            h.span.class(stylex.props(styles.legendKey).className).children('Main'),
                            h.span
                              .attr('data-kinetic-main-muscles', 'true')
                              .class(stylex.props(styles.legendVal).className)
                              .children('Quads, Glutes'),
                          ),
                        h.div
                          .class(stylex.props(styles.legendRow).className)
                          .children(
                            h.span.class(stylex.props(styles.legendDotHelps).className),
                            h.span
                              .class(stylex.props(styles.legendKey).className)
                              .children('Helps'),
                            h.span
                              .attr('data-kinetic-helps-muscles', 'true')
                              .class(stylex.props(styles.legendVal).className)
                              .children('Core, Hamstrings'),
                          ),
                      ),
                  ),
              ),
              h.div
                .class(stylex.props(styles.footerBar).className)
                .children(
                  h.span.attr('data-kinetic-telemetry', 'true').children(activeMeta.summary),
                  h.span.children(`${activeMeta.label} · ${activeMeta.tradition}`),
                ),
            ),

          h.div.class(stylex.props(styles.panel).className).children(
            ...Cut3dConfig.CUT3D_KNOB_SPECS.map((spec) => {
              const val = model.config[spec.key];
              return h.div
                .key(spec.key)
                .class(stylex.props(styles.knobRow).className)
                .children(
                  h.div
                    .class(stylex.props(styles.knobHeader).className)
                    .children(
                      h.span.class(stylex.props(styles.knobLabel).className).children(spec.label),
                      h.span
                        .class(stylex.props(styles.knobVal).className)
                        .children(Number.isInteger(spec.step) ? String(val) : val.toFixed(2)),
                    ),
                  slider(h, {
                    key: `knob-${spec.key}`,
                    min: spec.min,
                    max: spec.max,
                    step: spec.step,
                    value: [val],
                    attrs: { 'aria-label': spec.label },
                    onValueChange: ([next]) =>
                      LabMessage.ChangedKnob({ key: spec.key, value: next ?? val }),
                  }),
                  h.span.class(stylex.props(styles.knobHint).className).children(spec.hint),
                );
            }),

            button(h, {
              label: 'Save config JSON',
              variant: 'primary',
              onPress: LabMessage.ClickedSave(),
            }),
            model.savedNotice !== null && text(h).children(model.savedNotice),

            h.div.class(stylex.props(styles.savedRail).className).children(
              h.span.class(stylex.props(styles.knobLabel).className).children('Saved variations'),
              h.div.class(stylex.props(styles.chipRow).className).children(
                model.saved.map((item) =>
                  button(h, {
                    label: item.label,
                    variant:
                      item.config.mode === model.config.mode &&
                      item.config.seed === model.config.seed
                        ? 'secondary'
                        : 'outline',
                    size: 'sm',
                    onPress: LabMessage.RecalledConfig({ config: item.config }),
                  }).key(item.label),
                ),
              ),
            ),
          ),
        ),
      );
    },
  })
  .pipe(Component.provide(LabCanvas.SaveKineticConfig.layer));

export function galleryLabKineticTaste<M>(h: Html.H<M>) {
  return KineticTasteLab(h, { key: 'kinetic-taste-lab' });
}
