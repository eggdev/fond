import type * as Native from '@effect/ui-native/Native';
import type { GroupCaption } from '@repo/design-system/ui/choice-options';
import { field } from '@repo/design-system/ui/native/styles/field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/**
 * A choice group's visible title and note above it. A screen reader reaches the title as a
 * header and the note as text, in reading order, since the group's own view takes no focus;
 * the group also carries them as its label and hint. A group without either draws as it is.
 */
export function groupCaption<M>(h: ThemedH<M>, key: string, caption: GroupCaption) {
  const s = field(h.reads.theme);
  const { label, description } = caption;
  return {
    wrap: <G extends Native.NoTextInput<M, unknown>>(group: G) =>
      label === undefined && description === undefined
        ? group
        : h.view
            .key(key)
            .style(s.item.view)
            .children(
              label !== undefined &&
                h.text.prop('accessibilityRole', 'header').style(s.label.text).children(label),
              description !== undefined && h.text.style(s.note.text).children(description),
              group,
            ),
  };
}
