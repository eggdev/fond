import * as CmdAdjust from '@features/workout/model/cmd-adjust';
import * as CmdAthPackage from '@features/workout/model/cmd-ath-package';
import * as CmdAudioCoach from '@features/workout/model/cmd-audio-coach';
import * as CmdComplete from '@features/workout/model/cmd-complete';
import * as CmdGenerate from '@features/workout/model/cmd-generate';
import * as CmdHealthDay from '@features/workout/model/cmd-health-day';
import * as CmdHealthProfile from '@features/workout/model/cmd-health-profile';
import * as CmdLiveClock from '@features/workout/model/cmd-live-clock';
import * as CmdLoadContext from '@features/workout/model/cmd-load-context';
import * as CmdPelotonSensors from '@features/workout/model/cmd-peloton-sensors';
import * as CmdSaveEquipment from '@features/workout/model/cmd-save-equipment';
import * as CmdSaveSchedule from '@features/workout/model/cmd-save-schedule';
import * as CmdSyncLive from '@features/workout/model/cmd-sync-live';
import * as CmdWatchLive from '@features/workout/model/cmd-watch-live';
import * as Queries from '@features/workout/model/workout-queries';
import type { ClientSync } from '@repo/sync/ui/client';
import type { WorkoutApi } from '@repo/workout/ui/workout-api';
import { Layer } from 'effect';

export const WorkoutSyncLayer: Layer.Layer<
  | Queries.WorkoutSnapshotQuery
  | CmdLoadContext.LoadWorkoutContextCommand
  | CmdGenerate.GenerateWorkoutCommand
  | CmdAdjust.AdjustWorkoutCommand
  | CmdSaveEquipment.SaveEquipmentCommand
  | CmdSyncLive.SyncLivePlaybackCommand
  | CmdWatchLive.WatchLivePlaybackCommand
  | CmdLiveClock.ReadLiveClockCommand
  | CmdComplete.CompleteWorkoutCommand
  | CmdAthPackage.AthPackageCommand
  | CmdHealthDay.RecordHealthActiveDayCommand
  | CmdHealthProfile.HealthProfileCommand
  | CmdAudioCoach.CoachAudioCommand
  | CmdPelotonSensors.PelotonSensorCommand
  | CmdSaveSchedule.SaveScheduleWeekdaysCommand,
  never,
  ClientSync | WorkoutApi
> = Layer.mergeAll(
  Queries.WorkoutSnapshotQuery.layer,
  CmdLoadContext.LoadWorkoutContextCommand.layer,
  CmdGenerate.GenerateWorkoutCommand.layer,
  CmdAdjust.AdjustWorkoutCommand.layer,
  CmdSaveEquipment.SaveEquipmentCommand.layer,
  CmdSyncLive.SyncLivePlaybackCommand.layer,
  CmdWatchLive.WatchLivePlaybackCommand.layer,
  CmdLiveClock.ReadLiveClockCommand.layer,
  CmdComplete.CompleteWorkoutCommand.layer,
  CmdAthPackage.AthPackageCommand.layer,
  CmdHealthDay.RecordHealthActiveDayCommand.layer,
  CmdHealthProfile.HealthProfileCommand.layer,
  CmdAudioCoach.CoachAudioCommand.layer,
  CmdPelotonSensors.PelotonSensorCommand.layer,
  CmdSaveSchedule.SaveScheduleWeekdaysCommand.layer,
);
