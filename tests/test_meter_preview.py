import numpy as np

from app.meter_preview import infer


def test_uniform_beats_with_four_beat_pattern_find_meter():
    # 120 BPM at FPS=200 is 100 frames per beat. Every beat has the same
    # pulse, so there is no per-beat accent template; only an extra
    # offbeat in the fourth beat makes the onset pattern repeat per bar.
    bpm = 120
    beat = 100
    bars = 16
    x = np.zeros((4, bars * 4 * beat))
    for i in range(bars * 4):
        x[0, i * beat] = 1.0
        x[3, i * beat + beat // 2] = 0.8
        if i % 4 == 3:
            x[1, i * beat + beat // 4] = 1.0
    meter, reason = infer(x, bpm)
    assert meter == "4/4"
    assert reason in {"consistent_grouping", "estimated_grouping"}


def test_uniform_beats_without_bar_pattern_stay_unclear():
    bpm = 120
    beat = 100
    x = np.zeros((4, 64 * beat))
    for i in range(64):
        x[0, i * beat] = 1.0
        x[3, i * beat + beat // 2] = 0.8
    meter, _reason = infer(x, bpm)
    assert meter is None
