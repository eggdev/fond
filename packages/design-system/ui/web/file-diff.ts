import * as FileDiffIcon from '@repo/design-system/ui/file-diff-icon';
import * as UiFileDiffOptions from '@repo/design-system/ui/file-diff-options';
import type { FileDiffOptions, FileDiffRow } from '@repo/design-system/ui/file-diff-options';
import * as FileDiffState from '@repo/design-system/ui/file-diff-state';
import { fileDiff as fileDiffStyles } from '@repo/design-system/ui/styles/file-diff';
import { icon } from '@repo/design-system/ui/web/icon';
import { fileDiffWeb } from '@repo/design-system/ui/web/internal/file-diff.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const cls = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

/** Enter and Space select a line, as a click does. */
const activate =
  <Message>(message: Message) =>
  ({ key }: { readonly key: string }) =>
    key === 'Enter' || key === ' ' ? message : undefined;

/** A unified or split diff of one file: a header with mode controls and +/- counts, then selectable lines. */
const Control = Html.component(FileDiffState.fileSpec).make({
  ...FileDiffState.fileState,
  view: (h, model) => {
    const options = h.props;
    const { rows } = options;
    const { added, removed } = UiFileDiffOptions.diffStats(rows);

    const half = (row: FileDiffRow | undefined, side: 'old' | 'cur') => {
      const add = row?.type === 'add';
      const del = row?.type === 'del';
      return h.div
        .class(
          cls(
            fileDiffStyles.half,
            fileDiffStyles.row,
            fileDiffWeb.halfRow,
            side === 'cur' && fileDiffStyles.halfAfter,
            del && fileDiffStyles.del,
            add && fileDiffStyles.add,
            del && fileDiffWeb.delBar,
            add && fileDiffWeb.addBar,
          ),
        )
        .children(
          row &&
            h.span
              .class(
                cls(
                  fileDiffStyles.number,
                  fileDiffWeb.plain,
                  del && fileDiffStyles.delText,
                  add && fileDiffStyles.addText,
                ),
              )
              .children(String(row[side] ?? '')),
          row &&
            h.span
              .class(
                cls(
                  fileDiffStyles.sign,
                  fileDiffWeb.plain,
                  del && fileDiffStyles.delText,
                  add && fileDiffStyles.addText,
                ),
              )
              .children(UiFileDiffOptions.diffSign(row.type)),
          row &&
            h.code
              .class(
                cls(
                  fileDiffStyles.code,
                  fileDiffWeb.code,
                  (add || del) && fileDiffStyles.changedCode,
                ),
              )
              .children(row.text),
        );
    };

    return h.div.class(cls(fileDiffStyles.root), options.className).children(
      h.div.class(cls(fileDiffStyles.header)).children(
        h.span.class(cls(fileDiffStyles.fileWrap)).children(
          icon(h, {
            icon: FileDiffIcon.fileDiffIcon,
            size: FileDiffIcon.fileDiffIconSize,
            strokeWidth: FileDiffIcon.fileDiffIconStroke,
            className: cls(fileDiffStyles.icon),
          }),
          h.span.class(cls(fileDiffStyles.file)).children(options.file),
        ),
        h.div.class(cls(fileDiffStyles.controls)).children(
          FileDiffState.modes.map((mode) =>
            h.button
              .key(mode)
              .attrs({ type: 'button', 'aria-pressed': model.mode === mode ? 'true' : 'false' })
              .class(
                cls(
                  fileDiffStyles.button,
                  fileDiffWeb.button,
                  model.mode === mode && fileDiffStyles.active,
                ),
              )
              .on('click', FileDiffState.FileMessage.Select({ mode }))
              .children(h.props.labels[mode]),
          ),
        ),
        h.span
          .class(cls(fileDiffStyles.stats))
          .children(
            h.span.class(cls(fileDiffStyles.addText)).children(`+${added}`),
            h.span.class(cls(fileDiffStyles.delText)).children(`-${removed}`),
          ),
      ),
      model.mode === 'split'
        ? h.div
            .key('split')
            .attrs({ role: 'listbox', 'aria-label': h.props.labels.linesSplit })
            .class(cls(fileDiffStyles.body))
            .children(
              h.div
                .key('split-header')
                .attr('role', 'presentation')
                .class(cls(fileDiffStyles.splitHeader))
                .children(
                  h.span
                    .class(cls(fileDiffStyles.half, fileDiffStyles.splitLabel))
                    .children(h.props.labels.before),
                  h.span
                    .class(
                      cls(fileDiffStyles.half, fileDiffStyles.halfAfter, fileDiffStyles.splitLabel),
                    )
                    .children(h.props.labels.after),
                ),
              ...FileDiffState.splitRows(rows).map(({ before, after }, index) => {
                const selected = model.selectedIndex === index;
                return h.div
                  .key(`s-${index}`)
                  .attrs({
                    role: 'option',
                    tabindex: '0',
                    'aria-selected': selected ? 'true' : 'false',
                    'data-selected': String(selected),
                  })
                  .class(
                    cls(
                      fileDiffStyles.halves,
                      fileDiffWeb.selectable,
                      selected && fileDiffStyles.selectedRow,
                    ),
                  )
                  .on('click', FileDiffState.FileMessage.SelectRow({ index }))
                  .on('keydown', activate(FileDiffState.FileMessage.SelectRow({ index })), {
                    preventDefault: true,
                  })
                  .children(half(before, 'old'), half(after, 'cur'));
              }),
            )
        : h.div
            .key('unified')
            .attrs({ role: 'listbox', 'aria-label': h.props.labels.lines })
            .class(cls(fileDiffStyles.body, fileDiffWeb.body))
            .children(
              h.div.key('gutter').class(cls(fileDiffWeb.gutter)).attr('aria-hidden', 'true'),
              ...rows.map((row, index) => {
                const add = row.type === 'add';
                const del = row.type === 'del';
                const selected = model.selectedIndex === index;
                return h.div
                  .key(`u-${index}`)
                  .attrs({
                    role: 'option',
                    tabindex: '0',
                    'aria-selected': selected ? 'true' : 'false',
                    'data-selected': String(selected),
                  })
                  .class(
                    cls(
                      fileDiffWeb.row,
                      fileDiffWeb.selectable,
                      add && fileDiffStyles.add,
                      del && fileDiffStyles.del,
                      add && fileDiffWeb.addBar,
                      del && fileDiffWeb.delBar,
                      selected && fileDiffStyles.selectedRow,
                    ),
                  )
                  .on('click', FileDiffState.FileMessage.SelectRow({ index }))
                  .on('keydown', activate(FileDiffState.FileMessage.SelectRow({ index })), {
                    preventDefault: true,
                  })
                  .children(
                    h.span
                      .class(
                        cls(
                          fileDiffStyles.number,
                          fileDiffWeb.plain,
                          del && fileDiffStyles.delText,
                        ),
                      )
                      .children(row.old === null ? '' : String(row.old)),
                    h.span
                      .class(
                        cls(
                          fileDiffStyles.number,
                          fileDiffWeb.plain,
                          add && fileDiffStyles.addText,
                        ),
                      )
                      .children(row.cur === null ? '' : String(row.cur)),
                    h.span
                      .class(
                        cls(
                          fileDiffStyles.sign,
                          fileDiffWeb.plain,
                          add && fileDiffStyles.addText,
                          del && fileDiffStyles.delText,
                        ),
                      )
                      .children(UiFileDiffOptions.diffSign(row.type)),
                    h.code
                      .class(
                        cls(
                          fileDiffStyles.code,
                          fileDiffWeb.code,
                          (add || del) && fileDiffStyles.changedCode,
                        ),
                      )
                      .children(row.text),
                  );
              }),
            ),
    );
  },
});

export function fileDiff<M>(h: Html.H<M>, options: FileDiffOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: FileDiffState.fileProps(options),
    onEmit: { LineSelected: ({ index }) => options.onLineSelect?.(index) },
  });
}
