import { codeLines } from '@repo/design-system/ui/aicss-code-block-options';
import type { AiCssCodeBlockOptions } from '@repo/design-system/ui/aicss-code-block-options';
import { aicssCodeBlock } from '@repo/design-system/ui/styles/aicss-code-block';
import { copyButton } from '@repo/design-system/ui/web/copy-button';
import { aicssCodeBlockWeb } from '@repo/design-system/ui/web/internal/aicss-code-block.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/** A code listing with line numbers, its language, and a button that copies the code. */
export const aiCssCodeBlock = <M>(h: Html.H<M>, options: AiCssCodeBlockOptions) =>
  h.div.class(stylex.props(aicssCodeBlock.root).className, options.className).children(
    h.div.class(stylex.props(aicssCodeBlock.head).className).children(
      h.span.class(stylex.props(aicssCodeBlock.lang).className).children(options.lang),
      copyButton(h, {
        key: `${options.key ?? 'code'}-copy`,
        value: options.code,
        label: 'Copy code',
        timeout: 1200,
        ...(options.writeText === undefined ? {} : { writeText: options.writeText }),
      }),
    ),
    h.div.class(stylex.props(aicssCodeBlock.body).className).children(
      codeLines(options.code).map((line) =>
        h.div
          .key(line.number)
          .class(stylex.props(aicssCodeBlock.row).className)
          .children(
            h.span
              .class(stylex.props(aicssCodeBlock.number, aicssCodeBlockWeb.number).className)
              .children(line.number),
            h.code
              .class(stylex.props(aicssCodeBlock.code, aicssCodeBlockWeb.code).className)
              .children(line.text),
          ),
      ),
    ),
  );
