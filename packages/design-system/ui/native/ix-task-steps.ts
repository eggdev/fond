import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type {
  IxTaskStepsOptions,
  IxTaskStepStatus,
} from '@repo/design-system/ui/ix-task-steps-options';
import * as IxTaskStepsState from '@repo/design-system/ui/ix-task-steps-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { ixTaskSteps as ixTaskStepsStyles } from '@repo/design-system/ui/native/styles/ix-task-steps';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, CircleDashed, X } from 'lucide';

function statusCell<M>(
  h: ThemedH<M>,
  status: IxTaskStepStatus,
  styles: ReturnType<typeof ixTaskStepsStyles>,
) {
  const { theme } = h.reads;
  if (status === 'done') {
    return h.view
      .style({ ...styles.cell.view, ...styles.cellDone.view })
      .children(icon(h, { icon: Check, size: 11, strokeWidth: 2.5, color: theme.successFg }));
  }
  if (status === 'error') {
    return h.view
      .style({ ...styles.cell.view, ...styles.cellError.view })
      .children(icon(h, { icon: X, size: 11, strokeWidth: 2.5, color: theme.errorFg }));
  }
  if (status === 'active') {
    return h.view
      .style({ ...styles.cell.view, ...styles.cellActive.view })
      .children(icon(h, { icon: CircleDashed, size: 12, strokeWidth: 2.25, color: theme.fgMuted }));
  }
  return h.view.style(styles.cell.view).children(h.view.style(styles.dot.view));
}

const IxTaskStepsControl = Native.component({
  ...IxTaskStepsState.ixTaskStepsSpec,
  events: IxTaskStepsState.ixTaskStepsEvents,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => ({ spoken: '' }),
  update: {
    Spoke: ($, { sentence }) =>
      $.model.spoken === sentence ? $.model : $.evolve({ spoken: sentence }),
    Toggled: ($, { id, index }) =>
      $.emit(IxTaskStepsState.ixTaskStepsEvents.StepToggled({ id, index })),
  },
  subscriptions: ({ model, props }) => {
    const { sentence } = IxTaskStepsState.deriveIxTaskSteps(props);
    return IxTaskStepsState.ixTaskStepsSubscriptions(model, sentence);
  },
  view: (h) => {
    const { steps, current, failed, interactive, label, className } = h.props;
    const { rows } = IxTaskStepsState.deriveIxTaskSteps({ steps, current, failed });
    const styles = ixTaskStepsStyles(h.reads.theme);

    const root = h.view.prop('accessibilityLabel', label).style(styles.root.view);
    return (className === undefined ? root : root.prop('className', className)).children(
      h.view.style(styles.list.view).children(
        rows.map((row, index) => {
          const labelStyle = {
            ...styles.label.view,
            ...styles.label.text,
            ...(row.status === 'active' && styles.labelActive.text),
            ...(row.status === 'done' && styles.labelDone.text),
            ...(row.status === 'error' && styles.labelError.text),
            ...(row.status === 'pending' && styles.labelPending.text),
          };
          const rowChildren = [
            statusCell(h, row.status, styles),
            h.text.prop('numberOfLines', 1).style(labelStyle).children(row.label),
            row.meta !== undefined && row.status === 'done'
              ? h.text
                  .key('meta')
                  .style({ ...styles.meta.text, fontVariant: ['tabular-nums'] })
                  .children(row.meta)
              : null,
          ];

          if (interactive) {
            return Pressable(h, {
              onPress: IxTaskStepsState.ixTaskStepsMessage.Toggled({ id: row.id, index }),
            })
              .key(row.id)
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', row.label)
              .prop('accessibilityState', {
                checked: row.status === 'done',
                selected: row.status === 'active',
              })
              .style(styles.row.view)
              .children(...rowChildren);
          }

          return h.view
            .key(row.id)
            .prop('accessible', true)
            .prop('accessibilityLabel', row.label)
            .prop('accessibilityState', { selected: row.status === 'active' })
            .style(styles.row.view)
            .children(...rowChildren);
        }),
      ),
    );
  },
});

export function ixTaskSteps<M>(h: ThemedH<M>, options: IxTaskStepsOptions<M>) {
  return IxTaskStepsControl(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: IxTaskStepsState.ixTaskStepsProps(options),
    onEmit: {
      StepToggled: ({ id, index }) => options.onToggleStep?.(id, index),
    },
  });
}
