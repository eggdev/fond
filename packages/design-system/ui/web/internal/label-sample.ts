import { labelSample } from '@repo/design-system/ui/web/internal/label-sample.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/** A bare email input for a `Label` to name, as the source's label demo draws it. */
export const labelSampleInput = <M>(h: Html.H<M>, id: string) =>
  h.input
    .id(id)
    .attrs({ type: 'email', placeholder: 'you@example.com' })
    .class(stylex.props(labelSample.input).className);

/** A bare disabled checkbox for a disabled `Label` to name. */
export const labelSampleCheckbox = <M>(h: Html.H<M>, id: string) =>
  h.input
    .id(id)
    .attrs({ type: 'checkbox', disabled: '' })
    .class(stylex.props(labelSample.checkbox).className);
