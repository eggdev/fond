import type { MagneticDropZoneOptions } from '@repo/design-system/ui/magnetic-drop-zone-options';
import * as MagneticDropZoneState from '@repo/design-system/ui/magnetic-drop-zone-state';
import { studioKit } from '@repo/design-system/ui/styles/studio-kit';
import { icon } from '@repo/design-system/ui/web/icon';
import { studioKitWeb } from '@repo/design-system/ui/web/internal/studio-kit.stylex';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import { Html, HtmlFiles } from 'effect/ui/html';
import { Check, Upload, X } from 'lucide';

const Control = Html.component(MagneticDropZoneState.magneticDropZoneSpec).make({
  init: MagneticDropZoneState.magneticDropZoneState.init,
  update: {
    ...MagneticDropZoneState.magneticDropZoneState.update,
    Pressed: ($) =>
      $.props.disabled
        ? $.model
        : $.run(
            HtmlFiles.pick(
              (picked) => MagneticDropZoneState.DropMessage.Dropped({ files: picked.files }),
              {
                accept: MagneticDropZoneState.acceptTokens($.props.accept),
                multiple: $.props.multiple,
              },
            ),
          ),
  },
  view: (h, model) => {
    const { disabled, title, hint, className } = h.props;
    const id = h.id('magnetic-drop-zone');
    const count = model.files.length;
    const { lean } = model;
    return h.div
      .class(stylex.props(studioKit.dropRoot).className, className)
      .attrs({ role: 'group', 'aria-label': title })
      .children(
        h.div
          .class(
            stylex.props(
              studioKit.dropZone,
              studioKitWeb.zone,
              model.dragging && studioKit.dropZoneActive,
              model.dragging && studioKitWeb.zoneActive,
              disabled && studioKit.dropZoneDisabled,
              disabled && studioKitWeb.zoneDisabled,
            ).className,
          )
          .attrs({
            role: 'button',
            tabindex: disabled ? '-1' : '0',
            'aria-disabled': disabled ? 'true' : undefined,
            'aria-describedby': `${id}-errors`,
            'data-dragging': model.dragging ? 'true' : undefined,
          })
          .style({
            '--lean-x': `${lean.x}px`,
            '--lean-y': `${lean.y}px`,
            '--lean-scale': String(lean.scale),
          })
          .dropTarget({ accepts: ['Files'], dropEffect: 'copy' })
          .on('dragenter', MagneticDropZoneState.DropMessage.DraggedOver())
          .on('dragover', ({ x, y, width, height }) =>
            MagneticDropZoneState.DropMessage.DragMoved({ x, y, width, height }),
          )
          .on('dragleave', MagneticDropZoneState.DropMessage.DragLeft())
          .on('drop', ({ files }) => MagneticDropZoneState.DropMessage.Dropped({ files }))
          .on('click', MagneticDropZoneState.DropMessage.Pressed())
          .on(
            'keydown',
            ({ key }) =>
              key === 'Enter' || key === ' '
                ? MagneticDropZoneState.DropMessage.Pressed()
                : undefined,
            { preventDefault: true },
          )
          .children(
            h.span
              .class(stylex.props(studioKit.dropBadge).className)
              .children(icon(h, { icon: count > 0 ? Check : Upload, size: 20 })),
            h.span.class(stylex.props(studioKit.dropCopy).className).children(
              count > 0 && h.span.class(stylex.props(a11y.hidden).className).children(`${title}. `),
              h.span
                .class(stylex.props(studioKit.dropTitle).className)
                .children(count > 0 ? `${count} ${count === 1 ? 'file' : 'files'} ready` : title),
              h.span.class(stylex.props(a11y.hidden).className).children(' '),
              h.span
                .attrs({ id: `${id}-help` })
                .class(stylex.props(studioKit.dropHint).className)
                .children(hint),
            ),
          ),
        h.div
          .attrs({ id: `${id}-errors`, role: 'status', 'aria-live': 'polite' })
          .class(stylex.props(studioKit.dropError).className)
          .children(model.error),
        count > 0 &&
          h.ul
            .attrs({ 'aria-label': 'Added files' })
            .class(stylex.props(studioKit.fileList, studioKitWeb.listReset).className)
            .children(
              model.files.map((file, index) =>
                h.li
                  .key(`${index}-${file.name}`)
                  .class(stylex.props(studioKit.fileRow).className)
                  .children(
                    h.span
                      .class(stylex.props(studioKit.fileKind).className)
                      .children(MagneticDropZoneState.fileKind(file)),
                    h.span
                      .class(stylex.props(studioKit.fileName, studioKitWeb.name).className)
                      .children(file.name),
                    h.span
                      .class(stylex.props(studioKit.fileSize, studioKitWeb.tabular).className)
                      .children(MagneticDropZoneState.formatBytes(file.size)),
                    h.button
                      .attrs({ type: 'button', 'aria-label': `Remove ${file.name}` })
                      .class(stylex.props(studioKit.fileRemove, studioKitWeb.remove).className)
                      .on('click', MagneticDropZoneState.DropMessage.Removed({ index }))
                      .children(icon(h, { icon: X, size: 16 })),
                  ),
              ),
            ),
      );
  },
});

/**
 * A dashed panel that leans toward a file dragged over it, lights its border,
 * and takes the files on drop. Clicking it, or pressing Enter or Space on it,
 * opens the file chooser. Files are checked against `accept` and `maxSize`:
 * the first problem is read out under the panel and the list stays as it was.
 *
 * ```ts
 * MagneticDropZone(h, { key: 'attachments', accept: 'image/*,.pdf', maxSize: 5 * 1024 * 1024 })
 * ```
 */
export function magneticDropZone<M = never>(
  h: Html.H<M>,
  options: MagneticDropZoneOptions<M, File> = {},
) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: MagneticDropZoneState.magneticDropZoneProps(options),
    onEmit: {
      Changed: ({ files }) =>
        options.onFilesChange?.(files.filter((file): file is File => file instanceof File)),
    },
  });
}
