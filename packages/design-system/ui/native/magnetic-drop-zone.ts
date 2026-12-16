import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { MagneticDropZoneOptions } from '@repo/design-system/ui/magnetic-drop-zone-options';
import * as MagneticDropZoneState from '@repo/design-system/ui/magnetic-drop-zone-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { studioKit } from '@repo/design-system/ui/native/styles/studio-kit';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, Upload, X } from 'lucide';

const tabular = { fontVariant: ['tabular-nums'] } as const;

const Control = Native.component({
  ...MagneticDropZoneState.magneticDropZoneSpec,
  reads: Theme.nativeThemeReads,
}).make({
  init: MagneticDropZoneState.magneticDropZoneState.init,
  update: {
    ...MagneticDropZoneState.magneticDropZoneState.update,
    Pressed: ($) =>
      $.props.disabled
        ? $.model
        : $.run(MagneticDropZoneState.pickDeviceFiles.make({ pick: $.props.pickFiles })),
  },
  view: (h, model) => {
    const { disabled, title, hint, className } = h.props;
    const t = h.reads.theme;
    const s = studioKit(t);
    const count = model.files.length;
    const summary = count > 0 ? `${count} ${count === 1 ? 'file' : 'files'} ready` : title;
    return h.view
      .prop('accessibilityRole', 'none')
      .prop('className', className)
      .style(s.dropRoot.view)
      .children(
        Pressable(h, {
          onPress: MagneticDropZoneState.DropMessage.Pressed(),
          props: { disabled, pressedStyle: { opacity: 0.8 } },
        })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', title)
          .prop('accessibilityHint', hint)
          .prop('accessibilityState', { disabled })
          .style({ ...s.dropZone.view, ...(disabled && s.dropZoneDisabled.view) })
          .children(
            h.view
              .style(s.dropBadge.view)
              .children(icon(h, { icon: count > 0 ? Check : Upload, size: 20, color: t.fgMuted })),
            h.view
              .style(s.dropCopy.view)
              .children(
                h.text.style(s.dropTitle.text).children(summary),
                h.text.style(s.dropHint.text).children(hint),
              ),
          ),
        h.view
          .prop('accessible', model.error !== '')
          .prop('accessibilityRole', 'alert')
          .prop('accessibilityLiveRegion', 'polite')
          .style(s.dropError.view)
          .children(h.text.style(s.dropError.text).children(model.error)),
        count > 0 &&
          h.view.style(s.fileList.view).children(
            model.files.map((file, index) =>
              h.view
                .key(`${index}-${file.name}`)
                .style(s.fileRow.view)
                .children(
                  h.text
                    .style({ ...s.fileKind.view, ...s.fileKind.text })
                    .children(MagneticDropZoneState.fileKind(file)),
                  h.text
                    .prop('numberOfLines', 1)
                    .style({ ...s.fileName.view, ...s.fileName.text })
                    .children(file.name),
                  h.text
                    .style({ ...s.fileSize.text, ...tabular })
                    .children(MagneticDropZoneState.formatBytes(file.size)),
                  Pressable(h, { onPress: MagneticDropZoneState.DropMessage.Removed({ index }) })
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', `Remove ${file.name}`)
                    .style(s.fileRemove.view)
                    .children(icon(h, { icon: X, size: 16, color: t.fgMuted })),
                ),
            ),
          ),
      );
  },
});

/**
 * Tap-to-upload drop zone. Native has no drag and drop: a press opens the
 * device's file picker (`pickFiles`, or the application's `DeviceFilePicker`),
 * and the chosen files are checked against `accept` and `maxSize` before they
 * join the list (`multiple`) or replace it.
 */
export function magneticDropZone<M = never>(
  h: ThemedH<M>,
  options: MagneticDropZoneOptions<M> = {},
) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: MagneticDropZoneState.magneticDropZoneProps(options),
    onEmit: { Changed: ({ files }) => options.onFilesChange?.([...files]) },
  });
}
