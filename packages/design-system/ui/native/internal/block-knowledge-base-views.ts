import { Pressable } from '@effect/ui-native/kit';
import * as BlockKnowledgeBaseData from '@repo/design-system/ui/block-knowledge-base-data';
import type { KbHit, KbSource } from '@repo/design-system/ui/block-knowledge-base-data';
import * as BlockKnowledgeBaseState from '@repo/design-system/ui/block-knowledge-base-state';
import type { BlockKnowledgeBaseModel } from '@repo/design-system/ui/block-knowledge-base-state';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { switchControl } from '@repo/design-system/ui/native/switch';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Match } from 'effect';
import {
  ChevronDown,
  ChevronUp,
  CircleCheck,
  File,
  FolderOpen,
  Globe,
  Pause,
  Play,
  RotateCw,
  Search,
  X,
} from 'lucide';

type KbH = ThemedH<typeof BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Type>;

function nativeSourceRight(h: KbH, theme: NativePalette, s: KbSource) {
  return Match.value(s.state).pipe(
    Match.when('ready', () =>
      button(h, {
        variant: 'ghost',
        size: 'icon-sm',
        onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Remove({ id: s.id }),
      })
        .key(`remove-${s.id}`)
        .prop('accessibilityLabel', `Remove ${s.name} from the knowledge base`)
        .children(icon(h, { icon: X, size: 14, color: theme.fgMuted })),
    ),
    Match.when('failed', () =>
      button(h, {
        variant: 'outline',
        size: 'sm',
        onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Retry({ id: s.id }),
      })
        .key(`retry-${s.id}`)
        .prop('accessibilityLabel', `Retry indexing ${s.name}`)
        .children(icon(h, { icon: RotateCw, size: 14, color: theme.fg }), 'Retry'),
    ),
    Match.when('paused', () =>
      button(h, {
        variant: 'outline',
        size: 'sm',
        onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Resume({ id: s.id }),
      })
        .key(`resume-${s.id}`)
        .prop('accessibilityLabel', `Resume indexing ${s.name}`)
        .children(icon(h, { icon: Play, size: 14, color: theme.fg }), `${s.progress}%`),
    ),
    Match.orElse(() =>
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 4 }).children(
        button(h, {
          variant: 'ghost',
          size: 'icon-sm',
          onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Pause({ id: s.id }),
        })
          .key(`pause-${s.id}`)
          .prop('accessibilityLabel', `Pause indexing ${s.name}`)
          .children(icon(h, { icon: Pause, size: 14, color: theme.fgMuted })),
        rollingNumber(h, {
          key: `pct-${s.id}`,
          text: `${s.progress}%`,
        }).style({ fontSize: 13, color: theme.fgMuted }),
      ),
    ),
  );
}

export function nativeKbSourcesTab(h: KbH, theme: NativePalette, model: BlockKnowledgeBaseModel) {
  const sp = NativeTokens.nativeMetrics.spacing;

  const addWebForm = h.view
    .key('web-form')
    .style({
      marginHorizontal: sp * 5,
      marginBottom: sp * 2,
      padding: sp * 4,
      borderRadius: sp * 3,
      borderWidth: 1,
      borderStyle: 'solid',
      borderColor: theme.line,
      gap: sp * 2,
    })
    .children(
      h.text
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: 14,
          fontWeight: '600',
          color: theme.fg,
        })
        .children('Web address'),
      input(h, {})
        .prop('accessibilityLabel', 'Web address')
        .prop('placeholder', 'help.fernhill.app/rooms')
        .value(model.url)
        .on('input', ({ value }) =>
          BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Url({ value }),
        ),
      model.urlError !== '' &&
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 13,
            color: theme.warningFg,
          })
          .children(model.urlError),
      h.view.style({ flexDirection: 'row', justifyContent: 'flex-end', gap: sp * 2 }).children(
        button(h, {
          variant: 'ghost',
          size: 'sm',
          onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.AddWebClose(),
        }).children('Cancel'),
        button(h, {
          size: 'sm',
          onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.AddWeb(),
        }).children('Add page'),
      ),
    );

  const undoBar =
    model.removed === null
      ? undefined
      : h.view
          .key('undo')
          .style({
            marginHorizontal: sp * 5,
            marginBottom: sp * 4,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderRadius: sp * 3,
            borderWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
            paddingHorizontal: sp * 4,
            paddingVertical: sp * 2.5,
          })
          .children(
            h.text
              .style({
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 13,
                color: theme.fgMuted,
              })
              .children(`Removed ${model.removed.source.name}.`),
            button(h, {
              variant: 'ghost',
              size: 'sm',
              onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Undo(),
            })
              .prop('accessibilityLabel', 'Undo')
              .children('Undo'),
          );

  return h.view
    .key('tab-sources')
    .style({ flexDirection: 'column', paddingBottom: sp * 3 })
    .children(
      model.adding && addWebForm,
      ...model.sources.map((s) => {
        let sourceIcon = File;
        if (s.state === 'ready') {
          sourceIcon = CircleCheck;
        } else if (s.kind === 'web') {
          sourceIcon = Globe;
        } else if (s.kind === 'folder') {
          sourceIcon = FolderOpen;
        }
        return h.view
          .key(`source-${s.id}`)
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: sp * 5,
            paddingVertical: 10,
            gap: sp * 3,
          })
          .children(
            icon(h, {
              icon: sourceIcon,
              size: 16,
              color: s.state === 'ready' ? theme.successFg : theme.fgMuted,
            }),
            h.view.style({ flex: 1, minWidth: 0, gap: 2 }).children(
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: 14,
                  fontWeight: '500',
                  color: theme.fg,
                })
                .children(s.name),
              h.text
                .style({
                  fontFamily: NativeTokens.nativeMetrics.fontFamily,
                  fontSize: 12,
                  color: s.state === 'failed' ? theme.warningFg : theme.fgMuted,
                })
                .children(BlockKnowledgeBaseData.kbMetaOf(s)),
              h.view.style({ flexDirection: 'row', gap: 3, marginTop: 4 }).children(
                ...BlockKnowledgeBaseData.KB_STAGE_COLORS.map((barColor, i) => {
                  const fill = Math.max(0, Math.min(1, (s.progress - i * 25) / 25));
                  return h.view.key(`stage-${s.id}-${i}`).style({
                    height: 4,
                    width: Math.max(2, Math.round(fill * 28)),
                    borderRadius: NativeTokens.nativeMetrics.radiusPill,
                    backgroundColor: nativeColor(barColor),
                    opacity: s.state === 'paused' ? 0.5 : 1,
                  });
                }),
              ),
            ),
            nativeSourceRight(h, theme, s),
          );
      }),
      undoBar,
    );
}

export function nativeKbTestTab(
  h: KbH,
  theme: NativePalette,
  model: BlockKnowledgeBaseModel,
  searchableCount: number,
) {
  const sp = NativeTokens.nativeMetrics.spacing;
  const hits =
    model.asked === ''
      ? []
      : BlockKnowledgeBaseData.kbSearch(model.asked, model.sources, model.uploaded);
  const ordered = hits
    .toSorted(
      (a, b) => (model.applied ? b.reranked - a.reranked : b.base - a.base) || a.index - b.index,
    )
    .slice(0, 4);
  const scoreOf = (x: KbHit) => (model.applied ? x.reranked : x.base);
  const searching = model.busy === 'search';

  const resultCard = (x: KbHit, i: number) => {
    const open = !model.collapsed.includes(x.index);
    const score = scoreOf(x);
    return h.view
      .key(`hit-${x.index}`)
      .style({
        borderRadius: sp * 3,
        borderWidth: 1,
        borderStyle: 'solid',
        borderColor: theme.line,
        padding: sp * 3.5,
        gap: sp * 2,
      })
      .children(
        h.view
          .style({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' })
          .children(
            h.text
              .style({
                flex: 1,
                fontFamily: NativeTokens.nativeMetrics.fontFamily,
                fontSize: 13,
                fontWeight: '500',
                color: theme.fg,
              })
              .children(
                `${i + 1}. ${x.source.name}${x.passage.where === 'File' ? ', whole file' : `, ${x.passage.where}`}`,
              ),
            Pressable(h, {
              onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Collapse({ key: x.index }),
            })
              .style({ padding: 4 })
              .prop(
                'accessibilityLabel',
                `${open ? 'Hide' : 'Show'} the passage from ${x.source.name}`,
              )
              .children(
                icon(h, { icon: open ? ChevronUp : ChevronDown, size: 16, color: theme.fgMuted }),
              ),
          ),
        h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 3 }).children(
          h.view
            .style({
              flex: 1,
              height: 4,
              borderRadius: NativeTokens.nativeMetrics.radiusPill,
              backgroundColor: theme.press,
              overflow: 'hidden',
            })
            .children(
              h.view.style({
                height: '100%',
                width: `${Math.round(score * 100)}%`,
                backgroundColor: nativeColor(BlockKnowledgeBaseData.KB_TONE_COLORS[x.source.tone]),
              }),
            ),
          rollingNumber(h, {
            key: `score-${i}`,
            text: score.toFixed(2),
          }).style({ fontSize: 12, color: theme.fgMuted }),
        ),
        open &&
          h.text
            .style({
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 13,
              color: theme.fgMuted,
            })
            .children(x.passage.text),
      );
  };

  const renderResults = () => {
    if (model.asked === '') {
      return h.view.style({ gap: sp * 2 }).children(
        h.text
          .style({
            fontFamily: NativeTokens.nativeMetrics.fontFamily,
            fontSize: 13,
            color: theme.fgMuted,
          })
          .children('Ask what a patient or a colleague might ask. Try one of these:'),
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: sp * 2 }).children(
          ...BlockKnowledgeBaseData.KB_SUGGESTIONS.map((q) =>
            button(h, {
              variant: 'outline',
              size: 'sm',
              onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Ask({ value: q }),
            })
              .key(`suggest-${q}`)
              .children(q),
          ),
        ),
      );
    }
    if (searching) {
      return h.text
        .style({
          fontFamily: NativeTokens.nativeMetrics.fontFamily,
          fontSize: 13,
          color: theme.fgMuted,
        })
        .children(`Searching ${BlockKnowledgeBaseData.kbPlural(searchableCount, 'source')}`);
    }
    return h.view.style({ gap: sp * 3 }).children(
      h.view
        .style({
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: sp * 2,
        })
        .children(
          h.text
            .style({
              flex: 1,
              fontFamily: NativeTokens.nativeMetrics.fontFamily,
              fontSize: 13,
              color: theme.fgMuted,
            })
            .children(
              ordered.length === 0
                ? 'No passages match. Try other words, or wait for a source to finish indexing.'
                : `${ordered.length} ${ordered.length === 1 ? 'passage' : 'passages'} found. Top match: ${ordered[0]?.source.name ?? ''}.`,
            ),
          switchControl(h, {
            key: 'kb-rerank',
            label: 'Rerank results',
            checked: model.rerank,
            onCheckedChange: (on) =>
              BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Rerank({ on }),
          }),
        ),
      ...ordered.map(resultCard),
    );
  };

  return h.view
    .key('tab-test')
    .style({ paddingHorizontal: sp * 5, paddingBottom: sp * 5, gap: sp * 4 })
    .children(
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
        input(h, {})
          .prop('accessibilityLabel', 'Question to test')
          .prop('placeholder', 'Ask a question about the clinic')
          .value(model.query)
          .style({ flex: 1 })
          .on('input', ({ value }) =>
            BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Query({ value }),
          ),
        searching
          ? button(h, {
              variant: 'outline',
              size: 'sm',
              onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Cancel(),
            }).children('Cancel')
          : button(h, {
              size: 'sm',
              onPress: BlockKnowledgeBaseState.BlockKnowledgeBaseMessage.Ask({
                value: model.query,
              }),
            }).children(icon(h, { icon: Search, size: 14, color: theme.onAccent }), 'Search'),
      ),
      renderResults(),
    );
}
