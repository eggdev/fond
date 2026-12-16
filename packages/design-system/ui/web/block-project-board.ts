import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockProjectBoardData from '@repo/design-system/ui/block-project-board-data';
import type { BlockProjectBoardOptions } from '@repo/design-system/ui/block-project-board-options';
import * as BlockProjectBoardState from '@repo/design-system/ui/block-project-board-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as BlockProjectBoardViews from '@repo/design-system/ui/web/internal/block-project-board-views';
import { blockProjectBoardWeb as web } from '@repo/design-system/ui/web/internal/block-project-board.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Plus } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(BlockProjectBoardState.blockProjectBoardSpec).make({
  ...BlockProjectBoardState.blockProjectBoardState,
  view: (h, model) => {
    const { total, done, fraction, visible } = BlockProjectBoardState.blockProjectBoardView(model);

    const column = (stage: number) => {
      const tasks = visible.filter((t) => t.stage === stage);
      const headingId = `project-board-stage-${stage}`;
      return h.section
        .key(`stage-${stage}`)
        .attr('aria-labelledby', headingId)
        .class(css(web.column))
        .children(
          h.h3
            .attr('id', headingId)
            .class(css(web.columnHeading))
            .children(
              BlockProjectBoardData.STAGES[stage] ?? '',
              h.span
                .class(css(web.stageBadge, blockChromeWeb.tabular))
                .children(String(tasks.length)),
            ),
          stage === 0 && model.adding ? BlockProjectBoardViews.addTaskForm(h, model.draft) : '',
          h.ul
            .class(css(web.taskList, tasks.length === 0 && web.taskListEmpty))
            .children(tasks.map((task) => BlockProjectBoardViews.taskCard(h, task, model))),
        );
    };

    return h.section
      .attr('role', 'region')
      .attr('aria-label', 'Booking sprint 14')
      .class(css(blockChrome.card, web.card))
      .children(
        h.header.class(css(web.header)).children(
          h.div.class(css(web.headerTop)).children(
            h.div
              .class(css(blockChrome.headerLead))
              .children(
                h.h2.class(css(blockChrome.title)).children('Booking sprint 14'),
                h.p
                  .class(css(blockChrome.subtitle, blockChromeWeb.tabular))
                  .children(
                    rollingNumber(h, { key: 'points-done', text: String(done) }),
                    ` of ${total} points done this sprint`,
                  ),
              ),
            h.div.class(css(web.headerControls)).children(
              BlockProjectBoardViews.avatarRow(h),
              BlockProjectBoardViews.pillSwitch(h, model.filter, (value) =>
                BlockProjectBoardState.BlockProjectBoardMessage.Filtered({ value }),
              ),
              button(h, {
                size: 'sm',
                onPress: BlockProjectBoardState.BlockProjectBoardMessage.OpenedAdd(),
              })
                .attr('aria-expanded', model.adding ? 'true' : 'false')
                .children(icon(h, { icon: Plus, size: 16 }), 'Add task'),
            ),
          ),
          h.span
            .attr('role', 'progressbar')
            .attr('aria-label', 'Sprint points done')
            .attr('aria-valuemin', '0')
            .attr('aria-valuemax', '100')
            .attr('aria-valuenow', String(Math.round(fraction * 100)))
            .class(css(web.progressTrack))
            .children(
              h.span
                .attr('aria-hidden', 'true')
                .class(css(web.progressFill))
                .style({
                  backgroundColor: BlockColors.hueColors.green.fill,
                  transform: `scaleX(${fraction})`,
                }),
            ),
        ),
        h.p
          .class(css(blockChromeWeb.srOnly))
          .attr('role', 'status')
          .attr('aria-live', 'polite')
          .children(model.announcement),
        h.div.class(css(web.board)).children(BlockProjectBoardData.STAGES.map((_, i) => column(i))),
      );
  },
});

export function blockProjectBoard<M>(h: Html.H<M>, options: BlockProjectBoardOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
