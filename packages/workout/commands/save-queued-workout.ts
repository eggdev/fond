import * as ContractCommand from '@repo/sync/contract/command';
import * as Contract from '@repo/workout/contract/workout';

export const saveQueuedWorkoutLocal = ContractCommand.localChange(
  Contract.saveQueuedWorkout,
  (draft, input) => {
    draft.put(Contract.queuedWorkoutRecord, {
      id: input.id,
      userId: input.userId,
      date: input.date,
      archetype: input.archetype,
      title: input.title,
      durationMinutes: input.durationMinutes,
      status: input.status,
      shortened: input.shortened,
      planJson: input.planJson,
      constraintsJson: input.constraintsJson,
      updatedAt: input.at,
    });
  },
);
