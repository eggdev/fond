import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { thinkingTrace as thinkingTraceStyles } from '@repo/design-system/ui/native/styles/thinking-trace';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type {
  ThinkingTraceItemOptions,
  ThinkingTraceOptions,
  TraceRow,
} from '@repo/design-system/ui/thinking-trace-options';
import * as ThinkingTraceState from '@repo/design-system/ui/thinking-trace-state';
import { Check, ChevronDown, ChevronUp, Globe, Search, Sparkles } from 'lucide';

type NativeInput<M, R> = string | Native.NoTextInput<M, R>;

const Control = Native.component({
  ...ThinkingTraceState.thinkingTraceSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...ThinkingTraceState.thinkingTraceState,
  view: (h, model) => {
    const s = thinkingTraceStyles(h.reads.theme);
    const { fg, fgMuted } = h.reads.theme;
    const view = ThinkingTraceState.traceView(model, h.props);
    const { variant, className } = h.props;
    const glyph = (icon: typeof Check, size = 14, color = fgMuted) =>
      uiIcon(h, { icon, size, color });
    const body = (row: TraceRow, icon: ReturnType<typeof glyph> | null) => [
      icon,
      h.text.key('primary').style(s.primary.text).prop('numberOfLines', 2).children(row.primary),
      row.secondary === undefined
        ? null
        : h.text
            .key('secondary')
            .style({ ...s.secondary.text, ...(row.mono && s.mono.text) })
            .prop('numberOfLines', 1)
            .children(row.secondary),
      row.add === undefined
        ? null
        : h.view
            .key('diff')
            .style(s.diff.view)
            .children(
              h.text.style(s.added.text).children(ThinkingTraceState.diffText('+', row.add)),
              h.text.style(s.removed.text).children(ThinkingTraceState.diffText('-', row.del)),
            ),
    ];
    const rowView = (row: TraceRow) => {
      if (variant === 'Reasoning') {
        return h.view
          .key(row.primary)
          .style(s.line.view)
          .children(h.text.style(s.prose.text).children(row.primary));
      }
      if (variant === 'Coding') {
        const selected = view.selectedTool === row.primary;
        return Pressable(h, {
          onPress: ThinkingTraceState.ThinkingTraceMessage.ToolPicked({ primary: row.primary }),
          props: { pressedStyle: { backgroundColor: h.reads.theme.press } },
        })
          .key(row.primary)
          .style({ ...s.row.view, ...(selected && s.rowSelected.view) })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityState', { selected })
          .children(body(row, null));
      }
      // A native row has no page to open, so a source is read, not followed.
      const icon = variant === 'Search' ? glyph(Globe) : glyph(Check);
      return h.view
        .key(row.primary)
        .style(s.line.view)
        .prop('accessible', true)
        .children(body(row, icon));
    };
    const root = h.view.style(s.root.view);
    return (className ? root.prop('className', className) : root).children(
      Pressable(h, { onPress: ThinkingTraceState.ThinkingTraceMessage.Toggled(), props: {} })
        .style(s.trigger.view)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', view.label)
        .prop('accessibilityState', { expanded: view.expanded })
        .children(
          glyph(Sparkles, 16, view.working ? fg : fgMuted),
          h.text
            .key(view.working ? 'working' : 'done')
            .style(view.working ? s.labelWorking.text : s.labelDone.text)
            .children(view.label),
          glyph(view.expanded ? ChevronUp : ChevronDown),
        ),
      view.expanded &&
        h.view
          .key('panel')
          .style(s.panel.view)
          .children(
            h.view
              .style(s.list.view)
              .children(
                view.data.query !== undefined &&
                  h.view
                    .key('query')
                    .style(s.line.view)
                    .children(
                      glyph(Search),
                      h.text.style(s.primary.text).children(view.data.query),
                    ),
                view.rows.map(rowView),
                view.more && h.text.key('more').style(s.more.text).children('+7 more'),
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
export function thinkingTrace<M>(h: ThemedH<M>, options: ThinkingTraceOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: ThinkingTraceState.thinkingTraceProps(options),
  });
}

function trailingView<M, R>(h: ThemedH<M>, trailing: NativeInput<M, R>) {
  if (typeof trailing === 'string') {
    return h.text.style(thinkingTraceStyles(h.reads.theme).secondary.text).children(trailing);
  }
  return h.view.children(trailing);
}

/** One finished trace row: a check, a title and trailing text. */
export function thinkingTraceItem<M, R = never>(
  h: ThemedH<M>,
  options: ThinkingTraceItemOptions<NativeInput<M, R>>,
) {
  const s = thinkingTraceStyles(h.reads.theme);
  const root = h.view.style(s.itemRoot.view);
  const withClass = options.className ? root.prop('className', options.className) : root;
  const { children: trailing } = options;
  return withClass.children(
    uiIcon(h, { icon: Check, size: 14, color: h.reads.theme.fgMuted }),
    h.text.style(s.itemTitle.text).prop('numberOfLines', 1).children(options.title),
    !(trailing === undefined || trailing === null) && trailingView(h, trailing),
  );
}
