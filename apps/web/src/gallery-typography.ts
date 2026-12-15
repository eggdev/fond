import { kbd } from '@repo/design-system/ui/web/kbd';
import * as Typography from '@repo/design-system/ui/web/typography';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const layout = stylex.create({
  type: { display: 'flex', flexDirection: 'column' },
  kbd: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    color: 'var(--fg-muted)',
    fontSize: 14,
  },
  keys: { fontSize: 16 },
  row: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8 },
});
export function galleryTypography<M>(h: Html.H<M>) {
  return {
    kbd: () =>
      h.div
        .class(stylex.props(layout.kbd).className)
        .children(
          h.div
            .class(stylex.props(layout.row).className)
            .children(
              kbd(h).children('⌘'),
              kbd(h).children('K'),
              h.span.children('Open the command menu'),
            ),
          h.div
            .class(stylex.props(layout.row).className)
            .children(
              kbd(h).children('Shift'),
              kbd(h).children('Enter'),
              kbd(h, { className: stylex.props(layout.keys).className }).children('Esc'),
            ),
        ),
    typography: () =>
      h.div
        .class(stylex.props(layout.type).className)
        .children(
          Typography.h1(h).children('The Great Gatsby'),
          Typography.h2(h).children('The People of the Valley'),
          Typography.h3(h).children('Chapter One'),
          Typography.h4(h).children('Who gets the best'),
          Typography.p(h).children(
            "The king's ransom was paid in full, and the road was quiet for a time.",
          ),
          Typography.blockquote(h).children(
            '"After all," said the old woman, "the road remembers everyone."',
          ),
          Typography.lead(h).children('A modal dialog that is open and waiting for a reply.'),
          Typography.large(h).children('Are you absolutely sure?'),
          Typography.small(h).children('Email address'),
          Typography.muted(h).children('Enter your email address.'),
          Typography.p(h).children(
            'Run ',
            Typography.inlineCode(h).children('bun run dev'),
            ' to start the server.',
          ),
          Typography.code(h).children('const greeting = "hello"\nconsole.log(greeting)'),
        ),
  };
}
