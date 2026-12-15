import type { CodeBlockOptions } from '@repo/design-system/ui/code-block-options';
import { codeBlock as codeBlockStyles } from '@repo/design-system/ui/styles/code-block';
import { copyButton } from '@repo/design-system/ui/web/copy-button';
import { codeBlockWeb } from '@repo/design-system/ui/web/internal/code-block.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/** A code listing with an optional filename and language header, optional line numbers, and a copy button. */
export const codeBlock = <M>(h: Html.H<M>, options: CodeBlockOptions<M>) => {
  const lines = options.code.split('\n');
  return h.div.class(stylex.props(codeBlockStyles.root).className, options.className).children(
    !(options.filename === undefined && options.language === undefined) &&
      h.div
        .class(stylex.props(codeBlockStyles.header).className)
        .children(
          h.span.children(options.filename ?? ''),
          options.language !== undefined && h.span.children(options.language),
        ),
    h.pre
      .attrs({
        tabindex: '0',
        role: 'region',
        'aria-label': options.filename ?? options.language ?? options.label ?? 'Code',
      })
      .class(stylex.props(codeBlockStyles.pre, codeBlockWeb.focus).className)
      .children(
        h.code.children(
          options.showLineNumbers === true
            ? lines.map((line, index) =>
                h.span
                  .key(String(index))
                  .class(stylex.props(codeBlockStyles.line).className)
                  .children(
                    h.span
                      .class(stylex.props(codeBlockStyles.number).className)
                      .children(String(index + 1)),
                    h.span.children(line),
                  ),
              )
            : options.code,
        ),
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
