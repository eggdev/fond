import * as UiGallery from '@repo/application/ui/gallery';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { aspectRatio as uiAspectRatio } from '@repo/design-system/ui/web/aspect-ratio';
import { button } from '@repo/design-system/ui/web/button';
import { separator as uiSeparator } from '@repo/design-system/ui/web/separator';
import * as WebSidebar from '@repo/design-system/ui/web/sidebar';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Component, UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { CircleAlert } from 'lucide';

import { gallerySamples } from '@/src/gallery-samples';

const styles = stylex.create({
  sampleStage: { width: 960, maxWidth: '100%' },
  aspectRow: { display: 'flex', width: 480, maxWidth: '100%', alignItems: 'flex-start', gap: 24 },
  wide: { width: 280 },
  square: { width: 140 },
  sample: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    backgroundColor: 'var(--press)',
    color: 'var(--fg-muted)',
    fontSize: 14,
    lineHeight: '20px',
  },
  separatorDemo: { width: 400, maxWidth: '100%', fontSize: 14, lineHeight: '20px' },
  column: { display: 'flex', flexDirection: 'column', gap: 4 },
  title: { fontWeight: 500 },
  description: { color: 'var(--fg-muted)' },
  divider: { marginBlock: 16 },
  links: { display: 'flex', height: 20, alignItems: 'center', gap: 16 },
  stage: { minHeight: '100svh', padding: 40, backgroundColor: 'var(--bg)', color: 'var(--fg)' },
  galleryHeader: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    marginBottom: 28,
    maxWidth: 640,
  },
  galleryTitle: {
    fontSize: 28,
    lineHeight: '34px',
    fontWeight: 600,
    letterSpacing: '-0.025em',
    color: 'var(--fg)',
  },
  gallerySubtitle: { fontSize: 14, lineHeight: '20px', color: 'var(--fg-muted)' },
  groups: { display: 'flex', flexDirection: 'column', gap: 28 },
  groupCard: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--line)',
    backgroundColor: 'var(--surface)',
    padding: 20,
    boxShadow: 'var(--elevation-card)',
  },
  index: {
    columnCount: { default: 1, '@media (min-width: 640px)': 3 },
    columnGap: 24,
    paddingInlineStart: 0,
    listStyleType: 'none',
    fontSize: 14,
    lineHeight: '26px',
  },
  indexItem: { breakInside: 'avoid' },
  indexLink: {
    color: { default: 'var(--fg-muted)', ':hover': { '@media (hover: hover)': 'var(--fg)' } },
    textDecoration: { default: 'none', ':hover': { '@media (hover: hover)': 'underline' } },
  },
});

type GalleryGroup = {
  readonly title: string;
  readonly match: (name: string) => boolean;
};

const galleryGroups: ReadonlyArray<GalleryGroup> = [
  { title: 'Reference blocks', match: (name) => name.startsWith('block-') },
  { title: 'Interactive patterns', match: (name) => name.startsWith('ix-') },
  {
    title: 'Charts and data visualization',
    match: (name) =>
      name.includes('chart') || name.startsWith('gauge') || name.startsWith('sparkline'),
  },
  {
    title: 'AI and agent surfaces',
    match: (name) =>
      name.startsWith('ai') ||
      name.startsWith('agent') ||
      name.startsWith('thinking') ||
      name.startsWith('streaming') ||
      name.startsWith('tool-'),
  },
  { title: 'Core components', match: () => true },
];

function groupedGalleryNames(names: ReadonlyArray<string>) {
  const buckets = new Map<string, string[]>(galleryGroups.map((group) => [group.title, []]));
  for (const key of names.toSorted((a, b) => a.localeCompare(b))) {
    const group = galleryGroups.find((candidate) => candidate.match(key));
    if (group) {
      buckets.get(group.title)?.push(key);
    }
  }
  return [
    'Core components',
    'Reference blocks',
    'Interactive patterns',
    'AI and agent surfaces',
    'Charts and data visualization',
  ]
    .map((title) => ({ title, items: buckets.get(title) ?? [] }))
    .filter((section) => section.items.length > 0);
}

/** The sample dimensions and content match the incoming gallery for pixel comparisons. */
function aspectRatio<M>(h: Html.H<M>) {
  return h.div.class(stylex.props(styles.aspectRow).className).children(
    h.div.class(stylex.props(styles.wide).className).children(
      uiAspectRatio(h, {
        ratio: 16 / 9,
        className: stylex.props(styles.sample).className,
      }).children('16:9'),
    ),
    h.div
      .class(stylex.props(styles.square).className)
      .children(
        uiAspectRatio(h, { className: stylex.props(styles.sample).className }).children('1:1'),
      ),
  );
}

function separator<M>(h: Html.H<M>) {
  return h.div
    .class(stylex.props(styles.separatorDemo).className)
    .children(
      h.div
        .class(stylex.props(styles.column).className)
        .children(
          h.div.class(stylex.props(styles.title).className).children('Effect UI'),
          h.div
            .class(stylex.props(styles.description).className)
            .children('Components for the web, without React.'),
        ),
      uiSeparator(h, { className: stylex.props(styles.divider).className }),
      h.div
        .class(stylex.props(styles.links).className)
        .children(
          h.span('Blog'),
          uiSeparator(h, { orientation: 'vertical' }).key('v1'),
          h.span('Docs'),
          uiSeparator(h, { orientation: 'vertical' }).key('v2'),
          h.span('Source'),
        ),
      uiSeparator(h, { decorative: false, className: stylex.props(styles.divider).className }),
    );
}

const LinkMessage = UiSchema.TaggedEnum({ Pressed: {} });
const LinkSample = Html.component({
  name: 'LinkButtonSample',
  model: Schema.Number,
  message: LinkMessage,
}).make({
  init: () => 0,
  update: { Pressed: ($) => $.model + 1 },
  view: (h, count) =>
    h.div.children(
      button(h, { label: 'link sm', variant: 'link', small: true, onPress: LinkMessage.Pressed() }),
      count > 0 && h.output(String(count)),
    ),
});
function linkButton<M>(h: Html.H<M>) {
  return LinkSample(h, {});
}
function sidebarLabel<M>(h: Html.H<M>) {
  return WebSidebar.sidebarGroupLabel(h).children('Workspace');
}

const SampleMessage = UiSchema.TaggedEnum({ Pressed: {}, Changed: { value: Schema.Boolean } });
const SamplePage = Html.component({
  name: 'ComponentGallerySample',
  props: Schema.Struct({ name: Schema.String }),
  model: Schema.Struct({ pressed: Schema.Boolean }),
  message: SampleMessage,
}).make({
  init: () => ({ pressed: false }),
  update: { Pressed: ($) => $.model, Changed: ($, { value }) => $.evolve({ pressed: value }) },
  view: (h, { pressed }) => {
    const samples = gallerySamples(h, SampleMessage.Pressed(), pressed, (value) =>
      SampleMessage.Changed({ value }),
    );
    const { name } = h.props;
    return UiGallery.hasGallerySample(samples, name) ? samples[name]() : h.p('Demo not found');
  },
});
const demos = {
  'aspect-ratio': aspectRatio,
  'button-link': linkButton,
  separator,
  'sidebar-group-label': sidebarLabel,
};
const hasDemo = (name: string): name is keyof typeof demos => Object.hasOwn(demos, name);

/**
 * Design proposals, at /gallery/proposal-<slug>. Development only, so a
 * production build never ships them. See .agents/skills/design-proposal/SKILL.md.
 */
const NotesListProposal = import.meta.env.DEV
  ? Component.lazy('NotesListProposal', async () => {
      const loaded = await import('@/src/proposals/notes-list');
      return loaded.NotesListProposal;
    })
  : undefined;
const PantryProposal = import.meta.env.DEV
  ? Component.lazy('PantryProposal', async () => {
      const loaded = await import('@/src/proposals/pantry');
      return loaded.PantryProposal;
    })
  : undefined;
const proposalFallback =
  <M>(h: Html.H<M>) =>
  (result: AsyncResult.AsyncResult<unknown, unknown>) =>
    h.main.class(stylex.props(styles.stage).className).children(
      AsyncResult.isFailure(result)
        ? WebAlert.alert(h, {
            variant: 'destructive',
            icon: CircleAlert,
            title: 'Could not load the proposal',
            description: 'Reload the page to try again.',
          })
        : h.div
            .attr('role', 'status')
            .attr('aria-label', 'Loading proposal')
            .class('flex max-w-xl flex-col gap-3')
            .children(
              skeleton(h, { height: 7, width: 80, className: 'max-w-full' }),
              skeleton(h, { height: 5 }),
              skeleton(h, { height: 5, width: '66%' }),
            ),
    );
function proposal<M>(h: Html.H<M>, name: string | undefined) {
  if (NotesListProposal !== undefined && name === 'proposal-notes-list') {
    return NotesListProposal(h, { fallback: proposalFallback(h) });
  }
  if (PantryProposal !== undefined && name === 'proposal-pantry') {
    return PantryProposal(h, { fallback: proposalFallback(h) });
  }
  return null;
}

function gallery<M>(h: Html.H<M>, name?: string) {
  const choosing = proposal(h, name);
  if (choosing) {
    return choosing;
  }
  const demo = name && hasDemo(name) ? demos[name] : undefined;
  return h.main.class(stylex.props(styles.stage).className).children(
    name === undefined
      ? h.div.children(
          h.div
            .class(stylex.props(styles.galleryHeader).className)
            .children(
              h.h1
                .class(stylex.props(styles.galleryTitle).className)
                .children('Design system gallery'),
              h.p
                .class(stylex.props(styles.gallerySubtitle).className)
                .children(
                  'Live Effect UI components, interaction patterns, and full-screen reference blocks. See DESIGN.md for usage rules.',
                ),
            ),
          h.div.class(stylex.props(styles.groups).className).children(
            groupedGalleryNames(UiGallery.galleryNames).map((section) =>
              h.section
                .key(section.title)
                .class(stylex.props(styles.groupCard).className)
                .children(
                  WebSidebar.sidebarGroupLabel(h).children(
                    `${section.title} (${section.items.length})`,
                  ),
                  h.ul.class(stylex.props(styles.index).className).children(
                    section.items.map((key) =>
                      h.li
                        .key(key)
                        .class(stylex.props(styles.indexItem).className)
                        .children(
                          h.a
                            .attr('href', `/gallery/${key}`)
                            .class(stylex.props(styles.indexLink).className)
                            .children(key),
                        ),
                    ),
                  ),
                ),
            ),
          ),
        )
      : h.div
          .attr('id', 'stage')
          .class(stylex.props(styles.sampleStage).className)
          .children(demo ? demo(h) : SamplePage(h, { key: name, props: { name } })),
  );
}

export const Gallery = Html.component({
  name: 'ComponentGallery',
  props: Schema.Struct({ name: Schema.optional(Schema.String) }),
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => gallery(h, h.props.name),
});
