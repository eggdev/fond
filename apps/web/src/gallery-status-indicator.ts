import * as StatusIndicator from '@repo/design-system/ui/web/status-indicator';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const layout = stylex.create({
  column: { display: 'flex', flexDirection: 'column', gap: 24 },
  row: { display: 'flex', alignItems: 'center', gap: 24 },
  wrap: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 16 },
  avatar: {
    position: 'relative',
    display: 'flex',
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '50%',
    backgroundColor: 'var(--press)',
    fontSize: 14,
    fontWeight: 500,
  },
});
export function galleryStatusIndicator<M>(h: Html.H<M>) {
  return {
    'status-indicator': () =>
      h.div.class(stylex.props(layout.column).className).children(
        h.div
          .class(stylex.props(layout.wrap).className)
          .children(
            ...(['online', 'offline', 'busy', 'away', 'idle'] as const).map((status) =>
              StatusIndicator.statusIndicator(h, { status, showLabel: true }),
            ),
          ),
        h.div.class(stylex.props(layout.row).className).children(
          StatusIndicator.statusIndicator(h, { status: 'online', size: 'sm' }),
          StatusIndicator.statusIndicator(h, { status: 'online', size: 'md', pulse: true }),
          StatusIndicator.statusIndicator(h, {
            status: 'online',
            size: 'lg',
            pulse: true,
            showLabel: true,
          }),
        ),
        h.span
          .class(stylex.props(layout.avatar).className)
          .children('AL', StatusIndicator.avatarStatus(h, { status: 'online' })),
      ),
  };
}
