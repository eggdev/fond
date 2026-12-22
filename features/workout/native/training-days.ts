import * as WorkoutModel from '@features/workout/model/workout';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as Studio from '@features/workout/native/studio-layout';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function trainingDays<M>(
  h: ThemedH<M>,
  scheduled: ReadonlyArray<number>,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  return Studio.choices(h).children(
    Helpers.WEEKDAY_ORDER.map(({ day, short }) =>
      Studio.choice(h, {
        label: short,
        accessibleName: `Schedule ${short}`,
        selected: scheduled.includes(day),
        onPress: mapMsg(
          WorkoutModel.Message.ToggledScheduleWeekday({ day, currentDays: [...scheduled] }),
        ),
      }).key(`day-${day}`),
    ),
  );
}
