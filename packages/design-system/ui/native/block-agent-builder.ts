import * as Native from '@effect/ui-native/Native';
import { app } from '@repo/design-system/fixtures/agent-apps';
import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAgentBuilderData from '@repo/design-system/ui/block-agent-builder-data';
import type { FileRef, ToolDef } from '@repo/design-system/ui/block-agent-builder-data';
import { defaultBuilderBeatMs } from '@repo/design-system/ui/block-agent-builder-options';
import type { AgentBuilderOptions } from '@repo/design-system/ui/block-agent-builder-options';
import * as BlockAgentBuilderState from '@repo/design-system/ui/block-agent-builder-state';
import type { BuilderModel } from '@repo/design-system/ui/block-agent-builder-state';
import * as MenuNodes from '@repo/design-system/ui/menu-nodes';
import { button } from '@repo/design-system/ui/native/button';
import { dropdownMenu } from '@repo/design-system/ui/native/dropdown-menu';
import { icon } from '@repo/design-system/ui/native/icon';
import * as InternalAgentKit from '@repo/design-system/ui/native/internal/agent-kit';
import * as BlockAgentBuilderChat from '@repo/design-system/ui/native/internal/block-agent-builder-chat';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { blockAgentBuilder } from '@repo/design-system/ui/native/styles/block-agent-builder';
import { switchControl } from '@repo/design-system/ui/native/switch';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CircleCheck, File, Pencil, Upload, X } from 'lucide';

type H = ThemedH<typeof BlockAgentBuilderState.BuilderMessage.Type>;
type Model = BuilderModel;

const header = (h: H, model: Model) => {
  const kit = agentKit(h.reads.theme);
  const s = blockAgentBuilder(h.reads.theme);
  const { theme } = h.reads;
  const title = model.editing
    ? BlockAgentBuilderChat.field(h, s.nameField.view)
        .key('name-input')
        .prop('accessibilityLabel', 'Agent name')
        .prop('autoFocus', true)
        .prop('returnKeyType', 'done')
        .prop('submitBehavior', 'blurAndSubmit')
        .value(model.nameDraft)
        .on('input', ({ value }: { readonly value: string }) =>
          BlockAgentBuilderState.BuilderMessage.Name({ value }),
        )
        .on('blur', () => BlockAgentBuilderState.BuilderMessage.SaveName())
        .on('submit', () => BlockAgentBuilderState.BuilderMessage.SaveName())
    : h.view
        .key('name')
        .style(s.nameRow.view)
        .children(
          h.text
            .prop('accessibilityRole', 'header')
            .style(kit.title.text)
            .children(model.config.name),
          InternalAgentKit.iconButton(h, {
            variant: 'ghost',
            px: 6,
            label: 'Rename the agent',
            onPress: BlockAgentBuilderState.BuilderMessage.EditName(),
          })
            .key('rename')
            .children(icon(h, { icon: Pencil, size: 14, color: theme.fgMuted })),
        );
  return h.view.style(s.header.view).children(
    h.view
      .style(s.headerText.view)
      .children(
        title,
        h.text.style(s.teamLine.text).children(`Front desk team, version ${model.version}`),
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
      raised: true,
      tall: true,
    }),
  );
};

const toolRow = (h: H, model: Model, t: ToolDef, i: number) => {
  const s = blockAgentBuilder(h.reads.theme);
  const on = model.config.tools[i] === true;
  return h.view
    .key(`tool-${t.id}`)
    .style({
      ...s.row.view,
      ...s.toolRow.view,
      ...(i === BlockAgentBuilderData.TOOLS.length - 1 && s.toolRowLast.view),
    })
    .children(
      InternalAgentKit.appTile(h, app(t.app), 5, !on),
      h.view
        .style(s.rowCopy.view)
        .children(
          h.text.style(s.rowName.text).children(t.name),
          h.text.style(s.hint.text).children(t.desc),
        ),
      switchControl(h, {
        key: `builder-tool-${t.id}`,
        checked: on,
        onCheckedChange: (v) => BlockAgentBuilderState.BuilderMessage.Tool({ index: i, on: v }),
        attrs: { 'aria-label': `${t.name}: ${t.desc}` },
      }),
    );
};

const fileRow = (h: H, f: FileRef, i: number) => {
  const s = blockAgentBuilder(h.reads.theme);
  const { theme } = h.reads;
  return h.view
    .key(`file-${f.name}`)
    .style(s.row.view)
    .children(
      icon(h, { icon: File, size: 16, color: theme.fgMuted }),
      h.text.style(s.fileName.text).children(f.name),
      h.text.style(s.fileSize.text).children(BlockAgentBuilderData.kb(f.size)),
      InternalAgentKit.iconButton(h, {
        variant: 'ghost',
        px: 8,
        label: `Remove ${f.name}`,
        onPress: BlockAgentBuilderState.BuilderMessage.RemoveFile({ index: i }),
      })
        .key(`remove-${f.name}`)
        .children(icon(h, { icon: X, size: 16, color: theme.fgMuted })),
    );
};

/** There is no file chooser here: Add file takes the next sample file that is not on the list yet. */
const addFile = (h: H, model: Model) => {
  const have = new Set(model.config.files.map((f) => f.name));
  const next = BlockAgentBuilderData.SAMPLE_FILES.find((f) => !have.has(f.name));
  return button(h, {
    variant: 'outline',
    disabled: next === undefined,
    onPress:
      next === undefined
        ? undefined
        : BlockAgentBuilderState.BuilderMessage.Files({ files: [next] }),
    label: 'Add file',
  })
    .prop('accessibilityHint', 'Adds a sample knowledge file')
    .children(icon(h, { icon: Upload, size: 16, color: h.reads.theme.fg }));
};

const configure = (h: H, model: Model) => {
  const s = blockAgentBuilder(h.reads.theme);
  const cfg = model.config;
  const toolsOn = cfg.tools.filter(Boolean).length;
  const full = cfg.instructions.length >= BlockAgentBuilderData.LIMIT;
  return h.view
    .key('configure')
    .style(s.body.view)
    .children(
      h.view.style(s.modelRow.view).children(
        h.view.children(
          h.text.style(s.label.text).children('Model'),
          h.text
            .style(s.hint.text)
            .children(BlockAgentBuilderData.MODELS.find((m) => m.value === cfg.model)?.hint ?? ''),
        ),
        dropdownMenu(h, {
          key: 'builder-model',
          trigger: { label: cfg.model, variant: 'outline' },
          nodes: [
            MenuNodes.menuLabel({}, 'Model'),
            MenuNodes.menuRadioGroup(
              {
                value: cfg.model,
                onValueChange: (v: string) =>
                  BlockAgentBuilderState.BuilderMessage.Model({ value: v }),
              },
              ...BlockAgentBuilderData.MODELS.map((m) =>
                MenuNodes.menuRadioItem({ value: m.value, label: m.value }, m.value),
              ),
            ),
          ],
        }),
      ),
      h.view.style(s.sectionHead.view).children(
        h.text.style(s.label.text).children('Instructions'),
        h.text
          .prop('accessibilityLiveRegion', 'polite')
          .style({ ...s.counter.text, ...(full && s.counterFull.text) })
          .children(
            `${cfg.instructions.length.toLocaleString('en-US')} of ${BlockAgentBuilderData.LIMIT.toLocaleString('en-US')}`,
          ),
      ),
      BlockAgentBuilderChat.field(h, s.textarea.view, true)
        .prop('accessibilityLabel', 'Instructions')
        .prop('maxLength', BlockAgentBuilderData.LIMIT)
        .prop('placeholder', 'Tell the agent what to do, and what never to do')
        .value(cfg.instructions)
        .on('input', ({ value }: { readonly value: string }) =>
          BlockAgentBuilderState.BuilderMessage.Instructions({ value }),
        ),
      h.view
        .style(s.sectionHead.view)
        .children(
          h.text.prop('accessibilityRole', 'header').style(s.label.text).children('Tools'),
          h.text
            .style(s.counter.text)
            .children(`${toolsOn} of ${BlockAgentBuilderData.TOOLS.length} on`),
        ),
      h.view
        .prop('accessibilityLabel', 'Tools')
        .style(s.list.view)
        .children(BlockAgentBuilderData.TOOLS.map((t, i) => toolRow(h, model, t, i))),
      h.view
        .style(s.knowRow.view)
        .children(
          h.text.prop('accessibilityRole', 'header').style(s.label.text).children('Knowledge'),
          addFile(h, model),
        ),
      cfg.files.length === 0
        ? h.text
            .style({ ...s.hint.text, ...s.noFiles.text })
            .children('No files yet. The agent answers from its instructions and tools alone.')
        : h.view
            .prop('accessibilityLabel', 'Knowledge files')
            .style(s.list.view)
            .children(cfg.files.map((f, i) => fileRow(h, f, i))),
    );
};

const footer = (h: H, model: Model) => {
  const kit = agentKit(h.reads.theme);
  const s = blockAgentBuilder(h.reads.theme);
  const dirty = !BlockAgentBuilderData.same(model.config, model.published);
  const publishing = model.publishing >= 0;
  const dot = (tone: 'pink' | 'amber') =>
    h.view.style({
      ...kit.dot.view,
      ...kit.dot2.view,
      backgroundColor: AgentKit.toneColors[tone].solid,
    });
  const state = () => {
    if (publishing) {
      return [dot('pink'), h.text.style(s.status.text).children('Publishing')];
    }
    return dirty
      ? [dot('amber'), h.text.style(s.status.text).children('Unpublished changes')]
      : [
          icon(h, { icon: CircleCheck, size: 16, color: AgentKit.toneColors.green.solid }),
          h.text.style(s.status.text).children(`Version ${model.version} is live`),
        ];
  };
  return h.view.style(s.footer.view).children(
    h.view.prop('accessibilityLiveRegion', 'polite').style(s.status.view).children(state()),
    publishing
      ? button(h, {
          variant: 'outline',
          onPress: BlockAgentBuilderState.BuilderMessage.CancelPublish(),
          label: 'Publishing',
        }).key('publish')
      : button(h, {
          variant: 'primary',
          disabled: !dirty,
          onPress: dirty ? BlockAgentBuilderState.BuilderMessage.Publish() : undefined,
          label: 'Publish',
        }).key('publish'),
  );
};

const Control = Native.component({
  ...BlockAgentBuilderState.builderSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...BlockAgentBuilderState.builderState,
  view: (h, model) => {
    const kit = agentKit(h.reads.theme);
    const s = blockAgentBuilder(h.reads.theme);
    return h.view
      .prop('accessibilityLabel', 'Agent builder')
      .style({ ...kit.surface.view, ...s.surface.view })
      .children(
        header(h, model),
        model.tab === 'configure' ? configure(h, model) : BlockAgentBuilderChat.chat(h, model),
        footer(h, model),
        h.text
          .prop('accessibilityLiveRegion', 'polite')
          .style({ position: 'absolute', width: 1, height: 1, opacity: 0 })
          .children(model.note),
      );
  },
});

/**
 * Name an agent, write its instructions, pick a model, switch its tools on or
 * off and add knowledge files, then test it in a chat before you publish. There
 * is no model: a reply is picked by the question and by what is switched on, and
 * it is written on Effect sleeps until Stop ends it.
 */
export function agentBuilder<M>(h: ThemedH<M>, options: AgentBuilderOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      beatMs: options.beatMs ?? defaultBuilderBeatMs,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
