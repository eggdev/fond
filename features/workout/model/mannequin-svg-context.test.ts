import { expect, test } from 'bun:test';

import { MannequinSvgContext } from '@features/workout/model/mannequin-svg-context';
import { StageGradient } from '@features/workout/model/mannequin-svg-gradient';
import * as StageEnv from '@repo/workout/ui/art-stage-env';
import * as ArtStageMotion from '@repo/workout/ui/art-stage-motion';
import * as ArtStageRender from '@repo/workout/ui/art-stage-render';
import * as MannequinClips from '@repo/workout/ui/mannequin-clips';
import * as FigureGeometry from '@repo/workout/ui/mannequin-figure-geometry';
import * as FigureRender from '@repo/workout/ui/mannequin-figure-render';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';

test('projects scaled shadow ellipses and keeps drawing state local', () => {
  const ctx = new MannequinSvgContext();
  ctx.save();
  ctx.translate(20, 10);
  ctx.scale(8, 3);
  const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  ctx.fillStyle = shadow;
  ctx.globalAlpha = 0.4;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, 2 * Math.PI);
  ctx.fill();
  ctx.restore();
  ctx.fillRect(0, 0, 10, 10);

  expect(shadow.geometry).toEqual({ kind: 'radial', fx: 20, fy: 10, cx: 20, cy: 10, rx: 8, ry: 3 });
  expect(ctx.paths[0]?.d).toBe(' M 28 10 A 8 3 0 0 1 12 10 A 8 3 0 0 1 28 10');
  expect(ctx.paths[0]?.opacity).toBe(0.4);
  expect(ctx.paths[1]).toMatchObject({ paint: '#000', opacity: 1 });
});

test('renders an orbiting ride in both materials with synchronized pedal accents', () => {
  const clip = MannequinClips.createClip(
    {
      exercise_id: 'peloton-ride',
      cycle_s: 1,
      loop: 'cycle',
      generator: 'ride',
      camera: 'three_quarter',
    },
    {},
    { ride: { type: 'flat', position: 'seated', cadence_rpm: [115, 125], effort: 'hard' } },
  );
  expect(ArtStageMotion.naturalCycleSeconds(clip)).toBeCloseTo(0.5);
  expect(ArtStageMotion.remapClipSeconds(clip, 0.25).repProgress).toBeCloseTo(0.5);
  const framing = FigureRender.computeClipFraming(clip);
  for (const [width, height] of [
    [240, 148],
    [368, 228],
    [590, 360],
  ] as const) {
    for (const yaw of [0, 45, 90, 135, 180, 225, 270, 315]) {
      const { pose, scene } = ArtStageMotion.evaluateRefinedStageSample(clip, 0.15);
      const pitch = Skeleton.CAMERA_PITCH;
      const fit = StageEnv.buildProjection(
        pose,
        scene,
        framing,
        yaw,
        pitch,
        width,
        height,
        0.085,
        true,
      );
      for (const point of FigureGeometry.framePoints(pose, yaw, pitch, scene)) {
        const [x, y] = fit.toPx(point);
        expect(x > 0 && x < width && y > 0 && y < height).toBe(true);
      }
    }
  }
  function render(darkMode: boolean, seconds: number, yaw: number) {
    const ctx = new MannequinSvgContext();
    const phase = ArtStageRender.paintArtDirectedStage({
      ctx,
      clip,
      framing,
      seconds,
      yaw,
      darkMode,
      width: 320,
      height: 240,
      variant: 'sunlit',
      localizedMuscles: true,
      closeFraming: true,
    });
    const gradients = ctx.paths
      .map((entry) => entry.paint)
      .filter((paint) => paint instanceof StageGradient);
    expect(ctx.paths[0]?.d).toBe('M 0 0 L 320 0 L 320 240 L 0 240 Z');
    expect(ctx.paths.length).toBeGreaterThan(45);
    expect(ctx.paths.every(({ d }) => !/NaN|Infinity/u.test(d))).toBe(true);
    expect(gradients.some((gradient) => gradient.geometry.kind === 'radial')).toBe(true);
    expect(phase.muscles.feelLabel).toBe('Feel: Quads & glutes');
    return { phase, paths: ctx.paths, backdrop: gradients[0]?.stops };
  }

  const sunlit = render(false, 0.15, 45);
  const nocturne = render(true, 0.15, 45);
  const opposite = render(false, 0.35, 225);
  expect(sunlit.backdrop).not.toEqual(nocturne.backdrop);
  expect(sunlit.phase.repProgress).not.toBe(opposite.phase.repProgress);
  expect(sunlit.paths.map(({ d }) => d)).not.toEqual(opposite.paths.map(({ d }) => d));
});
