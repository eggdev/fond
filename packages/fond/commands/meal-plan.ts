import * as Crud from '@repo/fond/contract/crud';
import * as PersonalContract from '@repo/fond/contract/personal';
import * as ContractCommand from '@repo/sync/contract/command';

/** Assigns or replaces a household weekly meal plan slot optimistically. */
export const assignMealPlanSlotLocal = ContractCommand.localChange(
  PersonalContract.assignMealPlanSlot,
  (draft, input) => {
    draft.put(
      PersonalContract.mealPlanSlotRecord,
      Crud.assignedMealPlanSlot(draft.get(PersonalContract.mealPlanSlotRecord, input.id), input),
    );
  },
);

/** Clears a household weekly meal plan slot by ID; missing IDs leave local state unchanged. */
export const clearMealPlanSlotLocal = ContractCommand.localChange(
  PersonalContract.clearMealPlanSlot,
  (draft, input) => {
    if (draft.get(PersonalContract.mealPlanSlotRecord, input.id) !== undefined) {
      draft.remove(PersonalContract.mealPlanSlotRecord, input.id);
    }
  },
);
