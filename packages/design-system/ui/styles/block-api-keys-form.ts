import { color, font, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const text12 = 'calc(var(--spacing) * 3)';
const text14 = 'calc(var(--spacing) * 3.5)';
const gap1p5 = 'calc(var(--spacing) * 1.5)';
const gap2p5 = 'calc(var(--spacing) * 2.5)';
const radiusMd = 'calc(var(--spacing) * 1.6)';

const body = {
  margin: 0,
  fontFamily: font.sans,
  fontSize: text14,
  lineHeight: space[5],
} as const;

const small = {
  margin: 0,
  fontFamily: font.sans,
  fontSize: text12,
  lineHeight: space[4],
} as const;

const ruleAbove = {
  borderWidth: 0,
  borderTopWidth: 1,
  borderStyle: 'solid',
  borderColor: color.line,
} as const;

/** The rest of the styles of the block: the form, the secret and the copy button. */
export const blockApiKeysForm = stylex.create({
  confirm: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: space[2] },
  revokeNow: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.danger,
    backgroundColor: color.danger,
    color: color.cardFg,
  },
  form: {
    ...ruleAbove,
    display: 'flex',
    flexDirection: 'column',
    gap: space[5],
    paddingInline: space[5],
    paddingBlock: space[5],
  },
  formTop: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-start',
    columnGap: space[6],
  },
  nameCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[2],
    minWidth: 0,
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
  },
  envCol: { display: 'flex', flexDirection: 'column', gap: space[2] },
  fieldLabel: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: text14,
    lineHeight: space[5],
    fontWeight: weight.medium,
    color: color.fg,
  },
  nameInput: { height: space[10], fontSize: text.body, lineHeight: space[6] },
  errorText: { ...small, color: color.errorFg },
  fieldset: { display: 'flex', flexDirection: 'column', gap: space[3] },
  scopeGrid: { display: 'flex', flexDirection: 'column', gap: space[4] },
  scope: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: gap2p5,
  },
  scopeText: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    gap: 'calc(var(--spacing) * 0.5)',
  },
  scopeId: {
    margin: 0,
    fontFamily: font.mono,
    fontSize: text12,
    lineHeight: space[4],
    fontWeight: weight.medium,
    color: color.fg,
  },
  scopeNote: { ...small, color: color.fgMuted },
  checkbox: { marginTop: 'calc(var(--spacing) * 0.5)' },
  actions: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: space[2],
  },
  reveal: {
    ...ruleAbove,
    display: 'flex',
    flexDirection: 'column',
    gap: space[3],
    paddingInline: space[5],
    paddingBlock: space[5],
  },
  revealTitle: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    margin: 0,
    fontFamily: font.sans,
    fontSize: text14,
    lineHeight: space[5],
    fontWeight: weight.semibold,
    color: color.fg,
  },
  revealText: { ...body, color: color.fgMuted },
  revealEnd: { display: 'flex', flexDirection: 'row', justifyContent: 'flex-end' },
  code: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    height: space[11],
    paddingLeft: space[3],
    paddingRight: gap1p5,
    borderRadius: space[2],
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.bg,
  },
  codeText: {
    margin: 0,
    minWidth: 0,
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    fontFamily: font.mono,
    fontSize: text14,
    lineHeight: space[5],
    color: color.fg,
  },
  copy: {
    display: 'inline-flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    gap: gap1p5,
    height: space[8],
    paddingInline: space[2],
    borderRadius: radiusMd,
    backgroundColor: color.transparent,
    fontFamily: font.sans,
    fontSize: text12,
    lineHeight: space[4],
    fontWeight: weight.medium,
    color: color.fgMuted,
  },
});

/** What native does differently in these. */
export const blockApiKeysFormNative = stylex.create({
  formTop: { flexDirection: 'column', rowGap: space[4] },
  nameCol: { flexGrow: 0, flexBasis: 'auto' },
  confirm: { flexWrap: 'wrap' },
});
