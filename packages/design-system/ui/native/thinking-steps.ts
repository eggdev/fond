import type * as Native from '@effect/ui-native/Native';
import { icon } from '@repo/design-system/ui/native/icon';
import { thinkingSteps as thinkingStepsStyles } from '@repo/design-system/ui/native/styles/thinking-steps';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type {
  StepStatus,
  ThinkingStepOptions,
  ThinkingStepSourcesOptions,
  ThinkingStepsOptions,
} from '@repo/design-system/ui/thinking-steps-options';
import * as ThinkingStepsState from '@repo/design-system/ui/thinking-steps-state';
import { Check } from 'lucide';

type NativeInput<M, R> = string | Native.NoTextInput<M, R>;

function dot<M>(h: ThemedH<M>, status: StepStatus) {
  const s = thinkingStepsStyles(h.reads.theme);
  const base = h.view
    .prop('accessibilityElementsHidden', true)
    .prop('importantForAccessibility', 'no-hide-descendants');
  if (status === 'complete') {
    return base
      .style({ ...s.dot.view, ...s.dotComplete.view })
      .children(icon(h, { icon: Check, size: 10, strokeWidth: 2, color: h.reads.theme.bg }));
  }
  if (status === 'active') {
    return base
      .style({ ...s.dot.view, ...s.dotActive.view })
      .children(h.view.style(s.halo.view), h.view.style(s.core.view));
  }
  return base.style(s.dot.view).children(h.view.style(s.hollow.view));
}

/** The list of steps. The caller adds the steps with `.children(...)`. */
export function thinkingSteps<M>(h: ThemedH<M>, options: ThinkingStepsOptions = {}) {
  const root = (options.key === undefined ? h.view : h.view.key(options.key))
    .style(thinkingStepsStyles(h.reads.theme).list.view)
    .prop('accessibilityRole', 'list');
  return options.className ? root.prop('className', options.className) : root;
}

function descriptionView<M, R>(h: ThemedH<M>, description: NativeInput<M, R>) {
  if (typeof description === 'string') {
    return h.text.style(thinkingStepsStyles(h.reads.theme).description.text).children(description);
  }
  return h.view.children(description);
}

/** One step: a status dot on a rail, a title and, once started, a description. */
export function thinkingStep<M, R = never>(
  h: ThemedH<M>,
  options: ThinkingStepOptions<NativeInput<M, R>>,
) {
  const s = thinkingStepsStyles(h.reads.theme);
  const status = options.status ?? 'pending';
  const connector = options.showConnector ?? true;
  const root = h.view
    .key(options.key ?? options.title)
    .style(s.step.view)
    .prop('accessible', true)
    .prop('accessibilityRole', 'text')
    .prop('accessibilityLabel', `${options.title}, ${ThinkingStepsState.statusLabel(status)}`)
    .prop('accessibilityState', { selected: status === 'active' });
  const withClass = options.className ? root.prop('className', options.className) : root;
  const { description } = options;
  return withClass.children(
    h.view.style(s.rail.view).children(
      dot(h, status),
      connector &&
        h.view.style({
          ...s.connector.view,
          ...(status === 'complete' && s.connectorDone.view),
        }),
    ),
    h.view
      .style(s.body.view)
      .children(
        h.text
          .style({ ...s.title.text, ...(status === 'pending' && s.titlePending.text) })
          .children(options.title),
        !(description === undefined || !ThinkingStepsState.showsDescription(status, description)) &&
          descriptionView(h, description),
      ),
  );
}

/** A row of source chips. */
export function thinkingStepSources<M, R = never>(
  h: ThemedH<M>,
  options: ThinkingStepSourcesOptions<NativeInput<M, R>>,
) {
  const s = thinkingStepsStyles(h.reads.theme);
  const root = h.view.style(s.sources.view);
  const withClass = options.className ? root.prop('className', options.className) : root;
  return withClass.children(
    options.children.map((child, index) =>
      h.view
        .key(String(index))
        .style(s.chip.view)
        .children(typeof child === 'string' ? h.text.style(s.chip.text).children(child) : child),
    ),
  );
}
