import type { GithubStarsOptions } from '@repo/design-system/ui/github-stars-options';
import * as GithubStarsState from '@repo/design-system/ui/github-stars-state';
import { githubStars as githubStarsStyles } from '@repo/design-system/ui/styles/micro-craft';
import { icon } from '@repo/design-system/ui/web/icon';
import { microCraftWeb } from '@repo/design-system/ui/web/internal/micro-craft.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const GithubStarsControl = Html.component(GithubStarsState.githubStarsSpec).make({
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
    button: p.part('button', (button) =>
      button.on('click', () => GithubStarsState.githubStarsMessage.Pressed()),
    ),
  }),
});

export function githubStars<M>(h: Html.H<M>, options: GithubStarsOptions<M>) {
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
      h.span
        .attr('data-slot', 'github-stars')
        .class(stylex.props(githubStarsStyles.root).className, options.className)
        .children(
          parts
            .button(
              h.button
                .attrs({
                  type: 'button',
                  'aria-pressed': parts.starred ? 'true' : 'false',
                  'aria-label': parts.name,
                })
                .class(
                  stylex.props(
                    githubStarsStyles.button,
                    microCraftWeb.interactive,
                    parts.starred && githubStarsStyles.buttonStarred,
                  ).className,
                ),
            )
            .children(
              h.span
                .key('mark')
                .attr('aria-hidden', 'true')
                .class(stylex.props(githubStarsStyles.iconBox).className)
                .children(icon(h, { icon: GithubStarsState.githubMarkIcon, size: 16 })),
              h.span
                .key('label')
                .attr('aria-hidden', 'true')
                .class(stylex.props(githubStarsStyles.label).className)
                .children(parts.visibleLabel),
              h.span
                .key('star')
                .attr('aria-hidden', 'true')
                .class(
                  stylex.props(
                    githubStarsStyles.iconBox,
                    githubStarsStyles.star,
                    microCraftWeb.starSpring,
                    parts.starred && githubStarsStyles.starActive,
                    parts.starred && microCraftWeb.starPressed,
                  ).className,
                )
                .children(icon(h, { icon: GithubStarsState.starIcon(parts.starred), size: 16 })),
            ),
          h.span
            .key('count')
            .attr('aria-hidden', 'true')
            .class(
              stylex.props(
                githubStarsStyles.count,
                microCraftWeb.tabular,
                parts.starred && githubStarsStyles.countStarred,
              ).className,
            )
            .children(parts.short),
          h.span
            .key('status')
            .attrs({ role: 'status', 'aria-live': 'polite' })
            .class(stylex.props(microCraftWeb.srOnly).className)
            .children(parts.status),
        ),
  });
}
