import * as Crud from '@repo/fond/contract/crud';
import * as Contract from '@repo/fond/contract/fond';
import * as ContractCommand from '@repo/sync/contract/command';

/** Saves a profile's daily habit and biometric check-in optimistically. */
export const saveCheckinLocal = ContractCommand.localChange(
  Contract.saveCheckin,
  (draft, input) => {
    draft.put(
      Contract.dailyCheckinRecord,
      Crud.savedCheckin(draft.get(Contract.dailyCheckinRecord, input.id), input),
    );
  },
);

/** Casts or updates a profile's weekly meal vote optimistically. */
export const castMealVoteLocal = ContractCommand.localChange(
  Contract.castMealVote,
  (draft, input) => {
    draft.put(
      Contract.mealVoteRecord,
      Crud.castVote(draft.get(Contract.mealVoteRecord, input.id), input),
    );
  },
);
