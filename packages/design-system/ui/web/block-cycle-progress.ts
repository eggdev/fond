import { cycleProgressView } from '@repo/design-system/ui/block-cycle-progress-options';
import type { BlockCycleProgressOptions } from '@repo/design-system/ui/block-cycle-progress-options';
import { blockCycleProgressWeb as web } from '@repo/design-system/ui/web/internal/block-cycle-progress.stylex';
import { progress } from '@repo/design-system/ui/web/progress';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export function blockCycleProgress<M>(h: Html.H<M>, options: BlockCycleProgressOptions = {}) {
  const { name, percent, summary } = cycleProgressView(options);
  const root = h.div.class(stylex.props(web.root).className, options.className);
  const keyed = options.key === undefined ? root : root.key(options.key);
  return keyed.children(
    h.div
      .class(stylex.props(web.header).className)
      .children(
        h.span.class(stylex.props(web.name).className).children(name),
        h.span.class(stylex.props(web.percent).className).children(`${percent}%`),
      ),
    progress(h, { value: percent, size: 'sm', label: `${name} progress` }),
    h.p.class(stylex.props(web.summary).className).children(summary),
  );
}
