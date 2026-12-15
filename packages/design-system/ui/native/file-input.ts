import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { FileInputOptions } from '@repo/design-system/ui/file-input-options';
import * as FileInputState from '@repo/design-system/ui/file-input-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { fileInput as fileInputStyles } from '@repo/design-system/ui/native/styles/file-input';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { FileText, Upload, X } from 'lucide';

const Control = Native.component({
  ...FileInputState.fileInputSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...FileInputState.fileInputState,
  view: (h, model) => {
    const { accept, disabled, maxSize, className, attrs } = h.props;
    const styles = fileInputStyles(h.reads.theme);
    const muted = h.reads.theme.fgMuted;
    const zone = Pressable(h, {
      onPress: FileInputState.FileMessage.Pressed(),
      props: { disabled, pressedStyle: { opacity: 0.8 } },
    })
      .prop('accessible', true)
      .prop('accessibilityRole', 'button')
      .prop('accessibilityLabel', h.props.prompt)
      .prop('accessibilityState', { disabled })
      .style({ ...styles.zone.view, ...(disabled && styles.disabled.view) })
      .children(
        h.view
          .style(styles.badge.view)
          .children(
            icon(h, { icon: Upload, size: 20, color: disabled ? h.reads.theme.disabledFg : muted }),
          ),
        h.view
          .style({ ...styles.copy.view })
          .children(
            h.text
              .style({ ...styles.title.text, ...(disabled && styles.disabled.text) })
              .children(h.props.prompt),
            Boolean(accept) &&
              h.text
                .style({ ...styles.hint.text, ...(disabled && styles.disabledText.text) })
                .children(accept),
            maxSize !== undefined &&
              h.text
                .style({ ...styles.hint.text, ...(disabled && styles.disabledText.text) })
                .children(FileInputState.maxSizeLabel(maxSize)),
          ),
      );
    return h.view
      .prop('accessibilityRole', 'none')
      .prop('accessibilityLabel', attrs['aria-label'])
      .prop('testID', attrs['data-testid'])
      .prop('nativeID', attrs['id'])
      .prop('className', className)
      .style(styles.root.view)
      .children(
        zone,
        model.files.length > 0 &&
          h.view.style(styles.list.view).children(
            model.files.map((file, index) =>
              h.view
                .key(String(index))
                .style(styles.row.view)
                .children(
                  icon(h, { icon: FileText, size: 16, color: muted }),
                  h.view
                    .style(styles.rowText.view)
                    .children(
                      h.text.prop('numberOfLines', 1).style(styles.name.text).children(file.name),
                      h.text.style(styles.size.text).children(FileInputState.fileSize(file.size)),
                    ),
                  Pressable(h, { onPress: FileInputState.FileMessage.Removed({ index }) })
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', `Remove ${file.name}`)
                    .prop('hitSlop', { top: 12, right: 12, bottom: 12, left: 12 })
                    .style(styles.remove.view)
                    .children(icon(h, { icon: X, size: 16, color: muted })),
                ),
            ),
          ),
      );
  },
});

/**
 * Tap-to-upload file input. Native has no drag and drop: a press opens the
 * device's file picker (`pickFiles`, or the application's `DeviceFilePicker`),
 * and the chosen files join the list (`multiple`) or replace it. Files over
 * `maxSize` are left out.
 */
export function fileInput<M>(h: ThemedH<M>, options: FileInputOptions<M> = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.accept === undefined ? {} : { accept: options.accept }),
      multiple: options.multiple === true,
      prompt: options.labels?.prompt ?? 'Tap to upload',
      disabled: options.disabled === true,
      ...(options.maxSize === undefined ? {} : { maxSize: options.maxSize }),
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.pickFiles === undefined ? {} : { pickFiles: options.pickFiles }),
      attrs: options.attrs ?? {},
    },
    onEmit: { Changed: ({ files }) => options.onFileChange?.([...files]) },
  });
}
