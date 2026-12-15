import { list as listStyles } from '@repo/design-system/ui/styles/list';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export const list = <M>(h: Html.H<M>) => h.ul.class(stylex.props(listStyles.list).className);
export const listItem = <M>(h: Html.H<M>) => h.li.class(stylex.props(listStyles.item).className);
export const listHeader = <M>(h: Html.H<M>) =>
  h.div.class(stylex.props(listStyles.header).className);
export const listNote = <M>(h: Html.H<M>) => h.p.class(stylex.props(listStyles.note).className);
