import type { ProfileEditorDraft } from '@features/fond/model/fond-messages';
import * as PantryState from '@features/fond/model/pantry-state';
import type { HouseholdProfile } from '@repo/fond/contract/fond';
import { AsyncResult } from 'effect/reactivity';

export function openedProfileEditorDraft(
  profilesResult: AsyncResult.AsyncResult<ReadonlyArray<HouseholdProfile>, unknown>,
  profileId: string,
): ProfileEditorDraft | null {
  const profiles = AsyncResult.isSuccess(profilesResult) ? profilesResult.value : [];
  const profile = profiles.find((entry) => entry.id === profileId);
  if (!profile) {
    return null;
  }
  return {
    id: profile.id,
    name: profile.name,
    phase: profile.phase,
    trainingKcal: String(profile.trainingKcalTarget),
    restKcal: String(profile.restKcalTarget),
    protein: String(profile.proteinTarget),
    carbs: String(profile.carbsTarget),
    fat: String(profile.fatTarget),
    steps: String(profile.stepsDaily),
    programId: profile.programId,
    avoids: profile.avoidList.join(', '),
    error: null,
  };
}

function parseTargetInt(raw: string, minValue: number, error: string) {
  const parsed = Number(raw.trim());
  if (!Number.isFinite(parsed) || parsed < minValue) {
    return { ok: false as const, error };
  }
  return { ok: true as const, value: Math.round(parsed) };
}

export function validateProfileEditorSubmission(
  spaceId: string,
  editor: ProfileEditorDraft | null,
  profilesResult: AsyncResult.AsyncResult<ReadonlyArray<HouseholdProfile>, unknown>,
) {
  if (!editor) {
    return null;
  }
  const profiles = AsyncResult.isSuccess(profilesResult) ? profilesResult.value : [];
  const existing = profiles.find((entry) => entry.id === editor.id);
  if (!existing) {
    return null;
  }
  const name = editor.name.trim();
  if (!name) {
    return { ok: false as const, error: 'Enter a profile name.' };
  }
  const trainKcal = parseTargetInt(
    editor.trainingKcal,
    800,
    'Enter a training calorie target of at least 800.',
  );
  if (!trainKcal.ok) {
    return trainKcal;
  }
  const restKcal = parseTargetInt(
    editor.restKcal,
    800,
    'Enter a rest calorie target of at least 800.',
  );
  if (!restKcal.ok) {
    return restKcal;
  }
  const protein = parseTargetInt(editor.protein, 20, 'Enter a protein target of at least 20 g.');
  if (!protein.ok) {
    return protein;
  }
  const carbs = parseTargetInt(editor.carbs, 0, 'Enter a valid carbs target (0 or more).');
  if (!carbs.ok) {
    return carbs;
  }
  const fat = parseTargetInt(editor.fat, 10, 'Enter a fat target of at least 10 g.');
  if (!fat.ok) {
    return fat;
  }
  const steps = parseTargetInt(editor.steps, 1000, 'Enter a daily steps target of at least 1,000.');
  if (!steps.ok) {
    return steps;
  }
  const avoidList = editor.avoids
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  const averageKcal = Math.round((trainKcal.value + restKcal.value) / 2);
  return {
    ok: true as const,
    action: {
      kind: 'upsert-profile-full' as const,
      id: existing.id,
      spaceId,
      name,
      role: existing.role,
      initials: PantryState.computeInitials(name),
      colorSlot: existing.colorSlot,
      phase: editor.phase,
      kcalTarget: averageKcal,
      proteinTarget: protein.value,
      carbsTarget: carbs.value,
      fatTarget: fat.value,
      trainingKcalTarget: trainKcal.value,
      restKcalTarget: restKcal.value,
      stepsDaily: steps.value,
      programId: editor.programId || existing.programId,
      avoidList,
      setupComplete: true,
    },
  };
}
