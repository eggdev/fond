import * as Native from '@effect/ui-native/Native';
import * as WorkoutModel from '@features/workout/model/workout';
import * as WorkoutDerive from '@features/workout/model/workout-derive';
import { nativeGearTab } from '@features/workout/native/gear-view';
import * as Nav from '@features/workout/native/nav';
import { nativePlayerView } from '@features/workout/native/player-view';
import { nativeQuickActionsSheet } from '@features/workout/native/quick-actions-sheet';
import { nativeSettingsTab } from '@features/workout/native/settings-view';
import { nativeStreakTab } from '@features/workout/native/streak-view';
import { nativeTodayTab } from '@features/workout/native/today-view';
import * as NativeMotion from '@repo/design-system/ui/native-motion';
import { screen } from '@repo/design-system/ui/native/screen';
import * as Theme from '@repo/design-system/ui/native/theme';
import * as Workspace from '@repo/design-system/ui/native/workspace';
import { Component } from 'effect/ui';

NativeMotion.registerWorkoutRollTransition();

const identityMessage = (msg: WorkoutModel.WorkoutMessage) => msg;

function resolveTabId(mode: WorkoutModel.ViewMode): Nav.NativeTabId {
  if (mode === 'streak' || mode === 'gear' || mode === 'settings') {
    return mode;
  }
  return 'today';
}

function resolveTabBody(
  activeTab: Nav.NativeTabId,
  h: Theme.ThemedH<WorkoutModel.WorkoutMessage>,
  model: WorkoutModel.WorkoutModelState,
  derived: WorkoutDerive.DerivedWorkoutView,
) {
  if (activeTab === 'streak') {
    return nativeStreakTab(h, model, derived, identityMessage);
  }
  if (activeTab === 'gear') {
    return nativeGearTab(h, model, derived, identityMessage);
  }
  if (activeTab === 'settings') {
    return nativeSettingsTab(h, model, derived, identityMessage);
  }
  return nativeTodayTab(h, model, derived, identityMessage);
}

function renderTabWorkspace(
  h: Theme.ThemedH<WorkoutModel.WorkoutMessage>,
  model: WorkoutModel.WorkoutModelState,
  derived: WorkoutDerive.DerivedWorkoutView,
) {
  const activeTab = resolveTabId(model.viewMode);
  const tab = resolveTabBody(activeTab, h, model, derived);

  return screen(h).children(
    Workspace.workspace(h, {
      name: 'Fond',
      destinations: Nav.nativeDestinations(activeTab, identityMessage),
      quickAction: Nav.nativeQuickAction(model.quickActionsOpen, identityMessage),
      ...('footer' in tab && tab.footer !== undefined ? { footer: tab.footer } : {}),
      content: tab.content,
    }),
    ...tab.overlays,
    model.quickActionsOpen && nativeQuickActionsSheet(h, model, derived, identityMessage),
  );
}

export const WorkoutScreen = Native.component({
  ...WorkoutModel.workoutDefinition,
  reads: Theme.nativeThemeReads,
})
  .make({
    ...WorkoutModel.workoutLogic,
    view: (h, model) => {
      const derived = WorkoutDerive.deriveWorkoutView(h.queries.sync, model);
      if (model.viewMode === 'player') {
        return nativePlayerView(h, model, derived, identityMessage);
      }
      return renderTabWorkspace(h, model, derived);
    },
  })
  .pipe(Component.provide(WorkoutModel.WorkoutLayer));
