import { codeLines } from '@repo/design-system/ui/aicss-code-block-options';
import type { AiCssCodeBlockOptions } from '@repo/design-system/ui/aicss-code-block-options';
import { copyButton } from '@repo/design-system/ui/native/copy-button';
import { aicssCodeBlock } from '@repo/design-system/ui/native/styles/aicss-code-block';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** A code listing with line numbers, its language, and a button that copies the code. */
export const aiCssCodeBlock = <M>(h: ThemedH<M>, options: AiCssCodeBlockOptions) => {
  const s = aicssCodeBlock(h.reads.theme);
  const root = h.view.style(s.root.view);
  return (
    options.className === undefined ? root : root.prop('className', options.className)
  ).children(
    h.view.style(s.head.view).children(
      h.text.style(s.lang.text).children(options.lang),
      copyButton(h, {
        key: `${options.key ?? 'code'}-copy`,
        value: options.code,
        label: 'Copy code',
        timeout: 1200,
        ...(options.writeText === undefined ? {} : { writeText: options.writeText }),
      }),
    ),
    h.view
      .style(s.body.view)
      .children(
        codeLines(options.code).map((line) =>
          h.view
            .key(line.number)
            .style(s.row.view)
            .children(
              h.text.style(s.number.text).children(line.number),
              h.text.style(s.code.text).children(line.text),
            ),
        ),
      ),
  );
};
