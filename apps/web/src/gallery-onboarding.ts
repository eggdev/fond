import * as GalleryOnboarding from '@repo/application/ui/gallery-onboarding';
import { color, font, space } from '@repo/design-system/ui/tokens.stylex';
import { button as uiButton } from '@repo/design-system/ui/web/button';
import * as OnboardingMarkers from '@repo/design-system/ui/web/internal/onboarding-markers';
import { renderOnboardingNavigation } from '@repo/design-system/ui/web/internal/onboarding-navigation';
import * as OnboardingShapes from '@repo/design-system/ui/web/internal/onboarding-shapes';
import { onboardingStepper } from '@repo/design-system/ui/web/onboarding-stepper';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const message = GalleryOnboarding.onboardingGalleryMessage;
const gallerySpec = GalleryOnboarding.onboardingGallerySpec;
type Model = typeof gallerySpec.model.Type;
type Host = Html.H<typeof message.Type>;
const names = [
  'ix-onboarding-stepper',
  'ix-onboarding-stepper-circle',
  'ix-onboarding-stepper-dots',
  'ix-onboarding-stepper-fraction',
  'ix-onboarding-stepper-labels',
  'ix-onboarding-stepper-navigation',
  'ix-onboarding-stepper-numbers',
  'ix-onboarding-stepper-path',
  'ix-onboarding-stepper-progress',
  'ix-onboarding-stepper-rail',
  'ix-onboarding-stepper-segments',
  'ix-onboarding-stepper-types',
  'ix-onboarding-stepper-underline',
  'ix-onboarding-stepper-vertical',
] as const;
type Route = (typeof names)[number];
type IndicatorRoute = keyof typeof GalleryOnboarding.onboardingIndicatorRoutes;

function isIndicatorRoute(route: Route): route is IndicatorRoute {
  return Object.hasOwn(GalleryOnboarding.onboardingIndicatorRoutes, route);
}

const styles = stylex.create({
  card: {
    width: 420,
    borderRadius: space[4],
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
    padding: space[5],
  },
  controls: { display: 'flex', flexDirection: 'row', gap: space[2], marginTop: space[4] },
  choices: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[2],
    marginTop: space[3],
  },
  current: {
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    color: color.fgMuted,
  },
  typeDetails: {
    width: 600,
    display: 'flex',
    flexDirection: 'column',
    gap: space[3],
    fontFamily: font.mono,
    fontSize: space[3],
    lineHeight: space[4],
  },
  main: { width: 480 },
  content: {
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    color: color.fgMuted,
  },
});
const cx = (...list: (typeof styles)[keyof typeof styles][]) => stylex.props(...list).className;

const lastStep = GalleryOnboarding.onboardingDemoSteps.length - 1;

function backNext(h: Host, model: Model, last: boolean) {
  return h.div.class(cx(styles.controls)).children(
    uiButton(h, {
      label: 'Back',
      variant: 'outline',
      small: true,
      onPress: message.Went({ index: Math.max(0, model.index - 1) }),
    }),
    uiButton(h, {
      label: 'Next',
      variant: 'outline',
      small: true,
      onPress: message.Went({ index: Math.min(lastStep, model.index + 1) }),
    }),
    last &&
      uiButton(h, {
        label: 'Last',
        variant: 'outline',
        small: true,
        onPress: message.Went({ index: lastStep }),
      }),
  );
}

function labels(h: Host, model: Model) {
  return h.div.class(cx(styles.card)).children(
    ...(['none', 'current', 'all'] as const).map((labelMode) =>
      h.div.key(labelMode).children(
        OnboardingShapes.renderOnboardingLabels(h, {
          steps: GalleryOnboarding.onboardingDemoSteps,
          index: model.index,
          labelMode,
        }),
      ),
    ),
    backNext(h, model, true),
  );
}

function navigation(h: Host, model: Model) {
  const furthest = GalleryOnboarding.onboardingNavigationFurthest;
  return h.div.class(cx(styles.card)).children(
    renderOnboardingNavigation(h, {
      steps: GalleryOnboarding.onboardingDemoSteps,
      index: model.index,
      furthest,
      label: 'Onboarding progress',
      decorate: (button, stepIndex) =>
        button.on('click', message.Went({ index: stepIndex })).on(
          'keydown',
          ({ key }) => {
            if (key === 'ArrowRight') {
              return message.Went({ index: Math.min(furthest, model.index + 1) });
            }
            return key === 'ArrowLeft'
              ? message.Went({ index: Math.max(0, model.index - 1) })
              : undefined;
          },
          { preventDefault: true },
        ),
    }),
    h.p
      .class(cx(styles.current))
      .children(`Current: ${GalleryOnboarding.onboardingDemoSteps[model.index]?.label}`),
  );
}

function progress(h: Host, model: Model) {
  const { style } = model;
  return h.div.class(cx(styles.card)).children(
    OnboardingMarkers.renderOnboardingMarkers(
      h,
      { index: model.index },
      { steps: GalleryOnboarding.onboardingDemoSteps, style, labelMode: 'all' },
    ),
    backNext(h, model, false),
    h.div.class(cx(styles.choices)).children(
      GalleryOnboarding.onboardingProgressStyles.map((item) =>
        uiButton(h, {
          label: item,
          variant: style === item ? 'primary' : 'outline',
          small: true,
          onPress: message.PickedStyle({ style: item }),
        }).key(item),
      ),
    ),
  );
}

function indicator(h: Host, model: Model, route: IndicatorRoute) {
  const config = GalleryOnboarding.onboardingIndicatorRoutes[route];
  return h.div.class(cx(styles.card)).children(
    ...OnboardingMarkers.renderOnboardingIndicator(h, {
      steps: GalleryOnboarding.onboardingDemoSteps,
      index: model.index,
      style: config.style,
      labelMode: config.labelMode,
    }),
    backNext(h, model, true),
  );
}

function indicatorRoute<M>(h: Html.H<M>, route: Route) {
  const Demo = Html.component(gallerySpec).make({
    init: () =>
      route === 'ix-onboarding-stepper-labels'
        ? GalleryOnboarding.onboardingLabelsInitial
        : GalleryOnboarding.onboardingGalleryInitial,
    update: {
      Went: ($, { index }) => $.evolve({ index, furthest: Math.max($.model.furthest, index) }),
      PickedStyle: ($, { style }) => $.evolve({ style }),
    },
    view: (host, model) => {
      if (route === 'ix-onboarding-stepper-labels') {
        return labels(host, model);
      }
      if (route === 'ix-onboarding-stepper-navigation') {
        return navigation(host, model);
      }
      if (route === 'ix-onboarding-stepper-progress') {
        return progress(host, model);
      }
      if (route === 'ix-onboarding-stepper-types') {
        return host.div
          .class(cx(styles.typeDetails))
          .children(
            ...GalleryOnboarding.onboardingTypeLines().map((line) =>
              host.p.key(line).children(line),
            ),
          );
      }
      return isIndicatorRoute(route) ? indicator(host, model, route) : host.div;
    },
  });
  return Demo(h, {});
}

function main<M>(h: Html.H<M>) {
  return h.div.class(cx(styles.main)).children(
    onboardingStepper<M, never>(h, {
      key: 'main',
      progressStyle: 'segments',
      labelMode: 'all',
      onSkip: GalleryOnboarding.onboardingSkipped,
      steps: GalleryOnboarding.onboardingMainSteps.map((step) => ({
        ...step,
        content:
          'content' in step ? h.p.class(cx(styles.content)).children(step.content) : undefined,
      })),
    }),
  );
}

export function galleryOnboarding<M>(h: Html.H<M>) {
  return {
    'ix-onboarding-stepper': () => main(h),
    'ix-onboarding-stepper-circle': () => indicatorRoute(h, 'ix-onboarding-stepper-circle'),
    'ix-onboarding-stepper-dots': () => indicatorRoute(h, 'ix-onboarding-stepper-dots'),
    'ix-onboarding-stepper-fraction': () => indicatorRoute(h, 'ix-onboarding-stepper-fraction'),
    'ix-onboarding-stepper-labels': () => indicatorRoute(h, 'ix-onboarding-stepper-labels'),
    'ix-onboarding-stepper-navigation': () => indicatorRoute(h, 'ix-onboarding-stepper-navigation'),
    'ix-onboarding-stepper-numbers': () => indicatorRoute(h, 'ix-onboarding-stepper-numbers'),
    'ix-onboarding-stepper-path': () => indicatorRoute(h, 'ix-onboarding-stepper-path'),
    'ix-onboarding-stepper-progress': () => indicatorRoute(h, 'ix-onboarding-stepper-progress'),
    'ix-onboarding-stepper-rail': () => indicatorRoute(h, 'ix-onboarding-stepper-rail'),
    'ix-onboarding-stepper-segments': () => indicatorRoute(h, 'ix-onboarding-stepper-segments'),
    'ix-onboarding-stepper-types': () => indicatorRoute(h, 'ix-onboarding-stepper-types'),
    'ix-onboarding-stepper-underline': () => indicatorRoute(h, 'ix-onboarding-stepper-underline'),
    'ix-onboarding-stepper-vertical': () => indicatorRoute(h, 'ix-onboarding-stepper-vertical'),
  };
}
