import * as BlockTaskBreakdownData from '@repo/design-system/ui/block-task-breakdown-data';
import type { BlockTaskBreakdownOptions } from '@repo/design-system/ui/block-task-breakdown-options';
import * as BlockTaskBreakdownState from '@repo/design-system/ui/block-task-breakdown-state';
import type { BreakdownTask } from '@repo/design-system/ui/block-task-breakdown-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockTaskBreakdownWeb as web } from '@repo/design-system/ui/web/internal/block-task-breakdown.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import {
  CircleCheck,
  CornerDownRight,
  GripVertical,
  Pencil,
  RotateCcw,
  Sparkles,
  Square,
} from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const FocusMover = Mount.make(
  'TaskBreakdownFocus',
  { args: { seq: Schema.Number, target: Schema.String } },
  (node: unknown, _args, changes) =>
    Stream.runForEach(changes, ({ seq, target }) =>
      Effect.sync(() => {
        if (seq === 0 || !(node instanceof HTMLElement)) {
          return;
        }
        requestAnimationFrame(() => {
          const el = node.querySelector(`[data-focus="${target}"]`);
          if (el instanceof HTMLElement) {
            el.focus({ preventScroll: false });
          }
        });
      }),
    ).pipe(Effect.as(Component.noop)),
);

const Control = Html.component(BlockTaskBreakdownState.blockTaskBreakdownSpec).make({
  ...BlockTaskBreakdownState.blockTaskBreakdownState,
  view: (h, model) => {
    const { streaming, busy, written, effort, workDays, spare, scale, late, sentAll, hasPlan } =
      BlockTaskBreakdownState.blockTaskBreakdownView(model);

    const stats = h.dl
      .class(css(web.stats))
      .children(
        h.div.children(
          h.dt.class(css(web.statLabel)).children('Tasks'),
          h.dd
            .class(css(web.statValue, blockChromeWeb.tabular))
            .children(String(model.tasks.length)),
        ),
        h.div.children(
          h.dt.class(css(web.statLabel)).children('Effort'),
          h.dd
            .class(css(web.statValue, blockChromeWeb.tabular))
            .children(
              `${BlockTaskBreakdownData.plural(effort, 'day', 'days')} `,
              h.span
                .class(css(web.statSub))
                .children(`across ${BlockTaskBreakdownData.TEAM} people`),
            ),
        ),
      );

    let spareCopy = `, ${BlockTaskBreakdownData.plural(spare, 'working day', 'working days')} to spare`;
    if (late) {
      spareCopy = `, ${BlockTaskBreakdownData.plural(-spare, 'working day', 'working days')} after the deadline`;
    } else if (spare === 0) {
      spareCopy = ', right on the deadline';
    }

    const verdict = h.div.class(css(web.verdict)).children(
      h.p
        .class(css(web.verdictLine))
        .attr('aria-live', 'polite')
        .children(
          workDays === 0
            ? h.span.class(css(web.mutedText)).children('Drafting the plan')
            : h.span
                .class(css(late ? web.lateText : web.onTimeText))
                .children(`Ships ${BlockTaskBreakdownData.workingDay(workDays)}`),
          workDays === 0 ? '' : h.span.class(css(web.mutedText)).children(spareCopy),
        ),
      h.div
        .attr('aria-hidden', 'true')
        .class(css(web.barTrack))
        .children(
          h.span.class(css(web.barBg)),
          h.span
            .class(css(web.barFill, late ? web.barFillLate : web.barFillGood))
            .style({ transform: `scaleX(${workDays / scale})` }),
          h.span
            .class(css(web.deadlineTick))
            .style({ left: `${(BlockTaskBreakdownData.DEADLINE_DAY / scale) * 100}%` }),
        ),
      h.div
        .attr('aria-hidden', 'true')
        .class(css(web.scaleRow))
        .children(
          h.span.class(css(web.scaleStart)).children(BlockTaskBreakdownData.workingDay(1)),
          h.span
            .class(css(web.scaleDeadline))
            .style({ left: `${(BlockTaskBreakdownData.DEADLINE_DAY / scale) * 100}%` })
            .children(
              `Deadline ${BlockTaskBreakdownData.workingDay(BlockTaskBreakdownData.DEADLINE_DAY)}`,
            ),
        ),
    );

    const rowMeta = (task: BreakdownTask, index: number) => {
      const owner = BlockTaskBreakdownData.PEOPLE[task.owner];
      const depIndex = task.after === null ? -1 : model.tasks.findIndex((t) => t.id === task.after);
      const later = depIndex > index;
      const created = model.sent > index;
      const showStatus = model.sending || model.sent > 0;
      const renderStatus = () => {
        if (!showStatus) {
          return '';
        }
        return created
          ? h.span
              .key('status')
              .class(css(web.createdText))
              .children(icon(h, { icon: CircleCheck, size: 14 }), `Created FH-${301 + index}`)
          : h.span.key('status').children('Waiting');
      };
      const statusNode = renderStatus();
      return h.div.class(css(web.taskMeta)).children(
        depIndex >= 0
          ? h.span
              .key('dep')
              .class(css(web.metaItem, later && web.depLate))
              .children(
                icon(h, { icon: CornerDownRight, size: 14 }),
                `After ${depIndex + 1}${later ? ', which now comes later' : ''}`,
              )
          : '',
        h.span
          .key('days')
          .class(css(blockChromeWeb.tabular))
          .children(BlockTaskBreakdownData.plural(task.days, 'day', 'days')),
        owner === undefined
          ? ''
          : h.span
              .key('owner')
              .class(css(web.metaItem))
              .children(
                h.span
                  .attr('aria-hidden', 'true')
                  .attr('title', owner.name)
                  .class(css(web.ownerChip))
                  .style({ borderColor: BlockTaskBreakdownData.PERSON_COLOR[owner.color] })
                  .children(owner.initials),
                owner.first,
              ),
        statusNode,
      );
    };

    const row = (
      entry: { readonly task: BreakdownTask; readonly words: number },
      index: number,
    ) => {
      const { task } = entry;
      const words = BlockTaskBreakdownData.wordsOf(task.title);
      const typing = model.redraft !== null && model.redraft.id === task.id;
      const shownWords =
        typing && model.redraft !== null
          ? BlockTaskBreakdownData.wordsOf(model.redraft.title)
              .slice(0, model.redraft.words)
              .join(' ')
          : words.slice(0, entry.words).join(' ');
      const complete = !typing && entry.words === words.length;
      const editing = model.editing !== null && model.editing.id === task.id;
      const showActions = complete && !model.sending && !streaming;
      const gripDisabled = streaming || model.sending;

      return h.li
        .key(`task-${task.id}`)
        .class(css(web.taskRow))
        .children(
          h.button
            .attr('type', 'button')
            .attr('data-grip', task.id)
            .attr('data-focus', `grip-${task.id}`)
            .attr('disabled', gripDisabled ? '' : undefined)
            .attr('aria-label', `Move task ${index + 1}, ${task.title}. Use up and down.`)
            .class(
              css(
                web.gripBtn,
                blockChromeWeb.interactive,
                !gripDisabled && blockChromeWeb.hoverFill,
                gripDisabled && web.gripDisabled,
              ),
            )
            .on(
              'keydown',
              ({ key }: { readonly key: string }) => {
                let message:
                  | typeof BlockTaskBreakdownState.BlockTaskBreakdownMessage.Type
                  | undefined;
                if (key === 'ArrowUp') {
                  message = BlockTaskBreakdownState.BlockTaskBreakdownMessage.Stepped({
                    id: task.id,
                    delta: -1,
                  });
                } else if (key === 'ArrowDown') {
                  message = BlockTaskBreakdownState.BlockTaskBreakdownMessage.Stepped({
                    id: task.id,
                    delta: 1,
                  });
                }
                return message;
              },
              { preventDefault: true },
            )
            .children(icon(h, { icon: GripVertical, size: 16 })),
          h.span.class(css(web.taskNum, blockChromeWeb.tabular)).children(String(index + 1)),
          h.div.class(css(web.taskMain)).children(
            editing && model.editing !== null
              ? input(h, { size: 'sm' })
                  .attr('data-focus', 'edit')
                  .attr('aria-label', `Task ${index + 1} title`)
                  .attr('autocomplete', 'off')
                  .value(model.editing.draft)
                  .on('input', ({ value }: { readonly value: string }) =>
                    BlockTaskBreakdownState.BlockTaskBreakdownMessage.EditTyped({ value }),
                  )
                  .on(
                    'keydown',
                    ({ key }: { readonly key: string }) => {
                      let message:
                        | typeof BlockTaskBreakdownState.BlockTaskBreakdownMessage.Type
                        | undefined;
                      if (key === 'Enter') {
                        message = BlockTaskBreakdownState.BlockTaskBreakdownMessage.EditCommitted();
                      } else if (key === 'Escape') {
                        message = BlockTaskBreakdownState.BlockTaskBreakdownMessage.EditCancelled();
                      }
                      return message;
                    },
                    { preventDefault: true },
                  )
                  .on('blur', BlockTaskBreakdownState.BlockTaskBreakdownMessage.EditCommitted())
              : h.span.class(css(web.taskTitleRow)).children(
                  h.span.class(css(web.taskTitle)).children(shownWords),
                  showActions
                    ? button(h, {
                        variant: 'ghost',
                        size: 'icon-sm',
                        onPress: BlockTaskBreakdownState.BlockTaskBreakdownMessage.EditStarted({
                          id: task.id,
                        }),
                      })
                        .attr('data-focus', `edit-${task.id}`)
                        .attr('aria-label', `Edit task ${index + 1}, ${task.title}`)
                        .children(icon(h, { icon: Pencil, size: 14 }))
                    : '',
                ),
            complete && !editing ? rowMeta(task, index) : '',
          ),
          showActions
            ? button(h, {
                variant: 'ghost',
                size: 'icon-sm',
                onPress: BlockTaskBreakdownState.BlockTaskBreakdownMessage.Redrafted({
                  id: task.id,
                }),
              })
                .attr('aria-label', `Draft task ${index + 1} again`)
                .children(icon(h, { icon: RotateCcw, size: 16 }))
            : '',
        );
    };

    return h.section
      .attr('aria-labelledby', 'task-breakdown-title')
      .class(css(blockChrome.card, web.card), h.props.className)
      .onMount(FocusMover({ seq: model.focusSeq, target: model.focusTarget }))
      .children(
        h.form
          .class(css(web.form))
          .on(
            'submit',
            streaming
              ? BlockTaskBreakdownState.BlockTaskBreakdownMessage.Stopped()
              : BlockTaskBreakdownState.BlockTaskBreakdownMessage.Submitted(),
            {
              preventDefault: true,
            },
          )
          .children(
            h.h2
              .attr('id', 'task-breakdown-title')
              .class(css(blockChrome.title))
              .children('Plan a goal'),
            h.div.class(css(web.inputRow)).children(
              h.label
                .attr('for', 'task-breakdown-goal')
                .class(css(blockChromeWeb.srOnly))
                .children('Goal'),
              input(h, { className: css(web.goalInput) })
                .attr('id', 'task-breakdown-goal')
                .attr('autocomplete', 'off')
                .attr('readonly', streaming ? '' : undefined)
                .value(model.goal)
                .on('input', ({ value }: { readonly value: string }) =>
                  BlockTaskBreakdownState.BlockTaskBreakdownMessage.GoalEdited({ value }),
                ),
              streaming
                ? button(h, {
                    variant: 'outline',
                    onPress: BlockTaskBreakdownState.BlockTaskBreakdownMessage.Stopped(),
                  }).children(icon(h, { icon: Square, size: 12 }), 'Stop')
                : button(h, {
                    onPress: BlockTaskBreakdownState.BlockTaskBreakdownMessage.Submitted(),
                  }).children(icon(h, { icon: Sparkles, size: 16 }), 'Break it down'),
            ),
          ),
        hasPlan
          ? h.div.class(css(web.body)).children(
              stats,
              verdict,
              h.ul
                .attr('aria-label', 'Tasks')
                .attr('aria-busy', busy ? 'true' : 'false')
                .class(css(web.list))
                .children(written.map(row)),
              h.div.class(css(web.footer)).children(
                h.span
                  .class(css(web.metaItem))
                  .children(icon(h, { icon: Sparkles, size: 14 }), 'Drafted by Fernhill Planner 2'),
                h.span.class(css(web.footerRight)).children(
                  model.sent > 0
                    ? h.span
                        .attr('role', 'status')
                        .class(css(blockChromeWeb.tabular))
                        .children(`${model.sent} of ${model.tasks.length} issues created`)
                    : '',
                  button(h, {
                    variant: 'outline',
                    disabled: busy || sentAll || model.tasks.length === 0,
                    onPress: BlockTaskBreakdownState.BlockTaskBreakdownMessage.Sent(),
                    label: 'Send to tracker',
                  }),
                ),
              ),
            )
          : h.p
              .class(css(web.emptyCopy))
              .children('Write a goal and press Enter to draft the tasks.'),
      );
  },
});

/** Goal-to-task planner with streamed plan drafting, task reordering, inline editing, redrafting and tracker export. */
export function blockTaskBreakdown<M>(h: Html.H<M>, options: BlockTaskBreakdownOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
