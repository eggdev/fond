import { color, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** The loading, error and empty bodies of an analytics block, under its header. */
export const blockAnalytics = stylex.create({
  /** Laid over the block chrome header: the controls wrap under the title on a phone. */
  header: { flexWrap: 'wrap', rowGap: space[3] },
  headerLead: { flexGrow: 1, flexBasis: 'calc(var(--spacing) * 60)' },
  body: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[3],
    paddingInline: space[5],
    paddingBlock: space[5],
  },
  error: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: space[3],
    paddingInline: space[5],
    paddingBlock: space[5],
  },
});

/** A series' mark at its slot's fill strength: `data-1-fill` to `data-9-fill`. */
export const dataFill = stylex.create({
  1: { backgroundColor: color.data1Fill },
  2: { backgroundColor: color.data2Fill },
  3: { backgroundColor: color.data3Fill },
  4: { backgroundColor: color.data4Fill },
  5: { backgroundColor: color.data5Fill },
  6: { backgroundColor: color.data6Fill },
  7: { backgroundColor: color.data7Fill },
  8: { backgroundColor: color.data8Fill },
  9: { backgroundColor: color.data9Fill },
});
