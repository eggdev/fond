import { table as tableStyles } from '@repo/design-system/ui/native/styles/table';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type {
  SurfacePartOptions,
  TableCellOptions,
  TableRowOptions,
} from '@repo/design-system/ui/options';
import { View } from 'effect/ui';

/** A table: give it `label` as its accessible name, or a caption row. */
export function table<M>(h: ThemedH<M>, options: SurfacePartOptions = {}) {
  return h.view
    .prop('role', 'table')
    .prop('accessibilityLabel', options.label)
    .style({ minWidth: '100%' })
    .forward((root) => {
      const node = View.build(root, []);
      const caption = node.children.filter(
        (child) => child._tag === 'Element' && child.props['role'] === 'note',
      );
      const rows = node.children.filter((child) => !caption.includes(child));
      return h.scroll
        .horizontal()
        .contentContainerStyle({ flexGrow: 1 })
        .children({ ...node, children: [...rows, ...caption] });
    });
}
export function tableHeader<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  return h.view.prop('role', 'rowgroup');
}
export function tableBody<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  return h.view.prop('role', 'rowgroup').forward((body) => {
    const node = View.build(body, []);
    return {
      ...node,
      children: node.children.map((child, index) =>
        child._tag === 'Element' && index === node.children.length - 1
          ? { ...child, props: { ...child.props, borderBottomWidth: 0 } }
          : child,
      ),
    };
  });
}
function footerText<M, R>(node: View.Node<M, R>, color: string): View.Node<M, R> {
  if (node._tag !== 'Element') {
    return node;
  }
  return {
    ...node,
    props: node.tag === 'text' ? { ...node.props, color, fontWeight: '500' } : node.props,
    children: node.children.map((child) => footerText(child, color)),
  };
}
export function tableFooter<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  const styles = tableStyles(h.reads.theme);
  return h.view
    .prop('role', 'rowgroup')
    .style(styles.footer.view)
    .forward((footer) => {
      const node = View.build(footer, []);
      return {
        ...node,
        children: node.children.map((child) => footerText(child, styles.footer.text.color)),
      };
    });
}
export function tableRow<M>(h: ThemedH<M>, options: TableRowOptions = {}) {
  const styles = tableStyles(h.reads.theme);
  return h.view
    .prop('role', 'row')
    .prop('accessibilityState', { selected: options.selected ?? false })
    .style({
      ...styles.row.view,
      ...(options.selected && styles.selected.view),
      flexDirection: 'row',
    });
}
function cell<M>(h: ThemedH<M>, options: TableCellOptions, head: boolean) {
  const styles = tableStyles(h.reads.theme);
  const style = head ? styles.head : styles.cell;
  return h.text
    .style({ color: h.reads.theme.fg, ...styles.root.text, ...style.text })
    .forward((text) =>
      h.view
        .prop('role', head ? 'columnheader' : 'cell')
        .style({
          ...style.view,
          ...(options.checkbox && styles.checkbox.view),
          minWidth: (options.colSpan ?? 1) * 80,
          flexGrow: options.colSpan ?? 1,
          flexBasis: 0,
          justifyContent: 'center',
        })
        .children(text),
    );
}
export function tableHead<M>(h: ThemedH<M>, options: TableCellOptions = {}) {
  return cell(h, options, true);
}
export function tableCell<M>(h: ThemedH<M>, options: TableCellOptions = {}) {
  return cell(h, options, false);
}
export function tableCaption<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  const styles = tableStyles(h.reads.theme).caption;
  return h.text.prop('role', 'note').style({ ...styles.view, ...styles.text });
}
