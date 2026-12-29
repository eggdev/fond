export const KINETIC_EXERCISES = [
  'barbell-squat',
  'barbell-deadlift',
  'goblet-squat',
  'kettlebell-swing',
  'pilates-board-pike-up',
  'kettlebell-gorilla-row',
  'peloton-ride',
] as const;

export type KineticExerciseId = (typeof KINETIC_EXERCISES)[number];

export const CAMERA_VIEWS = ['three-quarter', 'front', 'side', 'back'] as const;

export type CameraViewId = (typeof CAMERA_VIEWS)[number];

export const CAMERA_VIEW_SPECS: ReadonlyArray<{
  readonly id: CameraViewId;
  readonly label: string;
  readonly yawOffsetDeg: number;
  readonly pitchDeg: number;
}> = [
  { id: 'three-quarter', label: '3/4', yawOffsetDeg: 14, pitchDeg: 9 },
  { id: 'front', label: 'Front', yawOffsetDeg: 50, pitchDeg: 8 },
  { id: 'side', label: 'Side', yawOffsetDeg: -32, pitchDeg: 7 },
  { id: 'back', label: 'Back', yawOffsetDeg: -136, pitchDeg: 10 },
];
