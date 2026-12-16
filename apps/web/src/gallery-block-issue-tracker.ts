import * as GalleryBlockIssueTracker from '@repo/application/ui/gallery-block-issue-tracker';
import { blockIssueTracker } from '@repo/design-system/ui/web/block-issue-tracker';
import * as Typography from '@repo/design-system/ui/web/typography';
import { Html } from 'effect/ui/html';

import { blockStates } from '@/src/gallery-block-states';

const Live = Html.component(GalleryBlockIssueTracker.issueSample.spec).make({
  ...GalleryBlockIssueTracker.issueSample.state,
  view: (h, model) =>
    h.div.children(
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
      model.data.opened === ''
        ? ''
        : Typography.muted(h).attr('role', 'status').children(`Opened ${model.data.opened}`),
    ),
});

/** The issues, which open on press, then the loading, error (with a working retry) and empty (with Create issue) states. */
export function galleryBlockIssueTracker<M>(h: Html.H<M>) {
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
