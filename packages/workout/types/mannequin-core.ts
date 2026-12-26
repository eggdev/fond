export type Vec2 = [number, number];
export type Vec3 = [number, number, number];

export type JointName =
  | 'pelvis'
  | 'chest'
  | 'head'
  | 'shoulder_l'
  | 'elbow_l'
  | 'hand_l'
  | 'shoulder_r'
  | 'elbow_r'
  | 'hand_r'
  | 'hip_l'
  | 'knee_l'
  | 'ankle_l'
  | 'toe_l'
  | 'hip_r'
  | 'knee_r'
  | 'ankle_r'
  | 'toe_r';

export type NonRootJointName = Exclude<JointName, 'pelvis'>;

export type Pose = globalThis.Record<JointName, Vec3>;
export type ProjectedPose = globalThis.Record<JointName, Vec3>;
export type BoneDef = readonly [NonRootJointName, JointName, number];
export type BoneLengthMap = globalThis.Record<NonRootJointName, number>;

export type EaseName = 'linear' | 'ease_in' | 'ease_out' | 'ease_in_out';
export type CameraPreset = 'side' | 'three_quarter' | 'front';
export type MotionLoop = 'cycle' | 'pingpong' | 'hold' | 'once';
export type MotionSides = 'none' | 'one' | 'both';
export type StepMode = 'reps' | 'pulse' | 'hold' | 'flow';
export type StepSide = 'both' | 'alternating' | 'side_a' | 'side_b' | 'left' | 'right';
export type PlaybackMode = 'hold' | 'pulse' | 'once' | 'loop';
export type WorkingLimb = 'leg' | 'arm';

export type PropLayer = 'back' | 'held';
export type PropTone = 'fixed' | 'held';
export type BodyTone = 'l' | 'r' | 'torso' | 'head';
export type MannequinTone = BodyTone | PropTone;

export type RideType = 'warm_up' | 'flat' | 'climb' | 'sprint' | 'recovery' | 'cool_down';
export type RidePosition = 'seated' | 'standing';
export type RideEffort = 'easy' | 'moderate' | 'hard' | 'all_out';

export type RideSpec = {
  type: RideType;
  position: RidePosition;
  cadence_rpm: readonly [number, number];
  effort: RideEffort;
};

export type RideInput = {
  type?: string | undefined;
  position?: string | undefined;
  cadence_rpm?: ReadonlyArray<number> | undefined;
  effort?: string | undefined;
  resistance?: ReadonlyArray<number> | number | undefined;
};

export type RidePosture = {
  standing: number;
  lean: number;
  bend: number;
  rock: number;
};

export type RideState = RidePosture & {
  crank: number;
  rpm: number;
};

export type RideTrackSegment = {
  startS: number;
  ride: RideSpec;
  rpm: number;
  rpm0: number;
  crank0: number;
  from: RidePosture;
  to: RidePosture;
};

export type LiveRpmSource = number | ((t: number) => number | null | undefined);

export type CreateTrackOptions = {
  liveRpm?: LiveRpmSource | null | undefined;
};

export type RideTrack = {
  segments: RideTrackSegment[];
  add: (startS: number, ride?: RideInput | null) => RideTrack;
  stateAt: (t: number) => RideState;
  crankAngleAt: (t: number) => number;
  setLiveRpm: (rpm: LiveRpmSource | null, atTimeS?: number) => void;
};

export type BikeShape =
  | { shape: 'line'; a: Vec3; b: Vec3; width: number; layer: PropLayer }
  | { shape: 'poly'; points: Vec3[]; fill: boolean; width: number; layer: PropLayer };

export type RiderGeometry = {
  crank: Vec3;
  crankM: number;
  pedalZ: number;
  saddleTop: number;
  saddleX: number;
  saddleNoseX: number;
  seatedPelvis: Vec3;
  standPelvis: Vec3;
  barBack: Vec3;
  barFront: Vec3;
};

export type Rider = {
  pose: (state: RideState) => Pose;
  pedals: (theta: number) => { r: Vec3; l: Vec3 };
  ankleTarget: (theta: number, standing: number, side: 1 | -1) => Vec3;
  bikeShapes: (theta: number) => BikeShape[];
  standBeside: () => Pose;
  gripFor: (shoulder: Vec3, reach: number, side: 1 | -1) => Vec3;
  barPoint: (t: number, side: 1 | -1) => Vec3;
  geometry: RiderGeometry;
};

export type BarbellPropInput = {
  id: string;
  type: 'barbell';
  length?: number | undefined;
  plates?: number | undefined;
};
export type PvcPropInput = {
  id: string;
  type: 'pvc';
  length?: number | undefined;
  plates?: number | undefined;
};
export type DumbbellPropInput = {
  id: string;
  type: 'dumbbell';
  hand: 'left' | 'right';
  grip?: 'neutral' | 'across' | undefined;
};
export type KettlebellPropInput = {
  id: string;
  type: 'kettlebell';
  hand: 'left' | 'right' | 'both';
};
export type BallPropInput = { id: string; type: 'ball'; radius?: number | undefined };
export type PlatePropInput = { id: string; type: 'plate'; radius?: number | undefined };
export type BandPropInput = {
  id: string;
  type: 'band';
  from: JointName | Vec3;
  to: JointName | Vec3;
};
export type BoxPropInput = { id: string; type: 'box'; at: Vec2; size?: Vec3 | undefined };
export type BenchPropInput = { id: string; type: 'bench'; at: Vec2; size?: Vec3 | undefined };
export type StepPropInput = { id: string; type: 'step'; at: Vec2; size?: Vec3 | undefined };
export type BarPropInput = { id: string; type: 'bar'; at: Vec3; length?: number | undefined };
export type RingsPropInput = { id: string; type: 'rings'; at: Vec3; spread?: number | undefined };
export type ParallelBarsPropInput = {
  id: string;
  type: 'parallel_bars';
  at: Vec3;
  spread?: number | undefined;
  length?: number | undefined;
};
export type WallPropInput = { id: string; type: 'wall'; x: number; faces: '+x' | '-x' };
export type StationaryBikePropInput = {
  id: string;
  type: 'stationary_bike';
  crank?: number | undefined;
  heading?: number | undefined;
};
export type PilatesBoardPropInput = {
  id: string;
  type: 'pilates_board';
  at?: Vec2 | undefined;
  size?: Vec3 | undefined;
  handles?: boolean | undefined;
  trackJoint?: JointName | undefined;
};

export type PropInput =
  | BarbellPropInput
  | PvcPropInput
  | DumbbellPropInput
  | KettlebellPropInput
  | BallPropInput
  | PlatePropInput
  | BandPropInput
  | BoxPropInput
  | BenchPropInput
  | StepPropInput
  | BarPropInput
  | RingsPropInput
  | ParallelBarsPropInput
  | WallPropInput
  | StationaryBikePropInput
  | PilatesBoardPropInput;

export type BarbellPropSpec = { id: string; type: 'barbell'; length: number; plates: number };
export type PvcPropSpec = { id: string; type: 'pvc'; length: number; plates: number };
export type DumbbellPropSpec = {
  id: string;
  type: 'dumbbell';
  hand: 'left' | 'right';
  grip: 'neutral' | 'across';
};
export type KettlebellPropSpec = {
  id: string;
  type: 'kettlebell';
  hand: 'left' | 'right' | 'both';
};
export type BallPropSpec = { id: string; type: 'ball'; radius: number };
export type PlatePropSpec = { id: string; type: 'plate'; radius: number };
export type BandPropSpec = {
  id: string;
  type: 'band';
  from: JointName | Vec3;
  to: JointName | Vec3;
};
export type BoxPropSpec = { id: string; type: 'box'; at: Vec2; size: Vec3 };
export type BenchPropSpec = { id: string; type: 'bench'; at: Vec2; size: Vec3 };
export type StepPropSpec = { id: string; type: 'step'; at: Vec2; size: Vec3 };
export type BarPropSpec = { id: string; type: 'bar'; at: Vec3; length: number };
export type RingsPropSpec = { id: string; type: 'rings'; at: Vec3; spread: number };
export type ParallelBarsPropSpec = {
  id: string;
  type: 'parallel_bars';
  at: Vec3;
  spread: number;
  length: number;
};
export type WallPropSpec = { id: string; type: 'wall'; x: number; faces: '+x' | '-x' };
export type StationaryBikePropSpec = {
  id: string;
  type: 'stationary_bike';
  crank: number;
  heading?: number | undefined;
};
export type PilatesBoardPropSpec = {
  id: string;
  type: 'pilates_board';
  at: Vec2;
  size: Vec3;
  handles: boolean;
  trackJoint?: JointName | undefined;
};

export type PropSpec =
  | BarbellPropSpec
  | PvcPropSpec
  | DumbbellPropSpec
  | KettlebellPropSpec
  | BallPropSpec
  | PlatePropSpec
  | BandPropSpec
  | BoxPropSpec
  | BenchPropSpec
  | StepPropSpec
  | BarPropSpec
  | RingsPropSpec
  | ParallelBarsPropSpec
  | WallPropSpec
  | StationaryBikePropSpec
  | PilatesBoardPropSpec;

export type ParsedContact = { joint: JointName; prop: string | null };
export type SupportSurface = {
  id: string;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  top: number;
};
export type GripSpec =
  | { points: Vec3[]; segment?: undefined }
  | { segment: [Vec3, Vec3]; points?: undefined };
export type WallPlane = { x: number; sign: 1 | -1 };

export type PropWorld = {
  surfaces: SupportSurface[];
  grips: globalThis.Record<string, GripSpec>;
  walls: globalThis.Record<string, WallPlane>;
  props: globalThis.Record<string, PropSpec>;
};

export type PropScene = {
  props: PropSpec[];
  heading: number;
  handoff?: number | undefined;
};

export type WorldShapeMeta = {
  tone?: PropTone | undefined;
  group?: string | undefined;
  rank?: number | undefined;
  solid?: string | undefined;
  joints?: JointName[] | undefined;
};

export type WorldPropShape =
  | (WorldShapeMeta & { shape: 'line'; a: Vec3; b: Vec3; width: number; layer: PropLayer })
  | (WorldShapeMeta & {
      shape: 'poly';
      points: Vec3[];
      fill: boolean;
      layer: PropLayer;
      width: number;
    })
  | (WorldShapeMeta & {
      shape: 'face';
      points: Vec3[];
      normal: Vec3;
      layer: PropLayer;
      always?: boolean | undefined;
    })
  | (WorldShapeMeta & { shape: 'ball'; c: Vec3; r: number; layer: PropLayer })
  | (WorldShapeMeta & { shape: 'cylinder'; a: Vec3; b: Vec3; r: number; layer: PropLayer })
  | (WorldShapeMeta & {
      shape: 'arch';
      hand: Vec3;
      bell: Vec3;
      r: number;
      half: number;
      width: number;
      layer: PropLayer;
    });

export type PulseSpec = {
  at_key?: number | undefined;
  toward_key?: number | undefined;
  amplitude?: number | undefined;
  cycle_s?: number | undefined;
};

export type Keyframe = {
  t: number;
  base: string;
  joints?: Partial<globalThis.Record<JointName, Vec3>> | undefined;
  shift?: Partial<globalThis.Record<JointName, Vec3>> | undefined;
  contacts?: ReadonlyArray<string> | undefined;
  ease?: EaseName | undefined;
  airborne?: number | undefined;
};

export type BasePoseEntry = {
  description?: string | undefined;
  contacts?: ReadonlyArray<string> | undefined;
  joints: Pose;
};

export type BasePoses = globalThis.Record<string, BasePoseEntry>;

export type MotionFile = {
  exercise_id: string;
  note?: string | undefined;
  generator?: 'ride' | undefined;
  sides?: MotionSides | undefined;
  loop: MotionLoop;
  cycle_s: number;
  camera?: CameraPreset | undefined;
  hold_key?: number | undefined;
  pulse?: PulseSpec | undefined;
  side_switch_via?: string | undefined;
  keyframes?: ReadonlyArray<Keyframe> | undefined;
  props?: ReadonlyArray<PropInput> | undefined;
};

export type CreateClipOptions = {
  mode?: StepMode | undefined;
  side?: StepSide | undefined;
  durationS?: number | null | undefined;
  ride?: RideInput | null | undefined;
  track?: RideTrack | null | undefined;
  startS?: number | undefined;
};

export type MotionClip = {
  playback: PlaybackMode;
  firstPose?: Pose | undefined;
  world?: PropWorld | null | undefined;
  repS: number;
  spanS: number;
  keyTimes: number[];
  poseAt: (seconds: number) => Pose;
  propsAt: (seconds: number) => PropInput[];
  handoffAt?: ((seconds: number) => number | null) | undefined;
  content: MotionSides;
  mirrored: boolean;
  hasProps: boolean;
  worldAt: (seconds: number) => PropWorld | null;
  sceneAt: (seconds: number, heading?: number) => PropScene | null;
  alternates: boolean;
  limb: WorkingLimb | null;
  camera: CameraPreset;
  sideSwitchVia: string | null;
  generator?: 'ride' | undefined;
  ride?: boolean | undefined;
  track?: RideTrack | undefined;
  startS?: number | undefined;
  stateAt?: ((seconds: number) => RideState) | undefined;
};

export type TransitionLeg = {
  from: Pose;
  to: Pose;
  seconds: number;
  world: PropWorld | null;
};

export type TransitionPlan = {
  legs: TransitionLeg[];
  seconds: number;
  bikeLegs?: boolean[] | undefined;
  bike?: StationaryBikePropInput | undefined;
};

export type MannequinWorkoutStep = {
  exercise_id: string;
  start_s: number;
  end_s: number;
  mode?: StepMode | undefined;
  side?: StepSide | undefined;
  position?: string | undefined;
  rest?: boolean | undefined;
  ride?: RideInput | null | undefined;
};

export type MannequinWorkoutInput = {
  steps: ReadonlyArray<MannequinWorkoutStep>;
  total_s: number;
};

export type TimelineEntry = {
  step: MannequinWorkoutStep;
  index: number;
  clip: MotionClip | null;
  heading: number;
  transition: TransitionPlan | null;
  transitionStart: number;
  clipStart: number;
  endPose: Pose | null;
  yaw: number | null;
};

export type TimelineFrame = {
  entry: TimelineEntry;
  pose: Pose | null;
  yaw: number | null;
  scene: PropScene | null;
};

export type WorkoutTimeline = {
  entries: TimelineEntry[];
  totalS: number;
  entryAt: (t: number) => TimelineEntry;
  frameAt: (t: number) => TimelineFrame;
  firstPose: (index: number) => Pose | null;
  firstScene: (index: number) => PropScene | null;
};

export type BoneLengthError = {
  joint: NonRootJointName;
  parent: JointName;
  authored: number;
  expected: number;
  share: number;
};

export type KneeBends = { left: number; right: number };
export type JointClearances = globalThis.Record<JointName, number>;
