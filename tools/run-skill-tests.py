#!/usr/bin/env python3
"""The repository gate for real verification/intake helper behavior."""

from concurrent.futures import ProcessPoolExecutor, as_completed
import io
import os
from pathlib import Path
import sys
import unittest

DIRECTORIES = ['tools/verification', '.agents/skills/deliver-linear/scripts']


def iter_cases(suite: unittest.TestSuite):
    for item in suite:
        if isinstance(item, unittest.TestSuite):
            yield from iter_cases(item)
        else:
            yield item


def run_case(args: tuple[str, str]) -> tuple[str, bool, str]:
    directory, test_id = args
    if directory not in sys.path:
        sys.path.insert(0, directory)
    suite = unittest.defaultTestLoader.loadTestsFromName(test_id)
    stream = io.StringIO()
    result = unittest.TextTestRunner(stream=stream, verbosity=2).run(suite)
    return test_id, result.wasSuccessful(), stream.getvalue()


if __name__ == '__main__':
    if sys.version_info < (3, 11):
        sys.exit('Skill helpers require Python 3.11+; install it before running validate.')
    root = Path(__file__).resolve().parent.parent
    cases: list[tuple[str, str]] = []
    for relative in DIRECTORIES:
        directory = str(root / relative)
        discovered = unittest.TestLoader().discover(directory, pattern='test_*.py')
        for case in iter_cases(discovered):
            cases.append((directory, case.id()))
    print(f'Skill helper tests: Python {sys.version.split()[0]}, {len(cases)} cases', flush=True)
    if not cases:
        sys.exit('No skill-helper tests were selected.')

    nx_parallel = int(os.environ.get('NX_PARALLEL', '0') or '0')
    cpu_cap = max(2, (os.cpu_count() or 1) // 2)
    cap = min(6, nx_parallel if nx_parallel >= 1 else cpu_cap)
    workers = max(1, min(len(cases), cap))
    failures: list[tuple[str, str]] = []
    with ProcessPoolExecutor(max_workers=workers) as pool:
        futures = {pool.submit(run_case, entry): entry[1] for entry in cases}
        for future in as_completed(futures):
            test_id, ok, output = future.result()
            if not ok:
                failures.append((test_id, output))

    for test_id, output in sorted(failures):
        print(f'FAIL: {test_id}\n{output}', file=sys.stderr, flush=True)
    if failures:
        sys.exit(1)
    print(f'OK ({len(cases)} cases across {workers} workers)', flush=True)
