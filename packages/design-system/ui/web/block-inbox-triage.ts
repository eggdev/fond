import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockInboxTriageData from '@repo/design-system/ui/block-inbox-triage-data';
import type { InboxThread } from '@repo/design-system/ui/block-inbox-triage-data';
import type { BlockInboxTriageOptions } from '@repo/design-system/ui/block-inbox-triage-options';
import * as BlockInboxTriageState from '@repo/design-system/ui/block-inbox-triage-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { inboxTriageKeys } from '@repo/design-system/ui/web/internal/block-inbox-triage-mount';
import { blockInboxTriageWeb as web } from '@repo/design-system/ui/web/internal/block-inbox-triage.stylex';
import { kbd } from '@repo/design-system/ui/web/kbd';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Archive, Clock, Inbox } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const HINTS = [
  ['E', 'archive'],
  ['S', 'snooze'],
  ['Z', 'undo'],
] as const;

const Control = Html.component(BlockInboxTriageState.blockInboxTriageSpec).make({
  ...BlockInboxTriageState.blockInboxTriageState,
  view: (h, model) => {
    const { list, active, unread, count, emptyTitle, emptyText } =
      BlockInboxTriageState.blockInboxTriageView(model);

    const row = (t: InboxThread) => {
      const on = t.id === active?.id;
      const open = model.open === t.id;
      const detailId = `inbox-triage-detail-${t.id}`;
      const tone = BlockColors.hueColors[t.hue];
      return h.li.key(t.id).children(
        h.button
          .attr('type', 'button')
          .attr('data-row-id', t.id)
          .attr('tabindex', on ? '0' : '-1')
          .attr('aria-expanded', open ? 'true' : 'false')
          .attr('aria-controls', detailId)
          .class(css(web.rowBtn, (on || open) && web.rowBtnActive, blockChromeWeb.hoverFill))
          .on('click', BlockInboxTriageState.BlockInboxTriageMessage.Toggled({ id: t.id }))
          .children(
            h.span
              .attr('aria-hidden', 'true')
              .class(css(web.unreadDot, !t.unread && web.unreadDotHidden)),
            h.span
              .attr('aria-hidden', 'true')
              .class(css(web.avatar))
              .style({ backgroundColor: BlockColors.withAlpha(tone.fill, 0.2), color: tone.ink })
              .children(BlockInboxTriageData.initialsOf(t.who)),
            h.span
              .class(css(web.rowContent))
              .children(
                h.span
                  .class(css(web.rowWho, blockChromeWeb.truncate, t.unread && web.rowWhoUnread))
                  .children(
                    t.unread ? h.span.class(css(blockChromeWeb.srOnly)).children('Unread, ') : '',
                    t.who,
                  ),
                h.span
                  .class(css(web.rowSubjectLine, blockChromeWeb.truncate))
                  .children(
                    h.span.class(css(t.unread && web.rowSubjectUnread)).children(t.subject),
                    h.span.class(css(web.rowPreview)).children(t.body),
                  ),
              ),
            h.span
              .class(css(web.rowStamp, blockChromeWeb.tabular))
              .children(BlockInboxTriageData.stampOf(t.day, t.at)),
          ),
        open
          ? h.div
              .key('detail')
              .attr('id', detailId)
              .class(css(web.detail))
              .children(
                h.p.class(css(web.detailBody)).children(t.body),
                h.div.class(css(web.detailActions)).children(
                  model.folder === 'archive'
                    ? ''
                    : button(h, {
                        variant: 'outline',
                        size: 'sm',
                        onPress: BlockInboxTriageState.BlockInboxTriageMessage.Archive({
                          id: t.id,
                        }),
                      }).children(icon(h, { icon: Archive, size: 16 }), 'Archive'),
                  model.folder === 'snoozed'
                    ? ''
                    : button(h, {
                        variant: 'outline',
                        size: 'sm',
                        onPress: BlockInboxTriageState.BlockInboxTriageMessage.Snooze({ id: t.id }),
                      }).children(icon(h, { icon: Clock, size: 16 }), 'Snooze until Monday'),
                ),
              )
          : '',
      );
    };

    return h.section
      .attr('aria-labelledby', 'inbox-triage-title')
      .class(css(blockChrome.card))
      .onMount(inboxTriageKeys({ focusSeq: model.focusSeq, focusId: model.focusId }))
      .children(
        h.header.class(css(web.header)).children(
          h.div
            .class(css(web.titleGroup))
            .children(
              h.h2
                .attr('id', 'inbox-triage-title')
                .class(css(web.title))
                .children('Harbour Street inbox'),
              h.p
                .class(css(web.unreadCount))
                .children(
                  rollingNumber(h, { key: 'inbox-unread', text: String(unread) }),
                  ' unread',
                ),
            ),
          h.label
            .attr('for', 'inbox-triage-unread')
            .class(css(web.unreadToggle))
            .children(
              'Unread only',
              switchControl(h, {
                key: 'inbox-triage-unread',
                id: 'inbox-triage-unread',
                checked: model.unreadOnly,
                onCheckedChange: (on) =>
                  BlockInboxTriageState.BlockInboxTriageMessage.UnreadOnly({ on }),
              }),
            ),
        ),
        h.div
          .attr('role', 'tablist')
          .attr('aria-label', 'Folders')
          .class(css(web.tabsRow))
          .children(
            BlockInboxTriageData.INBOX_FOLDERS.map((f) => {
              const selected = model.folder === f.id;
              return h.button
                .key(f.id)
                .attr('type', 'button')
                .attr('role', 'tab')
                .attr('aria-selected', selected ? 'true' : 'false')
                .class(css(web.tabBtn, selected && web.tabBtnActive, blockChromeWeb.hoverInk))
                .on(
                  'click',
                  BlockInboxTriageState.BlockInboxTriageMessage.Folder({ id: f.id, delta: 0 }),
                )
                .children(
                  f.label,
                  h.span
                    .class(css(web.tabCount, blockChromeWeb.tabular))
                    .children(
                      rollingNumber(h, { key: `inbox-count-${f.id}`, text: String(count(f.id)) }),
                    ),
                  selected ? h.span.class(css(web.tabIndicator)) : '',
                );
            }),
          ),
        h.div.class(css(web.bodyWrap)).children(
          list.length === 0
            ? h.div
                .key('empty')
                .class(css(web.empty))
                .children(
                  icon(h, { icon: Inbox, size: 24 }),
                  h.p.class(css(web.emptyTitle)).children(emptyTitle),
                  h.p.class(css(web.emptyText)).children(emptyText),
                )
            : h.ul
                .key('list')
                .attr('aria-label', 'Messages')
                .attr('data-inbox-list', '')
                .class(css(web.list))
                .children(list.map(row)),
        ),
        model.toastText === ''
          ? ''
          : h.div
              .attr('role', 'status')
              .attr('aria-live', 'polite')
              .class(css(web.toastBar))
              .children(
                h.span.children(model.toastText),
                model.toastMove === ''
                  ? ''
                  : button(h, {
                      size: 'sm',
                      onPress: BlockInboxTriageState.BlockInboxTriageMessage.Undo({
                        id: model.toastMove,
                      }),
                      label: 'Undo',
                    }),
              ),
        h.footer
          .class(css(web.footer))
          .children(
            h.span.children('Up and down pick a message. Left and right switch folders.'),
            h.p
              .class(css(web.footerHints))
              .children(
                ...HINTS.map(([key, label]) =>
                  h.span
                    .key(`hint-${key}`)
                    .class(css(web.hintItem))
                    .children(kbd(h, {}).children(key), label),
                ),
              ),
          ),
      );
  },
});

/**
 * Clinic inbox triage: folder tabs, unread filter, expandable message detail,
 * archive/snooze with undo, and keyboard shortcuts (`j`/`k`, `e`, `s`, `z`).
 */
export function blockInboxTriage<M>(h: Html.H<M>, options: BlockInboxTriageOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
