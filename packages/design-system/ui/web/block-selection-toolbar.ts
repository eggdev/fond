import * as BlockSelectionToolbarData from '@repo/design-system/ui/block-selection-toolbar-data';
import type { WaitingRequest } from '@repo/design-system/ui/block-selection-toolbar-data';
import type { BlockSelectionToolbarOptions } from '@repo/design-system/ui/block-selection-toolbar-options';
import * as BlockSelectionToolbarState from '@repo/design-system/ui/block-selection-toolbar-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import * as WebCheckbox from '@repo/design-system/ui/web/checkbox';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockSelectionToolbarWeb as web } from '@repo/design-system/ui/web/internal/block-selection-toolbar.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Archive, Check, Trash2, X } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

/** Escape clears the selection from anywhere on the page while the bar is showing. */
const EscapeClears = Mount.makeStream(
  'BlockSelectionToolbarEscape',
  { args: {} },
  (node: unknown) =>
    Stream.callback<typeof BlockSelectionToolbarState.BlockSelectionToolbarMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const onKey = (event: KeyboardEvent) => {
          if (event.key === 'Escape' && node.querySelector('[role=toolbar]')) {
            Queue.offerUnsafe(
              queue,
              BlockSelectionToolbarState.BlockSelectionToolbarMessage.Cleared(),
            );
          }
        };
        document.addEventListener('keydown', onKey);
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => document.removeEventListener('keydown', onKey)),
        );
      }),
    ),
);

const Control = Html.component(BlockSelectionToolbarState.blockSelectionToolbarSpec).make({
  ...BlockSelectionToolbarState.blockSelectionToolbarState,
  view: (h, model) => {
    const { rows, count, all, notice, noticeText } =
      BlockSelectionToolbarState.blockSelectionToolbarView(model);

    const row = (r: WaitingRequest) => {
      const on = model.selected.includes(r.id);
      const id = `waiting-${r.id}`;
      return h.li.key(r.id).children(
        h.label
          .attr('for', id)
          .class(css(web.rowLabel, on && web.rowLabelSelected))
          .children(
            WebCheckbox.checkbox(h, {
              key: id,
              id,
              checked: on,
              onCheckedChange: (next) =>
                BlockSelectionToolbarState.BlockSelectionToolbarMessage.Toggled({
                  id: r.id,
                  on: next,
                }),
            }),
            h.span
              .class(css(web.rowText))
              .children(
                h.span.class(css(web.rowName, blockChromeWeb.truncate)).children(r.name),
                h.span.class(css(web.rowDetail, blockChromeWeb.truncate)).children(r.detail),
              ),
            r.urgent
              ? h.span
                  .class(css(web.chip))
                  .style({
                    backgroundColor: BlockSelectionToolbarData.URGENT_CHIP.bg,
                    color: BlockSelectionToolbarData.URGENT_CHIP.fg,
                  })
                  .children('Urgent')
              : '',
            h.span
              .class(css(web.days, blockChromeWeb.tabular))
              .children(`${r.days} ${r.days === 1 ? 'day' : 'days'}`),
          ),
      );
    };

    const action = (
      label: string,
      icon: typeof Check,
      msg: typeof BlockSelectionToolbarState.BlockSelectionToolbarMessage.Type,
    ) =>
      h.button
        .attr('type', 'button')
        .class(
          css(
            blockChrome.button,
            blockChrome.semibold,
            blockChromeWeb.buttonReset,
            blockChromeWeb.interactive,
            blockChromeWeb.hoverFill,
            web.barAction,
          ),
        )
        .on('click', msg)
        .children(uiIcon(h, { icon, size: 16 }), label);

    const bar =
      count === 0
        ? ''
        : h.div
            .key('bar')
            .class(css(web.barWrap))
            .children(
              h.div
                .attr('role', 'toolbar')
                .attr('aria-label', 'Selected requests')
                .class(css(web.bar))
                .children(
                  h.span
                    .class(css(web.barCount, blockChromeWeb.tabular))
                    .children(
                      rollingNumber(h, { key: 'selected-count', text: String(count) }),
                      ` ${count === 1 ? 'request' : 'requests'} selected`,
                    ),
                  action(
                    'Offer slot',
                    Check,
                    BlockSelectionToolbarState.BlockSelectionToolbarMessage.Offered(),
                  ),
                  action(
                    'Archive',
                    Archive,
                    BlockSelectionToolbarState.BlockSelectionToolbarMessage.Archived(),
                  ),
                  action(
                    'Delete',
                    Trash2,
                    BlockSelectionToolbarState.BlockSelectionToolbarMessage.Deleted(),
                  ),
                  h.span.attr('aria-hidden', 'true').class(css(web.barDivider)),
                  h.button
                    .attr('type', 'button')
                    .attr('aria-label', 'Clear selection')
                    .class(
                      css(
                        blockChrome.button,
                        blockChromeWeb.buttonReset,
                        blockChromeWeb.interactive,
                        blockChromeWeb.hoverFill,
                        blockChromeWeb.hoverInk,
                        web.clearButton,
                      ),
                    )
                    .on('click', BlockSelectionToolbarState.BlockSelectionToolbarMessage.Cleared())
                    .children(uiIcon(h, { icon: X, size: 16 })),
                ),
            );

    let allState: boolean | 'indeterminate' = false;
    if (all) {
      allState = true;
    } else if (count > 0) {
      allState = 'indeterminate';
    }
    let liveMessage = '';
    if (notice === null) {
      if (count > 0) {
        liveMessage = `${BlockSelectionToolbarData.requestCountText(count)} selected.`;
      }
    } else {
      liveMessage = `${noticeText}${notice.kind === 'offered' ? '' : '.'}`;
    }

    return h.section
      .attr('aria-label', 'Waiting list')
      .class(css(blockChrome.card, web.card), h.props.className)
      .onMount(EscapeClears({}))
      .children(
        h.div.class(css(web.header)).children(
          h.div.children(
            h.h2.class(css(blockChrome.title)).children('Waiting list'),
            h.p
              .class(css(blockChrome.subtitle))
              .children(
                `${BlockSelectionToolbarData.requestCountText(rows.length)} for an earlier slot`,
              ),
          ),
          notice === null
            ? ''
            : h.p
                .key('notice')
                .class(css(web.notice))
                .children(
                  noticeText,
                  notice.kind === 'offered'
                    ? ''
                    : h.button
                        .attr('type', 'button')
                        .class(
                          css(
                            blockChrome.button,
                            blockChrome.h8,
                            blockChrome.outline,
                            blockChromeWeb.buttonReset,
                            blockChromeWeb.interactive,
                            blockChromeWeb.hoverFill,
                          ),
                        )
                        .on(
                          'click',
                          BlockSelectionToolbarState.BlockSelectionToolbarMessage.Undone(),
                        )
                        .children('Undo'),
                ),
        ),
        h.div.class(css(web.selectAllBar)).children(
          WebCheckbox.checkbox(h, {
            key: 'waiting-all',
            id: 'waiting-all',
            checked: allState,
            disabled: rows.length === 0,
            attrs: { 'aria-label': 'Select all requests' },
            onCheckedChange: () =>
              BlockSelectionToolbarState.BlockSelectionToolbarMessage.ToggledAll({ on: !all }),
          }),
          h.label
            .attr('for', 'waiting-all')
            .class(css(web.selectAllLabel))
            .children(count > 0 ? `${count} of ${rows.length}` : 'Select all'),
        ),
        rows.length === 0
          ? h.p.class(css(web.empty)).children('No requests waiting.')
          : h.ul.attr('aria-label', 'Requests').class(css(web.list)).children(rows.map(row)),
        bar,
        h.p.attr('aria-live', 'polite').class(css(blockChromeWeb.srOnly)).children(liveMessage),
      );
  },
});

export function blockSelectionToolbar<M>(h: Html.H<M>, options: BlockSelectionToolbarOptions = {}) {
  return Control(h, { key: options.key, props: { className: options.className } });
}
