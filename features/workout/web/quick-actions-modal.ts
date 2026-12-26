import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as StudioControls from '@features/workout/web/today-studio-controls';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import { field } from '@repo/design-system/ui/web/field';
import { input } from '@repo/design-system/ui/web/input';
import { sectionHeader } from '@repo/design-system/ui/web/section-header';
import * as Typography from '@repo/design-system/ui/web/typography';
import * as Workspace from '@repo/design-system/ui/web/workspace';
import type { Html } from 'effect/ui/html';
import { Send } from 'lucide';

const { Message } = WorkoutModel;

function actionGroup<M>(
  h: Html.H<M>,
  group: Helpers.QuickActionItem['group'],
  disabled: (id: Helpers.QuickActionId) => boolean,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const training = group === 'training';
  return h.section.class('flex min-w-0 flex-col gap-4').children(
    sectionHeader(h, {
      title: training ? 'Training & gym' : 'Kitchen & household',
      description: training ? undefined : 'These drafts stay in this conversation only.',
    }),
    h.div.class('grid grid-cols-1 gap-4 @xl:grid-cols-2').children(
      Helpers.QUICK_ACTIONS.filter((item) => item.group === group).map((action) => {
        const description = h.id('action', action.id);
        return h.div
          .key(action.id)
          .class('flex min-w-0 flex-col items-start gap-1')
          .children(
            button(h, {
              label: action.label,
              variant: training ? 'secondary' : 'outline',
              disabled: disabled(action.id),
              onPress: mapMsg(Message.TriggeredQuickAction({ actionId: action.id })),
            }).attr('aria-describedby', description),
            Typography.muted(h)
              .id(description)
              .children(action.ready ? action.subtitle : 'Start a draft'),
          );
      }),
    ),
  );
}

export function webQuickActionsModal<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const queuedWorkoutId = derived.todayWorkout?.id;
  const busy = model.busyAction !== null;
  const workoutActive =
    StudioControls.activePlayback(derived, model) !== null ||
    (derived.remoteLiveAvailable &&
      derived.snapshot?.livePlayback?.queuedWorkoutId === queuedWorkoutId);
  const disabled = (id: Helpers.QuickActionId) =>
    busy ||
    (id === 'log_active_day' && !model.todayDate) ||
    (id === 'adjust_workout' && queuedWorkoutId === undefined) ||
    ((id === 'new_workout' || id === 'pilates_workout') && (workoutActive || !model.todayDate));

  const submitPrompt = (prompt?: string) =>
    mapMsg(
      Message.SubmittedAgentPrompt({
        ...(prompt === undefined ? {} : { prompt }),
        ...(queuedWorkoutId === undefined ? {} : { queuedWorkoutId }),
      }),
    );

  return Workspace.detail(h, {
    title: 'Quick actions',
    onClose: mapMsg(Message.ToggledQuickActions({ open: false })),
    children: h.div.class('@container mx-auto flex max-w-4xl flex-col gap-6 text-fg').children(
      model.errorMessage !== null &&
        WebAlert.alert(h, {
          variant: 'destructive',
          size: 'sm',
          description: model.errorMessage,
        }),
      h.section
        .class(
          'flex min-w-0 flex-col gap-4 rounded-surface border border-line bg-surface-raised p-4 shadow-card @xl:p-6',
        )
        .children(
          sectionHeader(h, {
            title: 'Fond Agent',
            description: 'Adjust today’s workout or tell Fond what gear you have.',
          }),
          h.div
            .attr('role', 'log')
            .attr('aria-label', 'Conversation with Fond')
            .class('flex flex-col gap-2 empty:hidden')
            .children(
              model.agentMessages.slice(-4).map((entry) =>
                h.div
                  .key(entry.id)
                  .class(
                    entry.role === 'user'
                      ? 'ml-4 flex flex-col gap-1 self-end rounded-control bg-selected px-3 py-2 wrap-anywhere'
                      : 'mr-4 flex flex-col gap-1 self-start rounded-control bg-surface px-3 py-2 wrap-anywhere',
                  )
                  .children(
                    h.span.class('sr-only').children(entry.role === 'user' ? 'You' : 'Fond'),
                    entry.tag !== null &&
                      h.div.children(
                        badge(h, { variant: 'secondary', size: 'sm', label: entry.tag }),
                      ),
                    Typography.p(h).children(entry.text),
                  ),
              ),
            ),
          h.div.class('flex flex-wrap gap-x-2 gap-y-3').children(
            Helpers.AGENT_QUICK_PROMPTS.map((chip) =>
              button(h, {
                label: chip.label,
                variant: 'outline',
                size: 'sm',
                disabled: busy,
                onPress: submitPrompt(chip.prompt),
              }).key(chip.label),
            ),
          ),
          h.form
            .class('flex flex-col gap-3 @xl:flex-row @xl:items-end')
            .on('submit', submitPrompt(), { preventDefault: true })
            .children(
              h.div.class('min-w-0 grow').children(
                field(h, {
                  label: 'Ask Fond',
                  htmlFor: 'web-agent-input',
                  children: input(h, { disabled: busy })
                    .attr('type', 'text')
                    .attr('name', 'prompt')
                    .attr('placeholder', 'I have 15 minutes today')
                    .value(model.agentDraft)
                    .on('input', ({ value }) => mapMsg(Message.UpdatedAgentDraft({ text: value }))),
                }),
              ),
              button(h, {
                type: 'submit',
                label: 'Send',
                variant: 'primary',
                icon: Send,
                loading: model.busyAction === 'adjusting',
                loadingLabel: 'Sending…',
                disabled: busy || model.agentDraft.trim().length === 0,
              }),
            ),
        ),
      actionGroup(h, 'training', disabled, mapMsg),
      actionGroup(h, 'household', disabled, mapMsg),
    ),
  }).attr('data-studio-theme', model.studioDark ? 'nocturne' : 'sunlit');
}
