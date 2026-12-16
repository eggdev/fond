import type { SanitizedLibrary } from '@repo/workout/service/library';
import * as LibraryFilter from '@repo/workout/service/library-filter';
import * as PlannerTiming from '@repo/workout/service/planner-timing';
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
        note: isStanding ? 'Out of the saddle heavy push.' : 'Fast seated interval push.',
      },
      {
        type: 'recovery',
        position: 'seated',
        seconds: 45,
        cadenceRpm: [75, 88],
        resistance: [22, 30],
        effort: 'easy',
        note: 'Drop resistance and catch your breath.',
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
      note: 'Seated climb — steady torque through the full stroke.',
    },
    {
      type: 'climb',
      position: 'standing',
      seconds: standS,
      cadenceRpm: [62, 74],
      resistance: [50, 62],
      effort: 'hard',
      note: 'Rise out of the saddle and drive the hill.',
    },
    {
      type: 'recovery',
      position: 'seated',
      seconds: recS,
      cadenceRpm: [75, 88],
      resistance: [24, 32],
      effort: 'easy',
      note: 'Recover on the descent.',
    },
    {
      type: 'climb',
      position: 'seated',
      seconds: Math.max(60, mainBudget - climb1 - standS - recS),
      cadenceRpm: [65, 78],
      resistance: [45, 55],
      effort: 'moderate',
      note: 'Final seated climb to the summit.',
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
      note: 'Build cadence on the flat approach.',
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
        note: 'Standing climb — heavy legs, light hands.',
      },
      {
        type: 'sprint',
        position: 'seated',
        seconds: 30,
        cadenceRpm: [100, 115],
        resistance: [34, 44],
        effort: 'hard',
        note: 'Quick seated sprint over the crest.',
      },
      {
        type: 'recovery',
        position: 'seated',
        seconds: 45,
        cadenceRpm: [74, 86],
        resistance: [22, 30],
        effort: 'easy',
        note: 'Easy spin recovery before the next round.',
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
      note: 'Zone 2 aerobic flat road.',
    },
    {
      type: 'climb',
      position: 'seated',
      seconds: chunk,
      cadenceRpm: [70, 82],
      resistance: [40, 50],
      effort: 'moderate',
      note: 'Rolling hill — stay seated and conversational.',
    },
    {
      type: 'flat',
      position: 'seated',
      seconds: last,
      cadenceRpm: [85, 96],
      resistance: [34, 44],
      effort: 'moderate',
      note: 'Steady aerobic finish.',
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
      note: 'Light flush ride — keep legs moving smoothly.',
    },
    {
      type: 'recovery',
      position: 'seated',
      seconds: mainBudget - half,
      cadenceRpm: [75, 88],
      resistance: [20, 30],
      effort: 'easy',
      note: 'Easy spinning flush.',
    },
  ];
}

function buildRideMainSegments(style: RideClassStyle, mainBudget: number): RideSegment[] {
  return Match.value(style).pipe(
    Match.when('intervals', (): RideSegment[] => buildIntervalSegments(mainBudget)),
    Match.when('climbs', (): RideSegment[] => buildClimbSegments(mainBudget)),
    Match.when('hills_and_sprints', (): RideSegment[] => buildHillsAndSprintsSegments(mainBudget)),
    Match.when('endurance', (): RideSegment[] => buildEnduranceSegments(mainBudget)),
    Match.when('recovery', (): RideSegment[] => buildRecoverySegments(mainBudget)),
    Match.exhaustive,
  );
}

export function buildRideBlock(
  library: SanitizedLibrary,
  equipment: HouseholdEquipment,
  style: RideClassStyle,
  targetRideSeconds: number,
  constraints: { readonly maxIntensity?: IntensityLevel },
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

    const effectiveStyle: RideClassStyle = constraints.maxIntensity === 1 ? 'recovery' : style;
    const warmUpS = Math.max(180, Math.min(240, Math.round(targetRideSeconds * 0.18)));
    const coolDownS = Math.max(120, Math.min(180, Math.round(targetRideSeconds * 0.14)));
    const mainBudget = Math.max(180, targetRideSeconds - warmUpS - coolDownS);

    const segments: RideSegment[] = [
      {
        type: 'warm_up',
        position: 'seated',
        seconds: warmUpS,
        cadenceRpm: [80, 95],
        resistance: [22, 32],
        effort: 'easy',
        note: 'Easy spin to warm up the legs and find a smooth pedal stroke.',
      },
      ...buildRideMainSegments(effectiveStyle, mainBudget),
      {
        type: 'cool_down',
        position: 'seated',
        seconds: coolDownS,
        cadenceRpm: [75, 88],
        resistance: [20, 28],
        effort: 'easy',
        note: 'Spin easy to lower your heart rate before stepping off the bike.',
      },
    ];

    return {
      id: 'main-ride',
      kind: 'ride',
      title: `Peloton ${effectiveStyle.replaceAll('_', ' ')} Ride`,
      exerciseId: bikeEx.id,
      rideStyle: effectiveStyle,
      segments,
      restAfterS: 20,
    };
  });
}
