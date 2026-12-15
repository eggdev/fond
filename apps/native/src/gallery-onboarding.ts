import * as Native from '@effect/ui-native/Native';
import * as GalleryOnboarding from '@repo/application/ui/gallery-onboarding';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import * as OnboardingLabels from '@repo/design-system/ui/native/internal/onboarding-labels';
import { renderOnboardingMarkers } from '@repo/design-system/ui/native/internal/onboarding-markers';
import { onboardingStepper } from '@repo/design-system/ui/native/onboarding-stepper';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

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
const gallerySpec = GalleryOnboarding.onboardingGallerySpec;
type Model = typeof gallerySpec.model.Type;

function isIndicatorRoute(route: Route): route is IndicatorRoute {
  return Object.hasOwn(GalleryOnboarding.onboardingIndicatorRoutes, route);
}

type Host = ThemedH<typeof GalleryOnboarding.onboardingGalleryMessage.Type>;

function card(h: Host, gap = 0) {
  const { theme } = h.reads;
  return h.view.style({
    width: 420,
    gap,
    padding: 20,
    borderWidth: 1,
    borderRadius: 16,
    borderColor: theme.line,
    backgroundColor: theme.surface,
  });
}

function backNext(h: Host, model: Model, last: boolean) {
  const lastStep = GalleryOnboarding.onboardingDemoSteps.length - 1;
  return h.view.style({ flexDirection: 'row', gap: 8, marginTop: 16 }).children(
    button(h, {
      label: 'Back',
      variant: 'outline',
      small: true,
      onPress: GalleryOnboarding.onboardingGalleryMessage.Went({
        index: Math.max(0, model.index - 1),
      }),
    }),
    button(h, {
      label: 'Next',
      variant: 'outline',
      small: true,
      onPress: GalleryOnboarding.onboardingGalleryMessage.Went({
        index: Math.min(lastStep, model.index + 1),
      }),
    }),
    last &&
      button(h, {
        label: 'Last',
        variant: 'outline',
        small: true,
        onPress: GalleryOnboarding.onboardingGalleryMessage.Went({ index: lastStep }),
      }),
  );
}

function labels(h: Host, model: Model) {
  return card(h).children(
    ...(['none', 'current', 'all'] as const).map((mode) =>
      h.view.key(mode).children(
        OnboardingLabels.renderOnboardingLabels(h, {
          steps: GalleryOnboarding.onboardingDemoSteps,
          index: model.index,
          mode,
        }),
      ),
    ),
    backNext(h, model, true),
  );
}

/** Reached steps are buttons; later steps are plain text, as in the web list. */
function navigation(h: Host, model: Model) {
  const { theme } = h.reads;
  const total = GalleryOnboarding.onboardingDemoSteps.length;
  return card(h, 12).children(
    h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }).children(
      GalleryOnboarding.onboardingDemoSteps.map((step, stepIndex) =>
        stepIndex <= GalleryOnboarding.onboardingNavigationFurthest
          ? button(h, {
              label: step.label,
              variant: 'outline',
              onPress: GalleryOnboarding.onboardingGalleryMessage.Went({ index: stepIndex }),
            })
              .key(step.id)
              .prop('accessibilityLabel', `Step ${stepIndex + 1} of ${total}: ${step.label}`)
              .prop('accessibilityState', { selected: stepIndex === model.index })
          : h.text
              .key(step.id)
              .style({ fontSize: 14, color: theme.fgMuted, alignSelf: 'center', padding: 12 })
              .children(step.label),
      ),
    ),
    h.text
      .style({ fontSize: 14, color: theme.fgMuted })
      .children(`Current: ${GalleryOnboarding.onboardingDemoSteps[model.index]?.label}`),
  );
}

function progress(h: Host, model: Model) {
  const { style } = model;
  return card(h, 12).children(
    renderOnboardingMarkers(
      h,
      { index: model.index, furthest: model.furthest },
      { steps: GalleryOnboarding.onboardingDemoSteps, style, labelMode: 'all' },
    ),
    backNext(h, model, false),
    h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }).children(
      GalleryOnboarding.onboardingProgressStyles.map((item) =>
        button(h, {
          label: item,
          variant: style === item ? 'primary' : 'outline',
          small: true,
          onPress: GalleryOnboarding.onboardingGalleryMessage.PickedStyle({ style: item }),
        }),
      ),
    ),
  );
}

function indicator(h: Host, model: Model, route: IndicatorRoute) {
  const config = GalleryOnboarding.onboardingIndicatorRoutes[route];
  return card(h, 12).children(
    renderOnboardingMarkers(
      h,
      { index: model.index, furthest: model.furthest },
      {
        steps: GalleryOnboarding.onboardingDemoSteps,
        style: config.style,
        labelMode: config.labelMode,
        caption: false,
      },
    ),
    backNext(h, model, true),
  );
}

function demo<M>(h: ThemedH<M>, route: Route) {
  const Demo = Native.component({ ...gallerySpec, reads: Theme.nativeThemeReads }).make({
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
        return host.view.style({ width: 600, gap: 12 }).children(
          ...GalleryOnboarding.onboardingTypeLines().map((line) =>
            host.text
              .key(line)
              .style({
                fontFamily: NativeTokens.nativeMetrics.monoFamily,
                fontSize: 12,
                color: host.reads.theme.fg,
              })
              .children(line),
          ),
        );
      }
      return isIndicatorRoute(route) ? indicator(host, model, route) : host.view;
    },
  });
  return Demo(h, {});
}

function main<M>(h: ThemedH<M>) {
  return onboardingStepper<M, never>(h, {
    key: 'main',
    progressStyle: 'segments',
    labelMode: 'all',
    onSkip: GalleryOnboarding.onboardingSkipped,
    steps: GalleryOnboarding.onboardingMainSteps.map((step) => ({
      ...step,
      content:
        'content' in step
          ? h.text.style({ fontSize: 14, color: h.reads.theme.fgMuted }).children(step.content)
          : undefined,
    })),
  });
}

export function galleryOnboarding<M>(h: ThemedH<M>) {
  return {
    'ix-onboarding-stepper': () => main(h),
    'ix-onboarding-stepper-circle': () => demo(h, 'ix-onboarding-stepper-circle'),
    'ix-onboarding-stepper-dots': () => demo(h, 'ix-onboarding-stepper-dots'),
    'ix-onboarding-stepper-fraction': () => demo(h, 'ix-onboarding-stepper-fraction'),
    'ix-onboarding-stepper-labels': () => demo(h, 'ix-onboarding-stepper-labels'),
    'ix-onboarding-stepper-navigation': () => demo(h, 'ix-onboarding-stepper-navigation'),
    'ix-onboarding-stepper-numbers': () => demo(h, 'ix-onboarding-stepper-numbers'),
    'ix-onboarding-stepper-path': () => demo(h, 'ix-onboarding-stepper-path'),
    'ix-onboarding-stepper-progress': () => demo(h, 'ix-onboarding-stepper-progress'),
    'ix-onboarding-stepper-rail': () => demo(h, 'ix-onboarding-stepper-rail'),
    'ix-onboarding-stepper-segments': () => demo(h, 'ix-onboarding-stepper-segments'),
    'ix-onboarding-stepper-types': () => demo(h, 'ix-onboarding-stepper-types'),
    'ix-onboarding-stepper-underline': () => demo(h, 'ix-onboarding-stepper-underline'),
    'ix-onboarding-stepper-vertical': () => demo(h, 'ix-onboarding-stepper-vertical'),
  };
}
