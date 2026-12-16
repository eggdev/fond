import * as BlockSidebarContentData from '@repo/design-system/ui/block-sidebar-content-data';
import * as BlockSidebarData from '@repo/design-system/ui/block-sidebar-data';
import type { SidebarLayout, SidebarSection } from '@repo/design-system/ui/block-sidebar-data';
import * as BlockSidebarState from '@repo/design-system/ui/block-sidebar-state';
import type { BlockSidebarModel } from '@repo/design-system/ui/block-sidebar-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockSidebarPagesWeb as pageWeb } from '@repo/design-system/ui/web/internal/block-sidebar-pages.stylex';
import { blockSidebarWeb as web } from '@repo/design-system/ui/web/internal/block-sidebar.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

type H = Html.H<typeof BlockSidebarState.BlockSidebarMessage.Type>;

export function renderSidebarStatsPage(
  h: H,
  layout: SidebarLayout,
  sections: ReadonlyArray<SidebarSection>,
  current: string,
  clinicName: string,
) {
  const page = BlockSidebarData.pageFor(current);
  const title = BlockSidebarData.labelOf(sections, current);
  const sub =
    layout === 'workspace' ? `${clinicName}, Thursday 12 November` : 'Thursday 12 November';
  const stat = (label: string, value: number) =>
    h.div
      .key(label)
      .class(css(pageWeb.statCell))
      .children(
        h.dt.class(css(pageWeb.statTerm, blockChromeWeb.truncate)).children(label),
        h.dd.class(css(pageWeb.statDef, blockChromeWeb.tabular)).children(String(value)),
      );
  return h.div.class(css(pageWeb.pagePad)).children(
    h.div.children(
      h.h3.class(css(pageWeb.pageTitle)).children(title),
      h.p.class(css(blockChrome.subtitle)).children(sub),
    ),
    h.dl
      .class(css(pageWeb.statsGrid))
      .children(
        stat('Visits today', page.stats[0]),
        stat('Free slots', page.stats[1]),
        stat('No-shows this week', page.stats[2]),
      ),
    h.section
      .attr('aria-label', 'Next visits')
      .class(css(web.navSection))
      .children(
        h.h4.class(css(blockChrome.title)).children('Next visits'),
        h.ul.class(css(pageWeb.visitList)).children(
          page.visits.map((x, i) => {
            const tone = BlockSidebarData.TONE_STYLE[BlockSidebarData.STATUS_TONE[x.status]];
            return h.li
              .key(`visit-${i}`)
              .class(css(pageWeb.visitRow))
              .children(
                h.span.class(css(pageWeb.visitTime, blockChromeWeb.tabular)).children(x.time),
                h.span
                  .class(css(web.switcherMeta))
                  .children(
                    h.span.class(css(web.switcherName, blockChromeWeb.truncate)).children(x.who),
                    h.span.class(css(web.switcherDetail, blockChromeWeb.truncate)).children(x.what),
                  ),
                h.span
                  .class(css(pageWeb.visitChip))
                  .style({ backgroundColor: tone.bg, color: tone.fg })
                  .children(x.status),
              );
          }),
        ),
      ),
  );
}

export function renderSidebarMailPage(h: H, model: BlockSidebarModel, current: string) {
  const list = BlockSidebarContentData.inFolder(current);
  const open = list.find((m) => m.id === model.mail) ?? list[0];
  return h.div.class(css(pageWeb.mailGrid)).children(
    h.ul
      .attr('aria-label', 'Messages')
      .class(css(pageWeb.mailList))
      .children(
        list.map((m) => {
          const unread = model.unread.includes(m.id);
          const on = open?.id === m.id;
          return h.li.key(m.id).children(
            h.button
              .attr('type', 'button')
              .attr('aria-current', on ? 'true' : undefined)
              .class(
                css(
                  blockChromeWeb.buttonReset,
                  blockChromeWeb.interactive,
                  blockChromeWeb.hoverFill,
                  pageWeb.mailRowBtn,
                  on && web.navButtonActive,
                ),
              )
              .on('click', BlockSidebarState.BlockSidebarMessage.PickedMail({ id: m.id }))
              .children(
                h.span
                  .class(css(pageWeb.mailRowTop))
                  .children(
                    unread
                      ? h.span.key('dot').attr('aria-hidden', 'true').class(css(pageWeb.unreadDot))
                      : '',
                    h.span.class(css(web.navLabelText, blockChromeWeb.truncate)).children(m.from),
                    h.span.class(css(web.switcherDetail)).children(m.time),
                  ),
                h.span.class(css(web.switcherName, blockChromeWeb.truncate)).children(m.subject),
                h.span.class(css(web.switcherDetail, blockChromeWeb.truncate)).children(m.body),
                unread ? h.span.key('sr').class(css(blockChromeWeb.srOnly)).children('Unread') : '',
              ),
          );
        }),
      ),
    open
      ? h.article
          .key(open.id)
          .attr('aria-label', open.subject)
          .class(css(pageWeb.mailArticle))
          .children(
            h.h3.class(css(pageWeb.pageTitle)).children(open.subject),
            h.p.class(css(blockChrome.subtitle)).children(`From ${open.from}, ${open.time}`),
            h.p.class(css(web.switcherName)).children(open.body),
            h.div.class(css(pageWeb.mailActions)).children(
              h.button
                .attr('type', 'button')
                .class(
                  css(
                    blockChrome.button,
                    blockChrome.h9,
                    blockChrome.primary,
                    blockChromeWeb.buttonReset,
                    blockChromeWeb.interactive,
                  ),
                )
                .on(
                  'click',
                  BlockSidebarState.BlockSidebarMessage.Acted({
                    text: `Reply to ${open.from} started.`,
                  }),
                )
                .children('Reply'),
              h.button
                .attr('type', 'button')
                .class(
                  css(
                    blockChrome.button,
                    blockChrome.h9,
                    blockChrome.outline,
                    blockChromeWeb.buttonReset,
                    blockChromeWeb.interactive,
                    blockChromeWeb.hoverFill,
                  ),
                )
                .on(
                  'click',
                  BlockSidebarState.BlockSidebarMessage.Acted({
                    text: `Booking for ${open.from} opened.`,
                  }),
                )
                .children('Open booking'),
            ),
            model.status === ''
              ? ''
              : h.p
                  .key('status')
                  .attr('role', 'status')
                  .class(css(web.switcherDetail))
                  .children(model.status),
          )
      : h.p.class(css(pageWeb.pagePad)).children('No messages in this folder.'),
  );
}

export function renderSidebarDocsPage(h: H, model: BlockSidebarModel, current: string) {
  const a =
    BlockSidebarContentData.ARTICLES.find((x) => x.id === current) ??
    BlockSidebarContentData.ARTICLES[0];
  if (a === undefined) {
    return h.div;
  }
  return h.div.class(css(pageWeb.docsGrid)).children(
    h.article
      .key(a.id)
      .attr('aria-label', a.title)
      .class(css(web.navStack))
      .children(
        h.h3.class(css(pageWeb.pageTitle)).children(a.title),
        h.p.class(css(blockChrome.subtitle)).children(a.intro),
        a.sections.map((s) =>
          h.section
            .key(s.id)
            .class(css(web.navSection))
            .children(
              h.h4.attr('id', `docs-${s.id}`).class(css(blockChrome.title)).children(s.heading),
              h.p.class(css(blockChrome.subtitle)).children(s.text),
            ),
        ),
      ),
    h.nav
      .attr('aria-label', 'On this page')
      .class(css(pageWeb.docsToc))
      .children(
        h.p.class(css(web.switcherDetail)).children('On this page'),
        a.sections.map((s) =>
          h.button
            .key(`toc-${s.id}`)
            .attr('type', 'button')
            .attr('aria-current', model.heading === s.id ? 'location' : undefined)
            .class(
              css(
                blockChromeWeb.buttonReset,
                blockChromeWeb.interactive,
                blockChromeWeb.hoverInk,
                pageWeb.tocButton,
                model.heading === s.id && pageWeb.tocButtonActive,
              ),
            )
            .on('click', BlockSidebarState.BlockSidebarMessage.PickedHeading({ id: s.id }))
            .children(s.heading),
        ),
      ),
  );
}
