import { screen as screenStyles } from '@repo/design-system/ui/styles/screen';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export const screen = <M>(h: Html.H<M>) => h.main.class(stylex.props(screenStyles.root).className);
