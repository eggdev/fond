import type { SanitizedLibrary } from '@repo/workout/service/library';
import * as LibraryFilter from '@repo/workout/service/library-filter';
import * as PlannerTiming from '@repo/workout/service/planner-timing';
import type { HeartRateZoneBand } from '@repo/workout/types/heart-rate';
import * as HeartRate from '@repo/workout/types/heart-rate-math';
import { PlanningError } from '@repo/workout/types/planning-error';
import type {
  HouseholdEquipment,
  IntensityLevel,
  RideBlock,
  RideClassStyle,
  RideSegment,
} from '@repo/workout/types/workout';
import { Effect, Match } from 'effect';

function buildIntervalSegments(mainBudget: number): RideSegment[] {
  const segments: RideSegment[] = [];
  const cycleS = 90;
  const cycles = Math.max(2, Math.floor(mainBudget / cycleS));
  const remainder = mainBudget - cycles * cycleS;
  if (remainder >= 60) {
    segments.push({
      type: 'flat',
      position: 'seated',
      seconds: remainder,
      cadenceRpm: [85, 98],
      resistance: [32, 40],
      effort: 'moderate',
      note: 'Settle into a brisk flat road before intervals.',
    });
  }
  for (let i = 0; i < cycles; i++) {
    const isStanding = i % 3 === 2;
    segments.push(
      {
        type: isStanding ? 'climb' : 'sprint',
        position: isStanding ? 'standing' : 'seated',
        seconds: 45,
        cadenceRpm: isStanding ? [65, 80] : [100, 115],
        resistance: isStanding ? [48, 58] : [35, 45],
        effort: 'hard',
        note: isStanding
          ? 'Rise into third position and drive heavy through the pedals.'
          : 'Quick feet, light hips — push the pace on the sprint.',
      },
      {
        type: 'recovery',
        position: 'seated',
        seconds: 45,
        cadenceRpm: [75, 88],
        resistance: [22, 30],
        effort: 'easy',
        note: 'Take the gear off, relax your shoulders, and breathe deep.',
      },
    );
  }
  return segments;
}

function buildClimbSegments(mainBudget: number): RideSegment[] {
  const half = Math.floor(mainBudget / 3);
  const climb1 = PlannerTiming.clampNumber(half, 90, 240);
  const climb2 = PlannerTiming.clampNumber(Math.floor((mainBudget - climb1) / 2), 90, 240);
  const rec = Math.max(60, mainBudget - climb1 - climb2);
  const standS = Math.min(90, Math.round(climb2 * 0.45));
  const recS = Math.max(60, Math.round(rec * 0.5));
  return [
    {
      type: 'climb',
      position: 'seated',
      seconds: climb1,
      cadenceRpm: [65, 78],
      resistance: [42, 52],
      effort: 'moderate',
      note: 'Seated climb — drive across the top and pull back through the bottom.',
    },
    {
      type: 'climb',
      position: 'standing',
      seconds: standS,
      cadenceRpm: [62, 74],
      resistance: [50, 62],
      effort: 'hard',
      note: 'Up out of the saddle into third position. Shift your hips back over the seat.',
    },
    {
      type: 'recovery',
      position: 'seated',
      seconds: recS,
      cadenceRpm: [75, 88],
      resistance: [24, 32],
      effort: 'easy',
      note: 'Ease the knob back and spin out the legs on the descent.',
    },
    {
      type: 'climb',
      position: 'seated',
      seconds: Math.max(60, mainBudget - climb1 - standS - recS),
      cadenceRpm: [65, 78],
      resistance: [45, 55],
      effort: 'moderate',
      note: 'Final climb to the summit — keep your chest tall and finish strong.',
    },
  ];
}

function buildHillsAndSprintsSegments(mainBudget: number): RideSegment[] {
  const segments: RideSegment[] = [];
  const unit = 120;
  const blocks = Math.max(2, Math.floor(mainBudget / unit));
  const left = mainBudget - blocks * unit;
  if (left >= 60) {
    segments.push({
      type: 'flat',
      position: 'seated',
      seconds: left,
      cadenceRpm: [82, 95],
      resistance: [32, 40],
      effort: 'moderate',
      note: 'Build your rhythm on the flat approach.',
    });
  }
  for (let i = 0; i < blocks; i++) {
    segments.push(
      {
        type: 'climb',
        position: 'standing',
        seconds: 45,
        cadenceRpm: [64, 76],
        resistance: [48, 58],
        effort: 'hard',
        note: 'Standing climb — heavy legs, light fingertips on the handlebars.',
      },
      {
        type: 'sprint',
        position: 'seated',
        seconds: 30,
        cadenceRpm: [100, 115],
        resistance: [34, 44],
        effort: 'hard',
        note: 'Drop into the saddle and snap the cadence over the crest.',
      },
      {
        type: 'recovery',
        position: 'seated',
        seconds: 45,
        cadenceRpm: [74, 86],
        resistance: [22, 30],
        effort: 'easy',
        note: 'Easy flush spin. Shake out your hands before the next hill.',
      },
    );
  }
  return segments;
}

function buildEnduranceSegments(mainBudget: number): RideSegment[] {
  const chunk = Math.max(120, Math.floor(mainBudget / 3));
  const last = Math.max(60, mainBudget - chunk * 2);
  return [
    {
      type: 'flat',
      position: 'seated',
      seconds: chunk,
      cadenceRpm: [82, 94],
      resistance: [32, 42],
      effort: 'moderate',
      note: 'Find the beat on a steady aerobic flat road.',
    },
    {
      type: 'climb',
      position: 'seated',
      seconds: chunk,
      cadenceRpm: [70, 82],
      resistance: [40, 50],
      effort: 'moderate',
      note: 'Turn the dial up a touch for a rolling hill — stay grounded in the saddle.',
    },
    {
      type: 'flat',
      position: 'seated',
      seconds: last,
      cadenceRpm: [85, 96],
      resistance: [34, 44],
      effort: 'moderate',
      note: 'Hold smooth circles all the way to the cool-down.',
    },
  ];
}

function buildRecoverySegments(mainBudget: number): RideSegment[] {
  const half = Math.floor(mainBudget / 2);
  return [
    {
      type: 'flat',
      position: 'seated',
      seconds: half,
      cadenceRpm: [78, 90],
      resistance: [24, 34],
      effort: 'easy',
      note: 'Keep the legs loose and fluid on a light flush road.',
    },
    {
      type: 'recovery',
      position: 'seated',
      seconds: mainBudget - half,
      cadenceRpm: [75, 88],
      resistance: [20, 30],
      effort: 'easy',
      note: 'Soft shoulders, easy breathing — let your heart rate drift down.',
    },
  ];
}

function makeZone2Track(kind: 0 | 1 | 2 | 3, seconds: number): RideSegment {
  if (kind === 0) {
    return {
      type: 'flat',
      position: 'seated',
      seconds,
      cadenceRpm: [86, 94],
      resistance: [30, 36],
      effort: 'easy',
      note: 'Settle into the rhythm. Smooth, even circles on the flat road.',
    };
  }
  if (kind === 1) {
    return {
      type: 'climb',
      position: 'seated',
      seconds,
      cadenceRpm: [78, 86],
      resistance: [36, 42],
      effort: 'easy',
      note: 'Add a few turns of road. Keep the pedal stroke quiet and conversational.',
    };
  }
  if (kind === 2) {
    return {
      type: 'climb',
      position: 'standing',
      seconds,
      cadenceRpm: [66, 74],
      resistance: [42, 48],
      effort: 'easy',
      note: 'Easy saddle-relief climb in third position. Light hands, hips back, loosen the hips.',
    };
  }
  return {
    type: 'flat',
    position: 'seated',
    seconds,
    cadenceRpm: [90, 98],
    resistance: [28, 34],
    effort: 'easy',
    note: 'Cadence spin-up. Take off a little resistance and let the legs fly smoothly.',
  };
}

function buildZone2BaseSegments(mainBudget: number): RideSegment[] {
  const includeStanding = mainBudget >= 480;
  const pattern: ReadonlyArray<{ readonly kind: 0 | 1 | 2 | 3; readonly weight: number }> =
    includeStanding
      ? [
          { kind: 0, weight: 120 },
          { kind: 1, weight: 120 },
          { kind: 2, weight: 55 },
          { kind: 3, weight: 95 },
        ]
      : [
          { kind: 0, weight: 110 },
          { kind: 1, weight: 110 },
          { kind: 3, weight: 95 },
        ];
  const cycleWeight = pattern.reduce((sum, item) => sum + item.weight, 0);
  const fullCycles = Math.max(1, Math.round(mainBudget / cycleWeight));
  const rawList: { readonly kind: 0 | 1 | 2 | 3; readonly target: number }[] = [];
  for (let c = 0; c < fullCycles; c++) {
    for (const item of pattern) {
      rawList.push({ kind: item.kind, target: item.weight });
    }
  }
  const totalWeight = rawList.reduce((sum, item) => sum + item.target, 0);
  let assigned = 0;
  return rawList.map((entry, idx) => {
    const isLast = idx === rawList.length - 1;
    const rawS = isLast
      ? mainBudget - assigned
      : Math.max(45, Math.round((entry.target / totalWeight) * mainBudget));
    assigned += rawS;
    return makeZone2Track(entry.kind, rawS);
  });
}

function buildVo24x4Segments(mainBudget: number): RideSegment[] {
  // Norwegian 4x4: 3-4 sustained Zone 4-5 intervals with active Zone 1-2 spin recovery.
  let rounds = 2;
  if (mainBudget >= 1440) {
    rounds = 4;
  } else if (mainBudget >= 960) {
    rounds = 3;
  }
  const workS = Math.min(240, Math.max(150, Math.floor((mainBudget * 0.56) / rounds)));
  const recS = Math.min(180, Math.max(90, Math.floor((mainBudget - workS * rounds) / rounds)));
  const segments: RideSegment[] = [];
  for (let i = 0; i < rounds; i++) {
    const isStandingFinish = i === rounds - 1;
    segments.push(
      {
        type: 'climb',
        position: isStandingFinish ? 'standing' : 'seated',
        seconds: workS,
        cadenceRpm: isStandingFinish ? [70, 82] : [85, 98],
        resistance: isStandingFinish ? [48, 58] : [42, 52],
        effort: 'hard',
        note: isStandingFinish
          ? `Final interval ${i + 1} of ${rounds} — rise out of the saddle and leave it on the road.`
          : `Interval ${i + 1} of ${rounds} — lock in strong rhythm and stay steady to the bell.`,
      },
      {
        type: 'recovery',
        position: 'seated',
        seconds: recS,
        cadenceRpm: [74, 86],
        resistance: [20, 28],
        effort: 'easy',
        note: 'Active recovery spin — drop the knob, slow your exhale, reset for the next push.',
      },
    );
  }
  return segments;
}

function buildRideMainSegments(style: RideClassStyle, mainBudget: number): RideSegment[] {
  return Match.value(style).pipe(
    Match.when('zone2_base', (): RideSegment[] => buildZone2BaseSegments(mainBudget)),
    Match.when('vo2_4x4', (): RideSegment[] => buildVo24x4Segments(mainBudget)),
    Match.when('intervals', (): RideSegment[] => buildIntervalSegments(mainBudget)),
    Match.when('climbs', (): RideSegment[] => buildClimbSegments(mainBudget)),
    Match.when('hills_and_sprints', (): RideSegment[] => buildHillsAndSprintsSegments(mainBudget)),
    Match.when('endurance', (): RideSegment[] => buildEnduranceSegments(mainBudget)),
    Match.when('recovery', (): RideSegment[] => buildRecoverySegments(mainBudget)),
    Match.exhaustive,
  );
}

function rideTitleForStyle(style: RideClassStyle): string {
  if (style === 'zone2_base') {
    return 'Zone 2 Aerobic Base Ride';
  }
  if (style === 'vo2_4x4') {
    return '4x4 VO2max Interval Ride';
  }
  return `Peloton ${style.replaceAll('_', ' ')} Ride`;
}

function annotateSegmentHr(
  seg: RideSegment,
  effectiveStyle: RideClassStyle,
  zones?: ReadonlyArray<HeartRateZoneBand>,
): RideSegment {
  const targetHrZone = HeartRate.zoneForRideSegment(seg.type, seg.effort, effectiveStyle);
  if (!zones || zones.length === 0) {
    return { ...seg, targetHrZone };
  }
  const band = HeartRate.getZoneBand(zones, targetHrZone);
  return {
    ...seg,
    targetHrZone,
    targetHrBpm: [band.minBpm, band.maxBpm],
  };
}

function resolveEffectiveRideStyle(
  style: RideClassStyle,
  maxIntensity?: IntensityLevel,
): RideClassStyle {
  if (maxIntensity === 1) {
    return 'recovery';
  }
  if (
    maxIntensity === 2 &&
    (style === 'vo2_4x4' ||
      style === 'intervals' ||
      style === 'hills_and_sprints' ||
      style === 'climbs')
  ) {
    return 'zone2_base';
  }
  return style;
}

export function buildRideBlock(
  library: SanitizedLibrary,
  equipment: HouseholdEquipment,
  style: RideClassStyle,
  targetRideSeconds: number,
  constraints: { readonly maxIntensity?: IntensityLevel },
  hrZones?: ReadonlyArray<HeartRateZoneBand>,
): Effect.Effect<RideBlock, PlanningError> {
  return Effect.gen(function* () {
    const bikeEx = library.byId.get('bike-erg') ?? library.byId.get('bike');
    if (
      bikeEx === undefined ||
      LibraryFilter.matchEquipmentOption(bikeEx, equipment, library.countsAs) === undefined
    ) {
      return yield* Effect.fail(
        new PlanningError({
          archetype: 'peloton_ride',
          message: 'No stationary bike (bike_erg or air_bike) is available in household equipment.',
        }),
      );
    }

    const effectiveStyle = resolveEffectiveRideStyle(style, constraints.maxIntensity);
    const warmUpS = Math.max(180, Math.min(240, Math.round(targetRideSeconds * 0.18)));
    const coolDownS = Math.max(120, Math.min(180, Math.round(targetRideSeconds * 0.14)));
    const mainBudget = Math.max(180, targetRideSeconds - warmUpS - coolDownS);

    const rawSegments: RideSegment[] = [
      {
        type: 'warm_up',
        position: 'seated',
        seconds: warmUpS,
        cadenceRpm: [80, 95],
        resistance: [22, 32],
        effort: 'easy',
        note: 'Easy spin to warm up the legs and bring heart rate into Zone 1-2.',
      },
      ...buildRideMainSegments(effectiveStyle, mainBudget),
      {
        type: 'cool_down',
        position: 'seated',
        seconds: coolDownS,
        cadenceRpm: [75, 88],
        resistance: [20, 28],
        effort: 'easy',
        note: 'Spin easy to lower your heart rate into Zone 1 before stepping off the bike.',
      },
    ];
    const segments = rawSegments.map((seg) => annotateSegmentHr(seg, effectiveStyle, hrZones));

    return {
      id: 'main-ride',
      kind: 'ride',
      title: rideTitleForStyle(effectiveStyle),
      exerciseId: bikeEx.id,
      rideStyle: effectiveStyle,
      segments,
      restAfterS: 30,
    };
  });
}
