import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as UiFilterBuilderOptions from '@repo/design-system/ui/filter-builder-options';
import type { FilterBuilderOptions } from '@repo/design-system/ui/filter-builder-options';
import * as FilterBuilderState from '@repo/design-system/ui/filter-builder-state';
import type { FilterRuleModel } from '@repo/design-system/ui/filter-builder-state';
import { fillLabel } from '@repo/design-system/ui/labels';
import { icon } from '@repo/design-system/ui/native/icon';
import * as FilterBuilderParts from '@repo/design-system/ui/native/internal/filter-builder-parts';
import { workspaceViews } from '@repo/design-system/ui/native/styles/workspace-views';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';
import { EllipsisVertical, ListFilterPlus } from 'lucide';

const Control = Native.component({
  ...UiFilterBuilderOptions.filterBuilderSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...FilterBuilderState.filterBuilderState,
  view: (h, model) => {
    const { theme } = h.reads;
    const s = workspaceViews(theme);
    const { fields, label, clearLabel } = h.props;
    const picker = FilterBuilderState.filterPicker(h.props, model);
    const panel = (kind: string, uid: number) =>
      model.openKind === kind && model.openUid === uid && picker !== undefined
        ? FilterBuilderParts.renderPicker(h, picker, model.query)
        : null;
    const toggle = (kind: string, uid: number, name: string, expanded: boolean) =>
      Pressable(h, { onPress: UiFilterBuilderOptions.filterBuilderMessage.Toggled({ kind, uid }) })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', name)
        .prop('accessibilityState', { expanded });

    const chip = (rule: FilterRuleModel) => {
      const field = fields.find((f) => f.id === rule.field);
      if (field === undefined) {
        return null;
      }
      const info = FilterBuilderState.filterChip(field, rule, h.props.labels);
      const muted = { ...s.segment.text, color: theme.fgMuted };
      const opened = (kind: string) => model.openKind === kind && model.openUid === rule.uid;
      return h.view
        .key(`rule-${rule.uid}`)
        .prop('accessibilityRole', 'toolbar')
        .prop('accessibilityLabel', info.aria)
        .style(s.chip.view)
        .children(
          h.view.style(s.chipRow.view).children(
            h.view.style({ ...s.segment.view, ...s.segmentFirst.view }).children(
              icon(h, {
                icon: FilterBuilderParts.filterIcon(UiFilterBuilderOptions.filterIconKey(field)),
                size: 16,
                color: theme.fg,
              }),
              h.text.style(s.segment.text).children(field.label),
            ),
            toggle(
              'op',
              rule.uid,
              `${fillLabel(h.props.labels.fieldOperator, { field: field.label })}, ${info.opLabel}`,
              opened('op'),
            )
              .style({ ...s.segment.view, ...s.segmentJoin.view })
              .children(h.text.style(muted).children(info.opLabel)),
            info.needsValue &&
              toggle('val', rule.uid, `${field.label} value, ${info.summary}`, opened('val'))
                .style({ ...s.segment.view, ...s.segmentJoin.view })
                .children(
                  info.tone !== undefined && FilterBuilderParts.nativeToneDot(h, info.tone),
                  h.text.style(info.empty ? muted : s.segment.text).children(info.summary),
                ),
            toggle(
              'menu',
              rule.uid,
              fillLabel(h.props.labels.fieldOptions, { field: field.label }),
              opened('menu'),
            )
              .style({
                ...s.segment.view,
                ...s.segmentJoin.view,
                ...s.segmentLast.view,
                ...s.moreButton.view,
              })
              .children(icon(h, { icon: EllipsisVertical, size: 16, color: theme.fgMuted })),
          ),
          panel('op', rule.uid),
          panel('val', rule.uid),
          panel('menu', rule.uid),
        );
    };

    return h.view.style(s.filters.view).children(
      h.view
        .prop('accessibilityRole', 'toolbar')
        .prop('accessibilityLabel', label)
        .style(s.toolbar.view)
        .children(
          ...model.rules.map(chip),
          toggle('add', 0, h.props.labels.addFilter, model.openKind === 'add')
            .style(s.addButton.view)
            .children(icon(h, { icon: ListFilterPlus, size: 16, color: theme.fg })),
          model.rules.length > 0 &&
            Pressable(h, { onPress: UiFilterBuilderOptions.filterBuilderMessage.Cleared() })
              .key('clear')
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', clearLabel)
              .style(s.addButton.view)
              .children(h.text.style(s.addButton.text).children(clearLabel)),
        ),
      panel('add', 0),
      h.text
        .prop('accessibilityLiveRegion', 'polite')
        .style({ ...s.status.view, ...s.status.text })
        .children(model.status),
    );
  },
});

/**
 * A row of filter chips. A chip reads "Field operator value ⋮": the operator
 * and the value each open a picker, and the menu duplicates, negates or
 * removes it. The add button lists the fields, and Clear drops every chip.
 */
export function filterBuilder<M>(h: ThemedH<M>, options: FilterBuilderOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: FilterBuilderState.filterBuilderProps(options),
    onEmit: FilterBuilderState.filterBuilderEmit(options),
  });
}
