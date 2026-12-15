import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as FileDiffIcon from '@repo/design-system/ui/file-diff-icon';
import * as UiFileDiffOptions from '@repo/design-system/ui/file-diff-options';
import type { FileDiffOptions, FileDiffRow } from '@repo/design-system/ui/file-diff-options';
import * as FileDiffState from '@repo/design-system/ui/file-diff-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { fileDiff as fileDiffStyles } from '@repo/design-system/ui/native/styles/file-diff';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const Control = Native.component({ ...FileDiffState.fileSpec, reads: Theme.nativeThemeReads }).make(
  {
    ...FileDiffState.fileState,
    view: (h, model) => {
      const s = fileDiffStyles(h.reads.theme);
      const { rows, file, className, labels } = h.props;
      const lineName = (index: number) => labels.line.replace('{number}', String(index + 1));
      const { added, removed } = UiFileDiffOptions.diffStats(rows);
      const baseText = { ...s.root.text, ...s.body.text };

      const lineContent = (row: FileDiffRow | undefined, side: 'old' | 'cur' | 'both') => {
        if (!row) {
          return [];
        }
        const add = row.type === 'add';
        const del = row.type === 'del';
        const number = (n: number | null, tone: object) =>
          h.text
            .style({ ...baseText, ...s.number.view, ...s.number.text, textAlign: 'right', ...tone })
            .children(String(n ?? ''));
        return [
          side !== 'cur' && number(row.old, del ? s.delText.text : {}),
          side !== 'old' && number(row.cur, add ? s.addText.text : {}),
          h.text
            .style({
              ...baseText,
              ...s.sign.view,
              ...s.sign.text,
              ...(del && s.delText.text),
              ...(add && s.addText.text),
            })
            .children(UiFileDiffOptions.diffSign(row.type)),
          h.text
            .style({
              ...baseText,
              ...s.code.text,
              flex: 1,
              ...((add || del) && s.changedCode.text),
            })
            .children(row.text),
        ];
      };

      const half = (row: FileDiffRow | undefined, side: 'old' | 'cur', key: string) => {
        const add = row?.type === 'add';
        const del = row?.type === 'del';
        return h.view
          .key(key)
          .style({
            ...s.row.view,
            ...s.half.view,
            ...(side === 'cur' && s.halfAfter.view),
            ...(add && s.add.view),
            ...(del && s.del.view),
          })
          .children(lineContent(row, side));
      };

      return h.view
        .prop('className', className)
        .style(s.root.view)
        .children(
          h.view.style(s.header.view).children(
            icon(h, {
              icon: FileDiffIcon.fileDiffIcon,
              size: FileDiffIcon.fileDiffIconSize,
              strokeWidth: FileDiffIcon.fileDiffIconStroke,
              color: s.icon.text.color,
            }),
            h.text.style({ ...s.root.text, ...s.file.text }).children(file),
            h.view.style(s.controls.view).children(
              FileDiffState.modes.map((mode) =>
                Pressable(h, { onPress: FileDiffState.FileMessage.Select({ mode }) })
                  .key(mode)
                  .prop('accessibilityRole', 'togglebutton')
                  .prop('accessibilityLabel', labels[mode])
                  .prop('accessibilityState', { checked: mode === model.mode })
                  .style({ ...s.button.view, ...(mode === model.mode && s.active.view) })
                  .children(
                    h.text
                      .style({ ...s.button.text, ...(mode === model.mode && s.active.text) })
                      .children(labels[mode]),
                  ),
              ),
            ),
            h.view
              .style(s.stats.view)
              .children(
                h.text
                  .style({ ...s.root.text, ...s.stats.text, ...s.addText.text })
                  .children(`+${added}`),
                h.text
                  .style({ ...s.root.text, ...s.stats.text, ...s.delText.text })
                  .children(`-${removed}`),
              ),
          ),
          model.mode === 'unified'
            ? h.view
                .key('unified')
                .style(s.body.view)
                .children(
                  rows.map((row, index) => {
                    const add = row.type === 'add';
                    const del = row.type === 'del';
                    const selected = model.selectedIndex === index;
                    return Pressable(h, { onPress: FileDiffState.FileMessage.SelectRow({ index }) })
                      .key(`u-${index}`)
                      .prop('accessibilityRole', 'button')
                      .prop('accessibilityLabel', row.text.trim() || lineName(index))
                      .prop('accessibilityState', { selected })
                      .style({
                        ...s.row.view,
                        ...(add && s.add.view),
                        ...(del && s.del.view),
                        ...(selected && s.selectedRow.view),
                      })
                      .children(lineContent(row, 'both'));
                  }),
                )
            : h.view
                .key('split')
                .style(s.body.view)
                .children(
                  h.view
                    .key('split-header')
                    .style(s.splitHeader.view)
                    .children(
                      h.text
                        .key('Before')
                        .style({ ...s.half.view, ...s.splitLabel.view, ...s.splitLabel.text })
                        .children(labels.before),
                      h.text
                        .key('After')
                        .style({
                          ...s.half.view,
                          ...s.halfAfter.view,
                          ...s.splitLabel.view,
                          ...s.splitLabel.text,
                        })
                        .children(labels.after),
                    ),
                  ...FileDiffState.splitRows(rows).map(({ before, after }, index) => {
                    const selected = model.selectedIndex === index;
                    const label = (before ?? after)?.text.trim() || lineName(index);
                    return Pressable(h, { onPress: FileDiffState.FileMessage.SelectRow({ index }) })
                      .key(`s-${index}`)
                      .prop('accessibilityRole', 'button')
                      .prop('accessibilityLabel', label)
                      .prop('accessibilityState', { selected })
                      .style({ ...s.halves.view, ...(selected && s.selectedRow.view) })
                      .children(half(before, 'old', 'before'), half(after, 'cur', 'after'));
                  }),
                ),
        );
    },
  },
);

export function fileDiff<M>(h: ThemedH<M>, options: FileDiffOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: FileDiffState.fileProps(options),
    onEmit: { LineSelected: ({ index }) => options.onLineSelect?.(index) },
  });
}
