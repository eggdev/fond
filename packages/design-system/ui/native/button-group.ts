import { joinedEdges } from '@repo/design-system/ui/button-group-parts';
import { buttonGroup as buttonGroupStyles } from '@repo/design-system/ui/native/styles/button-group';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { ButtonGroupOptions, SurfacePartOptions } from '@repo/design-system/ui/options';
import { View } from 'effect/ui';

export function buttonGroup<M>(h: ThemedH<M>, options: ButtonGroupOptions = {}) {
  const vertical = options.orientation === 'vertical';
  const attached = options.attached ?? true;
  const styles = buttonGroupStyles(h.reads.theme);
  const root = h.view.prop('role', 'group').style({
    ...styles.frame.view,
    ...(vertical ? styles.vertical : styles.horizontal).view,
    ...(attached ? styles.attached : styles.detached).view,
  });
  if (!attached) {
    return root;
  }
  return root.forward((group) => {
    const element = View.build(group, []);
    return {
      ...element,
      children: element.children.map((child, index) => {
        if (child._tag !== 'Element') {
          return child;
        }
        const { first, last, overlap } = joinedEdges(vertical, index, element.children.length);
        return {
          ...child,
          props: {
            ...child.props,
            ...styles.square.view,
            ...(first && styles[first].view),
            ...(last && styles[last].view),
            ...(overlap && styles[overlap].view),
          },
        };
      }),
    };
  });
}
export function buttonGroupItem<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  return h.view.style({ display: 'contents' });
}
