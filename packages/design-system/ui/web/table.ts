import type {
  SurfacePartOptions,
  TableCellOptions,
  TableRowOptions,
} from '@repo/design-system/ui/options';
import { table as tableStyles } from '@repo/design-system/ui/styles/table';
import * as stylex from '@stylexjs/stylex';
import { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

/** A table: give it `label` as its accessible name, or a caption row. A wide table scrolls sideways. */
export function table<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.table
    .attr('aria-label', options.label)
    .class(stylex.props(tableStyles.root).className, options.className)
    .forward((node) => h.div.class(stylex.props(tableStyles.wrap).className).children(node));
}
export function tableHeader<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.thead.class(options.className);
}
export function tableBody<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.tbody.class(options.className).forward((body) => {
    const node = View.build(body, []);
    const last = node.children.findLastIndex(
      (child) => child._tag === 'Element' && child.tag === 'tr',
    );
    return {
      ...node,
      children: node.children.map((child, index) =>
        index === last && child._tag === 'Element'
          ? {
              ...child,
              attrs: {
                ...child.attrs,
                class: [child.attrs['class'], stylex.props(tableStyles.last).className]
                  .filter(Boolean)
                  .join(' '),
              },
            }
          : child,
      ),
    };
  });
}
export function tableFooter<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.tfoot.class(stylex.props(tableStyles.footer).className, options.className);
}
export function tableRow<M>(h: Html.H<M>, options: TableRowOptions = {}) {
  return h.tr
    .attr('data-state', options.selected ? 'selected' : undefined)
    .class(
      stylex.props(tableStyles.row, options.selected && tableStyles.selected).className,
      options.className,
    );
}
export function tableHead<M>(h: Html.H<M>, options: TableCellOptions = {}) {
  return h.th
    .attr('colspan', options.colSpan?.toString())
    .class(
      stylex.props(tableStyles.head, options.checkbox && tableStyles.checkbox).className,
      options.className,
    );
}
export function tableCell<M>(h: Html.H<M>, options: TableCellOptions = {}) {
  return h.td
    .attr('colspan', options.colSpan?.toString())
    .class(
      stylex.props(tableStyles.cell, options.checkbox && tableStyles.checkbox).className,
      options.className,
    );
}
export function tableCaption<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.caption.class(stylex.props(tableStyles.caption).className, options.className);
}
