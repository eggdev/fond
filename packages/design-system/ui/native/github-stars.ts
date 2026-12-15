import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { GithubStarsOptions } from '@repo/design-system/ui/github-stars-options';
import * as GithubStarsState from '@repo/design-system/ui/github-stars-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { githubStars as githubStarsStyles } from '@repo/design-system/ui/native/styles/micro-craft';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const GithubStarsControl = Native.component(GithubStarsState.githubStarsSpec).make({
  init: ($) => GithubStarsState.githubStarsInit($.props),
  update: {
    Pressed: ($) => {
      const next = GithubStarsState.toggleGithubStars($.model);
      return $.evolve(next).emit(
        GithubStarsState.githubStarsEvents.Toggled({ starred: next.starred }),
      );
    },
  },
  parts: (p, model) => ({
    ...GithubStarsState.deriveGithubStars(p.props, model),
    button: p.part('view', (view) =>
      Pressable(
        { view },
        {
          onPress: GithubStarsState.githubStarsMessage.Pressed(),
          props: { pressedStyle: { opacity: 0.92 } },
        },
      ),
    ),
  }),
});

export function githubStars<M>(h: ThemedH<M>, options: GithubStarsOptions<M>) {
  const { theme } = h.reads;
  const styles = githubStarsStyles(theme);
  return GithubStarsControl(h, {
    key: options.key,
    props: {
      repo: options.repo,
      initialCount: options.count ?? 0,
      initialStarred: options.starred ?? false,
      label: options.label ?? 'Star',
      activeLabel: options.activeLabel ?? 'Starred',
    },
    onEmit: {
      Toggled: ({ starred }) => options.onToggle?.(starred),
    },
    view: (parts) =>
      h.view.style(styles.root.view).children(
        parts
          .button(h.view)
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', parts.name)
          .prop('accessibilityValue', { text: parts.status })
          .prop('accessibilityState', { selected: parts.starred })
          .style({ ...styles.button.view, ...(parts.starred && styles.buttonStarred.view) })
          .children(
            icon(h, { icon: GithubStarsState.githubMarkIcon, size: 16, color: theme.fg }),
            h.text.style(styles.label.text).children(parts.visibleLabel),
            icon(h, {
              icon: GithubStarsState.starIcon(parts.starred),
              size: 16,
              color: parts.starred ? theme.ratingStar : theme.fgMuted,
            }),
          ),
        h.view.style(styles.count.view).children(
          h.text
            .style({
              ...styles.count.text,
              fontVariant: ['tabular-nums'],
              ...(parts.starred && styles.countStarred.text),
            })
            .children(parts.short),
        ),
      ),
  });
}
