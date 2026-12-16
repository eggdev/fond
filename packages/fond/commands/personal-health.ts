import * as Crud from '@repo/fond/contract/crud';
import * as PersonalContract from '@repo/fond/contract/personal';
import * as ContractCommand from '@repo/sync/contract/command';

/** Upserts private daily vitals optimistically in the signed-in user group. */
export const savePersonalVitalsLocal = ContractCommand.localChange(
  PersonalContract.savePersonalVitals,
  (draft, input) => {
    draft.put(
      PersonalContract.personalDailyVitalsRecord,
      Crud.savedPersonalVitals(
        draft.get(PersonalContract.personalDailyVitalsRecord, input.id),
        input,
      ),
    );
  },
);

/** Append-only private workout log creation in the signed-in user group. */
export const logPersonalWorkoutLocal = ContractCommand.localChange(
  PersonalContract.logPersonalWorkout,
  (draft, input) => {
    draft.put(
      PersonalContract.personalWorkoutSessionRecord,
      Crud.createdPersonalWorkout(
        draft.get(PersonalContract.personalWorkoutSessionRecord, input.id),
        input,
      ),
    );
  },
);
