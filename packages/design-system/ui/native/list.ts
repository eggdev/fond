import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { list as listStyles } from '@repo/design-system/ui/native/styles/list';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export const list = <M>(h: ThemedH<M>) => h.view.style(listStyles(h.reads.theme).list.view);
export const listItem = <M>(h: ThemedH<M>) => h.view.style(listStyles(h.reads.theme).item.view);
/** A row of a virtual list, drawing its share of the surrounding List border at the page gutter. */
export const listRow = <M>(h: ThemedH<M>, position: { first: boolean; last: boolean }) =>
  listItem(h).style({
    marginHorizontal: NativeTokens.nativeMetrics.spacing * 4,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderTopWidth: position.first ? 1 : 0,
    borderColor: h.reads.theme.line,
    borderTopLeftRadius: position.first ? NativeTokens.nativeMetrics.radiusSurface : 0,
    borderTopRightRadius: position.first ? NativeTokens.nativeMetrics.radiusSurface : 0,
    borderBottomLeftRadius: position.last ? NativeTokens.nativeMetrics.radiusSurface : 0,
    borderBottomRightRadius: position.last ? NativeTokens.nativeMetrics.radiusSurface : 0,
    backgroundColor: h.reads.theme.surface,
  });
/** The heading row of a list: its text lines up with the text of the list's rows. */
export const listHeader = <M>(h: ThemedH<M>) => h.view.style(listStyles(h.reads.theme).header.view);
/** A note under a list's heading, lined up with the text of the list's rows. */
export const listNote = <M>(h: ThemedH<M>) => {
  const { note } = listStyles(h.reads.theme);
  return h.text.style({ ...note.view, ...note.text });
};
