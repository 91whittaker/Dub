"""Guardrails for render-loop cleanup: no duplicate split sampling, shared scratch."""
import unittest
from pathlib import Path

HTML = (Path(__file__).resolve().parents[1] / "app/static/index.html").read_text()


class OptimizationSafetyTests(unittest.TestCase):
    def test_split_scratch_buffers_are_reused(self):
        self.assertIn("g.scratch=[0,1].map", HTML)
        self.assertIn("raw.length=0;candidates.length=0;v.fill(0)", HTML)

    def test_draw_does_not_sample_split_twice_in_one_frame(self):
        self.assertIn("if(!splitActive()||splitFront?.t!==t)sampleSplit(t);", HTML)
        self.assertEqual(HTML.count("sampleSplit(t)"), 3)  # definition + two call sites, second guarded

    def test_fast_attack_tap_is_disconnected_with_split_graph(self):
        self.assertIn("...(fastTaps||[])", HTML)
        self.assertIn("fastTaps,subTaps,muted,bins,fastBins,subBins", HTML)


if __name__ == "__main__":
    unittest.main()
