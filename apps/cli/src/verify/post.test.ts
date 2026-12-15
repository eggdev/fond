import { expect, test } from 'bun:test';

import { defined } from '@/testing/defined';
import * as FakeGithub from '@/testing/fake-github';
import * as Post from '@/verify/post';

test('the marker names the head commit, and a reader finds it again', () => {
  expect(Post.verifyMarker(FakeGithub.head)).toBe(`<!-- clutch-verify:${FakeGithub.head} -->`);
  expect(Post.parseVerifyMarker(`${Post.verifyMarker(FakeGithub.head)}\ntext`)).toBe(
    FakeGithub.head,
  );
  expect(Post.parseVerifyMarker('<!-- clutch-verify:abc -->')).toBeUndefined();
  const body = Post.commentBody({
    repo: 'o/r',
    head: FakeGithub.head,
    note: ' Drove the home screen. ',
    images: [{ name: 'mobile', url: 'https://x/mobile.png' }],
  });
  expect(body).toBe(
    [
      Post.verifyMarker(FakeGithub.head),
      `**Verify** checked the head commit [aaaaaaa](https://github.com/o/r/commit/${FakeGithub.head}).`,
      '',
      'Drove the home screen.',
      '',
      '**mobile**',
      '',
      '![mobile](https://x/mobile.png)',
      '',
      '`clutch verify post` posted this comment. A new run edits it.',
      '',
    ].join('\n'),
  );
});

test('readShots refuses a file that is not a PNG, a bad name, a second name and no file', async () => {
  await using files = await FakeGithub.shots({
    'mobile.png': FakeGithub.png('m'),
    'notes.png': Buffer.from('text'),
    'a b.png': FakeGithub.png('x'),
  });
  const [mobile, notes, spaced] = files.files;
  expect(await Post.readShots([defined(mobile)])).toEqual([
    { name: 'mobile', bytes: FakeGithub.png('m') },
  ]);
  await expect(Post.readShots([defined(notes)])).rejects.toThrow('is not a PNG file');
  await expect(Post.readShots([defined(spaced)])).rejects.toThrow('use only letters');
  await expect(Post.readShots([defined(mobile), defined(mobile)])).rejects.toThrow(
    'two files have the name mobile',
  );
  await expect(Post.readShots([])).rejects.toThrow('Name at least one PNG file.');
});

test('postShots makes the shots branch, commits each shot under the head and posts one comment', async () => {
  await using files = await FakeGithub.shots({
    'mobile.png': FakeGithub.png('m'),
    'desktop.png': FakeGithub.png('d'),
  });
  const github = FakeGithub.fakeGitHub();
  const result = await Post.postShots({
    gh: github.gh,
    repo: 'o/r',
    pr: 7,
    files: files.files,
  });

  const tip = github.state.tip ?? '';
  const commit = github.state.commits.get(tip);
  expect(commit?.parents).toEqual([]);
  expect(commit?.message).toBe('chore(verify): add the screenshots of #7 at aaaaaaa');
  const tree = github.state.trees.get(commit?.tree ?? '') ?? {};
  expect(Object.keys(tree)).toEqual([
    `7/${FakeGithub.head}/mobile.png`,
    `7/${FakeGithub.head}/desktop.png`,
  ]);
  expect(github.state.blobs.get(defined(tree[`7/${FakeGithub.head}/mobile.png`]))).toBe(
    FakeGithub.png('m').toString('base64'),
  );

  expect(result).toEqual({
    head: FakeGithub.head,
    commit: tip,
    images: [
      {
        name: 'mobile',
        url: `https://github.com/o/r/blob/${tip}/7/${FakeGithub.head}/mobile.png?raw=true`,
      },
      {
        name: 'desktop',
        url: `https://github.com/o/r/blob/${tip}/7/${FakeGithub.head}/desktop.png?raw=true`,
      },
    ],
    comment: { url: 'https://c/1', edited: false },
  });
  expect(github.state.comments).toHaveLength(1);
  expect(defined(github.state.comments[0]).body).toBe(
    Post.commentBody({ repo: 'o/r', head: FakeGithub.head, images: result.images }),
  );
});

test('a second run adds to the branch, and edits the one comment with the new head', async () => {
  await using files = await FakeGithub.shots({ 'mobile.png': FakeGithub.png('m') });
  const github = FakeGithub.fakeGitHub();
  const first = await Post.postShots({
    gh: github.gh,
    repo: 'o/r',
    pr: 7,
    files: files.files,
  });
  const newHead = 'b'.repeat(40);
  github.state.head = newHead;
  github.state.comments.unshift({
    id: 99,
    html_url: 'https://c/99',
    body: 'Looks good.',
  });

  const second = await Post.postShots({
    gh: github.gh,
    repo: 'o/r',
    pr: 7,
    files: files.files,
    head: newHead,
    note: 'Again.',
  });
  expect(github.state.commits.get(second.commit)?.parents).toEqual([first.commit]);
  const tree = github.state.trees.get(github.state.commits.get(second.commit)?.tree ?? '') ?? {};
  expect(Object.keys(tree).toSorted()).toEqual([
    `7/${FakeGithub.head}/mobile.png`,
    `7/${newHead}/mobile.png`,
  ]);
  expect(second.comment).toEqual({ url: 'https://c/1', edited: true });
  expect(github.state.comments.map((comment) => Post.parseVerifyMarker(comment.body))).toEqual([
    undefined,
    newHead,
  ]);
  expect(defined(github.state.comments[1]).body).toContain('Again.');
});

test('when another run moves the branch first, it commits again on the new tip', async () => {
  await using files = await FakeGithub.shots({ 'mobile.png': FakeGithub.png('m') });
  const github = FakeGithub.fakeGitHub();
  await Post.postShots({ gh: github.gh, repo: 'o/r', pr: 7, files: files.files });
  github.state.refuse = 1;
  const result = await Post.postShots({
    gh: github.gh,
    repo: 'o/r',
    pr: 7,
    files: files.files,
  });
  expect(github.state.tip).toBe(result.commit);
  const refUpdates = github.calls.filter((call) => call.route.endsWith('refs/heads/verify-shots'));
  expect(refUpdates.map((call) => call.method)).toEqual(['PATCH', 'PATCH']);

  github.state.refuse = 3;
  await expect(
    Post.postShots({ gh: github.gh, repo: 'o/r', pr: 7, files: files.files }),
  ).rejects.toThrow('Update is not a fast forward (HTTP 422)');
});

test('a head that the PR moved past posts nothing', async () => {
  await using files = await FakeGithub.shots({ 'mobile.png': FakeGithub.png('m') });
  const github = FakeGithub.fakeGitHub();
  expect(
    Post.postShots({
      gh: github.gh,
      repo: 'o/r',
      pr: 7,
      files: files.files,
      head: 'b'.repeat(40),
    }),
  ).rejects.toThrow('The head of #7 is aaaaaaa, not bbbbbbb.');
  expect(github.calls.map((call) => call.route)).toEqual(['repos/o/r/pulls/7']);
});
