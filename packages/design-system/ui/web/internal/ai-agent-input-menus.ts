import * as AiAgentInputHelpers from '@repo/design-system/ui/ai-agent-input-helpers';
import type {
  AiAgentInputAttachment,
  AiAgentInputModelOption,
  AiAgentInputSkillOption,
} from '@repo/design-system/ui/ai-agent-input-options';
import type { AiAgentInputModel } from '@repo/design-system/ui/ai-agent-input-state';
import * as AiAgentInputState from '@repo/design-system/ui/ai-agent-input-state';
import { aiAgentInput as styles } from '@repo/design-system/ui/styles/ai-agent-input';
import { icon } from '@repo/design-system/ui/web/icon';
import { aiAgentInputWeb as web } from '@repo/design-system/ui/web/internal/ai-agent-input.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import {
  BookOpen,
  Bot,
  Check,
  ChevronRight,
  Cpu,
  Image as ImageIcon,
  Paperclip,
  Sparkles,
  X,
} from 'lucide';

const css = (...parts: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...parts).className ?? '';

type Msg = typeof AiAgentInputState.AiAgentInputMessage.Type;

const modelIconFor = (id: string) => {
  if (id.startsWith('gpt')) {
    return Bot;
  }
  if (id.startsWith('gemini')) {
    return Sparkles;
  }
  return Cpu;
};

export function renderWebAttachmentChips(
  h: Html.H<Msg>,
  attachments: ReadonlyArray<AiAgentInputAttachment>,
) {
  if (attachments.length === 0) {
    return null;
  }
  return h.div
    .key('chips')
    .class(css(styles.chips))
    .children(
      attachments.map((att) =>
        h.span
          .key(`att-${att.id}`)
          .class(css(styles.chip))
          .children(
            icon(h, {
              icon: att.kind === 'image' ? ImageIcon : Paperclip,
              size: 13,
              strokeWidth: 1.75,
            }),
            h.span.class(css(styles.chipName, web.chipName)).children(att.name),
            h.button
              .attr('type', 'button')
              .attr('aria-label', `Remove ${att.name}`)
              .class(css(styles.chipRemove, web.chipRemove))
              .on('click', AiAgentInputState.AiAgentInputMessage.AttachmentRemoved({ id: att.id }))
              .children(icon(h, { icon: X, size: 11, strokeWidth: 2 })),
          ),
      ),
    );
}

export function renderWebSkillPills(
  h: Html.H<Msg>,
  activeSkills: ReadonlyArray<string>,
  allSkills: ReadonlyArray<AiAgentInputSkillOption>,
) {
  if (activeSkills.length === 0) {
    return null;
  }
  return h.div
    .key('skill-pills')
    .class(css(styles.skillPills))
    .children(
      activeSkills.map((id) => {
        const name = AiAgentInputHelpers.skillNameById(allSkills, id);
        return h.span
          .key(`skill-${id}`)
          .class(css(styles.skillPill))
          .children(
            h.span.class(css(styles.skillPillLabel)).children(`/${name}`),
            h.button
              .attr('type', 'button')
              .attr('aria-label', `Remove ${name}`)
              .class(css(styles.skillPillRemove, web.skillPillRemove))
              .on('click', AiAgentInputState.AiAgentInputMessage.SkillRemoved({ id }))
              .children(icon(h, { icon: X, size: 11, strokeWidth: 2 })),
          );
      }),
    );
}

export function renderWebSlashMenu(
  h: Html.H<Msg>,
  model: AiAgentInputModel,
  skills: ReadonlyArray<AiAgentInputSkillOption>,
) {
  if (!model.slashOpen || model.phase === 'enhancing') {
    return null;
  }
  const results = AiAgentInputHelpers.filterSlashSkills(skills, model.slashQuery);
  return h.div
    .key('slash')
    .attrs({
      role: 'listbox',
      'aria-label': 'Skills',
      'data-keyboard': model.slashKeyboard ? 'true' : undefined,
    })
    .class(css(styles.slashMenu, web.slashMenu))
    .children(
      h.div.class(css(styles.menuLabel)).children('Skills'),
      results.length > 0
        ? results.map((skill, index) => {
            const active = index === model.slashIndex;
            return h.button
              .key(skill.id)
              .attrs({
                type: 'button',
                role: 'option',
                'aria-selected': active ? 'true' : 'false',
              })
              .class(css(styles.menuItem, web.menuItem, active && styles.menuItemActive))
              .on('pointerenter', AiAgentInputState.AiAgentInputMessage.SlashHovered({ index }))
              .on('click', AiAgentInputState.AiAgentInputMessage.SlashPicked({ id: skill.id }))
              .children(h.span.class(css(styles.menuName, web.menuName)).children(skill.name));
          })
        : h.div.class(css(styles.slashEmpty)).children('No matching skills'),
    );
}

export function renderWebPlusMenu(
  h: Html.H<Msg>,
  model: AiAgentInputModel,
  models: ReadonlyArray<AiAgentInputModelOption>,
  skills: ReadonlyArray<AiAgentInputSkillOption>,
) {
  if (!model.menuOpen) {
    return null;
  }
  const photoIndex = model.attachments.filter((item) => item.kind === 'image').length + 1;
  const fileIndex = model.attachments.filter((item) => item.kind === 'file').length + 1;
  return h.div
    .key('menu')
    .attr('role', 'menu')
    .class(css(styles.menu, web.menu))
    .children(
      h.button
        .key('photos')
        .attrs({ type: 'button', role: 'menuitem' })
        .class(css(styles.menuItem, web.menuItem))
        .on(
          'click',
          AiAgentInputState.AiAgentInputMessage.AttachmentAdded({
            name: `photo-${photoIndex}.png`,
            kind: 'image',
          }),
        )
        .children(
          icon(h, { icon: ImageIcon, size: 14, strokeWidth: 1.75 }),
          h.span.class(css(styles.menuName, web.menuName)).children('Add photos'),
        ),
      h.button
        .key('files')
        .attrs({ type: 'button', role: 'menuitem' })
        .class(css(styles.menuItem, web.menuItem))
        .on(
          'click',
          AiAgentInputState.AiAgentInputMessage.AttachmentAdded({
            name: `document-${fileIndex}.md`,
            kind: 'file',
          }),
        )
        .children(
          icon(h, { icon: Paperclip, size: 14, strokeWidth: 1.75 }),
          h.span.class(css(styles.menuName, web.menuName)).children('Attach files'),
        ),
      h.div.key('divider-1').class(css(styles.menuDivider)),
      h.div
        .key('skills')
        .class(css(styles.menuSub))
        .on('pointerenter', AiAgentInputState.AiAgentInputMessage.SkillsOpened())
        .on('pointerleave', AiAgentInputState.AiAgentInputMessage.SkillsClosed())
        .children(
          h.button
            .attrs({
              type: 'button',
              role: 'menuitem',
              'aria-haspopup': 'menu',
              'aria-expanded': model.skillsOpen ? 'true' : 'false',
            })
            .class(css(styles.menuItem, web.menuItem))
            .on('click', AiAgentInputState.AiAgentInputMessage.SkillsToggled())
            .children(
              icon(h, { icon: BookOpen, size: 14, strokeWidth: 1.75 }),
              h.span.class(css(styles.menuName, web.menuName)).children('Skills'),
              icon(h, { icon: ChevronRight, size: 14, strokeWidth: 1.75 }),
            ),
          model.skillsOpen &&
            h.div
              .key('flyout')
              .attr('role', 'menu')
              .class(css(styles.menuFlyout, web.menuFlyout))
              .children(
                skills.map((skill) =>
                  h.button
                    .key(skill.id)
                    .attrs({ type: 'button', role: 'menuitem' })
                    .class(css(styles.menuItem, web.menuItem))
                    .on(
                      'click',
                      AiAgentInputState.AiAgentInputMessage.SkillPicked({ id: skill.id }),
                    )
                    .children(
                      h.span.class(css(styles.menuName, web.menuName)).children(skill.name),
                    ),
                ),
              ),
        ),
      h.div.key('divider-2').class(css(styles.menuDivider)),
      h.div.key('model-label').class(css(styles.menuLabel)).children('Model'),
      models.map((item) => {
        const selected = model.model === item.id;
        return h.div
          .key(item.id)
          .class(css(styles.menuSub))
          .on('pointerenter', AiAgentInputState.AiAgentInputMessage.ModelHovered({ id: item.id }))
          .on('pointerleave', AiAgentInputState.AiAgentInputMessage.ModelHovered({ id: '' }))
          .children(
            h.button
              .attrs({
                type: 'button',
                role: 'menuitemradio',
                'aria-checked': selected ? 'true' : 'false',
              })
              .class(css(styles.menuItem, web.menuItem))
              .on('click', AiAgentInputState.AiAgentInputMessage.ModelPicked({ id: item.id }))
              .children(
                icon(h, { icon: modelIconFor(item.id), size: 14, strokeWidth: 1.75 }),
                h.span.class(css(styles.menuName, web.menuName)).children(item.name),
                selected && icon(h, { icon: Check, size: 14, strokeWidth: 2 }),
              ),
            model.hoveredModel === item.id &&
              h.div
                .key('popover')
                .attr('role', 'tooltip')
                .class(css(styles.menuPopover, web.menuPopover))
                .children(
                  h.div.class(css(styles.popoverTitle)).children(item.name),
                  h.p.class(css(styles.popoverDesc)).children(item.desc),
                  h.div.class(css(styles.popoverMeta)).children(item.context),
                ),
          );
      }),
    );
}
