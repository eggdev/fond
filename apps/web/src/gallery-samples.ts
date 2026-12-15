import type { GalleryName } from '@repo/application/ui/gallery';
import * as Gallery from '@repo/application/ui/gallery';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import * as Breadcrumb from '@repo/design-system/ui/web/breadcrumb';
import { button } from '@repo/design-system/ui/web/button';
import * as ButtonGroup from '@repo/design-system/ui/web/button-group';
import * as WebCard from '@repo/design-system/ui/web/card';
import * as ColorSwatch from '@repo/design-system/ui/web/color-swatch';
import { empty } from '@repo/design-system/ui/web/empty';
import { icon } from '@repo/design-system/ui/web/icon';
import { input } from '@repo/design-system/ui/web/input';
import { sectionHeader } from '@repo/design-system/ui/web/section-header';
import { spinner } from '@repo/design-system/ui/web/spinner';
import { textarea } from '@repo/design-system/ui/web/textarea';
import { toggle } from '@repo/design-system/ui/web/toggle';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

import { galleryAvatar } from '@/src/gallery-avatar';
import { galleryAvatarGroup } from '@/src/gallery-avatar-group';
import { buttonStates } from '@/src/gallery-button-states';
import { galleryChartPorts } from '@/src/gallery-chart-ports';
import { galleryChecks } from '@/src/gallery-checks';
import { galleryChoiceGroups } from '@/src/gallery-choice-groups';
import { galleryClipboard } from '@/src/gallery-clipboard';
import { galleryCombobox } from '@/src/gallery-combobox';
import { galleryDisclosures } from '@/src/gallery-disclosures';
import { galleryDrawer } from '@/src/gallery-drawer';
import { emptyStates } from '@/src/gallery-empty-states';
import { galleryFields } from '@/src/gallery-fields';
import { galleryGauge } from '@/src/gallery-gauge';
import { galleryIconButton } from '@/src/gallery-icon-button';
import { galleryInputGroup } from '@/src/gallery-input-group';
import { galleryIxIconStack } from '@/src/gallery-ix-icon-stack';
import { galleryIxIconTile } from '@/src/gallery-ix-icon-tile';
import { galleryMultiSelect } from '@/src/gallery-multi-select';
import { galleryNativeSelect } from '@/src/gallery-native-select';
import { galleryNotification } from '@/src/gallery-notification';
import { galleryOnboarding } from '@/src/gallery-onboarding';
import { galleryOverlays } from '@/src/gallery-overlays';
import { galleryPagination } from '@/src/gallery-pagination';
import { galleryRanges } from '@/src/gallery-ranges';
import { gallerySelect } from '@/src/gallery-select';
import { gallerySkeleton } from '@/src/gallery-skeleton';
import { gallerySpecialtyInputs } from '@/src/gallery-specialty-inputs';
import { galleryStatCard } from '@/src/gallery-stat-card';
import { galleryStatusIndicator } from '@/src/gallery-status-indicator';
import { gallerySteps } from '@/src/gallery-steps';
import { galleryTable } from '@/src/gallery-table';
import { galleryTabs } from '@/src/gallery-tabs';
import { galleryTimeline } from '@/src/gallery-timeline';
import { galleryTypography } from '@/src/gallery-typography';
import { galleryUiPorts } from '@/src/gallery-ui-ports';

const layout = stylex.create({
  groups: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 24 },
  badgeList: { display: 'flex', flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 8 },
  swatches: { display: 'flex', flexDirection: 'row', alignItems: 'flex-end', gap: 16 },
  column: { display: 'flex', flexDirection: 'column', gap: 16 },
  columnLg: { display: 'flex', flexDirection: 'column', gap: 24 },
  empty: { width: 640, maxWidth: '100%' },
  section: { display: 'flex', width: 720, maxWidth: '100%', flexDirection: 'column', gap: 32 },
  spinner: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 24 },
  toggleRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  toggle: { display: 'flex', flexDirection: 'column', gap: 16 },
});
export function gallerySamples<M>(
  h: Html.H<M>,
  press: M,
  pressed: boolean,
  onPressedChange: (value: boolean) => M,
) {
  return {
    ...gallerySpecialtyInputs(h),
    ...galleryRanges(h),
    ...galleryTable(h),
    ...galleryOverlays(h),
    ...galleryNativeSelect(h),
    ...gallerySkeleton(h),
    ...galleryStatusIndicator(h),
    ...gallerySelect(h),
    ...galleryAvatar(h),
    ...galleryMultiSelect(h),
    ...galleryAvatarGroup(h),
    ...galleryInputGroup(h),
    ...galleryIconButton(h),
    ...galleryTypography(h),
    ...galleryCombobox(h),
    ...gallerySteps(h),
    ...galleryTimeline(h),
    ...galleryDrawer(h),
    ...galleryStatCard(h),
    ...galleryIxIconStack(h),
    ...galleryNotification(h),
    ...galleryIxIconTile(h),
    ...galleryGauge(h),
    ...galleryClipboard(h),
    ...galleryTabs(h),
    ...galleryPagination(h),
    ...galleryOnboarding(h),
    ...galleryDisclosures(h),
    ...galleryChecks(h),
    ...galleryFields(h),
    ...galleryChoiceGroups(h),
    ...galleryChartPorts(h),
    ...galleryUiPorts(h),
    alert: () =>
      h.div
        .class(stylex.props(layout.column).className)
        .style({ width: '480px', maxWidth: '100%' })
        .children(
          WebAlert.alert(h, {
            icon: Gallery.galleryIcons.alert,
            title: 'Heads up',
            description: 'You can add components to your app using the CLI.',
          }),
          WebAlert.alert(h, {
            variant: 'destructive',
            icon: Gallery.galleryIcons.error,
            title: 'Error',
            description: 'Your session has expired. Please log in again.',
          }),
        ),
    'button-group': () =>
      h.div.class(stylex.props(layout.groups).className).children(
        ButtonGroup.buttonGroup(h).children(
          ...['Years', 'Months', 'Days'].map((label) =>
            button(h, { variant: 'outline', label, onPress: press }).key(label),
          ),
        ),
        ButtonGroup.buttonGroup(h, { orientation: 'vertical' })
          .style({ width: '160px' })
          .children(
            ...['Top', 'Middle', 'Bottom'].map((label) =>
              button(h, { variant: 'outline', label, onPress: press }).key(label),
            ),
          ),
        ButtonGroup.buttonGroup(h, { attached: false }).children(
          ButtonGroup.buttonGroupItem(h).children(
            button(h, { variant: 'secondary', label: 'Cancel', onPress: press }),
          ),
          ButtonGroup.buttonGroupItem(h).children(button(h, { label: 'Save', onPress: press })),
        ),
      ),
    breadcrumb: () =>
      h.div
        .class(stylex.props(layout.columnLg).className)
        .children(
          Breadcrumb.breadcrumb(h, { label: 'Component breadcrumb example' }).children(
            Breadcrumb.breadcrumbList(h).children(
              Breadcrumb.breadcrumbItem(h).children(
                Breadcrumb.breadcrumbLink(h, { href: '#home' }).children('Home'),
              ),
              Breadcrumb.breadcrumbSeparator(h),
              Breadcrumb.breadcrumbItem(h).children(
                Breadcrumb.breadcrumbLink(h, { href: '#components' }).children('Components'),
              ),
              Breadcrumb.breadcrumbSeparator(h),
              Breadcrumb.breadcrumbItem(h).children(
                Breadcrumb.breadcrumbPage(h).children('Breadcrumb'),
              ),
            ),
          ),
          Breadcrumb.breadcrumb(h, { label: 'Documentation breadcrumb example' }).children(
            Breadcrumb.breadcrumbList(h).children(
              Breadcrumb.breadcrumbItem(h).children(
                Breadcrumb.breadcrumbLink(h, { href: '#docs' }).children('Docs'),
              ),
              Breadcrumb.breadcrumbSeparator(h, { children: '/' }),
              Breadcrumb.breadcrumbItem(h).children(Breadcrumb.breadcrumbEllipsis(h)),
              Breadcrumb.breadcrumbSeparator(h, { children: '/' }),
              Breadcrumb.breadcrumbItem(h).children(
                Breadcrumb.breadcrumbPage(h).children('Install'),
              ),
            ),
          ),
        ),
    input: () =>
      h.div
        .class(stylex.props(layout.column).className)
        .style({ maxWidth: '320px' })
        .children(
          input(h).attr('type', 'email').attr('aria-label', 'Email').attr('placeholder', 'Email'),
          input(h, { disabled: true })
            .attr('aria-label', 'Disabled')
            .attr('placeholder', 'Disabled'),
          input(h, { size: 'sm' })
            .attr('aria-label', 'Small input')
            .attr('placeholder', 'Small input'),
          input(h)
            .attr('aria-label', 'Invalid value')
            .attr('aria-invalid', 'true')
            .value('Invalid value'),
        ),
    textarea: () =>
      h.div
        .class(stylex.props(layout.column).className)
        .style({ maxWidth: '420px' })
        .children(
          textarea(h)
            .attr('aria-label', 'Message')
            .attr('placeholder', 'Type your message here.')
            .attr('rows', '3'),
          textarea(h, { disabled: true })
            .attr('aria-label', 'Disabled notes')
            .attr('placeholder', 'Disabled notes'),
          textarea(h)
            .attr('aria-label', 'Notes')
            .style({ minHeight: '7rem' })
            .value('Ship the port before Friday.'),
        ),
    button: () =>
      h.div.class(stylex.props(layout.column).className).children(
        ...(['primary', 'secondary', 'outline', 'ghost', 'destructive', 'link'] as const).map(
          (variant) =>
            h.div
              .class(stylex.props(layout.toggleRow).className)
              .key(variant)
              .children(
                ...(['sm', 'default', 'lg'] as const).map((size) =>
                  button(h, { variant, size, label: `${variant} ${size}`, onPress: press }).key(
                    size,
                  ),
                ),
                button(h, { variant, size: 'icon', onPress: press, label: '+' }).attr(
                  'aria-label',
                  'Add',
                ),
              ),
        ),
        h.div
          .class(stylex.props(layout.toggleRow).className)
          .children(
            button(h, { loading: true, label: 'Saving' }),
            button(h, { disabled: true, label: 'Disabled' }),
            button(h, { variant: 'outline', element: h.a.attr('href', '#docs') }).children(
              'Docs link',
            ),
            button(h, { label: 'Custom width', onPress: press }).style({ width: '160px' }),
          ),
        h.div.class(stylex.props(layout.toggleRow).className).children(buttonStates(h, press)),
      ),
    badge: () =>
      h.div
        .class(stylex.props(layout.column).className)
        .children(
          h.div
            .class(stylex.props(layout.badgeList).className)
            .children(
              Gallery.badgeVariants.map((variant) =>
                badge(h, { variant }).key(variant).children(variant),
              ),
            ),
          h.div
            .class(stylex.props(layout.row).className)
            .children(
              ...(['sm', 'default', 'lg'] as const).map((size, i) =>
                badge(h, { size, variant: 'primary' })
                  .key(size)
                  .children(['Small', 'Default', 'Large'][i]),
              ),
            ),
        ),
    card: () =>
      WebCard.card(h).children(
        WebCard.cardHeader(h).children(
          WebCard.cardTitle(h).children('Project activity'),
          WebCard.cardDescription(h).children('Updates from your workspace.'),
        ),
        WebCard.cardContent(h).children(h.span.children('No recent updates.')),
        WebCard.cardFooter(h).children(
          button(h, { label: 'Refresh', small: true, onPress: press }),
        ),
      ),
    'color-swatch': () =>
      h.div.class(stylex.props(layout.columnLg).className).children(
        ColorSwatch.colorPalette(h, { colors: Gallery.galleryPalette, showHex: true }),
        h.div.class(stylex.props(layout.swatches).className).children(
          ColorSwatch.colorSwatch(h, { color: '#5e6ad2', size: 'sm' }),
          ColorSwatch.colorSwatch(h, { color: '#5e6ad2', size: 'md', label: 'Medium' }),
          ColorSwatch.colorSwatch(h, {
            color: '#5e6ad2',
            size: 'lg',
            label: 'Large',
            showHex: true,
          }),
          ColorSwatch.colorSwatch(h, {
            color: 'oklch(0.7 0.15 150)',
            size: 'lg',
            showHex: true,
          }),
        ),
      ),
    empty: () =>
      h.div.class(stylex.props(layout.empty).className).children(
        empty(h, {
          title: 'No results',
          icon: icon(h, { icon: Gallery.galleryIcons.empty, size: 24 }),
          description: 'Try adjusting your search or filters.',
          action: button(h, {
            label: 'Clear filters',
            variant: 'outline',
            small: true,
            onPress: press,
          }),
        }),
      ),
    'empty-state': () =>
      h.div.class(stylex.props(layout.empty).className).children(...emptyStates(h, press)),
    'section-header': () =>
      h.div.class(stylex.props(layout.section).className).children(
        sectionHeader(h, {
          title: 'Properties',
          size: 'lg',
          description: 'Manage the properties in your portfolio.',
          action: button(h, { label: 'Add property', small: true, onPress: press }),
        }),
        sectionHeader(h, {
          title: 'Residents',
          size: 'md',
          description: 'Leases and move-in dates.',
        }),
        sectionHeader(h, { title: 'Recent activity', size: 'sm' }),
      ),
    spinner: () =>
      h.div
        .class(stylex.props(layout.spinner).className)
        .children(
          (['sm', 'md', 'lg', 'xl'] as const).map((size) => spinner(h, { size }).key(size)),
        ),
    toggle: () =>
      h.div.class(stylex.props(layout.toggle).className).children(
        h.div.class(stylex.props(layout.toggleRow).className).children(
          toggle(h, {
            key: 'bold',
            attrs: { 'aria-label': 'Toggle bold' },
            children: ['Bold'],
          }),
          toggle(h, {
            key: 'italic',
            variant: 'outline',
            attrs: { 'aria-label': 'Toggle italic' },
            children: ['Italic'],
          }),
          toggle(h, {
            key: 'small',
            size: 'sm',
            defaultPressed: true,
            attrs: { 'aria-label': 'Toggle small' },
            children: ['Small'],
          }),
          toggle(h, {
            key: 'large',
            size: 'lg',
            attrs: { 'aria-label': 'Toggle large' },
            children: ['Large'],
          }),
          toggle(h, {
            key: 'disabled',
            disabled: true,
            attrs: { 'aria-label': 'Toggle disabled' },
            children: ['Disabled'],
          }),
        ),
        h.div.class(stylex.props(layout.toggleRow).className).children(
          toggle(h, {
            key: 'controlled',
            variant: 'outline',
            pressed,
            onPressedChange,
            // The name starts with the source's `Toggle controlled` and contains the visible text (WCAG 2.5.3).
            attrs: { 'aria-label': `Toggle ${pressed ? 'Controlled: on' : 'Controlled: off'}` },
            children: [pressed ? 'Controlled: on' : 'Controlled: off'],
          }),
        ),
      ),
  } satisfies globalThis.Record<
    Exclude<GalleryName, 'aspect-ratio' | 'button-link' | 'sidebar-group-label' | 'separator'>,
    () => View.Content<M, never>
  >;
}
