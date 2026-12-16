import * as ContractCommand from '@repo/sync/contract/command';
import * as Contract from '@repo/workout/contract/workout';

export const saveEquipmentLocal = ContractCommand.localChange(
  Contract.saveEquipment,
  (draft, input) => {
    draft.put(Contract.householdEquipmentRecord, {
      id: input.id,
      spaceId: input.spaceId,
      item: input.item,
      count: input.count,
      weightsJson: input.weightsJson,
      note: input.note,
      updatedAt: input.at,
    });
  },
);
