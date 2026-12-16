import * as WorkoutModel from '@features/workout/model/workout';
import * as WorkoutDerive from '@features/workout/model/workout-derive';
import { gearView } from '@features/workout/web/gear-view';
import { playerView } from '@features/workout/web/player-view';
import { todayView } from '@features/workout/web/today-view';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';

const identityMessage = (msg: WorkoutModel.WorkoutMessage) => msg;

export const WorkoutScreen = Html.component(WorkoutModel.workoutDefinition)
  .make({
    ...WorkoutModel.workoutLogic,
    view: (h, model) => {
      const derived = WorkoutDerive.deriveWorkoutView(h.queries.sync, model);
      if (model.viewMode === 'player') {
        return playerView(h, model, derived, identityMessage);
      }
      if (model.viewMode === 'gear') {
        return gearView(h, model, derived, identityMessage);
      }
      return todayView(h, model, derived, identityMessage);
    },
  })
  .pipe(Component.provide(WorkoutModel.WorkoutLayer));
