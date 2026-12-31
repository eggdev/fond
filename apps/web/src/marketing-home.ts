import { studioThemeButton } from '@features/workout/web/studio-theme-button';
import { AppRoute } from '@repo/application/ui/routes';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { separator } from '@repo/design-system/ui/web/separator';
import * as StatusIndicator from '@repo/design-system/ui/web/status-indicator';
import * as Typography from '@repo/design-system/ui/web/typography';
import * as IdentityTypes from '@repo/identity/types/auth';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { ArrowRight, Bike } from 'lucide';

import * as Content from '@/src/marketing-content';
import type { ReadinessPresetKey } from '@/src/marketing-content';

const MarketingMessage = UiSchema.TaggedEnum({
  SelectedReadiness: { preset: Schema.Literals(['green', 'amber', 'red']) },
  ClickedToggleTheme: {},
});

const MarketingEvent = UiSchema.TaggedEnum({
  ToggleTheme: {},
});

const PRESET_KEYS: ReadonlyArray<ReadinessPresetKey> = ['green', 'amber', 'red'];

function navLink(h: Html.H<typeof MarketingMessage.Type>, href: string, label: string) {
  return h.a
    .attr('href', href)
    .class('text-label text-fg-muted transition-colors hover:text-fg focus-visible:shadow-focus')
    .children(label);
}

function renderHeader(
  h: Html.H<typeof MarketingMessage.Type>,
  signedInUser: IdentityTypes.AuthUser | null,
  dark: boolean,
) {
  return h.header
    .class('sticky top-0 z-30 border-b border-line bg-bg')
    .style({ paddingTop: 'env(safe-area-inset-top)' })
    .children(
      h.div
        .class('mx-auto flex max-w-280 items-center justify-between gap-4 px-5 py-3.5 desktop:px-8')
        .children(
          h.div.class('flex items-center gap-6').children(
            h.a
              .attr('href', AppRoute.Home.href())
              .class(
                'inline-flex items-center gap-2 text-title font-semibold tracking-tight text-fg focus-visible:shadow-focus',
              )
              .children(
                h.span.attr('aria-hidden', 'true').class('size-2.5 rounded-pill bg-accent'),
                h.span.children('Fond'),
              ),
            h.nav
              .attr('aria-label', 'Primary')
              .class('hidden items-center gap-5 desktop:flex')
              .children(
                navLink(h, '#how-it-works', 'How it works'),
                navLink(h, '#cadence', 'Weekly cadence'),
                navLink(h, '#devices', 'Devices'),
              ),
          ),
          h.div.class('flex items-center gap-2').children(
            studioThemeButton(h, dark, MarketingMessage.ClickedToggleTheme()),
            button(h, {
              label: signedInUser === null ? 'Sign in' : signedInUser.name,
              variant: 'ghost',
              size: 'sm',
              element: h.a.attr('href', AppRoute.SignIn.href()),
            }),
            button(h, {
              label: signedInUser === null ? 'Sign up' : 'Open Today',
              variant: 'secondary',
              size: 'sm',
              element: h.a.attr(
                'href',
                signedInUser === null ? AppRoute.SignUp.href() : AppRoute.Workout.href(),
              ),
            }),
          ),
        ),
    );
}

function renderSpecimenCard(
  h: Html.H<typeof MarketingMessage.Type>,
  activeKey: ReadinessPresetKey,
) {
  const preset = Content.READINESS_PRESETS[activeKey];
  return h.section
    .attr('aria-label', 'Interactive readiness preview')
    .class('flex flex-col gap-4 rounded-surface border border-line bg-surface p-5 shadow-card')
    .children(
      h.div
        .class('flex flex-wrap items-center justify-between gap-2')
        .children(
          h.div
            .class('flex items-center gap-2 text-caption text-fg-muted')
            .children(
              StatusIndicator.statusIndicator(h, { status: 'online', size: 'sm' }),
              h.span
                .class('font-mono tracking-badge-small uppercase')
                .children('Today · Apple Health'),
            ),
          badge(h, { variant: preset.badgeVariant, label: preset.badgeLabel }),
        ),
      h.div
        .attr('role', 'group')
        .attr('aria-label', 'Simulate morning readiness')
        .class('grid grid-cols-3 gap-1.5 rounded-control border border-line bg-bg p-1')
        .children(
          ...PRESET_KEYS.map((key) => {
            const item = Content.READINESS_PRESETS[key];
            return h.div.key(key).children(
              button(h, {
                label: item.label,
                variant: key === activeKey ? 'secondary' : 'ghost',
                size: 'sm',
                className: 'w-full',
                onPress: MarketingMessage.SelectedReadiness({ preset: key }),
              }),
            );
          }),
        ),
      h.div
        .class('flex flex-col gap-1.5')
        .children(
          h.div
            .class('font-mono text-caption text-fg-muted tabular-nums')
            .children(preset.vitalsSummary),
          Typography.h2(h, { className: 'mt-0' }).children(preset.sessionTitle),
          h.div
            .class('flex flex-wrap items-center gap-2')
            .children(
              badge(h, { variant: 'info', label: preset.zoneBadge, className: 'tabular-nums' }),
              h.span.class('text-caption text-fg-muted').children(preset.sessionMeta),
            ),
        ),
      Typography.muted(h).children(preset.rationale),
      separator(h),
      h.div
        .class('flex flex-col gap-2')
        .children(
          ...preset.blocks.map((block) =>
            h.div
              .key(block.phase)
              .class('flex items-baseline justify-between gap-3 text-caption')
              .children(
                h.span.class('shrink-0 font-mono text-group-label uppercase').children(block.phase),
                h.span.class('text-right text-fg').children(block.detail),
              ),
          ),
        ),
      h.div.class('flex flex-col gap-1.5 rounded-control border border-line bg-bg p-3').children(
        h.div
          .class('flex items-center justify-between gap-2 text-caption tabular-nums')
          .children(
            h.span.class('text-fg-muted').children('Rolling 7-day 80/20 budget'),
            h.span
              .class('font-mono font-medium text-fg')
              .children(`${preset.easyPct}% easy · ${preset.hardPct}% hard`),
          ),
        h.div
          .attr('role', 'img')
          .attr(
            'aria-label',
            `Polarized distribution: ${preset.easyPct}% easy Zone 1 to 2 and ${preset.hardPct}% hard Zone 4 to 5`,
          )
          .class(
            'pointer-events-none flex h-2 w-full overflow-hidden rounded-pill bg-surface-raised select-none',
          )
          .children(
            h.div.class('h-full bg-success-fill').style({ width: `${preset.easyPct}%` }),
            h.div.class('h-full bg-warning-fill').style({ width: `${preset.hardPct}%` }),
          ),
      ),
    );
}

function renderHero(
  h: Html.H<typeof MarketingMessage.Type>,
  signedInUser: IdentityTypes.AuthUser | null,
  devOpenAllowed: boolean,
  readiness: ReadinessPresetKey,
) {
  const isSignedIn = signedInUser !== null;
  return h.section
    .class(
      'mx-auto grid max-w-280 grid-cols-1 items-start gap-10 px-5 pt-12 pb-16 desktop:grid-cols-12 desktop:items-center desktop:gap-12 desktop:px-8 desktop:pt-20 desktop:pb-24',
    )
    .children(
      h.div.class('flex flex-col items-start gap-6 desktop:col-span-7').children(
        h.div
          .class(
            'inline-flex items-center gap-2 rounded-pill border border-line bg-surface px-3 py-1 text-caption text-fg-muted',
          )
          .children(
            icon(h, { icon: Bike, size: 14 }),
            h.span.children('Home strength, Zone 2 cycling & Apple Health'),
          ),
        Typography.h1(h).children('Train in sync with your body, not a random queue.'),
        Typography.lead(h, { className: 'max-w-xl' }).children(
          'Fond plans daily strength, Peloton rides, Pilates core, and mobility around the equipment you own, your Apple Health HRV, and the muscles you trained yesterday.',
        ),
        h.div.class('flex flex-wrap items-center gap-3 pt-1').children(
          button(h, {
            label: isSignedIn ? 'Go to Today' : 'Get started',
            variant: 'primary',
            size: 'lg',
            icon: ArrowRight,
            element: h.a.attr(
              'href',
              isSignedIn ? AppRoute.Workout.href() : AppRoute.SignUp.href(),
            ),
          }),
          button(h, {
            label: 'See weekly cadence',
            variant: 'secondary',
            size: 'lg',
            element: h.a.attr('href', '#cadence'),
          }),
          !isSignedIn &&
            devOpenAllowed &&
            button(h, {
              label: 'Open Today',
              variant: 'ghost',
              size: 'lg',
              element: h.a.attr('href', AppRoute.Workout.href()),
            }),
        ),
        h.dl
          .class('grid w-full max-w-xl grid-cols-2 gap-4 border-t border-line pt-6 @xl:grid-cols-4')
          .children(
            ...Content.HERO_METRICS.map((stat) =>
              h.div
                .key(stat.label)
                .class('flex flex-col gap-0.5')
                .children(
                  h.dt
                    .class('font-mono text-title font-semibold text-fg tabular-nums')
                    .children(stat.value),
                  h.dd.class('text-caption text-fg-muted').children(stat.label),
                ),
            ),
          ),
      ),
      h.div.class('desktop:col-span-5').children(renderSpecimenCard(h, readiness)),
    );
}

function renderPillarsSection(h: Html.H<typeof MarketingMessage.Type>) {
  return h.section
    .id('how-it-works')
    .class('border-t border-line bg-surface')
    .children(
      h.div
        .class('mx-auto flex max-w-280 flex-col gap-10 px-5 py-16 desktop:px-8 desktop:py-24')
        .children(
          h.div
            .class('flex max-w-160 flex-col gap-2')
            .children(
              h.span
                .class('font-mono text-caption tracking-badge-small text-group-label uppercase')
                .children('How Fond works'),
              Typography.h2(h, { className: 'mt-0' }).children(
                'Built for real home gyms and real recovery.',
              ),
              Typography.lead(h).children(
                'Every session respects your household gear, soreness swaps, weekly schedule, and what Apple Health recorded yesterday.',
              ),
            ),
          h.div.class('grid grid-cols-1 gap-4 desktop:grid-cols-2').children(
            ...Content.PILLARS.map((pillar) =>
              h.article
                .key(pillar.index)
                .class(
                  'flex flex-col justify-between gap-4 rounded-surface border border-line bg-bg p-6',
                )
                .children(
                  h.div
                    .class('flex flex-col gap-3')
                    .children(
                      h.div
                        .class('flex items-center justify-between gap-2')
                        .children(
                          h.span
                            .class('font-mono text-caption text-group-label tabular-nums')
                            .children(pillar.index),
                          h.span
                            .class('text-accent-text')
                            .children(icon(h, { icon: pillar.icon, size: 18 })),
                        ),
                      Typography.h3(h).children(pillar.title),
                      Typography.muted(h).children(pillar.body),
                    ),
                  h.div
                    .class('border-t border-line pt-3 font-mono text-caption text-fg-muted')
                    .children(pillar.meta),
                ),
            ),
          ),
        ),
    );
}

function renderCadenceSection(h: Html.H<typeof MarketingMessage.Type>) {
  return h.section
    .id('cadence')
    .class('border-t border-line bg-bg')
    .children(
      h.div
        .class('mx-auto flex max-w-280 flex-col gap-8 px-5 py-16 desktop:px-8 desktop:py-24')
        .children(
          h.div
            .class('flex max-w-160 flex-col gap-2')
            .children(
              h.span
                .class('font-mono text-caption tracking-badge-small text-group-label uppercase')
                .children('Exercise physiology'),
              Typography.h2(h, { className: 'mt-0' }).children(
                'A polarized week that protects your legs and your streak.',
              ),
              Typography.lead(h).children(
                'Heavy lower-body lifting never stacks back-to-back with bike intervals. Easy Zone 2 rides build aerobic capacity beside strength, and scheduled rest days stay recovery-first.',
              ),
            ),
          h.div.class('grid grid-cols-1 gap-3 @xl:grid-cols-2 desktop:grid-cols-7').children(
            ...Content.MICROCYCLE.map((slot) =>
              h.article
                .key(slot.day)
                .class(
                  'flex flex-col justify-between gap-3 rounded-surface border border-line bg-surface p-4',
                )
                .children(
                  h.div
                    .class('flex flex-col gap-2')
                    .children(
                      h.span
                        .class('font-mono text-caption text-group-label uppercase')
                        .children(slot.day),
                      Typography.h3(h).children(slot.session),
                      h.div.children(badge(h, { variant: slot.variant, label: slot.zone })),
                    ),
                  h.div.class('text-caption text-fg-muted').children(slot.note),
                ),
            ),
          ),
        ),
    );
}

function renderDevicesSection(h: Html.H<typeof MarketingMessage.Type>) {
  return h.section
    .id('devices')
    .class('border-t border-line bg-surface')
    .children(
      h.div
        .class('mx-auto flex max-w-280 flex-col gap-10 px-5 py-16 desktop:px-8 desktop:py-24')
        .children(
          h.div
            .class('flex max-w-160 flex-col gap-2')
            .children(
              h.span
                .class('font-mono text-caption tracking-badge-small text-group-label uppercase')
                .children('Every screen you train on'),
              Typography.h2(h, { className: 'mt-0' }).children(
                'One private account across Web, iOS, and Peloton.',
              ),
            ),
          h.div.class('grid grid-cols-1 gap-4 desktop:grid-cols-3').children(
            ...Content.PLATFORMS.map((platform) =>
              h.article
                .key(platform.title)
                .class('flex flex-col gap-3 rounded-surface border border-line bg-bg p-6')
                .children(
                  h.div
                    .class('flex items-center gap-2 text-accent-text')
                    .children(
                      icon(h, { icon: platform.icon, size: 18 }),
                      h.span
                        .class('font-mono text-caption text-group-label uppercase')
                        .children(platform.subtitle),
                    ),
                  Typography.h3(h).children(platform.title),
                  Typography.muted(h).children(platform.detail),
                ),
            ),
          ),
        ),
    );
}

function renderFooter(
  h: Html.H<typeof MarketingMessage.Type>,
  signedInUser: IdentityTypes.AuthUser | null,
) {
  const isSignedIn = signedInUser !== null;
  return h.footer.class('border-t border-line bg-bg').children(
    h.div.class('mx-auto flex max-w-280 flex-col gap-10 px-5 py-16 desktop:px-8').children(
      h.div
        .class(
          'flex flex-col items-start justify-between gap-6 rounded-surface border border-line bg-surface p-6 desktop:flex-row desktop:items-center desktop:p-8',
        )
        .children(
          h.div
            .class('flex max-w-xl flex-col gap-1.5')
            .children(
              Typography.h2(h, { className: 'mt-0' }).children(
                isSignedIn ? 'Today’s session is ready.' : 'Start training on fond.sh.',
              ),
              Typography.muted(h).children(
                isSignedIn
                  ? 'Pick up your synced session, inspect Apple Health readiness, or adjust for today’s gear.'
                  : 'Create an account to calibrate your home equipment, sync live across devices, and own your workout history.',
              ),
            ),
          button(h, {
            label: isSignedIn ? 'Return to Today' : 'Create your account',
            variant: 'secondary',
            size: 'lg',
            icon: ArrowRight,
            element: h.a.attr(
              'href',
              isSignedIn ? AppRoute.Workout.href() : AppRoute.SignUp.href(),
            ),
          }),
        ),
      h.div
        .class(
          'flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6 text-caption text-fg-muted',
        )
        .children(
          h.span.class('font-mono').children('fond.sh · Private home training'),
          h.div
            .class('flex items-center gap-5')
            .children(
              navLink(h, AppRoute.Workout.href(), 'Today'),
              navLink(h, '#how-it-works', 'How it works'),
              navLink(h, '#cadence', 'Cadence'),
            ),
        ),
    ),
  );
}

export const MarketingHome = Html.component({
  name: 'MarketingHome',
  props: Schema.Struct({
    signedInUser: Schema.NullOr(IdentityTypes.AuthUser),
    dark: Schema.Boolean,
    devOpenAllowed: Schema.Boolean,
  }),
  model: Schema.Struct({
    readiness: Schema.Literals(['green', 'amber', 'red']),
  }),
  message: MarketingMessage,
  events: MarketingEvent,
}).make({
  init: () => ({ readiness: 'green' as const }),
  update: {
    SelectedReadiness: ($, { preset }) => $.evolve({ readiness: preset }),
    ClickedToggleTheme: ($) => $.emit(MarketingEvent.ToggleTheme()),
  },
  view: (h, model) =>
    h.div.class('@container flex min-h-dvh flex-col bg-bg text-fg').children(
      renderHeader(h, h.props.signedInUser, h.props.dark),
      h.main
        .id('marketing-content')
        .class('flex-1')
        .children(
          renderHero(h, h.props.signedInUser, h.props.devOpenAllowed, model.readiness),
          renderPillarsSection(h),
          renderCadenceSection(h),
          renderDevicesSection(h),
        ),
      renderFooter(h, h.props.signedInUser),
    ),
});
