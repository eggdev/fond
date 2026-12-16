import type {
  CreateTrackOptions,
  LiveRpmSource,
  RideEffort,
  RideInput,
  RidePosture,
  RideSpec,
  RideState,
  RideTrack,
  RideTrackSegment,
  RideType,
} from '@repo/workout/types/mannequin-core';
import * as Vec from '@repo/workout/ui/mannequin-vec';

export const DEFAULT_RIDE: RideSpec = {
  type: 'flat',
  position: 'seated',
  cadence_rpm: [80, 80],
  effort: 'moderate',
};

export const RIDE_TYPES: ReadonlyArray<RideType> = [
  'warm_up',
  'flat',
  'climb',
  'sprint',
  'recovery',
  'cool_down',
];

export const EFFORTS: ReadonlyArray<RideEffort> = ['easy', 'moderate', 'hard', 'all_out'];

const MIN_RPM = 30;
const MAX_RPM = 140;

export const CADENCE_RAMP_S = 2;
export const POSTURE_BLEND_S = 1;

type PostureTableEntry = {
  lean: number;
  bend: number;
  rock: number;
};

const SEATED_BY_EFFORT: globalThis.Record<RideEffort, PostureTableEntry> = {
  easy: { lean: 30, bend: 18, rock: 0.3 },
  moderate: { lean: 36, bend: 22, rock: 0.45 },
  hard: { lean: 42, bend: 28, rock: 0.6 },
  all_out: { lean: 47, bend: 34, rock: 0.75 },
};

const SEATED_BY_TYPE: globalThis.Record<RideType, PostureTableEntry> = {
  warm_up: { lean: -3, bend: -2, rock: -0.1 },
  recovery: { lean: -5, bend: -4, rock: -0.15 },
  cool_down: { lean: -5, bend: -4, rock: -0.15 },
  flat: { lean: 0, bend: 0, rock: 0 },
  climb: { lean: 4, bend: 6, rock: 0.3 },
  sprint: { lean: 8, bend: 18, rock: 0.1 },
};

const STANDING_BY_EFFORT: globalThis.Record<RideEffort, PostureTableEntry> = {
  easy: { lean: 27, bend: 14, rock: 0.8 },
  moderate: { lean: 28, bend: 16, rock: 0.9 },
  hard: { lean: 30, bend: 18, rock: 1 },
  all_out: { lean: 32, bend: 22, rock: 1 },
};

const STANDING_BY_TYPE: globalThis.Record<RideType, PostureTableEntry> = {
  warm_up: { lean: -2, bend: -2, rock: -0.1 },
  recovery: { lean: -2, bend: -2, rock: -0.1 },
  cool_down: { lean: -2, bend: -2, rock: -0.1 },
  flat: { lean: 0, bend: 0, rock: 0 },
  climb: { lean: 2, bend: 2, rock: 0.1 },
  sprint: { lean: 4, bend: 8, rock: 0 },
};

const ease = (u: number): number => 0.5 - 0.5 * Math.cos(Math.PI * Vec.clamp(u, 0, 1));
const easeIntegral = (u: number): number => u / 2 - Math.sin(Math.PI * u) / (2 * Math.PI);

function isRideType(value: string | undefined): value is RideType {
  return value !== undefined && RIDE_TYPES.some((item) => item === value);
}

function isRideEffort(value: string | undefined): value is RideEffort {
  return value !== undefined && EFFORTS.some((item) => item === value);
}

export function rideOf(ride?: RideInput | null): RideSpec {
  const r: RideInput = ride && typeof ride === 'object' ? ride : {};
  const rawCadence = r.cadence_rpm;
  const cadence: readonly [number, number] =
    globalThis.Array.isArray(rawCadence) &&
    rawCadence.length === 2 &&
    typeof rawCadence[0] === 'number' &&
    Number.isFinite(rawCadence[0]) &&
    typeof rawCadence[1] === 'number' &&
    Number.isFinite(rawCadence[1])
      ? [rawCadence[0], rawCadence[1]]
      : DEFAULT_RIDE.cadence_rpm;
  return {
    type: isRideType(r.type) ? r.type : DEFAULT_RIDE.type,
    position: r.position === 'standing' ? 'standing' : 'seated',
    cadence_rpm: cadence,
    effort: isRideEffort(r.effort) ? r.effort : DEFAULT_RIDE.effort,
  };
}

export function targetRpm(ride?: RideInput | null): number {
  const c = rideOf(ride).cadence_rpm;
  return Vec.clamp((c[0] + c[1]) / 2, MIN_RPM, MAX_RPM);
}

export function postureOf(ride?: RideInput | null): RidePosture {
  const r = rideOf(ride);
  const standing = r.position === 'standing';
  const base = (standing ? STANDING_BY_EFFORT : SEATED_BY_EFFORT)[r.effort];
  const change = (standing ? STANDING_BY_TYPE : SEATED_BY_TYPE)[r.type];
  return {
    standing: standing ? 1 : 0,
    lean: Vec.clamp(base.lean + change.lean, 20, 58),
    bend: Vec.clamp(base.bend + change.bend, 10, 60),
    rock: Vec.clamp(base.rock + change.rock, 0, 1),
  };
}

function blendPosture(a: RidePosture, b: RidePosture, w: number): RidePosture {
  return {
    standing: Vec.lerp(a.standing, b.standing, w),
    lean: Vec.lerp(a.lean, b.lean, w),
    bend: Vec.lerp(a.bend, b.bend, w),
    rock: Vec.lerp(a.rock, b.rock, w),
  };
}

function plannedRpmAt(seg: RideTrackSegment, t: number): number {
  const tau = t - seg.startS;
  if (tau <= 0 || seg.rpm0 === seg.rpm) {
    return tau <= 0 ? seg.rpm0 : seg.rpm;
  }
  return tau >= CADENCE_RAMP_S ? seg.rpm : Vec.lerp(seg.rpm0, seg.rpm, ease(tau / CADENCE_RAMP_S));
}

function plannedCrankAngleAt(seg: RideTrackSegment, t: number): number {
  const tau = t - seg.startS;
  let turnsTimesMin: number;
  if (tau <= 0 || seg.rpm0 === seg.rpm) {
    turnsTimesMin = (tau <= 0 ? seg.rpm0 : seg.rpm) * tau;
  } else {
    const ramp = Math.min(tau, CADENCE_RAMP_S);
    const u = ramp / CADENCE_RAMP_S;
    turnsTimesMin =
      seg.rpm0 * ramp +
      (seg.rpm - seg.rpm0) * CADENCE_RAMP_S * easeIntegral(u) +
      seg.rpm * Math.max(0, tau - CADENCE_RAMP_S);
  }
  return seg.crank0 + (2 * Math.PI * turnsTimesMin) / 60;
}

function plannedStateIn(seg: RideTrackSegment, t: number): RideState {
  const w = ease((t - seg.startS) / POSTURE_BLEND_S);
  return {
    ...blendPosture(seg.from, seg.to, w),
    crank: plannedCrankAngleAt(seg, t),
    rpm: plannedRpmAt(seg, t),
  };
}

type LiveAnchor = {
  t0: number;
  crank0: number;
  rpm: number;
};

const FALLBACK_POSTURE = postureOf(DEFAULT_RIDE);
const FALLBACK_SEGMENT: RideTrackSegment = {
  startS: 0,
  ride: DEFAULT_RIDE,
  rpm: 80,
  rpm0: 80,
  crank0: 0,
  from: FALLBACK_POSTURE,
  to: FALLBACK_POSTURE,
};

export function createTrack(options?: CreateTrackOptions): RideTrack {
  const segments: RideTrackSegment[] = [];
  let liveSource: LiveRpmSource | null = options?.liveRpm ?? null;
  let liveAnchor: LiveAnchor | null = null;

  function segmentAt(t: number): RideTrackSegment {
    if (segments.length === 0) {
      return FALLBACK_SEGMENT;
    }
    let i = 0;
    while (i + 1 < segments.length) {
      const next = segments[i + 1];
      if (!next || next.startS > t) {
        break;
      }
      i += 1;
    }
    return segments[i] ?? FALLBACK_SEGMENT;
  }

  function resolveLiveRpm(t: number): number | null {
    if (liveSource === null) {
      return null;
    }
    const raw = typeof liveSource === 'function' ? liveSource(t) : liveSource;
    if (typeof raw !== 'number' || !Number.isFinite(raw)) {
      return null;
    }
    return Vec.clamp(raw, 0, MAX_RPM);
  }

  function currentCrank(seg: RideTrackSegment, t: number): number {
    if (liveAnchor !== null && typeof liveSource === 'number') {
      return liveAnchor.crank0 + (2 * Math.PI * liveAnchor.rpm * (t - liveAnchor.t0)) / 60;
    }
    const live = resolveLiveRpm(t);
    if (live !== null) {
      return seg.crank0 + (2 * Math.PI * live * (t - seg.startS)) / 60;
    }
    return plannedCrankAngleAt(seg, t);
  }

  function currentRpm(seg: RideTrackSegment, t: number): number {
    if (liveAnchor !== null && typeof liveSource === 'number') {
      return liveAnchor.rpm;
    }
    const live = resolveLiveRpm(t);
    return live === null ? plannedRpmAt(seg, t) : live;
  }

  const track: RideTrack = {
    segments,
    add(startS: number, ride?: RideInput | null): RideTrack {
      const last = segments.at(-1);
      const effectiveStart = last && startS < last.startS ? last.startS : startS;
      const rpm = targetRpm(ride);
      const posture = postureOf(ride);
      const before = last ? plannedStateIn(last, effectiveStart) : null;
      segments.push({
        startS: effectiveStart,
        ride: rideOf(ride),
        rpm,
        rpm0: before ? before.rpm : rpm,
        crank0: before ? before.crank : 0,
        from: before
          ? { standing: before.standing, lean: before.lean, bend: before.bend, rock: before.rock }
          : posture,
        to: posture,
      });
      return track;
    },
    stateAt(t: number): RideState {
      const seg = segmentAt(t);
      const w = ease((t - seg.startS) / POSTURE_BLEND_S);
      return {
        ...blendPosture(seg.from, seg.to, w),
        crank: currentCrank(seg, t),
        rpm: currentRpm(seg, t),
      };
    },
    crankAngleAt(t: number): number {
      const seg = segmentAt(t);
      return currentCrank(seg, t);
    },
    setLiveRpm(rpm: LiveRpmSource | null, atTimeS?: number): void {
      if (rpm === null) {
        liveSource = null;
        liveAnchor = null;
        return;
      }
      if (typeof rpm === 'number' && Number.isFinite(rpm)) {
        const clamped = Vec.clamp(rpm, 0, MAX_RPM);
        if (atTimeS !== undefined && Number.isFinite(atTimeS) && segments.length > 0) {
          const prevCrank = track.crankAngleAt(atTimeS);
          liveAnchor = { t0: atTimeS, crank0: prevCrank, rpm: clamped };
        } else {
          liveAnchor = null;
        }
        liveSource = clamped;
        return;
      }
      liveAnchor = null;
      liveSource = rpm;
    },
  };

  return track;
}

export function singleTrack(ride?: RideInput | null, options?: CreateTrackOptions): RideTrack {
  return createTrack(options).add(0, ride);
}
