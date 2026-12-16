import type { CodeBlockOptions } from '@repo/design-system/ui/code-block-options';
import { copyButton } from '@repo/design-system/ui/native/copy-button';
import { codeBlock as codeBlockStyles } from '@repo/design-system/ui/native/styles/code-block';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** A code listing with an optional filename and language header, optional line numbers, and a copy button. */
export const codeBlock = <M>(h: ThemedH<M>, options: CodeBlockOptions<M>) => {
  const s = codeBlockStyles(h.reads.theme);
  const lines = options.code.split('\n');
  const root = h.view.style(s.root.view);
  return (
    options.className === undefined ? root : root.prop('className', options.className)
  ).children(
    !(options.filename === undefined && options.language === undefined) &&
      h.view
        .style(s.header.view)
        .children(
          h.text.children(options.filename ?? ''),
          options.language !== undefined && h.text.children(options.language),
        ),
    h.view.style(s.pre.view).children(
      options.showLineNumbers === true
        ? lines.map((line, index) =>
            h.view
              .key(String(index))
              .style(s.line.view)
              .children(
                h.text.style(s.number.text).children(String(index + 1)),
                h.text.style(s.pre.text).children(line),
              ),
          )
        : h.text.style(s.pre.text).children(options.code),
    ),
    copyButton(h, {
      key: `${options.key ?? 'code'}-copy`,
      value: options.code,
      label: options.copyLabel ?? 'Copy',
      ...(options.onCopy === undefined ? {} : { onClick: options.onCopy }),
      ...(options.writeText === undefined ? {} : { writeText: options.writeText }),
    }),
  );
};
