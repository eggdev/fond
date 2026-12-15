import type { FondMessage, FondModelType } from '@features/fond/model/fond-messages';
import * as PantryParser from '@features/fond/model/pantry-parser';
import * as PantryState from '@features/fond/model/pantry-state';
import type { DailyCheckin, HouseholdProfile } from '@repo/fond/contract/fond';

export type CheckinSnapshot = {
  readonly profileId: string;
  readonly todayDate: string;
  readonly weekOf: string;
  readonly existing: DailyCheckin | null;
  readonly profiles: ReadonlyArray<HouseholdProfile>;
};

export function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const value = Number(trimmed);
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function buildHabitCheckinAction(
  spaceId: string,
  snapshot: CheckinSnapshot,
  model: FondModelType,
  field: (typeof FondMessage.cases.ToggledCheckinHabit.Type)['field'],
  value: boolean,
) {
  return {
    kind: 'save-checkin' as const,
    id: `${snapshot.profileId}:${snapshot.todayDate}`,
    spaceId,
    profileId: snapshot.profileId,
    date: snapshot.todayDate,
    weightLb: snapshot.existing?.weightLb ?? parseOptionalNumber(model.weightDraft),
    steps: snapshot.existing?.steps ?? parseOptionalNumber(model.stepsDraft),
    sleepHours: snapshot.existing?.sleepHours ?? null,
    proteinHit: snapshot.existing?.proteinHit ?? false,
    kcalHit: snapshot.existing?.kcalHit ?? false,
    creatine: snapshot.existing?.creatine ?? false,
    workoutDone: snapshot.existing?.workoutDone ?? false,
    zone2Done: snapshot.existing?.zone2Done ?? false,
    [field]: value,
  };
}

export function buildSavedCheckinAction(
  spaceId: string,
  snapshot: CheckinSnapshot,
  model: FondModelType,
) {
  const parsedWeight = parseOptionalNumber(model.weightDraft);
  const parsedSteps = parseOptionalNumber(model.stepsDraft);
  return {
    kind: 'save-checkin' as const,
    id: `${snapshot.profileId}:${snapshot.todayDate}`,
    spaceId,
    profileId: snapshot.profileId,
    date: snapshot.todayDate,
    weightLb: parsedWeight ?? snapshot.existing?.weightLb ?? null,
    steps: parsedSteps === null ? (snapshot.existing?.steps ?? null) : Math.round(parsedSteps),
    proteinHit: snapshot.existing?.proteinHit ?? false,
    kcalHit: snapshot.existing?.kcalHit ?? false,
    creatine: snapshot.existing?.creatine ?? false,
    sleepHours: snapshot.existing?.sleepHours ?? null,
    workoutDone: snapshot.existing?.workoutDone ?? false,
    zone2Done: snapshot.existing?.zone2Done ?? false,
  };
}

export function buildNewMemberAction(
  spaceId: string,
  name: string,
  model: FondModelType,
  profileCount: number,
) {
  const id = PantryParser.slugify(name);
  const kcalTarget = Math.round(parseOptionalNumber(model.newMemberKcal) ?? 2000);
  const proteinTarget = Math.round(parseOptionalNumber(model.newMemberProtein) ?? 150);
  const fatTarget = Math.round((kcalTarget * 0.28) / 9);
  const carbsTarget = Math.max(
    80,
    Math.round((kcalTarget - proteinTarget * 4 - fatTarget * 9) / 4),
  );
  return {
    id,
    action: {
      kind: 'upsert-profile' as const,
      id,
      spaceId,
      name,
      initials: PantryState.computeInitials(name),
      colorSlot: profileCount,
      kcalTarget,
      proteinTarget,
      carbsTarget,
      fatTarget,
      programId: model.newMemberProgramId || 'shred-upper-lower-4day',
    },
  };
}
