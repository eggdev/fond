import * as stylex from '@stylexjs/stylex';

/**
 * The web half of the phone input: the country list's shadow, as the source
 * draws it (a soft drop and a hairline), and the truncated country name.
 */
export const phoneInputWeb = stylex.create({
  list: { boxShadow: '0 0.25rem 1rem 0 rgb(0 0 0 / 8%), 0 0 0 0.0625rem rgb(0 0 0 / 4%)' },
  name: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
});
