import * as Native from '@effect/ui-native/Native';
import * as GalleryBlockIssueTracker from '@repo/application/ui/gallery-block-issue-tracker';
import { blockIssueTracker } from '@repo/design-system/ui/native/block-issue-tracker';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';

import { blockStates } from '@/src/gallery-block-states';

const Live = Native.component({
  ...GalleryBlockIssueTracker.issueSample.spec,
  reads: Theme.nativeThemeReads,
}).make({
  ...GalleryBlockIssueTracker.issueSample.state,
  view: (h, model) =>
    h.view.children(
      blockIssueTracker(h, {
        key: 'issue-tracker',
        ...GalleryBlockIssueTracker.issueData,
        issues: model.data.empty ? [] : GalleryBlockIssueTracker.issueData.issues,
        status: model.data.status,
        href: GalleryBlockIssueTracker.issueHref,
        emptyAction: {
          label: 'Create issue',
          onPress: GalleryBlockIssueTracker.issueSample.ask(
            GalleryBlockIssueTracker.IssueIntent.Created(),
          ),
        },
        onOpen: (id) =>
          GalleryBlockIssueTracker.issueSample.ask(
            GalleryBlockIssueTracker.IssueIntent.Opened({ id }),
          ),
        onRetry: GalleryBlockIssueTracker.issueSample.ask(
          GalleryBlockIssueTracker.IssueIntent.Retried(),
        ),
      }),
      model.data.opened !== '' &&
        Typography.muted(h)
          .prop('accessibilityLiveRegion', 'polite')
          .children(`Opened ${model.data.opened}`),
    ),
});

/** The issues, which open on press, then the loading, error (with a working retry) and empty (with Create issue) states. */
export function galleryBlockIssueTracker<M>(h: ThemedH<M>) {
  return {
    'block-issue-tracker': () =>
      blockStates(
        h,
        Live(h, { key: 'live', props: GalleryBlockIssueTracker.issueInitial() }),
        blockIssueTracker(h, {
          key: 'loading',
          ...GalleryBlockIssueTracker.issueData,
          status: 'loading',
        }),
        Live(h, { key: 'error', props: GalleryBlockIssueTracker.issueInitial('error') }),
        Live(h, { key: 'empty', props: GalleryBlockIssueTracker.issueInitial('ready', true) }),
      ),
  };
}
