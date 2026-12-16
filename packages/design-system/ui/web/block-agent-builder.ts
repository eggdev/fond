import { app } from '@repo/design-system/fixtures/agent-apps';
import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAgentBuilderData from '@repo/design-system/ui/block-agent-builder-data';
import type { FileRef, ToolDef } from '@repo/design-system/ui/block-agent-builder-data';
import { defaultBuilderBeatMs } from '@repo/design-system/ui/block-agent-builder-options';
import type { AgentBuilderOptions } from '@repo/design-system/ui/block-agent-builder-options';
import * as BlockAgentBuilderState from '@repo/design-system/ui/block-agent-builder-state';
import type { BuilderModel } from '@repo/design-system/ui/block-agent-builder-state';
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import { agentKit as kit } from '@repo/design-system/ui/styles/agent-kit';
import { blockAgentBuilder as styles } from '@repo/design-system/ui/styles/block-agent-builder';
import { textField } from '@repo/design-system/ui/styles/text-field';
import { dropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { icon } from '@repo/design-system/ui/web/icon';
import * as InternalAgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { agentKitWeb as kitWeb } from '@repo/design-system/ui/web/internal/agent-kit.stylex';
import * as BlockAgentBuilderChat from '@repo/design-system/ui/web/internal/block-agent-builder-chat';
import { blockAgentBuilderWeb as web } from '@repo/design-system/ui/web/internal/block-agent-builder.stylex';
import { FocusOnMount } from '@repo/design-system/ui/web/internal/inline-edit-focus';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronDown, CircleCheck, File, Pencil, Upload, X } from 'lucide';

type H = Html.H<typeof BlockAgentBuilderState.BuilderMessage.Type>;
type Model = BuilderModel;
type Escape = (e: {
  readonly key: string;
}) => typeof BlockAgentBuilderState.BuilderMessage.Type | undefined;

const header = (h: H, model: Model) => {
  const title = model.editing
    ? BlockAgentBuilderChat.field(h, styles.nameField)
        .key('name-input')
        .attr('aria-label', 'Agent name')
        .attr('autocomplete', 'off')
        .value(model.nameDraft)
        .onMount(FocusOnMount({}))
        .on('input', ({ value }: { readonly value: string }) =>
          BlockAgentBuilderState.BuilderMessage.Name({ value }),
        )
        .on('blur', BlockAgentBuilderState.BuilderMessage.SaveName())
        .on(
          'keydown',
          ({ key }: { readonly key: string }) => {
            if (key === 'Enter') {
              return BlockAgentBuilderState.BuilderMessage.SaveName();
            }
            return key === 'Escape'
              ? BlockAgentBuilderState.BuilderMessage.CancelName()
              : undefined;
          },
          { preventDefault: true },
        )
    : h.span
        .key('name')
        .class(InternalAgentKit.css(styles.nameRow))
        .children(
          h.h2.class(InternalAgentKit.css(kit.title, web.title)).children(model.config.name),
          InternalAgentKit.agentButton(h, {
            variant: 'ghost',
            height: 6,
            square: true,
            extra: [styles.renameButton],
          })
            .key('rename')
            .attr('aria-label', 'Rename the agent')
            .on('click', BlockAgentBuilderState.BuilderMessage.EditName())
            .children(icon(h, { icon: Pencil, size: 14 })),
        );
  return h.div.class(InternalAgentKit.css(styles.header)).children(
    h.div
      .class(InternalAgentKit.css(styles.headerText))
      .children(
        title,
        h.p
          .class(InternalAgentKit.css(styles.teamLine))
          .children(`Front desk team, version ${model.version}`),
      ),
    InternalAgentKit.pillTabs(h, {
      key: 'builder-tabs',
      label: 'Configure or test',
      value: model.tab,
      tabs: [
        { value: 'configure', label: 'Configure' },
        { value: 'test', label: 'Test' },
      ],
      onChange: (v) => BlockAgentBuilderState.BuilderMessage.Tab({ value: v }),
      bar: styles.tabsBar,
      pill: [kit.pillTall, styles.tabsPill],
      raised: true,
    }),
  );
};

const toolRow = (h: H, model: Model, t: ToolDef, i: number) => {
  const on = model.config.tools[i] === true;
  return h.li
    .key(`tool-${t.id}`)
    .class(
      InternalAgentKit.css(
        styles.row,
        styles.toolRow,
        i === BlockAgentBuilderData.TOOLS.length - 1 && styles.toolRowLast,
      ),
    )
    .children(
      InternalAgentKit.appTile(h, app(t.app), 5, !on),
      h.div
        .class(InternalAgentKit.css(styles.rowCopy))
        .children(
          h.p.class(InternalAgentKit.css(styles.rowName)).children(t.name),
          h.p.class(InternalAgentKit.css(styles.hint)).children(t.desc),
        ),
      switchControl(h, {
        key: `builder-tool-${t.id}`,
        className: InternalAgentKit.css(web.trackOff),
        checked: on,
        onCheckedChange: (v) => BlockAgentBuilderState.BuilderMessage.Tool({ index: i, on: v }),
        attrs: { 'aria-label': `${t.name}: ${t.desc}` },
      }),
    );
};

const fileRow = (h: H, f: FileRef, i: number) =>
  h.li
    .key(`file-${f.name}`)
    .class(InternalAgentKit.css(styles.row))
    .children(
      icon(h, {
        icon: File,
        size: 16,
        color: 'var(--fg-muted)',
        className: InternalAgentKit.css(kitWeb.noShrink),
      }),
      h.span.class(InternalAgentKit.css(styles.fileName, web.clip)).children(f.name),
      h.span
        .class(InternalAgentKit.css(styles.fileSize, web.tabular))
        .children(BlockAgentBuilderData.kb(f.size)),
      InternalAgentKit.agentButton(h, {
        variant: 'ghost',
        height: 8,
        square: true,
        extra: [styles.removeFile],
      })
        .key(`remove-${f.name}`)
        .attr('aria-label', `Remove ${f.name}`)
        .on('click', BlockAgentBuilderState.BuilderMessage.RemoveFile({ index: i }))
        .children(icon(h, { icon: X, size: 16 })),
    );

const modelMenu = (h: H, model: Model) =>
  dropdownMenu(h, {
    key: 'builder-model',
    align: 'end',
    className: InternalAgentKit.css(web.menu),
    trigger: h.button
      .attr('type', 'button')
      .attr('aria-label', `Model: ${model.config.model}`)
      .class(InternalAgentKit.css(web.modelTrigger))
      .children(
        model.config.model,
        icon(h, { icon: ChevronDown, size: 16, color: 'var(--fg-muted)' }),
      ),
    nodes: [
      MenuNodes.menuLabel({}, 'Model'),
      MenuNodes.menuRadioGroup(
        {
          value: model.config.model,
          onValueChange: (v: string) => BlockAgentBuilderState.BuilderMessage.Model({ value: v }),
        },
        ...BlockAgentBuilderData.MODELS.map((m) =>
          MenuNodes.menuRadioItem({ value: m.value, label: m.value }, m.value),
        ),
      ),
    ],
  });

const addFile = (h: H) =>
  h.label
    .class(
      InternalAgentKit.agentButtonClass({
        variant: 'outline',
        height: 10,
        pad: 3.5,
        ink: true,
        extra: [web.fileLabel],
      }),
    )
    .children(
      icon(h, { icon: Upload, size: 16 }),
      'Add file',
      h.input
        .attr('type', 'file')
        .attr('multiple', '')
        .attr('accept', '.pdf,.docx,.txt,.md,.csv')
        .class(InternalAgentKit.srOnly)
        .attr('aria-label', 'Add a knowledge file')
        .on(
          'change',
          ({
            files,
          }: {
            readonly files: ReadonlyArray<{ readonly name: string; readonly size: number }>;
          }) =>
            files.length === 0
              ? undefined
              : BlockAgentBuilderState.BuilderMessage.Files({
                  files: files.map((f) => ({ name: f.name, size: f.size })),
                }),
        ),
    );

const configure = (h: H, model: Model) => {
  const cfg = model.config;
  const toolsOn = cfg.tools.filter(Boolean).length;
  const full = cfg.instructions.length >= BlockAgentBuilderData.LIMIT;
  return h.div
    .key('configure')
    .class(InternalAgentKit.css(styles.body, web.scroll))
    .children(
      h.div
        .class(InternalAgentKit.css(styles.modelRow))
        .children(
          h.div.children(
            h.p.class(InternalAgentKit.css(styles.label)).children('Model'),
            h.p
              .class(InternalAgentKit.css(styles.hint))
              .children(
                BlockAgentBuilderData.MODELS.find((m) => m.value === cfg.model)?.hint ?? '',
              ),
          ),
          modelMenu(h, model),
        ),
      h.div.class(InternalAgentKit.css(styles.sectionHead)).children(
        h.label
          .attr('for', 'builder-instructions')
          .class(InternalAgentKit.css(styles.label))
          .children('Instructions'),
        h.span
          .attr('aria-live', 'polite')
          .class(InternalAgentKit.css(styles.counter, web.tabular, full && styles.counterFull))
          .children(
            `${cfg.instructions.length.toLocaleString('en-US')} of ${BlockAgentBuilderData.LIMIT.toLocaleString('en-US')}`,
          ),
      ),
      h.textarea
        .class(
          stylex.props(
            textField.field,
            textField.multiline,
            styles.textarea,
            web.noResize,
            web.noShadow,
          ).className ?? '',
        )
        .attr('id', 'builder-instructions')
        .attr('maxlength', String(BlockAgentBuilderData.LIMIT))
        .attr('placeholder', 'Tell the agent what to do, and what never to do')
        .value(cfg.instructions)
        .on('input', ({ value }: { readonly value: string }) =>
          BlockAgentBuilderState.BuilderMessage.Instructions({ value }),
        ),
      h.div
        .class(InternalAgentKit.css(styles.sectionHead))
        .children(
          h.h3.class(InternalAgentKit.css(styles.label)).children('Tools'),
          h.span
            .class(InternalAgentKit.css(styles.counter, web.tabular))
            .children(`${toolsOn} of ${BlockAgentBuilderData.TOOLS.length} on`),
        ),
      h.ul
        .attr('aria-label', 'Tools')
        .class(InternalAgentKit.css(styles.list))
        .children(BlockAgentBuilderData.TOOLS.map((t, i) => toolRow(h, model, t, i))),
      h.div
        .class(InternalAgentKit.css(styles.knowRow))
        .children(h.h3.class(InternalAgentKit.css(styles.label)).children('Knowledge'), addFile(h)),
      cfg.files.length === 0
        ? h.p
            .class(InternalAgentKit.css(styles.hint, styles.noFiles))
            .children('No files yet. The agent answers from its instructions and tools alone.')
        : h.ul
            .attr('aria-label', 'Knowledge files')
            .class(InternalAgentKit.css(styles.list))
            .children(cfg.files.map((f, i) => fileRow(h, f, i))),
    );
};

const footer = (h: H, model: Model, escape: Escape) => {
  const dirty = !BlockAgentBuilderData.same(model.config, model.published);
  const publishing = model.publishing >= 0;
  const dot = (tone: 'pink' | 'amber', pulse: boolean) =>
    h.span
      .attr('aria-hidden', 'true')
      .class(InternalAgentKit.css(kit.dot, kit.dot2, pulse && kitWeb.pulse))
      .style({ backgroundColor: AgentKit.toneColors[tone].solid });
  const state = () => {
    if (publishing) {
      return [dot('pink', true), 'Publishing'];
    }
    return dirty
      ? [dot('amber', false), 'Unpublished changes']
      : [
          icon(h, { icon: CircleCheck, size: 16, color: AgentKit.toneColors.green.solid }),
          `Version ${model.version} is live`,
        ];
  };
  return h.div.class(InternalAgentKit.css(styles.footer)).children(
    h.p.attr('role', 'status').class(InternalAgentKit.css(styles.status)).children(state()),
    publishing
      ? InternalAgentKit.agentButton(h, { variant: 'outline', height: 10, pad: 4, ink: true })
          .key('publish')
          .attr('title', 'Cancel (Escape)')
          .on('click', BlockAgentBuilderState.BuilderMessage.CancelPublish())
          .on('keydown', escape, { preventDefault: false })
          .children(InternalAgentKit.spinner(h, 16, 'fg'), 'Publishing')
      : InternalAgentKit.agentButton(h, {
          variant: 'primary',
          height: 10,
          pad: 4,
          disabled: !dirty,
        })
          .key('publish')
          .attr('disabled', dirty ? undefined : '')
          .on('click', BlockAgentBuilderState.BuilderMessage.Publish())
          .children('Publish'),
  );
};

/** What Escape does: stop the answer, cancel the publish or leave the name field. */
const escapeMessage = (model: Model) => {
  if (model.live !== null) {
    return BlockAgentBuilderState.BuilderMessage.Stop();
  }
  if (model.publishing >= 0) {
    return BlockAgentBuilderState.BuilderMessage.CancelPublish();
  }
  return model.editing ? BlockAgentBuilderState.BuilderMessage.CancelName() : undefined;
};

const Control = Html.component(BlockAgentBuilderState.builderSpec).make({
  ...BlockAgentBuilderState.builderState,
  view: (h, model) => {
    const escape: Escape = ({ key }) => (key === 'Escape' ? escapeMessage(model) : undefined);
    return h.section
      .attr('aria-label', 'Agent builder')
      .class(InternalAgentKit.css(kit.surface, styles.surface), h.props.className)
      .on('keydown', escape, { preventDefault: false })
      .children(
        header(h, model),
        model.tab === 'configure'
          ? configure(h, model)
          : BlockAgentBuilderChat.chat(h, model, escape),
        footer(h, model, escape),
        h.p.attr('role', 'status').class(InternalAgentKit.srOnly).children(model.note),
      );
  },
});

/**
 * Name an agent, write its instructions, pick a model, switch its tools on or
 * off and add knowledge files, then test it in a chat before you publish. There
 * is no model: a reply is picked by the question and by what is switched on, and
 * it is written on Effect sleeps until Stop or Escape ends it.
 */
export function agentBuilder<M>(h: Html.H<M>, options: AgentBuilderOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      beatMs: options.beatMs ?? defaultBuilderBeatMs,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
