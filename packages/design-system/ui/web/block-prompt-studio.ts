import * as BlockColors from '@repo/design-system/ui/block-colors';
import * as BlockPromptStudioData from '@repo/design-system/ui/block-prompt-studio-data';
import type { BlockPromptStudioOptions } from '@repo/design-system/ui/block-prompt-studio-options';
import * as BlockPromptStudioState from '@repo/design-system/ui/block-prompt-studio-state';
import * as BlockReplyData from '@repo/design-system/ui/block-reply-data';
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { button } from '@repo/design-system/ui/web/button';
import { dropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import * as BlockPromptStudioParts from '@repo/design-system/ui/web/internal/block-prompt-studio-parts';
import { blockPromptStudioWeb as web } from '@repo/design-system/ui/web/internal/block-prompt-studio.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { tabs } from '@repo/design-system/ui/web/tabs';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Check, ChevronDown, Scale, Sparkles, Undo2 } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

type KeyInfo = {
  readonly key: string;
  readonly ctrl: boolean;
  readonly meta: boolean;
  readonly composing: boolean;
};

const amberTint = {
  backgroundColor: BlockColors.withAlpha(BlockColors.hueColors.amber.fill, 0.16),
  color: BlockColors.hueColors.amber.ink,
};

function editorKeydown(e: KeyInfo, menuOpen: boolean, pick: number, live: boolean) {
  let msg: typeof BlockPromptStudioState.BlockPromptStudioMessage.Type | undefined;
  if (e.composing) {
    return msg;
  }
  const run = BlockPromptStudioParts.promptShortcut(e);
  if (run !== undefined) {
    return run;
  }
  if (menuOpen) {
    if (e.key === 'ArrowDown') {
      msg = BlockPromptStudioState.BlockPromptStudioMessage.Moved({ delta: 1 });
    } else if (e.key === 'ArrowUp') {
      msg = BlockPromptStudioState.BlockPromptStudioMessage.Moved({ delta: -1 });
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      msg = BlockPromptStudioState.BlockPromptStudioMessage.Chose({ index: pick });
    } else if (e.key === 'Escape') {
      msg = BlockPromptStudioState.BlockPromptStudioMessage.Dismissed();
    }
    return msg;
  }
  return e.key === 'Escape' && live
    ? BlockPromptStudioState.BlockPromptStudioMessage.Stopped()
    : msg;
}

function editorBox<M>(
  h: Html.H<M>,
  opts: {
    readonly tab: 'system' | 'user';
    readonly text: string;
    readonly menuOpen: boolean;
    readonly pick: number;
    readonly items: ReadonlyArray<string>;
    readonly onInput: (value: string, caret: number) => M;
    readonly onKeydown: (e: KeyInfo) => M | undefined;
    readonly onChoose: (index: number) => M;
  },
) {
  const highlighted = opts.text
    .split(/(\{\{\w+\}\})/gu)
    .map((part, i) =>
      /^\{\{\w+\}\}$/u.test(part)
        ? h.span
            .key(`v-${i}`)
            .class(css(web.varChip))
            .style(BlockPromptStudioParts.greenTint)
            .children(part)
        : h.span.key(`v-${i}`).children(part),
    );
  return h.div.class(css(web.editorWrap)).children(
    h.div
      .attr('aria-hidden', 'true')
      .class(css(web.editorHighlight))
      .children(highlighted, '\u200B'),
    h.textarea
      .attr('aria-label', opts.tab === 'system' ? 'System prompt' : 'User prompt')
      .attr('role', 'combobox')
      .attr('aria-autocomplete', 'list')
      .attr('aria-expanded', opts.menuOpen ? 'true' : 'false')
      .attr('aria-controls', 'prompt-studio-variables')
      .attr(
        'aria-activedescendant',
        opts.menuOpen ? `prompt-studio-variable-${opts.pick}` : undefined,
      )
      .attr('spellcheck', 'false')
      .attr('rows', '4')
      .class(css(web.editorTextarea))
      .value(opts.text)
      .on(
        'input',
        ({
          value,
          selectionStart,
        }: {
          readonly value: string;
          readonly selectionStart: number | null;
        }) => opts.onInput(value, selectionStart ?? value.length),
      )
      .on('keydown', opts.onKeydown, { preventDefault: true }),
    opts.menuOpen &&
      h.div
        .key('variables')
        .attr('id', 'prompt-studio-variables')
        .attr('role', 'listbox')
        .attr('aria-label', 'Variables')
        .class(css(web.varMenu))
        .children(
          opts.items.map((name, i) =>
            h.button
              .key(`variable-${name}`)
              .attr('id', `prompt-studio-variable-${i}`)
              .attr('type', 'button')
              .attr('role', 'option')
              .attr('tabindex', '-1')
              .attr('aria-selected', i === opts.pick ? 'true' : 'false')
              .class(css(web.varOption, i === opts.pick && web.varOptionSelected))
              .style({ color: BlockColors.hueColors.green.ink })
              .on('pointerdown', opts.onChoose(i), { preventDefault: true })
              .children(`{{${name}}}`),
          ),
        ),
  );
}

const Control = Html.component(BlockPromptStudioState.blockPromptStudioSpec).make({
  ...BlockPromptStudioState.blockPromptStudioState,
  view: (h, model) => {
    const {
      live,
      version,
      latest,
      tab,
      text,
      prod,
      isProd,
      items,
      menuOpen,
      mdl,
      fields,
      replyWords,
      count,
      statusText,
      chip,
    } = BlockPromptStudioState.blockPromptStudioView(model);

    let chipStyle: { readonly backgroundColor: string; readonly color: string } | undefined;
    if (isProd) {
      chipStyle = BlockPromptStudioParts.greenTint;
    } else if (version.n === latest) {
      chipStyle = amberTint;
    }

    const matchesCase = (c: (typeof BlockPromptStudioData.CASES)[number]) =>
      fields.every((f) => (model.values[f] ?? '') === (c.values[f] ?? ''));

    const anywhere = (e: {
      readonly key: string;
      readonly ctrl: boolean;
      readonly meta: boolean;
    }) =>
      BlockPromptStudioParts.promptShortcut(e) ??
      (e.key === 'Escape' && live
        ? BlockPromptStudioState.BlockPromptStudioMessage.Stopped()
        : undefined);

    const editor = editorBox(h, {
      tab,
      text,
      menuOpen,
      pick: model.pick,
      items,
      onInput: (value, caret) =>
        BlockPromptStudioState.BlockPromptStudioMessage.Edited({ value, caret }),
      onKeydown: (e) => editorKeydown(e, menuOpen, model.pick, live),
      onChoose: (index) => BlockPromptStudioState.BlockPromptStudioMessage.Chose({ index }),
    });

    const header = h.header.class(css(web.header)).children(
      h.div.class(css(web.headerLeft)).children(
        h.h2.class(css(web.title)).children('Visit reminder'),
        h.span.class(css(web.versionMeta)).children(`v${version.n}`),
        h.span
          .class(css(web.badgeChip, chipStyle === undefined && web.badgeSaved))
          .style(chipStyle ?? {})
          .children(chip),
      ),
      dropdownMenu(h, {
        key: 'prompt-studio-model',
        align: 'end',
        trigger: button(h, { variant: 'outline', size: 'sm' })
          .attr('aria-label', `Model: ${mdl.name}`)
          .children(
            h.span
              .attr('aria-hidden', 'true')
              .class(css(web.modelDot))
              .style({ backgroundColor: mdl.dot }),
            mdl.name,
            icon(h, { icon: ChevronDown, size: 14 }),
          ),
        nodes: [
          MenuNodes.menuRadioGroup(
            {
              value: model.modelId,
              onValueChange: (id: string) =>
                BlockPromptStudioState.BlockPromptStudioMessage.PickedModel({ id }),
            },
            ...BlockReplyData.MODELS.map((m) => MenuNodes.menuRadioItem({ value: m.id }, m.name)),
          ),
        ],
      }),
    );

    const left = h.div.class(css(web.leftPane)).children(
      h.div.class(css(web.tabsRow)).children(
        tabs(h, {
          key: 'prompt-studio-tabs',
          variant: 'underline',
          value: tab,
          onValueChange: (value) => BlockPromptStudioState.BlockPromptStudioMessage.Tab({ value }),
          tabs: [{ value: 'system' }, { value: 'user' }],
          view: (t) =>
            t
              .root()
              .children(
                t
                  .list()
                  .children(
                    t.trigger('system').children('System'),
                    t.trigger('user').children('User'),
                  ),
              ),
        }),
        h.div.class(css(web.tabsControls)).children(
          h.span.class(css(web.tokenCount)).children(
            rollingNumber(h, {
              key: 'tokens',
              text: String(BlockPromptStudioData.tokensOf(version)),
            }),
            ' tokens',
          ),
          button(h, {
            variant: model.compare && !isProd ? 'secondary' : 'ghost',
            size: 'sm',
            disabled: isProd,
            onPress: BlockPromptStudioState.BlockPromptStudioMessage.Compared(),
          })
            .attr('type', 'button')
            .attr('aria-pressed', model.compare && !isProd ? 'true' : 'false')
            .children(icon(h, { icon: Scale, size: 16 }), 'Compare with production'),
        ),
      ),
      editor,
      h.p.class(css(web.helperText)).children('Type two braces to insert a variable.'),
      model.compare &&
        !isProd &&
        BlockPromptStudioParts.diffSectionView(h, prod, version, tab, text),
      h.div.class(css(web.casesHeader)).children(
        h.h3.class(css(web.sectionTitle)).children('Test cases'),
        h.div
          .attr('role', 'group')
          .attr('aria-label', 'Test cases')
          .class(css(web.casesGroup))
          .children(
            BlockPromptStudioData.CASES.map((c, i) =>
              h.button
                .key(`case-${i}`)
                .attr('type', 'button')
                .attr('aria-pressed', matchesCase(c) ? 'true' : 'false')
                .class(css(web.caseBtn, matchesCase(c) && web.caseBtnActive))
                .on(
                  'click',
                  BlockPromptStudioState.BlockPromptStudioMessage.CasePicked({ index: i }),
                )
                .children(c.label),
            ),
          ),
      ),
      h.div.class(css(web.fieldsGrid)).children(
        fields.map((name) =>
          h.label
            .key(`field-${name}`)
            .class(css(web.fieldLabel))
            .children(
              h.span
                .class(css(web.fieldName))
                .style({ color: BlockColors.hueColors.green.ink })
                .children(name),
              input(h, { size: 'sm', className: css(web.fieldInput) })
                .attr('aria-label', name)
                .attr('autocomplete', 'off')
                .value(model.values[name] ?? '')
                .on('input', ({ value }: { readonly value: string }) =>
                  BlockPromptStudioState.BlockPromptStudioMessage.FieldTyped({ name, value }),
                )
                .on('keydown', anywhere, { preventDefault: true }),
            ),
        ),
      ),
      h.div.class(css(web.runRow)).children(
        button(h, {
          variant: 'primary',
          size: 'sm',
          onPress: live
            ? BlockPromptStudioState.BlockPromptStudioMessage.Stopped()
            : BlockPromptStudioState.BlockPromptStudioMessage.Ran(),
        })
          .key('studio-run')
          .attr('type', 'button')
          .attr('title', live ? 'Stop (Escape)' : undefined)
          .children(
            icon(h, {
              icon: BlockPromptStudioParts.promptRunIcon(live, model.phase),
              size: live ? 12 : 14,
            }),
            BlockPromptStudioParts.promptRunLabel(live, model.phase),
          ),
        h.p.class(css(web.shortcutHint)).children('Ctrl or Cmd with Enter runs from anywhere'),
      ),
      h.section
        .attr('aria-label', 'Test reply')
        .class(css(web.replyBox))
        .children(
          h.div
            .class(css(web.replyHeader))
            .children(
              h.span
                .class(css(web.replyModel))
                .children(icon(h, { icon: Sparkles, size: 14 }), mdl.name),
              h.span.children(statusText),
            ),
          model.phase !== 'idle' &&
            h.p
              .class(css(web.replyText))
              .children(
                replyWords.slice(0, count).join(''),
                live &&
                  count < replyWords.length &&
                  h.span.attr('aria-hidden', 'true').class(css(web.caret)),
              ),
        ),
    );

    const right = h.aside.class(css(web.rightPane)).children(
      h.h3.class(css(web.sectionTitle)).children('Versions'),
      h.ul
        .attr('aria-label', 'Versions')
        .class(css(web.versionsList))
        .children(
          model.versions.map((v) =>
            BlockPromptStudioParts.versionRowView(h, v, model.sel, model.production, (n) =>
              BlockPromptStudioState.BlockPromptStudioMessage.Selected({ n }),
            ),
          ),
        ),
      h.div.class(css(web.prodRow)).children(
        button(h, {
          variant: 'primary',
          size: 'sm',
          disabled: isProd,
          onPress: BlockPromptStudioState.BlockPromptStudioMessage.Promoted(),
        })
          .key('studio-promote')
          .attr('type', 'button')
          .children(
            icon(h, { icon: Check, size: 14 }),
            isProd ? 'In production' : `Promote v${version.n}`,
          ),
        model.previous !== 0 &&
          button(h, {
            variant: 'outline',
            size: 'sm',
            onPress: BlockPromptStudioState.BlockPromptStudioMessage.Undone(),
          })
            .key('studio-undo')
            .attr('type', 'button')
            .children(icon(h, { icon: Undo2, size: 14 }), 'Undo'),
      ),
      model.note !== '' &&
        h.p
          .attr('role', 'status')
          .class(css(web.noteText))
          .children(icon(h, { icon: Check, size: 12 }), model.note),
    );

    return h.section
      .class(css(blockChrome.card), h.props.className)
      .attr('aria-label', 'Prompt studio')
      .on('keydown', anywhere, { preventDefault: false })
      .children(header, h.div.class(css(web.bodyGrid)).children(left, right));
  },
});

export function blockPromptStudio<M>(h: Html.H<M>, options: BlockPromptStudioOptions = {}) {
  const props = options.className === undefined ? {} : { className: options.className };
  return Control(h, { key: options.key, props });
}
