import { thinkingTrace as thinkingTraceStyles } from '@repo/design-system/ui/styles/thinking-trace';
import type {
  ThinkingTraceItemOptions,
  ThinkingTraceOptions,
  TraceRow,
} from '@repo/design-system/ui/thinking-trace-options';
import * as ThinkingTraceState from '@repo/design-system/ui/thinking-trace-state';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import {
  rowDelays,
  thinkingTraceMotion,
} from '@repo/design-system/ui/web/internal/thinking-trace.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Check, ChevronDown, ChevronUp, Globe, Search, Sparkles } from 'lucide';

const classes = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const Control = Html.component(ThinkingTraceState.thinkingTraceSpec).make({
  ...ThinkingTraceState.thinkingTraceState,
  view: (h, model) => {
    const view = ThinkingTraceState.traceView(model, h.props);
    const { variant, className } = h.props;
    const motion = (index: number) =>
      classes(thinkingTraceMotion.row, rowDelays[Math.min(index, rowDelays.length - 1)]);
    const secondary = (row: TraceRow) =>
      row.secondary === undefined
        ? null
        : h.span
            .key('secondary')
            .class(classes(thinkingTraceStyles.secondary, row.mono && thinkingTraceStyles.mono))
            .children(row.secondary);
    const body = (
      row: TraceRow,
      icon: View.Content<typeof ThinkingTraceState.ThinkingTraceMessage.Type> | null,
    ) => [
      icon,
      h.span.key('primary').class(classes(thinkingTraceStyles.primary)).children(row.primary),
      secondary(row),
      row.add === undefined
        ? null
        : h.span
            .key('diff')
            .class(classes(thinkingTraceStyles.diff))
            .children(
              h.span
                .class(classes(thinkingTraceStyles.added))
                .children(ThinkingTraceState.diffText('+', row.add)),
              h.span
                .class(classes(thinkingTraceStyles.removed))
                .children(ThinkingTraceState.diffText('-', row.del)),
            ),
    ];
    const rowView = (row: TraceRow, index: number) => {
      if (variant === 'Reasoning') {
        return h.p
          .key(row.primary)
          .class(classes(thinkingTraceStyles.line, thinkingTraceStyles.prose), motion(index))
          .children(row.primary);
      }
      if (variant === 'Search') {
        return h.a
          .key(row.primary)
          .attrs({ href: row.href, target: '_blank', rel: 'noreferrer' })
          .class(classes(thinkingTraceStyles.row, thinkingTraceStyles.rowPress), motion(index))
          .children(
            body(
              row,
              uiIcon(h, { icon: Globe, size: 14, className: classes(thinkingTraceStyles.sparkle) }),
            ),
          );
      }
      if (variant === 'Coding') {
        const selected = view.selectedTool === row.primary;
        return h.button
          .key(row.primary)
          .attrs({ type: 'button', 'aria-pressed': selected ? 'true' : 'false' })
          .on('click', ThinkingTraceState.ThinkingTraceMessage.ToolPicked({ primary: row.primary }))
          .class(
            classes(
              thinkingTraceStyles.row,
              thinkingTraceStyles.rowPress,
              selected && thinkingTraceStyles.rowSelected,
            ),
            motion(index),
          )
          .children(body(row, null));
      }
      return h.div
        .key(row.primary)
        .class(classes(thinkingTraceStyles.line), motion(index))
        .children(
          body(
            row,
            uiIcon(h, { icon: Check, size: 14, className: classes(thinkingTraceStyles.sparkle) }),
          ),
        );
    };
    return h.div
      .class(classes(thinkingTraceStyles.root), className)
      .attr('data-stage', String(view.stage))
      .children(
        h.button
          .attrs({ type: 'button', 'aria-expanded': view.expanded ? 'true' : 'false' })
          .on('click', ThinkingTraceState.ThinkingTraceMessage.Toggled())
          .class(classes(thinkingTraceStyles.trigger))
          .children(
            uiIcon(h, {
              icon: Sparkles,
              size: 16,
              className: classes(
                view.working ? thinkingTraceStyles.sparkleWorking : thinkingTraceStyles.sparkle,
              ),
            }),
            view.working
              ? h.span
                  .key('working')
                  .class(classes(thinkingTraceStyles.labelWorking, thinkingTraceMotion.shimmer))
                  .children(view.label)
              : h.span
                  .key('done')
                  .class(classes(thinkingTraceStyles.labelDone, thinkingTraceMotion.settle))
                  .children(view.label),
            uiIcon(h, {
              icon: view.expanded ? ChevronUp : ChevronDown,
              size: 14,
              className: classes(thinkingTraceStyles.sparkle),
            }),
          ),
        view.expanded &&
          h.div
            .key('panel')
            .class(classes(thinkingTraceStyles.panel))
            .children(
              h.div.class(classes(thinkingTraceStyles.list)).children(
                view.data.query !== undefined &&
                  h.div
                    .key('query')
                    .class(classes(thinkingTraceStyles.line), motion(0))
                    .children(
                      uiIcon(h, {
                        icon: Search,
                        size: 14,
                        className: classes(thinkingTraceStyles.sparkle),
                      }),
                      h.span.class(classes(thinkingTraceStyles.primary)).children(view.data.query),
                    ),
                view.rows.map(rowView),
                view.more &&
                  h.span
                    .key('more')
                    .class(classes(thinkingTraceStyles.more), classes(thinkingTraceMotion.settle))
                    .children('+7 more'),
              ),
            ),
      );
  },
});

/**
 * An expandable agent trace that plays through five stages, then stays open to a press.
 * ```ts
 * ThinkingTrace(h, { key: 'steps', variant: 'Steps' });
 * ThinkingTrace(h, { key: 'search', variant: 'Search' });
 * ```
 */
export function thinkingTrace<M>(h: Html.H<M>, options: ThinkingTraceOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: ThinkingTraceState.thinkingTraceProps(options),
  });
}

/** One finished trace row: a check, a title and trailing text. */
export function thinkingTraceItem<M, R = never>(
  h: Html.H<M>,
  options: ThinkingTraceItemOptions<View.Input<M, R>>,
) {
  return h.div
    .class(classes(thinkingTraceStyles.itemRoot), options.className)
    .children(
      uiIcon(h, { icon: Check, size: 14, className: classes(thinkingTraceStyles.sparkle) }),
      h.span.class(classes(thinkingTraceStyles.itemTitle)).children(options.title),
      !(options.children === undefined || options.children === null) &&
        h.span.class(classes(thinkingTraceStyles.secondary)).children(options.children),
    );
}
