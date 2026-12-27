import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class GridCompareTests(unittest.TestCase):
    def test_compare_learning_and_auto_default(self):
        result = subprocess.run(
            ["node", "--import", "./tests/query-loader.mjs", "--test", "tests/test_grid_compare.mjs"],
            cwd=ROOT, capture_output=True, text=True, check=False,
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_compare_ui_shares_anonymous_corrections(self):
        html = (ROOT / "app/static/mix-stage/index.html").read_text()
        css = (ROOT / "app/static/mix-stage/studio.css").read_text()
        js = (ROOT / "app/static/mix-stage/studio.js").read_text()
        self.assertIn("Use cyan grid", html)
        self.assertIn("shared so later automatic detection can improve for everyone", html)
        self.assertNotIn("stay in this browser", html)
        self.assertIn("alternativeGrid", css)
        self.assertIn("#3ee0e0", css)
        self.assertIn("postSharedCorrection", js)
        self.assertIn("/api/mix-stage/grid-learn", (ROOT / "app/static/mix-stage/grid-compare.js").read_text())
