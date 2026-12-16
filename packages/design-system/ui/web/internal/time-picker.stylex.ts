import * as stylex from '@stylexjs/stylex';

// Web only: a number field without its spin buttons (`[appearance:textfield]`).

export const numberField = stylex.create({
  plain: {
    appearance: 'textfield',
    '::-webkit-inner-spin-button': { appearance: 'none' },
    '::-webkit-outer-spin-button': { appearance: 'none' },
  },
});
