import { Animation } from '@effect/ui-native/kit';
import type {
  AvatarStatusOptions,
  StatusIndicatorOptions,
} from '@repo/design-system/ui/avatar-options';
import { statusIndicator as statusIndicatorStyles } from '@repo/design-system/ui/native/styles/status-indicator';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const ping = {
  config: {
    ...Animation.timing({ duration: 1000, easing: (t) => 1 - (1 - Math.min(1, t / 0.75)) ** 3 })
      .config,
    iterations: -1,
  },
};
const labels = {
  online: 'Online',
  offline: 'Offline',
  busy: 'Busy',
  away: 'Away',
  idle: 'Idle',
} as const;

export function statusIndicator<M>(h: ThemedH<M>, options: StatusIndicatorOptions) {
  const s = statusIndicatorStyles(h.reads.theme);
  const size = options.size ?? 'md';
  const pulse = options.pulse && options.status === 'online' && !h.reads.theme.reducedMotion;
  return h.view.style(s.root.view).children(
    h.view
      .style({ ...s.dot.view, ...s[size].view, ...s[options.status].view, overflow: 'visible' })
      .children(
        pulse &&
          h.view
            .pipe(
              Animation.style({ opacity: 0, transform: [{ scale: 2 }] }, ping, {
                opacity: 0.75,
                transform: [{ scale: 1 }],
              }),
            )
            .style({
              position: 'absolute',
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              borderRadius: 9999,
              backgroundColor: h.reads.theme.statusOnline,
            }),
      ),
    options.showLabel && h.text.style(s.label.text).children(labels[options.status]),
  );
}

export function avatarStatus<M>(h: ThemedH<M>, options: AvatarStatusOptions) {
  const s = statusIndicatorStyles(h.reads.theme);
  return h.view.style({ ...s.avatar.view, ...s[options.status].view });
}
