import type { AvatarGroupOptions } from '@repo/design-system/ui/avatar-group-options';
import { avatar } from '@repo/design-system/ui/native/avatar';
import { avatarGroup as avatarGroupStyles } from '@repo/design-system/ui/native/styles/avatar-group';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function avatarGroup<M>(h: ThemedH<M>, options: AvatarGroupOptions) {
  const { items, max = 5, size = 'md' } = options;
  const visible = items.slice(0, Math.max(0, max));
  const remaining = items.length - visible.length;
  const uid = h.id('avatar-group', options.key);
  const styles = avatarGroupStyles(h.reads.theme);
  const ring = () =>
    h.view.style({
      position: 'absolute',
      top: -2,
      bottom: -2,
      left: -2,
      right: -2,
      borderRadius: 9999,
      backgroundColor: h.reads.theme.bg,
    });
  return h.view.style(styles.root.view).children(
    visible.map((item, i) =>
      h.view
        .key(String(i))
        .style({ ...styles[size].view, ...(i > 0 && styles.overlap.view) })
        .children(
          ring(),
          avatar(h, {
            key: `${uid}-${i}`,
            src: item.src,
            view: (a) =>
              a
                .root()
                .style(styles[size].view)
                .children(a.image({ alt: item.alt }), a.fallback()?.children(item.fallback ?? '?')),
          }),
        ),
    ),
    remaining > 0 &&
      h.view
        .style({ ...styles[size].view, ...(visible.length > 0 && styles.overlap.view) })
        .children(
          ring(),
          h.view
            .style({ ...styles.overflow.view, ...styles[size].view })
            .children(
              h.text
                .style({ ...styles.overflow.text, ...styles[size].text })
                .children(`+${remaining}`),
            ),
        ),
  );
}
