import type { ScreenOptions } from '@repo/design-system/ui/screen-options';
import { screen as screenStyles } from '@repo/design-system/ui/styles/screen';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export const screen = <M>(h: Html.H<M>, _options: ScreenOptions = {}) =>
  h.main.class(stylex.props(screenStyles.root).className);
