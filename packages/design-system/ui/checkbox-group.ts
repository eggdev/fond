import type {
  CheckboxGroupContent,
  CheckboxGroupOptions,
} from '@repo/design-system/ui/choice-options';
import type { View } from 'effect/ui';

function isContentList<M, R>(
  content: CheckboxGroupContent<M, R>,
): content is ReadonlyArray<CheckboxGroupContent<M, R>> {
  return globalThis.Array.isArray(content);
}

export function checkboxContent<M, R>(
  content: CheckboxGroupContent<M, R>,
): (string | View.Content<M, R>)[] {
  if (isContentList(content)) {
    return content.flatMap((item) => checkboxContent(item));
  }
  if (content === undefined || content === null || content === false || content === '') {
    return [];
  }
  return [typeof content === 'number' ? String(content) : content];
}

export function checkboxSelection<M, R>(
  group: CheckboxGroupOptions<M, R>,
  option: CheckboxGroupOptions<M, R>['options'][number],
) {
  if (option.disabled) {
    return;
  }
  const selected = group.value.includes(option.value);
  return group.onValueChange(
    selected
      ? group.value.filter((value) => value !== option.value)
      : [...group.value, option.value],
  );
}
