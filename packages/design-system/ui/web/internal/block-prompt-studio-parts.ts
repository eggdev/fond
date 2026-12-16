import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockPromptStudioData from '@repo/design-system/ui/block-prompt-studio-data';
import type { DiffPart, Version } from '@repo/design-system/ui/block-prompt-studio-data';
import * as BlockPromptStudioState from '@repo/design-system/ui/block-prompt-studio-state';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockPromptStudioWeb as web } from '@repo/design-system/ui/web/internal/block-prompt-studio.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Play, RotateCcw, Square } from 'lucide';

export function promptRunLabel(live: boolean, phase: 'idle' | 'live' | 'done' | 'stopped') {
  if (live) {
    return 'Stop';
  }
  return phase === 'idle' ? 'Run test' : 'Run again';
}

export function promptRunIcon(live: boolean, phase: 'idle' | 'live' | 'done' | 'stopped') {
  if (live) {
    return Square;
  }
  return phase === 'idle' ? Play : RotateCcw;
}

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

export const greenTint = {
  backgroundColor: BlockColors.withAlpha(BlockColors.hueColors.green.fill, 0.16),
  color: BlockColors.hueColors.green.ink,
};

function diffPartView<M>(h: Html.H<M>, part: DiffPart, idx: number) {
  if (part.kind === 'same') {
    return h.span.key(`d-${idx}`).children(part.text);
  }
  if (part.kind === 'add') {
    return h.span.key(`d-${idx}`).style(greenTint).children(part.text);
  }
  return h.span
    .key(`d-${idx}`)
    .class(css(web.diffDel))
    .style({
      backgroundColor: BlockColors.withAlpha(BlockColors.hueColors.rose.fill, 0.16),
      color: BlockColors.hueColors.rose.ink,
    })
    .children(part.text);
}

export function diffSectionView<M>(
  h: Html.H<M>,
  prod: Version,
  version: Version,
  tab: 'system' | 'user',
  text: string,
) {
  return h.section
    .attr('aria-label', `Changes from v${prod.n} to v${version.n}`)
    .class(css(web.diffBox))
    .children(
      h.p.class(css(web.diffHeading)).children(`Changes from v${prod.n} to v${version.n}`),
      h.p
        .class(css(web.diffBody))
        .children(
          BlockPromptStudioData.wordDiff(prod[tab], text).map((part, idx) =>
            diffPartView(h, part, idx),
          ),
        ),
    );
}

export function versionRowView<M>(
  h: Html.H<M>,
  v: Version,
  sel: number,
  production: number,
  onSelect: (n: number) => M,
) {
  const selected = v.n === sel;
  return h.li.key(`version-${v.n}`).children(
    h.button
      .attr('type', 'button')
      .attr('aria-pressed', selected ? 'true' : 'false')
      .attr(
        'aria-label',
        `Version ${v.n}: ${v.title}. ${v.saved}${v.n === production ? ', in production' : ''}`,
      )
      .class(css(web.versionBtn, selected && web.versionBtnSelected))
      .on('click', onSelect(v.n))
      .children(
        h.span.class(css(web.versionNum, selected && web.versionNumSelected)).children(`v${v.n}`),
        h.span
          .class(css(web.versionCopy))
          .children(
            h.span
              .class(css(web.versionTitle, blockChromeWeb.truncate))
              .attr('title', v.title)
              .children(v.title),
            h.span.class(css(web.versionSaved, blockChromeWeb.truncate)).children(v.saved),
          ),
        v.n === production &&
          h.span.class(css(web.badgeChip)).style(greenTint).children('Production'),
      ),
  );
}

export const promptShortcut = (e: {
  readonly key: string;
  readonly ctrl: boolean;
  readonly meta: boolean;
}) =>
  (e.ctrl || e.meta) && e.key === 'Enter'
    ? BlockPromptStudioState.BlockPromptStudioMessage.Ran()
    : undefined;
