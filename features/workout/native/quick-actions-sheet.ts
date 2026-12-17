import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as NativeRack from '@repo/design-system/ui/native-rack';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { textField } from '@repo/design-system/ui/native/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as Workspace from '@repo/design-system/ui/native/workspace';
import { Send, Sparkles } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

function renderAgentCard<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const queuedWorkoutId = derived.todayWorkout?.id;
  const isBusy = model.busyAction === 'adjusting';
  const greeting = derived.todayWorkout
    ? `Ask me to swap moves in "${derived.todayWorkout.title}", shorten today’s session, or capture a meal, grocery run, or recipe.`
    : 'Ask me to adjust a workout, add gym gear, or capture meals, grocery purchases, and recipes.';

  const submitPrompt = (prompt?: string) =>
    mapMsg(
      Message.SubmittedAgentPrompt({
        ...(prompt === undefined ? {} : { prompt }),
        ...(queuedWorkoutId === undefined ? {} : { queuedWorkoutId }),
      }),
    );

  return h.view
    .style({
      backgroundColor: t.surfaceRaised,
      borderRadius: m.radiusSurface,
      borderWidth: m.hairline,
      borderColor: t.line,
      paddingHorizontal: m.spacing * 4,
      paddingVertical: m.spacing * 3.5,
      gap: m.spacing * 3,
    })
    .children(
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: m.spacing * 2,
        })
        .children(
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing * 2 })
            .children(
              icon(h, { icon: Sparkles, size: m.spacing * 5, color: t.accent }),
              Typography.h4(h).children('Fond Agent'),
            ),
          badge(h, {
            variant: isBusy ? 'info' : 'outline',
            label: isBusy ? 'Adjusting…' : 'Live coach',
          }),
        ),
      model.agentMessages.length === 0
        ? Typography.muted(h).children(greeting)
        : h.view.style({ gap: m.spacing * 2 }).children(
            model.agentMessages.slice(-4).map((entry) => {
              const isUser = entry.role === 'user';
              return h.view
                .key(entry.id)
                .style({
                  backgroundColor: isUser ? t.selected : t.surface,
                  borderRadius: m.radiusControl,
                  borderWidth: m.hairline,
                  borderColor: t.line,
                  paddingHorizontal: m.spacing * 3,
                  paddingVertical: m.spacing * 2.5,
                  gap: m.spacing,
                })
                .children(
                  entry.tag !== null &&
                    h.view
                      .style({ flexDirection: 'row' })
                      .children(badge(h, { variant: 'secondary', size: 'sm', label: entry.tag })),
                  Typography.p(h).children(entry.text),
                );
            }),
          ),
      h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 1.5 }).children(
        Helpers.AGENT_QUICK_PROMPTS.map((chip) =>
          button(h, {
            label: chip.label,
            variant: 'ghost',
            size: 'sm',
            disabled: isBusy,
            onPress: submitPrompt(chip.prompt),
          }).key(`agent-chip-${chip.label}`),
        ),
      ),
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'flex-end',
          gap: m.spacing * 2,
          paddingTop: m.spacing * 2,
          borderTopWidth: m.hairline,
          borderTopColor: t.line,
        })
        .children(
          h.view.style({ flex: 1 }).children(
            textField(h, {
              label: 'Ask Fond',
              value: model.agentDraft,
              onUpdate: (text) => mapMsg(Message.UpdatedAgentDraft({ text })),
            }).prop('placeholder', 'Sore calf, track lunch, bought eggs…'),
          ),
          button(h, {
            label: 'Send',
            accessibleName: 'Send to Fond Agent',
            variant: 'primary',
            size: 'sm',
            icon: Send,
            loading: isBusy,
            loadingLabel: 'Sending…',
            disabled: isBusy || model.agentDraft.trim().length === 0,
            onPress: submitPrompt(),
          }),
        ),
    );
}

export function nativeQuickActionsSheet<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const trainingActions = Helpers.QUICK_ACTIONS.filter((item) => item.group === 'training');
  const householdActions = Helpers.QUICK_ACTIONS.filter((item) => item.group === 'household');

  return Workspace.detail(h, {
    title: 'Quick actions',
    onClose: mapMsg(Message.ToggledQuickActions({ open: false })),
    children: h.view.style({ gap: m.spacing * 4, paddingBottom: m.spacing * 6 }).children(
      model.errorMessage !== null &&
        NativeAlert.alert(h, {
          variant: 'destructive',
          size: 'sm',
          description: model.errorMessage,
        }),
      renderAgentCard(h, model, derived, mapMsg),
      h.view.style({ gap: m.spacing * 2.5 }).children(
        Typography.h4(h).children('Training & gym'),
        NativeRack.tileGrid(h, trainingActions, (action) =>
          NativeRack.accessoryTile(h, {
            key: `qa-${action.id}`,
            title: action.label,
            subtitle: action.subtitle,
            active: true,
            accessibleName: action.label,
            onPress: mapMsg(Message.TriggeredQuickAction({ actionId: action.id })),
          }),
        ),
      ),
      h.view.style({ gap: m.spacing * 2.5 }).children(
        Typography.h4(h).children('Kitchen & household'),
        NativeRack.tileGrid(h, householdActions, (action) =>
          NativeRack.accessoryTile(h, {
            key: `qa-${action.id}`,
            title: action.label,
            subtitle: action.subtitle,
            active: false,
            accessibleName: action.label,
            onPress: mapMsg(Message.TriggeredQuickAction({ actionId: action.id })),
          }),
        ),
      ),
    ),
  });
}
