import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockProjectBoardData from '@repo/design-system/ui/block-project-board-data';
import type { BoardPerson, BoardTask } from '@repo/design-system/ui/block-project-board-data';
import * as BlockProjectBoardState from '@repo/design-system/ui/block-project-board-state';
import type { BlockProjectBoardModel } from '@repo/design-system/ui/block-project-board-state';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockProjectBoardWeb as web } from '@repo/design-system/ui/web/internal/block-project-board.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { ArrowLeft, ArrowRight, Calendar, MessageSquare } from 'lucide';

export type BoardMessage = typeof BlockProjectBoardState.BlockProjectBoardMessage.Type;

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const FocusOnMove = Mount.make(
  'ProjectBoardFocusOnMove',
  { args: { want: Schema.Boolean, seq: Schema.Number } },
  (node: unknown, first, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return;
      }
      let seen = first.seq;
      const focus = () => requestAnimationFrame(() => node.focus());
      if (first.want) {
        focus();
      }
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.seq !== seen && next.want) {
            focus();
          }
          seen = next.seq;
        }),
      );
    }).pipe(Effect.as(Component.noop)),
);

const FocusOnCreate = Mount.make(
  'ProjectBoardFocus',
  { args: { token: Schema.Number } },
  (node: unknown) =>
    Effect.sync(() => {
      if (node instanceof HTMLElement) {
        requestAnimationFrame(() => node.focus());
      }
    }).pipe(Effect.as(Component.noop)),
);

function initialsAvatar<M>(
  h: Html.H<M>,
  person: BoardPerson,
  options: { readonly overlap?: boolean; readonly label?: boolean } = {},
) {
  const toneColor = BlockProjectBoardData.TONE_COLOR[person.tone];
  const base = h.span
    .class(css(web.avatar, options.overlap === true && web.avatarOverlap))
    .style({ borderColor: toneColor, backgroundColor: BlockColors.withAlpha(toneColor, 0.18) })
    .attr('title', person.name);
  const labelled =
    options.label === false
      ? base.attr('aria-hidden', 'true')
      : base.attr('role', 'img').attr('aria-label', person.name);
  return labelled.children(person.initials);
}

export function avatarRow<M>(h: Html.H<M>) {
  const shown = BlockProjectBoardData.TEAM.slice(0, 4);
  const more = BlockProjectBoardData.TEAM.length - 4;
  return h.span
    .attr('role', 'img')
    .attr('aria-label', BlockProjectBoardData.TEAM.map((p) => p.name).join(', '))
    .class(css(web.avatarRow))
    .children(
      shown.map((p, index) =>
        initialsAvatar(h, p, { overlap: index > 0, label: false }).key(`row-${p.id}`),
      ),
      more > 0
        ? h.span
            .key('row-more')
            .attr('aria-hidden', 'true')
            .class(css(web.avatar, web.avatarOverlap, web.avatarMore))
            .children(`+${more}`)
        : '',
    );
}

export function pillSwitch<M>(h: Html.H<M>, value: string, onChange: (next: string) => M) {
  const options = [
    { value: 'all', label: 'All work' },
    { value: 'mine', label: 'My work' },
  ] as const;

  return h.div
    .attr('role', 'radiogroup')
    .attr('aria-label', 'Show')
    .class(css(web.pillSwitch))
    .children(
      options.map((o) => {
        const on = value === o.value;
        return h.button
          .key(o.value)
          .attr('type', 'button')
          .attr('role', 'radio')
          .attr('aria-checked', on ? 'true' : 'false')
          .class(css(web.pillItem, on && web.pillItemOn, blockChromeWeb.interactive))
          .on('click', onChange(o.value))
          .children(o.label);
      }),
    );
}

function moveButton(
  h: Html.H<BoardMessage>,
  task: BoardTask,
  dir: -1 | 1,
  model: BlockProjectBoardModel,
) {
  const target = task.stage + dir;
  const disabled = target < 0 || target >= BlockProjectBoardData.STAGES.length;
  let label = `Move "${task.title}" to ${BlockProjectBoardData.STAGES[target]}`;
  if (disabled) {
    label = dir < 0 ? 'Already in the first stage' : 'Already done';
  }
  let preferred = 0;
  if (model.focus !== null) {
    const inBounds =
      task.stage + model.focus.dir >= 0 &&
      task.stage + model.focus.dir < BlockProjectBoardData.STAGES.length;
    preferred = inBounds ? model.focus.dir : -model.focus.dir;
  }
  const focusHere = model.focus !== null && model.focus.id === task.id && dir === preferred;
  return button(h, {
    variant: 'ghost',
    size: 'icon-sm',
    disabled,
    className: css(web.moveBtn),
    onPress: BlockProjectBoardState.BlockProjectBoardMessage.Moved({ id: task.id, dir }),
  })
    .key(`${task.id}-${dir}`)
    .attr('aria-label', label)
    .onMount(FocusOnMove({ want: focusHere, seq: model.seq }))
    .children(icon(h, { icon: dir < 0 ? ArrowLeft : ArrowRight, size: 16 }));
}

export function taskCard(h: Html.H<BoardMessage>, task: BoardTask, model: BlockProjectBoardModel) {
  const tone = BlockProjectBoardData.TAGS[task.tag] ?? 'blue';
  const doneTask = task.stage === BlockProjectBoardData.STAGES.length - 1;
  const owner = BlockProjectBoardData.PEOPLE[task.owner];

  return h.li
    .key(task.id)
    .attr('data-task', task.id)
    .class(css(web.taskCard))
    .children(
      h.div
        .class(css(web.taskMeta))
        .children(
          h.span
            .class(css(web.tagWrap))
            .children(
              h.span
                .attr('aria-hidden', 'true')
                .class(css(web.tagDot))
                .style({ backgroundColor: BlockProjectBoardData.TONE_COLOR[tone] }),
              task.tag,
            ),
          h.span
            .class(css(web.dateWrap))
            .children(icon(h, { icon: Calendar, size: 14 }), task.date),
        ),
      h.h4.class(css(web.taskTitle, doneTask && web.taskTitleDone)).children(task.title),
      h.div
        .class(css(web.taskFooter))
        .children(
          owner ? initialsAvatar(h, owner) : '',
          h.span
            .class(css(web.commentWrap))
            .children(
              icon(h, { icon: MessageSquare, size: 14 }),
              String(task.comments),
              h.span.class(css(blockChromeWeb.srOnly)).children('comments'),
            ),
          h.span
            .class(css(web.moveGroup))
            .children(moveButton(h, task, -1, model), moveButton(h, task, 1, model)),
        ),
    );
}

export function addTaskForm(h: Html.H<BoardMessage>, draft: string) {
  return h.form
    .key('add-form')
    .class(css(web.addForm))
    .on('submit', BlockProjectBoardState.BlockProjectBoardMessage.Added(), { preventDefault: true })
    .on('keydown', ({ key }: { readonly key: string }) => {
      let msg: BoardMessage | undefined;
      if (key === 'Escape') {
        msg = BlockProjectBoardState.BlockProjectBoardMessage.ClosedAdd();
      }
      return msg;
    })
    .children(
      input(h, {})
        .attr('placeholder', 'What needs doing?')
        .value(draft)
        .on('input', ({ value }: { readonly value: string }) =>
          BlockProjectBoardState.BlockProjectBoardMessage.EditedDraft({ value }),
        )
        .attr('aria-label', 'New task title')
        .attr('autocomplete', 'off')
        .onMount(FocusOnCreate({ token: 2 })),
      h.div.class(css(web.addActions)).children(
        button(h, {
          variant: 'ghost',
          size: 'sm',
          onPress: BlockProjectBoardState.BlockProjectBoardMessage.ClosedAdd(),
        }).children('Done'),
        button(h, {
          size: 'sm',
          disabled: draft.trim() === '',
          onPress: BlockProjectBoardState.BlockProjectBoardMessage.Added(),
        }).children('Add'),
      ),
    );
}
