export type ProgramExerciseDetail = {
  readonly name: string;
  readonly setsReps: string;
  readonly muscles: string;
  readonly sets: number;
  readonly reps: number;
  readonly defaultWeightLb: number;
  readonly restSeconds: number;
};

export type ProgramDayDetail = {
  readonly muscles: string;
  readonly exercises: ReadonlyArray<ProgramExerciseDetail>;
};

function ex(
  name: string,
  sets: number,
  reps: number,
  repRange: string,
  muscles: string,
  defaultWeightLb: number,
  restSeconds = 90,
): ProgramExerciseDetail {
  return {
    name,
    setsReps: `${sets} x ${repRange}`,
    muscles,
    sets,
    reps,
    defaultWeightLb,
    restSeconds,
  };
}

function timed(
  name: string,
  durationLabel: string,
  muscles: string,
  restSeconds = 60,
): ProgramExerciseDetail {
  return {
    name,
    setsReps: durationLabel,
    muscles,
    sets: 1,
    reps: 30,
    defaultWeightLb: 0,
    restSeconds,
  };
}

const REST_DAY_DETAIL: ProgramDayDetail = {
  muscles: 'Active recovery, hips, spine, walking',
  exercises: [
    timed('Walk toward step goal', '25 min', 'Active recovery, cardio', 30),
    ex('Hip flexor & thoracic flow', 2, 10, '8-10', 'Mobility, posture', 0, 30),
  ],
};

export const PROGRAM_DAY_DETAILS: Readonly<globalThis.Record<string, ProgramDayDetail>> = {
  'upper-a': {
    muscles: 'Chest, back, shoulders, biceps',
    exercises: [
      ex('Dumbbell floor press', 4, 8, '8-10', 'Chest, triceps', 25, 120),
      ex('Dumbbell bent-over row', 4, 8, '8-10', 'Upper back, lats', 25, 120),
      ex('Dumbbell strict press', 4, 8, '6-10', 'Shoulders, triceps', 20, 90),
      ex('Single-arm dumbbell row', 4, 10, '8-12', 'Lats, mid-back', 25, 90),
      ex('Dumbbell lateral raise', 3, 12, '10-15', 'Side delts', 10, 60),
      ex('Dumbbell hammer curl', 3, 12, '10-12', 'Biceps, forearms', 15, 60),
    ],
  },
  'lower-a': {
    muscles: 'Quads, glutes, hamstrings, core',
    exercises: [
      ex('Goblet squat', 4, 10, '8-12', 'Quads, glutes', 35, 120),
      ex('Dumbbell Romanian deadlift', 4, 10, '8-12', 'Hamstrings, glutes', 25, 120),
      ex('Dumbbell reverse lunge', 3, 10, '8-10', 'Quads, glutes', 20, 90),
      ex('Banded glute bridge', 3, 15, '12-20', 'Glutes', 0, 60),
      ex('Dead bug', 3, 10, '8-12', 'Deep core', 0, 45),
      ex('Side plank', 3, 30, '30-45s', 'Obliques', 0, 45),
    ],
  },
  'zone2-a': {
    muscles: 'Aerobic base, legs',
    exercises: [timed('Peloton steady Zone 2 ride', '30 min', 'Cardio, legs', 60)],
  },
  'upper-b': {
    muscles: 'Chest, upper back, shoulders, arms',
    exercises: [
      ex('Push-up', 4, 12, '10-15', 'Chest, triceps', 0, 90),
      ex('Single-arm dumbbell row', 4, 10, '8-12', 'Lats, rhomboids', 25, 90),
      ex('Single-arm press', 4, 10, '8-12', 'Shoulders, core', 20, 90),
      ex('Dumbbell rear delt fly', 4, 12, '12-15', 'Rear delts, upper back', 10, 60),
      ex('Dumbbell curl', 4, 12, '10-15', 'Biceps', 15, 60),
      ex('Overhead tricep extension', 4, 12, '10-15', 'Triceps', 20, 60),
    ],
  },
  'lower-b': {
    muscles: 'Posterior chain, quads, core, grip',
    exercises: [
      ex('Kettlebell deadlift', 4, 10, '8-12', 'Hamstrings, glutes', 35, 120),
      ex('Dumbbell front squat', 4, 10, '8-12', 'Quads, upper back', 20, 120),
      ex('Goblet reverse lunge', 3, 10, '8-12', 'Glutes, quads', 25, 90),
      ex('Suitcase deadlift', 3, 10, '8-12', 'Glutes, obliques', 25, 90),
      ex('Weighted sit-up', 3, 12, '10-15', 'Abs', 15, 60),
      ex('Farmer hold', 3, 45, '30-60s', 'Grip, traps, core', 35, 60),
    ],
  },
  'zone2-b': {
    muscles: 'Aerobic base, legs',
    exercises: [timed('Peloton gentle cadence climbs', '30 min', 'Cardio, glutes', 60)],
  },
  'sculpt-lower': {
    muscles: 'Glutes, hamstrings, quads, core',
    exercises: [
      ex('Goblet squat', 3, 12, '10-15', 'Quads, glutes', 15, 90),
      ex('Dumbbell Romanian deadlift', 3, 12, '10-12', 'Hamstrings, glutes', 15, 90),
      ex('Dumbbell reverse lunge', 3, 10, '8-12', 'Glutes, quads', 10, 75),
      ex('Kettlebell sumo deadlift', 3, 12, '10-15', 'Inner thighs, glutes', 25, 90),
      ex('Banded glute bridge', 3, 15, '15-20', 'Glutes', 0, 60),
      ex('Donkey kick', 3, 15, '12-20', 'Glute max', 0, 45),
    ],
  },
  'pilates-core': {
    muscles: 'Deep core, obliques, glutes',
    exercises: [
      ex('Glute bridge flow', 2, 15, '12-20', 'Glutes, hamstrings', 0, 45),
      ex('Dead bug', 3, 10, '8-12', 'Deep core', 0, 45),
      ex('Butterfly bridge', 2, 15, '12-15', 'Glutes, hips', 0, 45),
      ex('Bicycle crunch', 2, 12, '10-15', 'Obliques, abs', 0, 45),
      ex('Hollow hold & boat pose', 2, 30, '20-40s', 'Anterior core', 0, 45),
      ex('Forearm & side plank', 3, 35, '30-45s', 'Core, shoulders', 0, 45),
    ],
  },
  'peloton-endurance': {
    muscles: 'Endurance cardio, legs',
    exercises: [timed('Peloton 30m Zone 2 endurance', '30 min', 'Cardio, legs', 60)],
  },
  'sculpt-upper': {
    muscles: 'Shoulders, posture, back, arms',
    exercises: [
      ex('Dumbbell Arnold press', 3, 12, '10-12', 'Shoulders', 10, 75),
      ex('Dumbbell bent-over row', 3, 12, '10-12', 'Upper back, posture', 15, 75),
      ex('Dumbbell floor press', 3, 12, '10-12', 'Chest, triceps', 15, 75),
      ex('Dumbbell lateral raise', 3, 15, '12-15', 'Shoulders', 8, 60),
      ex('Dumbbell rear delt fly', 3, 15, '12-15', 'Posture, rear delts', 8, 60),
      ex('Banded pull-apart', 3, 20, '15-25', 'Upper back', 0, 45),
    ],
  },
  'full-body-flow': {
    muscles: 'Full body, conditioning, mobility',
    exercises: [
      ex('Goblet squat', 3, 12, '10-15', 'Quads, glutes', 15, 75),
      ex('Tall-kneeling dumbbell press', 3, 10, '8-12', 'Shoulders, core', 10, 75),
      ex('Kettlebell swing', 3, 15, '12-20', 'Posterior chain', 25, 60),
      ex('Dumbbell split squat', 3, 10, '8-12', 'Glutes, quads', 10, 75),
      ex('Push-up', 3, 12, '8-15', 'Chest, arms', 0, 60),
      ex('Russian twist', 3, 12, '10-12', 'Obliques', 10, 45),
    ],
  },
  'peloton-climb': {
    muscles: 'Glutes, quads, endurance',
    exercises: [timed('Peloton 30m scenic climb', '30 min', 'Cardio, glutes', 60)],
  },
  rest: REST_DAY_DETAIL,
};

export function resolveProgramDayDetail(dayId: string): ProgramDayDetail {
  return PROGRAM_DAY_DETAILS[dayId] ?? REST_DAY_DETAIL;
}
