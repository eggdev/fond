import * as Crud from '@repo/fond/contract/crud';
import * as Contract from '@repo/fond/contract/fond';
import * as ContractCommand from '@repo/sync/contract/command';

/** Append-only pantry lot creation; a repeat of the same ID keeps the existing lot. */
export const addPantryItemLocal = ContractCommand.localChange(
  Contract.addPantryItem,
  (draft, input) => {
    draft.put(
      Contract.pantryItemRecord,
      Crud.createdPantryItem(draft.get(Contract.pantryItemRecord, input.id), input),
    );
  },
);

/** Updates fields on an existing pantry lot while leaving missing lots untouched. */
export const updatePantryItemLocal = ContractCommand.localChange(
  Contract.updatePantryItem,
  (draft, input) => {
    const existing = draft.get(Contract.pantryItemRecord, input.id);
    if (existing !== undefined) {
      draft.put(Contract.pantryItemRecord, Crud.updatedPantryItem(existing, input));
    }
  },
);

/** Removes one pantry lot by ID; removing a missing lot leaves local state unchanged. */
export const removePantryItemLocal = ContractCommand.localChange(
  Contract.removePantryItem,
  (draft, input) => {
    const existing = draft.get(Contract.pantryItemRecord, input.id);
    if (existing !== undefined && Crud.deletedPantryItem(existing, input.id) === undefined) {
      draft.remove(Contract.pantryItemRecord, input.id);
    }
  },
);
