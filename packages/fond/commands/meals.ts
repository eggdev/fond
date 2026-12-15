import * as Crud from '@repo/fond/contract/crud';
import * as Contract from '@repo/fond/contract/fond';
import * as ContractCommand from '@repo/sync/contract/command';

/** Append-only meal log creation; a repeat of the same ID keeps the existing meal. */
export const logMealLocal = ContractCommand.localChange(Contract.logMeal, (draft, input) => {
  draft.put(
    Contract.mealLogRecord,
    Crud.createdMealLog(draft.get(Contract.mealLogRecord, input.id), input),
  );
});

/** Deletes one meal log by ID; deleting a missing meal leaves local state unchanged. */
export const deleteMealLogLocal = ContractCommand.localChange(
  Contract.deleteMealLog,
  (draft, input) => {
    const existing = draft.get(Contract.mealLogRecord, input.id);
    if (existing !== undefined && Crud.deletedMealLog(existing, input.id) === undefined) {
      draft.remove(Contract.mealLogRecord, input.id);
    }
  },
);
