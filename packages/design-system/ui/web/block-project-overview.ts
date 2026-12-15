import { defaultProjectCounts } from '@repo/design-system/ui/block-project-overview-data';
import type { BlockProjectOverviewOptions } from '@repo/design-system/ui/block-project-overview-options';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockProjectOverviewWeb as web } from '@repo/design-system/ui/web/internal/block-project-overview.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

export function blockProjectOverview<M>(h: Html.H<M>, options: BlockProjectOverviewOptions = {}) {
  const counts = options.counts ?? defaultProjectCounts;
  const rootClass = [css(web.root), options.className].filter(Boolean).join(' ');
  const dl = options.key === undefined ? h.dl : h.dl.key(options.key);

  return dl
    .attr('aria-label', 'Project overview')
    .class(rootClass)
    .children(
      counts.map((item) =>
        h.div
          .key(item.id)
          .class(css(web.row))
          .children(
            h.dt
              .class(css(web.term))
              .children(
                h.span
                  .class(css(web.dot))
                  .style({ backgroundColor: item.color })
                  .attr('aria-hidden', 'true'),
                item.label,
              ),
            h.dd.class(css(web.value, blockChromeWeb.tabular)).children(String(item.count)),
          ),
      ),
    );
}
