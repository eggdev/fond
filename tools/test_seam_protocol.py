"""Exercise the vendored CLI with the same interpreter used by CI."""

from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


class SeamProtocolTest(unittest.TestCase):
    def test_query_requires_a_test(self):
        change = """diff --git a/apps/api/search.ts b/apps/api/search.ts
--- a/apps/api/search.ts
+++ b/apps/api/search.ts
@@ -0,0 +1 @@
+const query = "SELECT name FROM venues";
"""
        test = """diff --git a/apps/api/search.test.ts b/apps/api/search.test.ts
--- a/apps/api/search.test.ts
+++ b/apps/api/search.test.ts
@@ -0,0 +1 @@
+expect(search("unknown")).toEqual([]);
"""
        checker = Path(__file__).with_name("check_seam_protocol.py")
        with tempfile.TemporaryDirectory() as directory:
            patch = Path(directory) / "change.diff"
            for diff, expected in [(change, 1), (change + test, 0)]:
                with self.subTest(expected=expected):
                    patch.write_text(diff)
                    result = subprocess.run(
                        [sys.executable, checker, "--diff-file", patch],
                        capture_output=True, text=True, check=False,
                    )
                    self.assertEqual(result.returncode, expected, result.stderr or result.stdout)
                    self.assertEqual("H-TEST-01" in result.stdout, expected == 1)


if __name__ == "__main__":
    unittest.main()
