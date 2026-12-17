import * as Native from '@effect/ui-native/Native';
import * as WorkoutModel from '@features/workout/model/workout';
import * as WorkoutDerive from '@features/workout/model/workout-derive';
import { nativeGearView } from '@features/workout/native/gear-view';
import { nativePlayerView } from '@features/workout/native/player-view';
import { nativeQuickActionsSheet } from '@features/workout/native/quick-actions-sheet';
import { nativeSettingsView } from '@features/workout/native/settings-view';
import { nativeStreakView } from '@features/workout/native/streak-view';
import { nativeTodayView } from '@features/workout/native/today-view';
import * as NativeMotion from '@repo/design-system/ui/native-motion';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Component } from 'effect/ui';

NativeMotion.registerWorkoutRollTransition();

const identityMessage = (msg: WorkoutModel.WorkoutMessage) => msg;

function renderActiveNativeView(
  h: Theme.ThemedH<WorkoutModel.WorkoutMessage>,
  model: WorkoutModel.WorkoutModelState,
  derived: WorkoutDerive.DerivedWorkoutView,
) {
  if (model.viewMode === 'player') {
    return nativePlayerView(h, model, derived, identityMessage);
  }
  if (model.viewMode === 'streak') {
    return nativeStreakView(h, model, derived, identityMessage);
  }
  if (model.viewMode === 'gear') {
    return nativeGearView(h, model, derived, identityMessage);
  }
  if (model.viewMode === 'settings') {
    return nativeSettingsView(h, model, derived, identityMessage);
  }
  return nativeTodayView(h, model, derived, identityMessage);
}

export const WorkoutScreen = Native.component({
  ...WorkoutModel.workoutDefinition,
  reads: Theme.nativeThemeReads,
})
  .make({
    ...WorkoutModel.workoutLogic,
    view: (h, model) => {
      const derived = WorkoutDerive.deriveWorkoutView(h.queries.sync, model);
      return h.view
        .style({ flex: 1 })
        .children(
          renderActiveNativeView(h, model, derived),
          model.quickActionsOpen && nativeQuickActionsSheet(h, model, derived, identityMessage),
        );
    },
  })
  .pipe(Component.provide(WorkoutModel.WorkoutLayer));
