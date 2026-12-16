import { toolChips as toolChipsStyles } from '@repo/design-system/ui/styles/tool-chips';
import type {
  ToolChipOptions,
  ToolChipsOptions,
  ToolIcon,
  ToolRow,
} from '@repo/design-system/ui/tool-chips-options';
import * as ToolChipsState from '@repo/design-system/ui/tool-chips-state';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { toolChipsWeb } from '@repo/design-system/ui/web/internal/tool-chips.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Check, ChevronDown, FileText, LoaderCircle, Pencil, Sparkles, Terminal, X } from 'lucide';

const classes = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const ICONS = { think: Sparkles, write: Pencil, run: Terminal, read: FileText } as const;
const iconOf = (icon: ToolIcon) => ICONS[icon];

const Control = Html.component(ToolChipsState.toolChipsSpec).make({
  ...ToolChipsState.toolChipsState,
  view: (h, model) => {
    const view = ToolChipsState.toolChipsView(model, h.props);
    const chevron = (open: boolean) =>
      uiIcon(h, {
        icon: ChevronDown,
        size: 12,
        className: classes(
          toolChipsStyles.icon,
          toolChipsWeb.chevron,
          !open && toolChipsWeb.chevronClosed,
        ),
      });
    const rowView = ({ row, open }: { readonly row: ToolRow; readonly open: boolean }) =>
      h.div
        .key(row.label)
        .class(classes(toolChipsStyles.row, toolChipsWeb.enter))
        .children(
          h.button
            .attrs({ type: 'button', 'aria-expanded': open ? 'true' : 'false' })
            .on('click', ToolChipsState.ToolChipsMessage.RowToggled({ label: row.label }))
            .class(classes(toolChipsStyles.rowHead, toolChipsWeb.rowHead))
            .children(
              uiIcon(h, {
                icon: iconOf(row.icon),
                size: 14,
                className: classes(toolChipsStyles.icon),
              }),
              h.span.class(classes(toolChipsStyles.label)).children(row.label),
              h.span
                .class(
                  classes(
                    toolChipsStyles.chip,
                    row.mono && toolChipsStyles.mono,
                    toolChipsWeb.ellipsis,
                  ),
                )
                .children(row.chip),
              chevron(open),
            ),
          open &&
            h.div
              .key('detail')
              .class(classes(toolChipsStyles.detail, toolChipsWeb.detail))
              .children(
                row.detail.map((line) =>
                  h.span
                    .key(line.text)
                    .class(
                      classes(
                        toolChipsStyles.line,
                        row.detailMono && toolChipsStyles.mono,
                        line.tone === 'add' && toolChipsStyles.lineAdd,
                      ),
                    )
                    .children(line.text),
                ),
              ),
        );
    return h.div.class(classes(toolChipsStyles.root), h.props.className).children(
      h.button
        .attrs({ type: 'button', 'aria-expanded': view.open ? 'true' : 'false' })
        .on('click', ToolChipsState.ToolChipsMessage.Toggled())
        .class(classes(toolChipsStyles.trigger, toolChipsWeb.trigger))
        .children(
          chevron(view.open),
          h.span
            .class(classes(toolChipsStyles.summary, toolChipsWeb.tabular))
            .children(h.props.summary),
        ),
      view.open &&
        h.div
          .key('panel')
          .class(classes(toolChipsStyles.panel))
          .children(
            view.rows.map(rowView),
            view.diffs.length > 0 &&
              h.div
                .key('diffs')
                .class(classes(toolChipsStyles.diffs, toolChipsWeb.diffs, toolChipsWeb.enter))
                .children(
                  view.diffs.map((diff) =>
                    h.span
                      .key(diff.file)
                      .class(classes(toolChipsStyles.diff))
                      .children(
                        h.span
                          .class(classes(toolChipsStyles.diffFile, toolChipsWeb.ellipsis))
                          .children(diff.file),
                        h.span
                          .class(classes(toolChipsStyles.added))
                          .children(ToolChipsState.diffAdd(diff)),
                        ToolChipsState.diffDel(diff) !== undefined &&
                          h.span
                            .class(classes(toolChipsStyles.removed))
                            .children(ToolChipsState.diffDel(diff)),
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
export function toolChips<M>(h: Html.H<M>, options: ToolChipsOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: ToolChipsState.toolChipsProps(options),
  });
}

const STATUS = {
  running: { icon: LoaderCircle, style: toolChipsStyles.statusRunning },
  done: { icon: Check, style: toolChipsStyles.statusDone },
  failed: { icon: X, style: toolChipsStyles.statusFailed },
} as const;

/** A single tool chip: the tool's icon, its name, a status badge and a duration. */
export function toolChip<M>(h: Html.H<M>, options: ToolChipOptions) {
  const status = options.status === undefined ? undefined : STATUS[options.status];
  return h.span
    .attrs({
      role: 'group',
      'aria-label': ToolChipsState.chipLabel(options.label, options.status, options.meta),
    })
    .attr('data-status', options.status)
    .class(
      classes(
        toolChipsStyles.standalone,
        options.status === 'failed' && toolChipsStyles.standaloneFailed,
      ),
      options.className,
    )
    .children(
      uiIcon(h, {
        icon: iconOf(ToolChipsState.kindIcon(options.kind)),
        size: 12,
        className: classes(toolChipsStyles.icon),
      }),
      h.span.class(classes(toolChipsStyles.standaloneName)).children(options.label),
      options.meta !== undefined &&
        h.span.class(classes(toolChipsStyles.standaloneMeta)).children(options.meta),
      status !== undefined &&
        uiIcon(h, {
          icon: status.icon,
          size: 12,
          className: classes(status.style, options.status === 'running' && toolChipsWeb.spinning),
        }),
    );
}
