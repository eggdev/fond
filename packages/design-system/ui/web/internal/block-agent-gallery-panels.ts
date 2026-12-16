import { app } from '@repo/design-system/fixtures/agent-apps';
import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAgentGalleryData from '@repo/design-system/ui/block-agent-gallery-data';
import type { Agent } from '@repo/design-system/ui/block-agent-gallery-data';
import * as BlockAgentGalleryState from '@repo/design-system/ui/block-agent-gallery-state';
import type { Flow, Preview } from '@repo/design-system/ui/block-agent-gallery-state';
import { blockAgentGallery as styles } from '@repo/design-system/ui/styles/block-agent-gallery';
import { icon } from '@repo/design-system/ui/web/icon';
import * as InternalAgentKit from '@repo/design-system/ui/web/internal/agent-kit';
import { blockAgentGalleryWeb as web } from '@repo/design-system/ui/web/internal/block-agent-gallery.stylex';
import type { Html } from 'effect/ui/html';
import { Check, CircleCheck, Sparkles } from 'lucide';

type H = Html.H<typeof BlockAgentGalleryState.GalleryMessage.Type>;
type Escape = (e: {
  readonly key: string;
}) => typeof BlockAgentGalleryState.GalleryMessage.Type | undefined;

const frame = (h: H, a: Agent) =>
  h.div
    .key(`panel-${a.id}`)
    .attr('data-focus', 'panel')
    .attr('tabindex', '-1')
    .class(InternalAgentKit.css(styles.panel, web.panel));

/** The sample run: each step starts after the one before it and ends with a check. */
export const previewPanel = (h: H, a: Agent, p: Preview, escape: Escape) =>
  frame(h, a).children(
    h.p
      .class(InternalAgentKit.css(styles.panelTitle))
      .children(icon(h, { icon: Sparkles, size: 16, color: 'var(--accent)' }), 'Sample run'),
    h.ol
      .attr('aria-label', 'Sample run')
      .class(InternalAgentKit.css(styles.steps))
      .children(
        a.run.map((line, i) => {
          if (p.beats < i * BlockAgentGalleryData.BEATS_PER_STEP) {
            return null;
          }
          const done = p.beats >= (i + 1) * BlockAgentGalleryData.BEATS_PER_STEP;
          return h.li
            .key(`step-${i}`)
            .class(InternalAgentKit.css(styles.step))
            .children(
              done
                ? icon(h, { icon: CircleCheck, size: 16, color: AgentKit.toneColors.green.solid })
                : InternalAgentKit.spinner(h, 16, 'muted'),
              h.span.children(line),
              h.span.class(InternalAgentKit.srOnly).children(done ? ', done' : ', running'),
            );
        }),
      ),
    h.div.class(InternalAgentKit.css(styles.panelFoot)).children(
      InternalAgentKit.agentButton(h, { variant: 'ghost', height: 9, pad: 3, ink: true })
        .key('back')
        .attr('title', 'Back (Escape)')
        .on('click', BlockAgentGalleryState.GalleryMessage.Close())
        .on('keydown', escape, { preventDefault: false })
        .children('Back'),
      InternalAgentKit.agentButton(h, { variant: 'primary', height: 9, pad: 3.5 })
        .key('go')
        .on('click', BlockAgentGalleryState.GalleryMessage.Install({ id: a.id }))
        .on('keydown', escape, { preventDefault: false })
        .children('Install'),
    ),
  );

/** Step one of installing: where the agent works. */
export const wherePanel = (h: H, a: Agent, f: Flow, escape: Escape) =>
  frame(h, a).children(
    h.p.class(InternalAgentKit.css(styles.panelTitle)).children(`Install ${a.name} in`),
    h.div
      .attr('role', 'radiogroup')
      .attr('aria-label', `Where to install ${a.name}`)
      .class(InternalAgentKit.css(styles.options))
      .children(
        BlockAgentGalleryData.WHERES.map((w) => {
          const on = w.id === f.where;
          return h.label
            .key(`where-${w.id}`)
            .class(
              InternalAgentKit.css(
                styles.option,
                web.option,
                on && styles.optionOn,
                on && web.optionOn,
              ),
            )
            .children(
              h.input
                .attr('type', 'radio')
                .attr('name', `where-${a.id}`)
                .attr('value', w.id)
                .class(InternalAgentKit.srOnly)
                .checked(on)
                .on('change', () => BlockAgentGalleryState.GalleryMessage.Where({ value: w.id }))
                .on('keydown', escape, { preventDefault: false }),
              h.span
                .attr('aria-hidden', 'true')
                .class(
                  InternalAgentKit.css(
                    styles.radio,
                    web.radio,
                    on && styles.radioOn,
                    on && web.radioOn,
                  ),
                )
                .children(
                  h.span.class(
                    InternalAgentKit.css(styles.radioDot, web.radioDot, on && web.radioDotOn),
                  ),
                ),
              h.span
                .class(InternalAgentKit.css(styles.optionCopy))
                .children(
                  h.span.class(InternalAgentKit.css(styles.optionName, web.block)).children(w.name),
                  h.span.class(InternalAgentKit.css(styles.optionHint, web.block)).children(w.hint),
                ),
            );
        }),
      ),
    h.div
      .class(InternalAgentKit.css(styles.panelFoot))
      .children(
        InternalAgentKit.agentButton(h, { variant: 'ghost', height: 9, pad: 3, ink: true })
          .key('cancel')
          .attr('title', 'Cancel (Escape)')
          .on('click', BlockAgentGalleryState.GalleryMessage.Close())
          .on('keydown', escape, { preventDefault: false })
          .children('Cancel'),
        InternalAgentKit.agentButton(h, { variant: 'primary', height: 9, pad: 3.5 })
          .key('go')
          .on('click', BlockAgentGalleryState.GalleryMessage.Next())
          .on('keydown', escape, { preventDefault: false })
          .children('Next'),
      ),
  );

const allowRow = (h: H, f: Flow, id: string, escape: Escape) => {
  const ap = app(id);
  const allowed = f.allowed.includes(id);
  const allowing = f.allowing === id;
  const busy = allowing || f.step === 'installing';
  return h.li
    .key(`allow-${id}`)
    .class(InternalAgentKit.css(styles.option, styles.allowRow))
    .children(
      InternalAgentKit.appTile(h, ap, 5),
      h.span.class(InternalAgentKit.css(styles.allowName, web.clip)).children(ap.name),
      allowed
        ? h.span
            .class(InternalAgentKit.css(styles.allowed))
            .children(
              icon(h, { icon: Check, size: 16, color: AgentKit.toneColors.green.solid }),
              'Allowed',
            )
        : InternalAgentKit.agentButton(h, {
            variant: 'outline',
            height: 9,
            pad: 3,
            ink: true,
            extra: [styles.allowButton],
          })
            .key(`allow-btn-${id}`)
            .attr('aria-label', `${allowing ? 'Allowing' : 'Allow'} ${ap.name}`)
            .attr('aria-disabled', busy ? 'true' : undefined)
            .on('click', BlockAgentGalleryState.GalleryMessage.Allow({ app: id }))
            .on('keydown', escape, { preventDefault: false })
            .children(allowing ? [InternalAgentKit.spinner(h, 14, 'fg'), 'Allowing'] : 'Allow'),
    );
};

/** Step two: which apps the agent may use, one Allow each, then the install itself. */
export const allowPanel = (h: H, a: Agent, f: Flow, escape: Escape) => {
  const installing = f.step === 'installing';
  const all = a.apps.every((x) => f.allowed.includes(x));
  const blocked = (!all || f.allowing !== '') && !installing;
  return frame(h, a).children(
    h.p
      .class(InternalAgentKit.css(styles.panelTitle))
      .children(`Allow access in ${BlockAgentGalleryData.whereName(f.where)}`),
    h.ul
      .attr('aria-label', 'Apps to allow')
      .class(InternalAgentKit.css(styles.allowList))
      .children(a.apps.map((id) => allowRow(h, f, id, escape))),
    h.p
      .attr('aria-live', 'polite')
      .class(InternalAgentKit.css(styles.allowCount))
      .children(`${f.allowed.length} of ${a.apps.length} apps allowed`),
    h.div.class(InternalAgentKit.css(styles.panelFoot, styles.panelFootTight)).children(
      InternalAgentKit.agentButton(h, { variant: 'ghost', height: 9, pad: 3, ink: true })
        .key('back')
        .attr('aria-disabled', installing ? 'true' : undefined)
        .on('click', BlockAgentGalleryState.GalleryMessage.FlowBack())
        .on('keydown', escape, { preventDefault: false })
        .children('Back'),
      InternalAgentKit.agentButton(h, {
        variant: 'primary',
        height: 9,
        pad: 3.5,
        disabled: blocked,
      })
        .key('go')
        .attr('title', installing ? 'Cancel (Escape)' : undefined)
        .attr('disabled', blocked ? '' : undefined)
        .attr('aria-disabled', installing ? 'true' : undefined)
        .on('click', BlockAgentGalleryState.GalleryMessage.DoInstall())
        .on('keydown', escape, { preventDefault: false })
        .children(
          installing ? [InternalAgentKit.spinner(h, 16, 'onAccent'), 'Installing'] : 'Install',
        ),
    ),
  );
};
