import * as Crud from '@repo/fond/contract/crud';
import * as Contract from '@repo/fond/contract/fond';
import * as PersonalContract from '@repo/fond/contract/personal';
import * as ContractCommand from '@repo/sync/contract/command';

/** Append-only shopping list item creation; a repeat of the same ID keeps the existing item. */
export const addShoppingItemLocal = ContractCommand.localChange(
  Contract.addShoppingItem,
  (draft, input) => {
    draft.put(
      Contract.shoppingListItemRecord,
      Crud.createdShoppingItem(draft.get(Contract.shoppingListItemRecord, input.id), input),
    );
  },
);

/** Toggles checked state on an existing shopping list item while leaving missing items untouched. */
export const toggleShoppingItemLocal = ContractCommand.localChange(
  Contract.toggleShoppingItem,
  (draft, input) => {
    const existing = draft.get(Contract.shoppingListItemRecord, input.id);
    if (existing !== undefined) {
      draft.put(Contract.shoppingListItemRecord, Crud.toggledShoppingItem(existing, input));
    }
  },
);

/** Removes one shopping list item by ID; removing a missing item leaves local state unchanged. */
export const removeShoppingItemLocal = ContractCommand.localChange(
  Contract.removeShoppingItem,
  (draft, input) => {
    const existing = draft.get(Contract.shoppingListItemRecord, input.id);
    if (existing !== undefined && Crud.deletedShoppingItem(existing, input.id) === undefined) {
      draft.remove(Contract.shoppingListItemRecord, input.id);
    }
  },
);

/** Edits fields on an existing shopping list item while leaving missing items untouched. */
export const updateShoppingItemLocal = ContractCommand.localChange(
  PersonalContract.updateShoppingItem,
  (draft, input) => {
    const existing = draft.get(Contract.shoppingListItemRecord, input.id);
    if (existing !== undefined) {
      draft.put(Contract.shoppingListItemRecord, Crud.updatedShoppingItem(existing, input));
    }
  },
);
