import * as Crud from '@repo/fond/contract/crud';
import * as Contract from '@repo/fond/contract/fond';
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
