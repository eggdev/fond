import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { toolChips as toolChipsStyles } from '@repo/design-system/ui/native/styles/tool-chips';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type {
  ToolChipOptions,
  ToolChipsOptions,
  ToolIcon,
  ToolRow,
} from '@repo/design-system/ui/tool-chips-options';
import * as ToolChipsState from '@repo/design-system/ui/tool-chips-state';
import { Check, ChevronDown, FileText, LoaderCircle, Pencil, Sparkles, Terminal, X } from 'lucide';

const ICONS = { think: Sparkles, write: Pencil, run: Terminal, read: FileText } as const;
const iconOf = (icon: ToolIcon) => ICONS[icon];

const Control = Native.component({
  ...ToolChipsState.toolChipsSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...ToolChipsState.toolChipsState,
  view: (h, model) => {
    const { theme } = h.reads;
    const s = toolChipsStyles(theme);
    const muted = theme.fgMuted;
    const view = ToolChipsState.toolChipsView(model, h.props);
    const chevron = (open: boolean) =>
      uiIcon(h, { icon: ChevronDown, size: 12, color: muted }).style({
        transform: [{ rotate: open ? '0deg' : '-90deg' }],
      });
    const rowView = ({ row, open }: { readonly row: ToolRow; readonly open: boolean }) =>
      h.view
        .key(row.label)
        .style(s.row.view)
        .children(
          Pressable(h, {
            onPress: ToolChipsState.ToolChipsMessage.RowToggled({ label: row.label }),
          })
            .style(s.rowHead.view)
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', `${row.label}, ${row.chip}`)
            .prop('accessibilityState', { expanded: open })
            .children(
              uiIcon(h, { icon: iconOf(row.icon), size: 14, color: muted }),
              h.text.style(s.label.text).children(row.label),
              h.view.style(s.chip.view).children(
                h.text
                  .style({ ...s.chip.text, ...(row.mono === true && s.mono.text) })
                  .prop('numberOfLines', 1)
                  .children(row.chip),
              ),
              chevron(open),
            ),
          open &&
            h.view
              .key('detail')
              .style(s.detail.view)
              .children(
                row.detail.map((line) =>
                  h.text
                    .key(line.text)
                    .style({
                      ...s.line.text,
                      ...(row.detailMono === true && s.mono.text),
                      ...(line.tone === 'add' && s.lineAdd.text),
                    })
                    .children(line.text),
                ),
              ),
        );
    return (h.props.className === undefined ? h.view : h.view.prop('className', h.props.className))
      .style(s.root.view)
      .children(
        Pressable(h, { onPress: ToolChipsState.ToolChipsMessage.Toggled() })
          .style(s.trigger.view)
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', h.props.summary)
          .prop('accessibilityState', { expanded: view.open })
          .children(chevron(view.open), h.text.style(s.summary.text).children(h.props.summary)),
        view.open &&
          h.view
            .key('panel')
            .style(s.panel.view)
            .children(
              view.rows.map(rowView),
              view.diffs.length > 0 &&
                h.view
                  .key('diffs')
                  .style(s.diffs.view)
                  .children(
                    view.diffs.map((diff) =>
                      h.view
                        .key(diff.file)
                        .style(s.diff.view)
                        .children(
                          h.text
                            .style(s.diffFile.text)
                            .prop('numberOfLines', 1)
                            .children(diff.file),
                          h.text.style(s.added.text).children(ToolChipsState.diffAdd(diff)),
                          ToolChipsState.diffDel(diff) !== undefined &&
                            h.text.style(s.removed.text).children(ToolChipsState.diffDel(diff)),
                        ),
                    ),
                  ),
            ),
      );
  },
});

/**
 * An agent run as compact rows: tool calls with chips, then file-diff chips. Each row
 * expands to show what the tool did.
 */
export function toolChips<M>(h: ThemedH<M>, options: ToolChipsOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: ToolChipsState.toolChipsProps(options),
  });
}

/** A single tool chip: the tool's icon, its name, a status badge and a duration. */
export function toolChip<M>(h: ThemedH<M>, options: ToolChipOptions) {
  const { theme } = h.reads;
  const s = toolChipsStyles(theme);
  const status = {
    running: { icon: LoaderCircle, color: theme.infoFg },
    done: { icon: Check, color: theme.successFg },
    failed: { icon: X, color: theme.errorFg },
  };
  const badge = options.status === undefined ? undefined : status[options.status];
  const root = h.view
    .style({ ...s.standalone.view, ...(options.status === 'failed' && s.standaloneFailed.view) })
    .prop('accessible', true)
    .prop('accessibilityRole', 'text')
    .prop(
      'accessibilityLabel',
      ToolChipsState.chipLabel(options.label, options.status, options.meta),
    );
  return (
    options.className === undefined ? root : root.prop('className', options.className)
  ).children(
    uiIcon(h, {
      icon: iconOf(ToolChipsState.kindIcon(options.kind)),
      size: 12,
      color: theme.fgMuted,
    }),
    h.text.style(s.standaloneName.text).children(options.label),
    options.meta !== undefined && h.text.style(s.standaloneMeta.text).children(options.meta),
    badge !== undefined && uiIcon(h, { icon: badge.icon, size: 12, color: badge.color }),
  );
}
