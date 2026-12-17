import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { field } from '@repo/design-system/ui/web/field';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import * as Typography from '@repo/design-system/ui/web/typography';
import * as Workspace from '@repo/design-system/ui/web/workspace';
import type { Html } from 'effect/ui/html';
import { Send, Sparkles } from 'lucide';

const { Message } = WorkoutModel;

export function webQuickActionsModal<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const queuedWorkoutId = derived.todayWorkout?.id;
  const isBusy = model.busyAction === 'adjusting';
  const trainingActions = Helpers.QUICK_ACTIONS.filter((item) => item.group === 'training');
  const householdActions = Helpers.QUICK_ACTIONS.filter((item) => item.group === 'household');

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
    children: h.div.class('flex flex-col gap-6').children(
      model.errorMessage !== null &&
        WebAlert.alert(h, {
          variant: 'destructive',
          size: 'sm',
          description: model.errorMessage,
        }),
      WebCard.card(h, { flat: true, className: 'w-full' }).children(
        WebCard.cardHeader(h).children(
          h.div.class('flex items-center justify-between gap-2').children(
            h.div
              .class('flex items-center gap-2')
              .children(
                icon(h, { icon: Sparkles, size: 18 }),
                Typography.h3(h).children('Fond Agent'),
              ),
            badge(h, {
              variant: isBusy ? 'info' : 'outline',
              label: isBusy ? 'Adjusting…' : 'Live coach',
            }),
          ),
        ),
        WebCard.cardContent(h).children(
          h.div.class('flex flex-col gap-4').children(
            model.agentMessages.length === 0
              ? Typography.muted(h).children(
                  'Ask me to adjust today’s workout, add equipment, or capture meals, grocery purchases, and recipes.',
                )
              : h.div.class('flex flex-col gap-2').children(
                  model.agentMessages.slice(-4).map((entry) =>
                    h.div
                      .key(entry.id)
                      .class(
                        entry.role === 'user'
                          ? 'flex flex-col gap-1 rounded-control border border-line bg-selected px-3 py-2'
                          : 'flex flex-col gap-1 rounded-control border border-line bg-surface px-3 py-2',
                      )
                      .children(
                        entry.tag !== null &&
                          h.div.children(
                            badge(h, { variant: 'secondary', size: 'sm', label: entry.tag }),
                          ),
                        Typography.p(h).children(entry.text),
                      ),
                  ),
                ),
            h.div.class('flex flex-wrap gap-2').children(
              Helpers.AGENT_QUICK_PROMPTS.map((chip) =>
                button(h, {
                  label: chip.label,
                  variant: 'outline',
                  size: 'sm',
                  disabled: isBusy,
                  onPress: submitPrompt(chip.prompt),
                }).key(`web-agent-chip-${chip.label}`),
              ),
            ),
            h.form
              .class('flex flex-col gap-2 sm:flex-row sm:items-end')
              .on('submit', submitPrompt(), { preventDefault: true })
              .children(
                h.div.class('min-w-0 grow').children(
                  field(h, {
                    label: 'Ask Fond',
                    htmlFor: 'web-agent-input',
                    children: input(h, { disabled: isBusy })
                      .attr('type', 'text')
                      .attr('placeholder', 'Sore calf, track lunch, bought eggs…')
                      .value(model.agentDraft)
                      .on('input', ({ value }) =>
                        mapMsg(Message.UpdatedAgentDraft({ text: value })),
                      ),
                  }),
                ),
                button(h, {
                  label: 'Send',
                  variant: 'primary',
                  icon: Send,
                  loading: isBusy,
                  loadingLabel: 'Sending…',
                  disabled: isBusy || model.agentDraft.trim().length === 0,
                  onPress: submitPrompt(),
                }),
              ),
          ),
        ),
      ),
      h.div.class('flex flex-col gap-3').children(
        Typography.h3(h).children('Training & gym'),
        h.div.class('grid grid-cols-1 gap-2 sm:grid-cols-2').children(
          trainingActions.map((action) =>
            button(h, {
              label: `${action.label} · ${action.subtitle}`,
              accessibleName: action.label,
              variant: 'secondary',
              className: 'w-full',
              onPress: mapMsg(Message.TriggeredQuickAction({ actionId: action.id })),
            }).key(action.id),
          ),
        ),
      ),
      h.div.class('flex flex-col gap-3').children(
        Typography.h3(h).children('Kitchen & household'),
        h.div.class('grid grid-cols-1 gap-2 sm:grid-cols-2').children(
          householdActions.map((action) =>
            button(h, {
              label: `${action.label} · ${action.subtitle}`,
              accessibleName: action.label,
              variant: 'outline',
              className: 'w-full',
              onPress: mapMsg(Message.TriggeredQuickAction({ actionId: action.id })),
            }).key(action.id),
          ),
        ),
      ),
    ),
  });
}
