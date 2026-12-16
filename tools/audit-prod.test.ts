import { expect, test } from 'bun:test';

import * as AuditProd from '@tools/audit-prod';

const advisory = (id: string, severity: string) => ({
  url: `https://github.com/advisories/${id}`,
  title: 'A flaw',
  severity,
  vulnerable_versions: '<=1.0.0',
});

test('an accepted advisory passes, and an unaccepted one fails with the fix', () => {
  const report = {
    forge: [advisory('GHSA-aaaa-bbbb-cccc', 'high')],
    other: [advisory('GHSA-dddd-eeee-ffff', 'critical'), advisory('GHSA-gggg-hhhh-iiii', 'low')],
  };
  const accepted = [{ id: 'GHSA-aaaa-bbbb-cccc', package: 'forge', reason: 'r', revisit: 'v' }];
  expect(AuditProd.auditProblems(report, accepted)).toEqual([
    'other <=1.0.0: critical: A flaw (GHSA-dddd-eeee-ffff). Run `mise exec -- bun audit fix`, or upgrade the direct dependency that pulls it in.',
  ]);
});

test('a stale or incomplete entry fails', () => {
  const accepted = [{ id: 'GHSA-aaaa-bbbb-cccc', package: 'forge', reason: ' ' }];
  expect(AuditProd.auditProblems({}, accepted)).toEqual([
    'tools/accepted-advisories.yaml[0]: add `reason`.',
    'tools/accepted-advisories.yaml[0]: add `revisit`.',
    'tools/accepted-advisories.yaml: the audit no longer reports GHSA-aaaa-bbbb-cccc (forge). Delete its entry.',
  ]);
});

test('moderate and low findings warn, including accepted entries, without failing', () => {
  const report = {
    pkg: [advisory('GHSA-aaaa-bbbb-cccc', 'moderate'), advisory('GHSA-dddd-eeee-ffff', 'low')],
  };
  const accepted = [{ id: 'GHSA-aaaa-bbbb-cccc', package: 'pkg', reason: 'r', revisit: 'v' }];
  expect(AuditProd.auditProblems(report, [])).toEqual([]);
  expect(AuditProd.auditProblems(report, accepted)).toEqual([]);
  expect(AuditProd.auditWarnings(report)).toHaveLength(2);
  expect(AuditProd.auditProblems({}, accepted)).toHaveLength(1);
});
