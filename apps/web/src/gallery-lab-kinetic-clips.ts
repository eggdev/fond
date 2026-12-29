import type {
  BasePoses,
  Pose,
  MotionClip,
  MotionFile,
  Vec3,
} from '@repo/workout/types/mannequin-core';
import type { ClipFraming } from '@repo/workout/types/mannequin-render';
import * as MannequinClips from '@repo/workout/ui/mannequin-clips';
import * as FigureRender from '@repo/workout/ui/mannequin-figure-render';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';

import type { KineticExerciseId } from '@/src/gallery-lab-kinetic-config';

type SymmetricPoseSpec = {
  readonly pelvis: Vec3;
  readonly chest: Vec3;
  readonly head: Vec3;
  readonly shoulder: Vec3;
  readonly elbow: Vec3;
  readonly hand: Vec3;
  readonly hip: Vec3;
  readonly knee: Vec3;
  readonly ankle: Vec3;
  readonly toe: Vec3;
};

function mirrorZ(v: Vec3): Vec3 {
  return [v[0], v[1], -v[2]];
}

function symJoints(spec: SymmetricPoseSpec): Pose {
  return {
    pelvis: spec.pelvis,
    chest: spec.chest,
    head: spec.head,
    shoulder_l: mirrorZ(spec.shoulder),
    elbow_l: mirrorZ(spec.elbow),
    hand_l: mirrorZ(spec.hand),
    shoulder_r: spec.shoulder,
    elbow_r: spec.elbow,
    hand_r: spec.hand,
    hip_l: mirrorZ(spec.hip),
    knee_l: mirrorZ(spec.knee),
    ankle_l: mirrorZ(spec.ankle),
    toe_l: mirrorZ(spec.toe),
    hip_r: spec.hip,
    knee_r: spec.knee,
    ankle_r: spec.ankle,
    toe_r: spec.toe,
  };
}

const FEET_CONTACTS = ['ankle_l', 'ankle_r', 'toe_l', 'toe_r'] as const;

const LAB_BASE_POSES: BasePoses = {
  deadlift_start: {
    contacts: [...FEET_CONTACTS],
    joints: symJoints({
      pelvis: [-0.3, 0.596, 0],
      chest: [0.115, 0.769, 0],
      head: [0.288, 0.921, 0],
      shoulder: [0.115, 0.769, 0.18],
      elbow: [0.058, 0.489, 0.227],
      hand: [0.05, 0.219, 0.24],
      hip: [-0.3, 0.596, 0.09],
      knee: [0.112, 0.467, 0.177],
      ankle: [0, 0.066, 0.12],
      toe: [0.153, 0.02, 0.128],
    }),
  },
  standing: {
    contacts: [...FEET_CONTACTS],
    joints: symJoints({
      pelvis: [0, 0.929, 0],
      chest: [0, 1.379, 0],
      head: [0, 1.609, 0],
      shoulder: [0, 1.379, 0.18],
      elbow: [-0.004, 1.09, 0.207],
      hand: [0.021, 0.823, 0.232],
      hip: [0, 0.929, 0.09],
      knee: [0.007, 0.489, 0.095],
      ankle: [0, 0.07, 0.1],
      toe: [0.152, 0.02, 0.108],
    }),
  },
  deep_squat: {
    contacts: [...FEET_CONTACTS],
    joints: symJoints({
      pelvis: [-0.13, 0.297, 0],
      chest: [0.095, 0.686, 0],
      head: [0.151, 0.909, 0],
      shoulder: [0.095, 0.686, 0.18],
      elbow: [0.381, 0.643, 0.194],
      hand: [0.65, 0.657, 0.167],
      hip: [-0.13, 0.297, 0.09],
      knee: [0.264, 0.378, 0.269],
      ankle: [0, 0.067, 0.17],
      toe: [0.147, 0.02, 0.212],
    }),
  },
  high_plank: {
    contacts: ['hand_l', 'hand_r', 'toe_l', 'toe_r'],
    joints: symJoints({
      pelvis: [-0.18, 0.44, 0],
      chest: [0.245, 0.587, 0],
      head: [0.47, 0.634, 0],
      shoulder: [0.245, 0.587, 0.18],
      elbow: [0.218, 0.298, 0.19],
      hand: [0.25, 0.03, 0.2],
      hip: [-0.18, 0.44, 0.09],
      knee: [-0.596, 0.296, 0.085],
      ankle: [-0.997, 0.171, 0.08],
      toe: [-0.941, 0.021, 0.08],
    }),
  },
  downward_dog: {
    contacts: ['hand_l', 'hand_r', 'ankle_l', 'ankle_r', 'toe_l', 'toe_r'],
    joints: symJoints({
      pelvis: [-0.486, 0.75, 0],
      chest: [-0.151, 0.449, 0],
      head: [-0.043, 0.246, 0],
      shoulder: [-0.151, 0.449, 0.18],
      elbow: [0.036, 0.228, 0.194],
      hand: [0.25, 0.03, 0.2],
      hip: [-0.486, 0.75, 0.09],
      knee: [-0.75, 0.398, 0.095],
      ankle: [-1.012, 0.07, 0.1],
      toe: [-0.86, 0.02, 0.1],
    }),
  },
};

const LAB_MOTIONS: globalThis.Record<KineticExerciseId, { label: string; motion: MotionFile }> = {
  'barbell-squat': {
    label: 'Barbell Squat · 185 lb',
    motion: {
      exercise_id: 'barbell-squat',
      sides: 'none',
      loop: 'pingpong',
      cycle_s: 3.1,
      camera: 'three_quarter',
      props: [{ id: 'bar', type: 'barbell', length: 2.1, plates: 0.215 }],
      keyframes: [
        {
          t: 0,
          base: 'standing',
          joints: symJoints({
            pelvis: [0.02, 0.929, 0],
            chest: [0.03, 1.379, 0],
            head: [0.038, 1.609, 0],
            shoulder: [0.03, 1.379, 0.18],
            elbow: [-0.085, 1.158, 0.328],
            hand: [-0.072, 1.404, 0.436],
            hip: [0.02, 0.929, 0.09],
            knee: [0.03, 0.49, 0.155],
            ankle: [0, 0.07, 0.175],
            toe: [0.145, 0.02, 0.22],
          }),
          contacts: [...FEET_CONTACTS],
        },
        {
          t: 1,
          base: 'deep_squat',
          joints: symJoints({
            pelvis: [-0.135, 0.305, 0],
            chest: [0.065, 0.71, 0],
            head: [0.145, 0.926, 0],
            shoulder: [0.065, 0.71, 0.18],
            elbow: [-0.136, 0.563, 0.328],
            hand: [-0.015, 0.777, 0.436],
            hip: [-0.135, 0.305, 0.09],
            knee: [0.258, 0.382, 0.262],
            ankle: [0, 0.067, 0.175],
            toe: [0.145, 0.02, 0.22],
          }),
          contacts: [...FEET_CONTACTS],
        },
      ],
    },
  },
  'barbell-deadlift': {
    label: 'Barbell Deadlift · 225 lb',
    motion: {
      exercise_id: 'barbell-deadlift',
      sides: 'none',
      loop: 'pingpong',
      cycle_s: 3,
      camera: 'three_quarter',
      props: [{ id: 'bar', type: 'barbell', length: 2.15, plates: 0.225 }],
      keyframes: [
        {
          t: 0,
          base: 'deadlift_start',
          joints: symJoints({
            pelvis: [-0.285, 0.615, 0],
            chest: [0.125, 0.795, 0],
            head: [0.298, 0.945, 0],
            shoulder: [0.125, 0.795, 0.18],
            elbow: [0.112, 0.522, 0.228],
            hand: [0.105, 0.255, 0.262],
            hip: [-0.285, 0.615, 0.09],
            knee: [0.094, 0.468, 0.145],
            ankle: [0, 0.068, 0.125],
            toe: [0.152, 0.02, 0.138],
          }),
          contacts: [...FEET_CONTACTS],
        },
        {
          t: 0.48,
          base: 'standing',
          ease: 'linear',
          joints: symJoints({
            pelvis: [-0.165, 0.775, 0],
            chest: [0.095, 1.125, 0],
            head: [0.205, 1.325, 0],
            shoulder: [0.095, 1.125, 0.18],
            elbow: [0.104, 0.842, 0.228],
            hand: [0.11, 0.568, 0.262],
            hip: [-0.165, 0.775, 0.09],
            knee: [0.036, 0.482, 0.135],
            ankle: [0, 0.069, 0.125],
            toe: [0.152, 0.02, 0.138],
          }),
          contacts: [...FEET_CONTACTS],
        },
        {
          t: 1,
          base: 'standing',
          ease: 'ease_out',
          joints: symJoints({
            pelvis: [0, 0.929, 0],
            chest: [-0.012, 1.379, 0],
            head: [-0.006, 1.609, 0],
            shoulder: [-0.012, 1.379, 0.18],
            elbow: [0.058, 1.098, 0.228],
            hand: [0.132, 0.828, 0.262],
            hip: [0, 0.929, 0.09],
            knee: [0.008, 0.489, 0.125],
            ankle: [0, 0.07, 0.125],
            toe: [0.152, 0.02, 0.138],
          }),
          contacts: [...FEET_CONTACTS],
        },
      ],
    },
  },
  'kettlebell-swing': {
    label: 'Kettlebell Swing · 35 lb',
    motion: {
      exercise_id: 'kettlebell-swing',
      sides: 'none',
      loop: 'pingpong',
      cycle_s: 1.8,
      camera: 'side',
      props: [{ id: 'bell', type: 'kettlebell', hand: 'both' }],
      keyframes: [
        {
          t: 0,
          base: 'deadlift_start',
          joints: symJoints({
            pelvis: [-0.3, 0.72, 0],
            chest: [0.098, 0.929, 0],
            head: [0.283, 1.065, 0],
            shoulder: [0.098, 0.929, 0.18],
            elbow: [-0.014, 0.668, 0.119],
            hand: [-0.117, 0.426, 0.061],
            hip: [-0.3, 0.72, 0.09],
            knee: [0.058, 0.485, 0.193],
            ankle: [0, 0.07, 0.17],
            toe: [0.153, 0.024, 0.185],
          }),
          contacts: [...FEET_CONTACTS],
        },
        {
          t: 0.45,
          base: 'standing',
          ease: 'linear',
          joints: symJoints({
            pelvis: [-0.05, 0.905, 0],
            chest: [0.004, 1.352, 0],
            head: [0.031, 1.58, 0],
            shoulder: [0.004, 1.352, 0.18],
            elbow: [0.172, 1.123, 0.119],
            hand: [0.328, 0.911, 0.062],
            hip: [-0.05, 0.905, 0.09],
            knee: [0.063, 0.485, 0.157],
            ankle: [0, 0.07, 0.17],
            toe: [0.153, 0.024, 0.185],
          }),
          contacts: [...FEET_CONTACTS],
        },
        {
          t: 1,
          base: 'standing',
          ease: 'ease_out',
          joints: symJoints({
            pelvis: [0, 0.929, 0],
            chest: [0, 1.379, 0],
            head: [0, 1.609, 0],
            shoulder: [0, 1.379, 0.18],
            elbow: [0.276, 1.465, 0.127],
            hand: [0.533, 1.552, 0.05],
            hip: [0, 0.929, 0.09],
            knee: [0, 0.491, 0.131],
            ankle: [0, 0.073, 0.17],
            toe: [0.153, 0.027, 0.185],
          }),
          contacts: [...FEET_CONTACTS],
        },
      ],
    },
  },
  'goblet-squat': {
    label: 'Goblet Squat · 30 lb',
    motion: {
      exercise_id: 'goblet-squat',
      sides: 'none',
      loop: 'pingpong',
      cycle_s: 3,
      camera: 'three_quarter',
      props: [{ id: 'dumbbell', type: 'dumbbell', hand: 'left', grip: 'across' }],
      keyframes: [
        {
          t: 0,
          base: 'standing',
          joints: symJoints({
            pelvis: [0, 0.929, 0],
            chest: [0, 1.379, 0],
            head: [0, 1.609, 0],
            shoulder: [0, 1.379, 0.18],
            elbow: [0.085, 1.115, 0.265],
            hand: [0.2, 1.209, 0.04],
            hip: [0, 0.929, 0.09],
            knee: [0.01, 0.49, 0.15],
            ankle: [0, 0.07, 0.17],
            toe: [0.14, 0.02, 0.22],
          }),
          contacts: [...FEET_CONTACTS],
        },
        {
          t: 1,
          base: 'deep_squat',
          joints: symJoints({
            pelvis: [-0.13, 0.297, 0],
            chest: [0.039, 0.714, 0],
            head: [0.091, 0.938, 0],
            shoulder: [0.039, 0.714, 0.18],
            elbow: [0.018, 0.438, 0.265],
            hand: [0.16, 0.482, 0.04],
            hip: [-0.13, 0.297, 0.09],
            knee: [0.264, 0.378, 0.269],
            ankle: [0, 0.067, 0.17],
            toe: [0.147, 0.02, 0.212],
          }),
          contacts: [...FEET_CONTACTS],
        },
      ],
    },
  },
  'pilates-board-pike-up': {
    label: 'Pilates Board Pike · Reformer',
    motion: {
      exercise_id: 'pilates-board-pike-up',
      sides: 'none',
      loop: 'pingpong',
      cycle_s: 3,
      camera: 'side',
      props: [
        { id: 'board', type: 'pilates_board', at: [-0.62, 0], handles: false, trackJoint: 'toe_l' },
      ],
      keyframes: [
        { t: 0, base: 'high_plank' },
        { t: 1, base: 'downward_dog' },
      ],
    },
  },
  'kettlebell-gorilla-row': {
    label: 'Gorilla Row · Unilateral',
    motion: {
      exercise_id: 'kettlebell-gorilla-row',
      sides: 'one',
      loop: 'pingpong',
      cycle_s: 2,
      camera: 'three_quarter',
      props: [
        { id: 'bell_l', type: 'kettlebell', hand: 'left' },
        { id: 'bell_r', type: 'kettlebell', hand: 'right' },
      ],
      keyframes: [
        {
          t: 0,
          base: 'standing',
          joints: symJoints({
            pelvis: [-0.3, 0.725, 0],
            chest: [0.14, 0.825, 0],
            head: [0.356, 0.902, 0],
            shoulder: [0.14, 0.825, 0.18],
            hip: [-0.3, 0.725, 0.09],
            knee: [0.036, 0.486, 0.325],
            ankle: [0, 0.07, 0.33],
            toe: [0.147, 0.02, 0.375],
            elbow: [0.118, 0.534, 0.175],
            hand: [0.095, 0.263, 0.145],
          }),
          contacts: [...FEET_CONTACTS],
        },
        {
          t: 1,
          base: 'standing',
          joints: {
            ...symJoints({
              pelvis: [-0.3, 0.725, 0],
              chest: [0.14, 0.825, 0],
              head: [0.356, 0.902, 0],
              shoulder: [0.14, 0.825, 0.18],
              hip: [-0.3, 0.725, 0.09],
              knee: [0.036, 0.486, 0.325],
              ankle: [0, 0.07, 0.33],
              toe: [0.147, 0.02, 0.375],
              elbow: [0.118, 0.534, 0.175],
              hand: [0.095, 0.263, 0.145],
            }),
            elbow_l: [-0.138, 0.806, -0.236],
            hand_l: [0.012, 0.586, -0.196],
          },
          contacts: [...FEET_CONTACTS],
        },
      ],
    },
  },
  'peloton-ride': {
    label: 'Peloton Climb · Seated 80 rpm',
    motion: {
      exercise_id: 'peloton-ride',
      cycle_s: 1,
      loop: 'cycle',
      generator: 'ride',
      camera: 'three_quarter',
    },
  },
};

export type LoadedLabExercise = {
  readonly id: KineticExerciseId;
  readonly label: string;
  readonly clip: MotionClip;
  readonly framing: ClipFraming;
  readonly baseYaw: number;
};

const clipCache = new Map<KineticExerciseId, LoadedLabExercise>();

export function getLabExercise(id: KineticExerciseId): LoadedLabExercise {
  const cached = clipCache.get(id);
  if (cached !== undefined) {
    return cached;
  }
  const spec = LAB_MOTIONS[id];
  const clip =
    id === 'peloton-ride'
      ? MannequinClips.createClip(
          spec.motion,
          {},
          {
            ride: {
              type: 'climb',
              position: 'seated',
              cadence_rpm: [76, 84],
              effort: 'hard',
            },
          },
        )
      : MannequinClips.createClip(spec.motion, LAB_BASE_POSES, {
          mode: 'reps',
          side: id === 'kettlebell-gorilla-row' ? 'alternating' : 'both',
          durationS: 36,
        });
  const rawYaw = Skeleton.CAMERA_YAW[clip.camera] ?? Skeleton.CAMERA_YAW.three_quarter;
  const entry: LoadedLabExercise = {
    id,
    label: spec.label,
    clip,
    framing: FigureRender.computeClipFraming(clip),
    // Bias pure 0° side elevation to a 26° sculptural 3/4-side angle so bilateral depth reads cleanly.
    baseYaw: rawYaw === 0 ? 26 : rawYaw,
  };
  clipCache.set(id, entry);
  return entry;
}
