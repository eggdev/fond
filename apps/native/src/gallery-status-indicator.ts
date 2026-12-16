import * as StatusIndicator from '@repo/design-system/ui/native/status-indicator';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryStatusIndicator<M>(h: ThemedH<M>) {
  return {
    'status-indicator': () =>
      h.view.style({ gap: 24 }).children(
        h.view
          .style({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16 })
          .children(
            ...(['online', 'offline', 'busy', 'away', 'idle'] as const).map((status) =>
              StatusIndicator.statusIndicator(h, { status, showLabel: true }),
            ),
          ),
        h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 24 }).children(
          StatusIndicator.statusIndicator(h, { status: 'online', size: 'sm' }),
          StatusIndicator.statusIndicator(h, { status: 'online', size: 'md', pulse: true }),
          StatusIndicator.statusIndicator(h, {
            status: 'online',
            size: 'lg',
            pulse: true,
            showLabel: true,
          }),
        ),
        h.view
          .style({
            position: 'relative',
            width: 40,
            height: 40,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 20,
            backgroundColor: h.reads.theme.press,
          })
          .children(
            h.text
              .style({ color: h.reads.theme.fg, fontSize: 14, fontWeight: '500' })
              .children('AL'),
            StatusIndicator.avatarStatus(h, { status: 'online' }),
          ),
      ),
  };
}
