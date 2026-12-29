import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

import { MannequinSvgContext } from '@features/workout/model/mannequin-svg-context';
import type { StageWebGlContext } from '@repo/workout/ui/art-stage-context';
import * as Cut3dRig from '@repo/workout/ui/art-stage-cut3d-rig';
import * as Cut3dShade from '@repo/workout/ui/art-stage-cut3d-shade';
import * as HandGrip from '@repo/workout/ui/art-stage-hand-grip';
import * as MeshGeo from '@repo/workout/ui/art-stage-mesh-geo';
import * as MeshProps from '@repo/workout/ui/art-stage-mesh-props';
import * as StageMotion from '@repo/workout/ui/art-stage-motion';
import * as MuscleMap from '@repo/workout/ui/art-stage-muscle-map';
import * as Cut3dConfig from '@repo/workout/ui/kinetic-cut3d-config';

import { getLabExercise } from '@/src/gallery-lab-kinetic-clips';
import * as LabConfig from '@/src/gallery-lab-kinetic-config';
import * as LabRender from '@/src/gallery-lab-kinetic-render';

describe('3D Cut-Plate Écorché seeded generator & harvested renderer', () => {
  test('reproduces byte-identical 3D projected facets for the same config and seed', () => {
    for (const mode of Cut3dConfig.CUT3D_MODES) {
      const config = Cut3dConfig.CUT3D_PRESETS[mode];
      const ctxA = new MannequinSvgContext();
      const ctxB = new MannequinSvgContext();
      const scene = {
        exerciseId: 'kettlebell-gorilla-row' as const,
        seconds: 1.05,
        yawOffsetDeg: 18,
        pitchDeg: 11,
        width: 640,
        height: 440,
      };
      LabRender.renderKinetic3dVector(ctxA, scene, config);
      LabRender.renderKinetic3dVector(ctxB, scene, config);
      expect(ctxA.paths.length).toBeGreaterThan(80);
      expect(ctxA.paths.map((p) => p.d)).toEqual(ctxB.paths.map((p) => p.d));
    }
  });

  test('rolling a new seed alters 3D cut-plate geometry while keeping valid muscle telemetry', () => {
    const base = Cut3dConfig.HARVESTED_CUT3D_CONFIG;
    const next = { ...base, seed: Cut3dConfig.advanceCut3dSeed(base.seed, 1) };
    expect(next.seed).not.toBe(base.seed);

    const ctxBase = new MannequinSvgContext();
    const ctxNext = new MannequinSvgContext();
    const scene = {
      exerciseId: 'goblet-squat' as const,
      seconds: 1.4,
      yawOffsetDeg: 0,
      pitchDeg: 9,
      width: 640,
      height: 440,
    };
    const phaseBase = LabRender.renderKinetic3dVector(ctxBase, scene, base);
    const phaseNext = LabRender.renderKinetic3dVector(ctxNext, scene, next);
    expect(ctxBase.paths.map((p) => p.d)).not.toEqual(ctxNext.paths.map((p) => p.d));
    expect(phaseBase.muscles.feelLabel).toStartWith('Feel:');
    expect(phaseNext.muscles.feelLabel).toBe(phaseBase.muscles.feelLabel);
  });

  test('renders all 5 3D modes across all 7 exercises and extreme knob bounds without NaN', () => {
    for (const mode of Cut3dConfig.CUT3D_MODES) {
      for (const exerciseId of LabConfig.KINETIC_EXERCISES) {
        for (const bound of ['min', 'max'] as const) {
          const extreme = { ...Cut3dConfig.CUT3D_PRESETS[mode], darkMode: bound === 'max' };
          for (const spec of Cut3dConfig.CUT3D_KNOB_SPECS) {
            extreme[spec.key] = spec[bound];
          }
          const ctx = new MannequinSvgContext();
          const phase = LabRender.renderKinetic3dVector(
            ctx,
            { exerciseId, seconds: 0.95, yawOffsetDeg: 24, pitchDeg: 12, width: 480, height: 320 },
            extreme,
          );
          expect(ctx.paths.length).toBeGreaterThan(50);
          expect(ctx.paths.every(({ d }) => !/NaN|Infinity/u.test(d))).toBe(true);
          expect(phase.repProgress).toBeGreaterThanOrEqual(0);
          expect(phase.repProgress).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  test('WebGL2 pipeline links programs via getProgramParameter and uploads 35k-triangle skinned mesh', () => {
    const shaderToken: WebGLShader = {};
    const programToken: WebGLProgram = {};
    const vaoToken: WebGLVertexArrayObject = {};
    const bufToken: WebGLBuffer = {};
    const locToken: WebGLUniformLocation = {};
    let drawElementsCount = 0;
    const mockGl: StageWebGlContext = {
      VERTEX_SHADER: 35_633,
      FRAGMENT_SHADER: 35_632,
      COMPILE_STATUS: 35_713,
      LINK_STATUS: 35_714,
      ARRAY_BUFFER: 34_962,
      ELEMENT_ARRAY_BUFFER: 34_963,
      STATIC_DRAW: 35_044,
      DYNAMIC_DRAW: 35_048,
      FLOAT: 5126,
      TRIANGLES: 4,
      UNSIGNED_INT: 5125,
      DEPTH_TEST: 2929,
      DEPTH_BUFFER_BIT: 256,
      LEQUAL: 515,
      BLEND: 3042,
      SRC_ALPHA: 770,
      ONE_MINUS_SRC_ALPHA: 771,
      createShader: () => shaderToken,
      shaderSource: () => {},
      compileShader: () => {},
      getShaderParameter: (s: WebGLShader) => {
        if (s !== shaderToken) {
          throw new TypeError('Expected WebGLShader');
        }
        return true;
      },
      deleteShader: () => {},
      createProgram: () => programToken,
      attachShader: () => {},
      linkProgram: () => {},
      getProgramParameter: (p: WebGLProgram) => {
        if (p !== programToken) {
          throw new TypeError('Expected WebGLProgram');
        }
        return true;
      },
      deleteProgram: () => {},
      getUniformLocation: () => locToken,
      createVertexArray: () => vaoToken,
      bindVertexArray: () => {},
      createBuffer: () => bufToken,
      bindBuffer: () => {},
      bufferData: () => {},
      bufferSubData: () => {},
      enableVertexAttribArray: () => {},
      vertexAttribPointer: () => {},
      viewport: () => {},
      enable: () => {},
      disable: () => {},
      clearDepth: () => {},
      clear: () => {},
      depthFunc: () => {},
      depthMask: () => {},
      blendFunc: () => {},
      useProgram: () => {},
      uniform1f: () => {},
      uniform1i: () => {},
      uniform2f: () => {},
      uniform3f: () => {},
      uniform1fv: () => {},
      uniform4fv: () => {},
      uniformMatrix4fv: () => {},
      drawArrays: () => {},
      drawElements: (_mode: number, count: number) => {
        drawElementsCount = count;
      },
    };
    const phase = LabRender.renderKinetic3dWebGl(
      mockGl,
      {
        exerciseId: 'goblet-squat',
        seconds: 0.92,
        yawOffsetDeg: 14,
        pitchDeg: 9,
        width: 640,
        height: 420,
      },
      Cut3dConfig.HARVESTED_CUT3D_CONFIG,
    );
    expect(phase).not.toBeNull();
    expect(drawElementsCount).toBeGreaterThan(90_000);
  });

  test('computes lifelike 22-bone equipment grips, vertical goblet cradle, and floor plank dorsiflexion', () => {
    expect(Cut3dRig.NUM_BONES).toBe(22);

    const gob = getLabExercise('goblet-squat');
    const gobSample = StageMotion.evaluateRefinedStageSample(gob.clip, 0.95);
    expect(HandGrip.isGobletDumbbellScene(gobSample.pose, gobSample.scene)).toBe(true);
    const gobPlace = HandGrip.resolveGobletDumbbellPlacement(gobSample.pose);
    expect(gobPlace.topHeadTop[1]).toBeGreaterThan(gobPlace.botHeadBottom[1] + 0.22);

    const pike = getLabExercise('pilates-board-pike-up');
    const pikeSample = StageMotion.evaluateRefinedStageSample(pike.clip, 0.85);
    const floorHand = HandGrip.resolveHandPoseTarget(
      'l',
      pikeSample.pose,
      pikeSample.scene,
      [1, 0, 0],
      [0, 0, 1],
      [1, 0, 0],
    );
    expect(floorHand.palmX[1]).toBeLessThan(-0.9);
    expect(floorHand.palmY[0]).toBeGreaterThan(0.85);
    expect(floorHand.fingerCurlRad).toBeLessThan(0);

    const rows = new Float32Array(Cut3dRig.NUM_BONES * 12);
    for (const exerciseId of LabConfig.KINETIC_EXERCISES) {
      const loaded = getLabExercise(exerciseId);
      const sample = StageMotion.evaluateRefinedStageSample(loaded.clip, 0.72);
      Cut3dRig.computeSkinBoneRows(sample.pose, sample.scene, rows);
      for (const val of rows) {
        expect(Number.isFinite(val)).toBe(true);
      }
    }

    const ride = getLabExercise('peloton-ride');
    const rideSample = StageMotion.evaluateRefinedStageSample(ride.clip, 0.62);
    const mb = new MeshGeo.Cut3dMeshBuilder();
    MeshProps.emitEquipmentProps3D(mb, rideSample.pose, rideSample.scene);
    expect(mb.vertexCount).toBeGreaterThan(2400);
    const seenRoles = new Set<number>();
    for (let i = 0; i < mb.vertexCount; i += 1) {
      seenRoles.add(mb.meta[i * 4] ?? -1);
    }
    expect(seenRoles.has(MeshGeo.MAT_IRON)).toBe(true);
    expect(seenRoles.has(MeshGeo.MAT_STEEL)).toBe(true);
    expect(seenRoles.has(MeshGeo.MAT_CRIMSON)).toBe(true);
    expect(seenRoles.has(MeshGeo.MAT_SCREEN)).toBe(true);
  });

  test('smooths pike arm rotations, clears Gorilla Row torso, seats Peloton with quad burn, and highlights core flexing', () => {
    const pike = getLabExercise('pilates-board-pike-up');
    const prevRows = new Float32Array(Cut3dRig.NUM_BONES * 12);
    const currRows = new Float32Array(Cut3dRig.NUM_BONES * 12);
    let maxArmMatrixStep = 0;
    let sawFlexedCore = false;
    for (let step = 0; step <= 30; step += 1) {
      const s = StageMotion.evaluateRefinedStageSample(pike.clip, step * 0.08);
      if (s.phase.muscles.feelLabel.toLowerCase().includes('flexed core')) {
        sawFlexedCore = true;
      }
      Cut3dRig.computeSkinBoneRows(s.pose, s.scene, currRows);
      if (step > 0) {
        // Bones 4..7 are left/right upper-arm and forearm 3x4 rotation rows
        for (let idx = 4 * 12; idx < 8 * 12; idx += 1) {
          if (idx % 4 !== 3) {
            maxArmMatrixStep = Math.max(
              maxArmMatrixStep,
              Math.abs((currRows[idx] ?? 0) - (prevRows[idx] ?? 0)),
            );
          }
        }
      }
      prevRows.set(currRows);
    }
    expect(sawFlexedCore).toBe(true);
    expect(maxArmMatrixStep).toBeLessThan(0.24);

    const row = getLabExercise('kettlebell-gorilla-row');
    const rowPeak = StageMotion.evaluateRefinedStageSample(row.clip, 0.85);
    expect(Math.abs(rowPeak.pose.hand_l[2])).toBeGreaterThan(0.175);
    expect(rowPeak.phase.muscles.upper[0]).toBeGreaterThan(0.75);
    expect(rowPeak.phase.muscles.trunk[3]).toBeGreaterThan(0.55);

    const gob = getLabExercise('goblet-squat');
    const gobBottom = StageMotion.evaluateRefinedStageSample(gob.clip, 1.45);
    expect(gobBottom.phase.muscles.legs[0]).toBeGreaterThan(0.75);
    expect(gobBottom.phase.muscles.trunk[3]).toBeGreaterThan(0.72);
    expect(gobBottom.phase.muscles.feelLabel.toLowerCase()).toContain('braced core');

    const ride = getLabExercise('peloton-ride');
    const rideSample = StageMotion.evaluateRefinedStageSample(ride.clip, 0.25);
    expect(rideSample.pose.pelvis[0]).toBeLessThan(-0.15);
    expect(rideSample.phase.muscles.legs[0]).toBeGreaterThanOrEqual(0.64);
    expect(rideSample.phase.muscles.legs[1]).toBeGreaterThanOrEqual(0.64);
    expect(rideSample.phase.muscles.trunk[0]).toBeLessThan(0.3);
    expect(rideSample.phase.muscles.trunk[1]).toBeLessThan(0.3);
  });

  test('renders Studio Clay selective crimson shading, Olympic plate stacks, and live Front/Back SVG muscle maps', () => {
    expect(Cut3dConfig.HARVESTED_CUT3D_CONFIG.mode).toBe('studio-clay');
    expect(Cut3dConfig.HARVESTED_CUT3D_CONFIG).toEqual(Cut3dConfig.CUT3D_PRESETS['studio-clay']);
    const savedHarvestJson: unknown = JSON.parse(
      readFileSync(new URL('gallery-lab-kinetic-saved.json', import.meta.url), 'utf-8'),
    );
    expect(savedHarvestJson).toEqual(Cut3dConfig.HARVESTED_CUT3D_CONFIG);

    const clayCfg = Cut3dConfig.HARVESTED_CUT3D_CONFIG;
    const dormantRgb = Cut3dShade.shadeBodyPixelRgb({
      nx: 0,
      ny: 0.4,
      nz: 0.916,
      vx: 0,
      vy: 0.15,
      vz: 0.988,
      ao: 0.92,
      armor: 0,
      heat: 0,
      fire: 0,
      cutBevel: 0,
      fu: 0.25,
      fv: 0.5,
      seam: 0.85,
      fw: 0.02,
      config: clayCfg,
    });
    // Dormant Studio Clay stays neutral achromatic grey-clay
    expect(Math.abs(dormantRgb[0] - dormantRgb[2])).toBeLessThan(18);

    const activeRgb = Cut3dShade.shadeBodyPixelRgb({
      nx: 0,
      ny: 0.4,
      nz: 0.916,
      vx: 0,
      vy: 0.15,
      vz: 0.988,
      ao: 0.92,
      armor: 0,
      heat: 0.94,
      fire: 1,
      cutBevel: 0,
      fu: 0.25,
      fv: 0.5,
      seam: 0.85,
      fw: 0.02,
      config: clayCfg,
    });
    // Active prime-mover Studio Clay ignites vivid crimson
    expect(activeRgb[0]).toBeGreaterThan(activeRgb[1] + 75);

    // Gripping hands (armor = 1) suppress crimson bleed even under high neighbor heat
    const handRgb = Cut3dShade.shadeBodyPixelRgb({
      nx: 0,
      ny: 0.4,
      nz: 0.916,
      vx: 0,
      vy: 0.15,
      vz: 0.988,
      ao: 0.92,
      armor: 1,
      heat: 0.94,
      fire: 1,
      cutBevel: 0,
      fu: 0.25,
      fv: 0.5,
      seam: 0.85,
      fw: 0.02,
      config: clayCfg,
    });
    expect(Math.abs(handRgb[0] - handRgb[2])).toBeLessThan(18);

    // Barbell Squat emits stepped 3D Olympic plate stacks and Main (Quads, Glutes) + Helps (Core) muscle map
    const bbSquat = getLabExercise('barbell-squat');
    const sqBottom = StageMotion.evaluateRefinedStageSample(bbSquat.clip, 1.52);
    const mb = new MeshGeo.Cut3dMeshBuilder();
    MeshProps.emitEquipmentProps3D(mb, sqBottom.pose, sqBottom.scene);
    expect(mb.vertexCount).toBeGreaterThan(900);

    const sqMap = MuscleMap.evaluateMuscleMap(sqBottom.phase.muscles, clayCfg.tensionGain);
    expect(sqMap.mainLabels).toContain('Quads');
    expect(sqMap.mainLabels).toContain('Glutes');
    expect(sqMap.helpsLabels).toContain('Core');
    expect(sqMap.regionTiers.quad_l).toBe('main');
    expect(sqMap.regionTiers.glute_r).toBe('main');
    expect(sqMap.regionTiers.core).toBe('helps');

    // Barbell Deadlift activates posterior chain (Glutes, Hamstrings, Lower back)
    const bbDead = getLabExercise('barbell-deadlift');
    const dlPull = StageMotion.evaluateRefinedStageSample(bbDead.clip, 0.45);
    const dlMap = MuscleMap.evaluateMuscleMap(dlPull.phase.muscles, clayCfg.tensionGain);
    expect(dlMap.mainLabels).toContain('Hamstrings');
    expect(dlMap.mainLabels).toContain('Glutes');

    for (const p of [...MuscleMap.FRONT_MUSCLE_PATHS, ...MuscleMap.BACK_MUSCLE_PATHS]) {
      expect(/NaN|Infinity/u.test(p.d)).toBe(false);
    }
  });
});
