import * as Crud from '@repo/fond/contract/crud';
import * as Contract from '@repo/fond/contract/fond';
import * as PersonalContract from '@repo/fond/contract/personal';
import * as ContractCommand from '@repo/sync/contract/command';

/** Creates or updates a household member profile optimistically. */
export const upsertProfileLocal = ContractCommand.localChange(
  Contract.upsertProfile,
  (draft, input) => {
    draft.put(
      Contract.householdProfileRecord,
      Crud.upsertedProfile(draft.get(Contract.householdProfileRecord, input.id), input),
    );
  },
);

/** Removes a household member profile optimistically. */
export const deleteProfileLocal = ContractCommand.localChange(
  PersonalContract.deleteProfile,
  (draft, input) => {
    if (draft.get(Contract.householdProfileRecord, input.id) !== undefined) {
      draft.remove(Contract.householdProfileRecord, input.id);
    }
  },
);
