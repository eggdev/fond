import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as Controls from '@features/workout/native/studio-controls';
import { studioField } from '@features/workout/native/studio-field';
import * as Studio from '@features/workout/native/studio-layout';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import * as NativeItem from '@repo/design-system/ui/native/item';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as Workspace from '@repo/design-system/ui/native/workspace';
import { ArrowUpRight, PencilLine, Send } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

function conversation<M>(h: ThemedH<M>, messages: ReadonlyArray<WorkoutModel.AgentChatEntry>) {
  const t = h.reads.theme;
  return h.view.style({ gap: m.spacing * 3 }).children(
    messages.slice(-4).map((entry) => {
      const fromUser = entry.role === 'user';
      return h.view
        .key(entry.id)
        .style({
          alignSelf: fromUser ? 'flex-end' : 'flex-start',
          maxWidth: '94%',
          backgroundColor: fromUser ? t.selected : t.surfaceRaised,
          borderRadius: m.radiusSurface,
          padding: m.spacing * 3,
          gap: m.spacing,
        })
        .children(
          Typography.muted(h).children(fromUser ? 'You' : (entry.tag ?? 'Fond')),
          Typography.large(h).children(entry.text),
        );
    }),
  );
}

function renderAgentCard<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  adjustableWorkout: DerivedWorkoutView['todayWorkout'],
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const queuedWorkoutId = adjustableWorkout?.id;
  const busy = model.busyAction !== null;
  const blocked = (prompt: string) =>
    adjustableWorkout === null && Helpers.classifyAgentPrompt(prompt) === 'adjust_workout';
  const submitPrompt = (prompt?: string) =>
    mapMsg(
      Message.SubmittedAgentPrompt({
        ...(prompt === undefined ? {} : { prompt }),
        ...(queuedWorkoutId === undefined ? {} : { queuedWorkoutId }),
      }),
    );
  const draftBlocked = blocked(model.agentDraft);
  const send = busy || draftBlocked || model.agentDraft.trim() === '' ? undefined : submitPrompt();
  return h.view.style({ gap: m.spacing * 4 }).children(
    Typography.h3(h).children('Fond Agent'),
    model.agentMessages.length === 0
      ? Typography.muted(h).children(
          adjustableWorkout
            ? `Ask to swap a move or shorten “${adjustableWorkout.title}”.`
            : 'Ask to add gear or draft a meal, grocery list or recipe.',
        )
      : conversation(h, model.agentMessages),
    Studio.choices(h).children(
      Helpers.AGENT_QUICK_PROMPTS.map((chip) =>
        button(h, {
          label: chip.label,
          variant: 'secondary',
          element: h.view.style({ minHeight: m.controlHeight }),
          disabled: busy || blocked(chip.prompt),
          onPress: submitPrompt(chip.prompt),
        }).key(chip.label),
      ),
    ),
    h.view.style({ gap: m.spacing * 2 }).children(
      studioField(h, {
        label: 'Ask Fond',
        placeholder: adjustableWorkout ? 'My calf is sore…' : 'Add gear…',
        value: model.agentDraft,
        error: draftBlocked
          ? 'Workout changes are unavailable. Check your session in Today.'
          : model.errorMessage,
        onUpdate: (text) => mapMsg(Message.UpdatedAgentDraft({ text })),
        onSubmit: send,
        returnKeyType: 'send',
      }),
      button(h, {
        label: 'Send',
        accessibleName: 'Send to Fond Agent',
        variant: 'primary',
        icon: Send,
        element: h.view.style({ minHeight: m.rowHeight }),
        loading: model.busyAction === 'adjusting',
        loadingLabel: 'Sending…',
        disabled: send === undefined,
        onPress: send,
      }),
    ),
  );
}

function actionList<M>(
  h: ThemedH<M>,
  group: Helpers.QuickActionItem['group'],
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
  disabled: Partial<globalThis.Record<Helpers.QuickActionId, boolean>> = {},
) {
  const training = group === 'training';
  const actions = Helpers.QUICK_ACTIONS.filter((entry) => entry.group === group);
  return h.view.style({ gap: m.spacing * 3 }).children(
    Typography.h4(h).children(training ? 'Training & gym' : 'Kitchen & household'),
    !training &&
      Typography.muted(h).children('Start a draft in Ask Fond. Drafts last until you reload Fond.'),
    h.view
      .style({ backgroundColor: h.reads.theme.surfaceRaised, borderRadius: m.radiusSurface })
      .children(
        actions.map((action, index) =>
          NativeItem.item(h, {
            element: h.view
              .prop('accessibilityLabel', action.label)
              .style({ minHeight: m.rowHeight }),
            title: action.label,
            disabled: disabled[action.id] ?? false,
            wrap: true,
            divider: index < actions.length - 1,
            content: training && Typography.muted(h).children(action.subtitle),
            trailing: icon(h, {
              icon: training ? ArrowUpRight : PencilLine,
              size: m.textTitle,
              color: h.reads.theme.accentText,
            }),
            onPress: mapMsg(Message.TriggeredQuickAction({ actionId: action.id })),
          }).key(action.id),
        ),
      ),
  );
}

export function nativeQuickActionsSheet<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { active, canAdjust, loading } = Controls.sessionState(model, derived);
  const busy = model.busyAction !== null;
  return Workspace.detail(h, {
    title: 'Quick actions',
    onClose: mapMsg(Message.ToggledQuickActions({ open: false })),
    children: h.view.style({ gap: m.spacing * 6, paddingBottom: m.spacing * 4 }).children(
      renderAgentCard(h, model, canAdjust ? derived.todayWorkout : null, mapMsg),
      actionList(h, 'training', mapMsg, {
        adjust_workout: busy || !canAdjust,
        new_workout: busy || loading || active,
        pilates_workout: busy || loading || active,
        log_active_day: model.todayDate === '',
      }),
      actionList(h, 'household', mapMsg),
    ),
  });
}
