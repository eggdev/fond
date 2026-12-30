import * as WorkoutMount from '@features/workout/model/mannequin-mount';
import * as WorkoutModel from '@features/workout/model/workout';
import * as WorkoutDerive from '@features/workout/model/workout-derive';
import { gearView } from '@features/workout/web/gear-view';
import { playerView } from '@features/workout/web/player-view';
import { webQuickActionsModal } from '@features/workout/web/quick-actions-modal';
import { todayView } from '@features/workout/web/today-view';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';

const identityMessage = (msg: WorkoutModel.WorkoutMessage) => msg;

function renderActiveWebView(
  h: Html.H<WorkoutModel.WorkoutMessage>,
  model: WorkoutModel.WorkoutModelState,
  derived: WorkoutDerive.DerivedWorkoutView,
) {
  if (model.viewMode === 'player') {
    return playerView(h, model, derived, identityMessage);
  }
  if (model.viewMode === 'gear') {
    return gearView(h, model, derived, identityMessage);
  }
  return todayView(h, model, derived, identityMessage);
}

export const WorkoutScreen = Html.component(WorkoutModel.workoutDefinition)
  .make({
    ...WorkoutModel.workoutLogic,
    view: (h, model) => {
      const derived = WorkoutDerive.deriveWorkoutView(h.queries.sync, model);
      return h.div
        .class('w-full min-w-0 focus:outline-none')
        .attr('tabindex', '-1')
        .onMount(WorkoutMount.revealView({ mode: model.viewMode }))
        .children(
          h.div
            .key(model.viewMode)
            .class('w-full min-w-0')
            .children(renderActiveWebView(h, model, derived)),
          model.quickActionsOpen && webQuickActionsModal(h, model, derived, identityMessage),
        );
    },
  })
  .pipe(Component.provide(WorkoutModel.WorkoutLayer));
