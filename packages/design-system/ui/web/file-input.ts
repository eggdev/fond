import type { FileInputOptions } from '@repo/design-system/ui/file-input-options';
import * as FileInputState from '@repo/design-system/ui/file-input-state';
import { fileInput as fileInputStyles } from '@repo/design-system/ui/styles/file-input';
import { icon } from '@repo/design-system/ui/web/icon';
import { FileZone } from '@repo/design-system/ui/web/internal/file-input-zone';
import { fileInputWeb } from '@repo/design-system/ui/web/internal/file-input.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { FileText, Upload, X } from 'lucide';

const Control = Html.component(FileInputState.fileInputSpec).make({
  ...FileInputState.fileInputState,
  view: (h, model) => {
    const { accept, multiple, disabled, maxSize, className, attrs } = h.props;
    return h.div
      .class(stylex.props(fileInputStyles.root).className, className)
      .attrs({ role: 'group', ...attrs })
      .children(
        h.div
          .class(
            stylex.props(
              fileInputStyles.zone,
              fileInputWeb.zone,
              model.isDragging && fileInputWeb.dragging,
              disabled && fileInputStyles.disabled,
            ).className,
          )
          .attrs({
            role: 'button',
            tabindex: disabled ? '-1' : '0',
            'aria-disabled': disabled ? 'true' : undefined,
          })
          .onMount(FileZone({ disabled }))
          .children(
            h.div
              .class(
                stylex.props(fileInputStyles.badge, disabled && fileInputStyles.disabledText)
                  .className,
              )
              .children(icon(h, { icon: Upload, size: 20 })),
            h.div
              .class(stylex.props(fileInputStyles.copy).className)
              .children(
                h.p
                  .class(
                    stylex.props(fileInputStyles.title, disabled && fileInputStyles.disabledText)
                      .className,
                  )
                  .children(h.props.prompt),
                accept &&
                  h.p
                    .class(
                      stylex.props(fileInputStyles.hint, disabled && fileInputStyles.disabledText)
                        .className,
                    )
                    .children(accept),
                maxSize !== undefined &&
                  h.p
                    .class(
                      stylex.props(fileInputStyles.hint, disabled && fileInputStyles.disabledText)
                        .className,
                    )
                    .children(FileInputState.maxSizeLabel(maxSize)),
              ),
            h.input
              .class(stylex.props(fileInputWeb.hidden).className)
              .attrs({
                type: 'file',
                accept,
                multiple: multiple ? '' : undefined,
                tabindex: '-1',
                'aria-hidden': 'true',
              })
              .disabled(disabled),
          ),
        model.files.length > 0 &&
          h.div.class(stylex.props(fileInputStyles.list).className).children(
            model.files.map((file, index) =>
              h.div
                .key(String(index))
                .class(stylex.props(fileInputStyles.row).className)
                .children(
                  h.span
                    .class(stylex.props(fileInputStyles.rowIcon).className)
                    .children(icon(h, { icon: FileText, size: 16 })),
                  h.div
                    .class(stylex.props(fileInputStyles.rowText).className)
                    .children(
                      h.p
                        .class(stylex.props(fileInputStyles.name, fileInputWeb.name).className)
                        .children(file.name),
                      h.p
                        .class(stylex.props(fileInputStyles.size).className)
                        .children(FileInputState.fileSize(file.size)),
                    ),
                  h.button
                    .attrs({ type: 'button', 'aria-label': `Remove ${file.name}` })
                    .class(stylex.props(fileInputStyles.remove).className)
                    .on('click', FileInputState.FileMessage.Removed({ index }))
                    .children(icon(h, { icon: X, size: 16 })),
                ),
            ),
          ),
      );
  },
});

/**
 * Drag-and-drop file upload. Clicking the zone opens the browser's chooser;
 * dropped or chosen files join the list (`multiple`) or replace it, and files
 * over `maxSize` are left out.
 *
 * ```ts
 * FileInput(h, { key: 'docs', multiple: true, accept: '.pdf', maxSize: 5 * 1024 * 1024 })
 * ```
 */
export function fileInput<M>(h: Html.H<M>, options: FileInputOptions<M, File> = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.accept === undefined ? {} : { accept: options.accept }),
      multiple: options.multiple === true,
      prompt: options.labels?.prompt ?? 'Click to upload or drag and drop',
      disabled: options.disabled === true,
      ...(options.maxSize === undefined ? {} : { maxSize: options.maxSize }),
      ...(options.className === undefined ? {} : { className: options.className }),
      attrs: options.attrs ?? {},
    },
    onEmit: {
      Changed: ({ files }) =>
        options.onFileChange?.(files.filter((file): file is File => file instanceof File)),
    },
  });
}
