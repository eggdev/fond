import type { GalleryName } from '@repo/application/ui/gallery';
import * as Gallery from '@repo/application/ui/gallery';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { badge } from '@repo/design-system/ui/native/badge';
import * as Breadcrumb from '@repo/design-system/ui/native/breadcrumb';
import { button } from '@repo/design-system/ui/native/button';
import * as ButtonGroup from '@repo/design-system/ui/native/button-group';
import * as NativeCard from '@repo/design-system/ui/native/card';
import * as ColorSwatch from '@repo/design-system/ui/native/color-swatch';
import { empty } from '@repo/design-system/ui/native/empty';
import { icon } from '@repo/design-system/ui/native/icon';
import { input } from '@repo/design-system/ui/native/input';
import { kbd } from '@repo/design-system/ui/native/kbd';
import { sectionHeader } from '@repo/design-system/ui/native/section-header';
import { spinner } from '@repo/design-system/ui/native/spinner';
import { text } from '@repo/design-system/ui/native/text';
import { textarea } from '@repo/design-system/ui/native/textarea';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { toggle } from '@repo/design-system/ui/native/toggle';
import * as Typography from '@repo/design-system/ui/native/typography';

import { galleryAvatar } from '@/src/gallery-avatar';
import { galleryAvatarGroup } from '@/src/gallery-avatar-group';
import { galleryButton } from '@/src/gallery-button-states';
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
import { galleryUiPorts } from '@/src/gallery-ui-ports';

export function gallerySamples<M>(
  h: ThemedH<M>,
  press: M,
  pressed: boolean,
  onPressedChange: (value: boolean) => M,
) {
  return {
    ...galleryButton(h, press),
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
      h.view.style({ gap: 16, width: '100%', maxWidth: 480 }).children(
        NativeAlert.alert(h, {
          icon: Gallery.galleryIcons.alert,
          title: 'Heads up',
          description: 'You can add components to your app using the CLI.',
        }),
        NativeAlert.alert(h, {
          variant: 'destructive',
          icon: Gallery.galleryIcons.error,
          title: 'Error',
          description: 'Your session has expired. Please log in again.',
        }),
      ),
    'button-group': () =>
      h.view.style({ alignItems: 'flex-start', gap: 24 }).children(
        ButtonGroup.buttonGroup(h).children(
          ...['Years', 'Months', 'Days'].map((label) =>
            button(h, { variant: 'outline', label, onPress: press }).key(label),
          ),
        ),
        ButtonGroup.buttonGroup(h, { orientation: 'vertical' })
          .style({ width: 160 })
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
      h.view
        .style({ gap: 24 })
        .children(
          Breadcrumb.breadcrumb(h).children(
            Breadcrumb.breadcrumbList(h).children(
              Breadcrumb.breadcrumbItem(h).children(
                Breadcrumb.breadcrumbLink(h, { href: '/' }).children('Home'),
              ),
              Breadcrumb.breadcrumbSeparator(h),
              Breadcrumb.breadcrumbItem(h).children(
                Breadcrumb.breadcrumbLink(h, { href: '/gallery' }).children('Components'),
              ),
              Breadcrumb.breadcrumbSeparator(h),
              Breadcrumb.breadcrumbItem(h).children(
                Breadcrumb.breadcrumbPage(h).children('Breadcrumb'),
              ),
            ),
          ),
          Breadcrumb.breadcrumb(h).children(
            Breadcrumb.breadcrumbList(h).children(
              Breadcrumb.breadcrumbItem(h).children(
                Breadcrumb.breadcrumbLink(h, { href: '/gallery' }).children('Docs'),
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
      h.view
        .style({ gap: 16 })
        .children(
          input(h)
            .prop('keyboardType', 'email-address')
            .prop('accessibilityLabel', 'Email')
            .placeholder('Email'),
          input(h, { disabled: true })
            .prop('accessibilityLabel', 'Disabled')
            .placeholder('Disabled'),
          input(h, { size: 'sm' })
            .prop('accessibilityLabel', 'Small input')
            .placeholder('Small input'),
          input(h).prop('accessibilityLabel', 'Invalid value').value('Invalid value'),
        ),
    textarea: () =>
      h.view
        .style({ gap: 16 })
        .children(
          textarea(h)
            .prop('accessibilityLabel', 'Message')
            .placeholder('Type your message here.')
            .prop('numberOfLines', 3),
          textarea(h, { disabled: true })
            .prop('accessibilityLabel', 'Disabled notes')
            .placeholder('Disabled notes'),
          textarea(h)
            .prop('accessibilityLabel', 'Notes')
            .style({ minHeight: 112 })
            .value('Ship the port before Friday.'),
        ),
    badge: () =>
      h.view
        .style({ flexDirection: 'column', gap: 16 })
        .children(
          h.view
            .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 })
            .children(
              Gallery.badgeVariants.map((variant) =>
                badge(h, { variant }).key(variant).children(variant),
              ),
            ),
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
            .children(
              ...(['sm', 'default', 'lg'] as const).map((size, i) =>
                badge(h, { size, variant: 'primary' })
                  .key(size)
                  .children(['Small', 'Default', 'Large'][i]),
              ),
            ),
        ),
    card: () =>
      NativeCard.card(h).children(
        NativeCard.cardHeader(h).children(
          NativeCard.cardTitle(h).children('Project activity'),
          NativeCard.cardDescription(h).children('Updates from your workspace.'),
        ),
        NativeCard.cardContent(h).children(text(h).children('No recent updates.')),
        NativeCard.cardFooter(h).children(
          button(h, { label: 'Refresh', small: true, onPress: press }),
        ),
      ),
    'color-swatch': () =>
      h.view.style({ flexDirection: 'column', gap: 24 }).children(
        ColorSwatch.colorPalette(h, { colors: Gallery.galleryPalette, showHex: true }),
        h.view.style({ flexDirection: 'row', alignItems: 'flex-end', gap: 16 }).children(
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
      h.view.children(
        empty(h, {
          title: 'No results',
          icon: icon(h, {
            icon: Gallery.galleryIcons.empty,
            size: 24,
            color: h.reads.theme.fgMuted,
          }),
          description: 'Try adjusting your search or filters.',
          action: button(h, {
            label: 'Clear filters',
            variant: 'outline',
            small: true,
            onPress: press,
          }),
        }),
      ),
    'empty-state': () => h.view.children(...emptyStates(h, press)),
    kbd: () =>
      h.view
        .style({ flexDirection: 'column', gap: 12 })
        .children(
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
            .children(
              kbd(h).children('⌘'),
              kbd(h).children('K'),
              text(h).children('Open the command menu'),
            ),
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
            .children(
              kbd(h).children('Shift'),
              kbd(h).children('Enter'),
              kbd(h).style({ fontSize: 16 }).children('Esc'),
            ),
        ),
    'section-header': () =>
      h.view.style({ flexDirection: 'column', gap: 32 }).children(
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
      h.view
        .style({ flexDirection: 'row', alignItems: 'center', gap: 24 })
        .children(
          (['sm', 'md', 'lg', 'xl'] as const).map((size) => spinner(h, { size }).key(size)),
        ),
    toggle: () =>
      h.view.style({ flexDirection: 'column', gap: 16 }).children(
        h.view
          .style({ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12 })
          .children(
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
        h.view
          .style({ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12 })
          .children(
            toggle(h, {
              key: 'controlled',
              variant: 'outline',
              pressed,
              onPressedChange,
              attrs: { 'aria-label': 'Toggle controlled' },
              children: [pressed ? 'Controlled: on' : 'Controlled: off'],
            }),
          ),
      ),
    typography: () =>
      h.view
        .style({ flexDirection: 'column' })
        .children(
          Typography.h1(h).children('The Great Gatsby'),
          Typography.h2(h).children('The People of the Valley'),
          Typography.h3(h).children('Chapter One'),
          Typography.h4(h).children('Who gets the best'),
          Typography.p(h).children(
            "The king's ransom was paid in full, and the road was quiet for a time.",
          ),
          Typography.blockquote(h).children(
            '"After all," said the old woman, "the road remembers everyone."',
          ),
          Typography.lead(h).children('A modal dialog that is open and waiting for a reply.'),
          Typography.large(h).children('Are you absolutely sure?'),
          Typography.small(h).children('Email address'),
          Typography.muted(h).children('Enter your email address.'),
          Typography.p(h).children(
            'Run ',
            Typography.inlineCode(h).children('bun run dev'),
            ' to start the server.',
          ),
          Typography.code(h).children('const greeting = "hello"\nconsole.log(greeting)'),
        ),
  } satisfies globalThis.Record<
    Exclude<GalleryName, 'aspect-ratio' | 'button-link' | 'sidebar-group-label' | 'separator'>,
    () => unknown
  >;
}
