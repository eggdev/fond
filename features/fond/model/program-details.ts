export type ProgramExerciseDetail = {
  readonly name: string;
  readonly setsReps: string;
  readonly muscles: string;
};

export type ProgramDayDetail = {
  readonly muscles: string;
  readonly exercises: ReadonlyArray<ProgramExerciseDetail>;
};

export const PROGRAM_DAY_DETAILS: Readonly<globalThis.Record<string, ProgramDayDetail>> = {
  'upper-a': {
    muscles: 'Chest, back, shoulders, biceps',
    exercises: [
      { name: 'Dumbbell floor press', setsReps: '4 x 8-10', muscles: 'Chest, triceps' },
      { name: 'Dumbbell bent-over row', setsReps: '4 x 8-10', muscles: 'Upper back, lats' },
      { name: 'Dumbbell strict press', setsReps: '4 x 6-10', muscles: 'Shoulders, triceps' },
      { name: 'Single-arm dumbbell row', setsReps: '4 x 8-12', muscles: 'Lats, mid-back' },
      { name: 'Dumbbell lateral raise', setsReps: '3 x 10-15', muscles: 'Side delts' },
      { name: 'Dumbbell hammer curl', setsReps: '3 x 10-12', muscles: 'Biceps, forearms' },
    ],
  },
  'lower-a': {
    muscles: 'Quads, glutes, hamstrings, core',
    exercises: [
      { name: 'Goblet squat', setsReps: '4 x 8-12', muscles: 'Quads, glutes' },
      { name: 'Dumbbell Romanian deadlift', setsReps: '4 x 8-12', muscles: 'Hamstrings, glutes' },
      { name: 'Dumbbell reverse lunge', setsReps: '3 x 8-10', muscles: 'Quads, glutes' },
      { name: 'Banded glute bridge', setsReps: '3 x 12-20', muscles: 'Glutes' },
      { name: 'Dead bug', setsReps: '3 x 8-12', muscles: 'Deep core' },
      { name: 'Side plank', setsReps: '3 x 30-45s', muscles: 'Obliques' },
    ],
  },
  'zone2-a': {
    muscles: 'Aerobic base, legs',
    exercises: [
      { name: 'Peloton steady Zone 2 ride', setsReps: '30 min', muscles: 'Cardio, legs' },
    ],
  },
  'upper-b': {
    muscles: 'Chest, upper back, shoulders, arms',
    exercises: [
      { name: 'Push-up', setsReps: '4 x 10-15', muscles: 'Chest, triceps' },
      { name: 'Single-arm dumbbell row', setsReps: '4 x 8-12', muscles: 'Lats, rhomboids' },
      { name: 'Single-arm press', setsReps: '4 x 8-12', muscles: 'Shoulders, core' },
      { name: 'Dumbbell rear delt fly', setsReps: '4 x 12-15', muscles: 'Rear delts, upper back' },
      { name: 'Dumbbell curl', setsReps: '4 x 10-15', muscles: 'Biceps' },
      { name: 'Overhead tricep extension', setsReps: '4 x 10-15', muscles: 'Triceps' },
    ],
  },
  'lower-b': {
    muscles: 'Posterior chain, quads, core, grip',
    exercises: [
      { name: 'Kettlebell deadlift', setsReps: '4 x 8-12', muscles: 'Hamstrings, glutes' },
      { name: 'Dumbbell front squat', setsReps: '4 x 8-12', muscles: 'Quads, upper back' },
      { name: 'Goblet reverse lunge', setsReps: '3 x 8-12', muscles: 'Glutes, quads' },
      { name: 'Suitcase deadlift', setsReps: '3 x 8-12', muscles: 'Glutes, obliques' },
      { name: 'Weighted sit-up', setsReps: '3 x 10-15', muscles: 'Abs' },
      { name: 'Farmer hold', setsReps: '3 x 30-60s', muscles: 'Grip, traps, core' },
    ],
  },
  'zone2-b': {
    muscles: 'Aerobic base, legs',
    exercises: [
      { name: 'Peloton gentle cadence climbs', setsReps: '30 min', muscles: 'Cardio, glutes' },
    ],
  },
  'sculpt-lower': {
    muscles: 'Glutes, hamstrings, quads, core',
    exercises: [
      { name: 'Goblet squat', setsReps: '3 x 10-15', muscles: 'Quads, glutes' },
      { name: 'Dumbbell Romanian deadlift', setsReps: '3 x 10-12', muscles: 'Hamstrings, glutes' },
      { name: 'Dumbbell reverse lunge', setsReps: '3 x 8-12', muscles: 'Glutes, quads' },
      { name: 'Kettlebell sumo deadlift', setsReps: '3 x 10-15', muscles: 'Inner thighs, glutes' },
      { name: 'Banded glute bridge', setsReps: '3 x 15-20', muscles: 'Glutes' },
      { name: 'Donkey kick', setsReps: '3 x 12-20', muscles: 'Glute max' },
    ],
  },
  'pilates-core': {
    muscles: 'Deep core, obliques, glutes',
    exercises: [
      { name: 'Glute bridge flow', setsReps: '2 x 12-20', muscles: 'Glutes, hamstrings' },
      { name: 'Dead bug', setsReps: '3 x 8-12', muscles: 'Deep core' },
      { name: 'Butterfly bridge', setsReps: '2 x 12-15', muscles: 'Glutes, hips' },
      { name: 'Bicycle crunch', setsReps: '2 x 10-15', muscles: 'Obliques, abs' },
      { name: 'Hollow hold & boat pose', setsReps: '2 x 20-40s', muscles: 'Anterior core' },
      { name: 'Forearm & side plank', setsReps: '3 x 30-45s', muscles: 'Core, shoulders' },
    ],
  },
  'peloton-endurance': {
    muscles: 'Endurance cardio, legs',
    exercises: [
      { name: 'Peloton 30m Zone 2 endurance', setsReps: '30 min', muscles: 'Cardio, legs' },
    ],
  },
  'sculpt-upper': {
    muscles: 'Shoulders, posture, back, arms',
    exercises: [
      { name: 'Dumbbell Arnold press', setsReps: '3 x 10-12', muscles: 'Shoulders' },
      { name: 'Dumbbell bent-over row', setsReps: '3 x 10-12', muscles: 'Upper back, posture' },
      { name: 'Dumbbell floor press', setsReps: '3 x 10-12', muscles: 'Chest, triceps' },
      { name: 'Dumbbell lateral raise', setsReps: '3 x 12-15', muscles: 'Shoulders' },
      { name: 'Dumbbell rear delt fly', setsReps: '3 x 12-15', muscles: 'Posture, rear delts' },
      { name: 'Banded pull-apart', setsReps: '3 x 15-25', muscles: 'Upper back' },
    ],
  },
  'full-body-flow': {
    muscles: 'Full body, conditioning, mobility',
    exercises: [
      { name: 'Goblet squat', setsReps: '3 x 10-15', muscles: 'Quads, glutes' },
      { name: 'Tall-kneeling dumbbell press', setsReps: '3 x 8-12', muscles: 'Shoulders, core' },
      { name: 'Kettlebell swing', setsReps: '3 x 12-20', muscles: 'Posterior chain' },
      { name: 'Dumbbell split squat', setsReps: '3 x 8-12', muscles: 'Glutes, quads' },
      { name: 'Push-up', setsReps: '3 x 8-15', muscles: 'Chest, arms' },
      { name: 'Russian twist', setsReps: '3 x 10-12', muscles: 'Obliques' },
    ],
  },
  'peloton-climb': {
    muscles: 'Glutes, quads, endurance',
    exercises: [
      { name: 'Peloton 30m scenic climb', setsReps: '30 min', muscles: 'Cardio, glutes' },
    ],
  },
};
