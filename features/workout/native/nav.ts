import * as WorkoutModel from '@features/workout/model/workout';
import { Dumbbell, Flame, Settings, Sparkles, Wrench } from 'lucide';

const { Message } = WorkoutModel;

export type NativeTabId = 'today' | 'streak' | 'gear' | 'settings';

export function nativeDestinations<M>(
  active: NativeTabId,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  return [
    {
      label: 'Today',
      icon: Dumbbell,
      active: active === 'today',
      onPress: mapMsg(Message.SwitchedView({ mode: 'today' })),
    },
    {
      label: 'Streak',
      icon: Flame,
      active: active === 'streak',
      onPress: mapMsg(Message.SwitchedView({ mode: 'streak' })),
    },
    {
      label: 'Gear',
      icon: Wrench,
      active: active === 'gear',
      onPress: mapMsg(Message.SwitchedView({ mode: 'gear' })),
    },
    {
      label: 'Settings',
      icon: Settings,
      active: active === 'settings',
      onPress: mapMsg(Message.SwitchedView({ mode: 'settings' })),
    },
  ];
}

export function nativeQuickAction<M>(
  open: boolean,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  return {
    label: 'Quick actions',
    icon: Sparkles,
    active: open,
    onPress: mapMsg(Message.ToggledQuickActions({ open: !open })),
  };
}
