"""Conservative beats-per-bar estimates; never changes an existing tempo result."""
import wave

import numpy as np

from .frequency import RATE, extract


def estimate(source, tempos):
    """Read only a bounded excerpt of the mono PCM already decoded by Find BPM."""
    if not any(tempos):
        return None
    with wave.open(str(source), "rb") as wav:
        if (wav.getnchannels(), wav.getsampwidth(), wav.getframerate()) != (1, 2, RATE):
            return None
        pcm = wav.readframes(32 * RATE)
    return from_pcm(pcm, tempos)


def from_pcm(pcm: bytes, tempos):
    """Measure at most 32 seconds of existing 48 kHz signed-16 mono PCM."""
    if not any(tempos):
        return None
    return from_bands(extract(memoryview(pcm)[:32 * RATE * 2]), tempos)


def from_bands(bands, tempos):
    if not bands:
        return None
    ts = bands["bass"][0]
    if len(ts) < 2 or ts[-1] < 12:
        return None

    channels = []
    for name in ("sub_bass", "bass", "midrange"):
        flux = bands[name][2]
        scale = np.quantile(flux, .97)
        if scale > .015:
            channels.append(np.minimum(1, flux / scale))
    if len(channels) < 2:
        return None

    scores = {}
    # Only beat-rate tempos. A bar-rate reading is not a beat grid.
    beat_tempos = []
    for bpm in tempos:
        if not bpm or not 42 <= bpm <= 235:
            continue
        if any(abs(bpm / other - 3) <= 0.06 or abs(bpm / other - 4) <= 0.06 for other in tempos if other and other < bpm):
            continue
        beat_tempos.append(bpm)
    for bpm in dict.fromkeys(beat_tempos):
        if not bpm or not 42 <= bpm <= 235:
            continue
        step = 60 / bpm
        grid = np.arange(step, ts[-1] - step, step)
        times = grid[None, :] + np.linspace(0, step, 36, endpoint=False)[:, None]
        split = int(np.searchsorted(grid, ts[-1] / 3))
        if split < 8:
            continue
        x = np.stack([
            np.maximum.reduce([np.interp(times + d, ts, c) for d in (-.024, 0, .024)])
            for c in channels
        ], axis=-1)
        x = x[np.argmax(x[:, :split].mean(axis=(1, 2)))]
        for count in (3, 4, 5):
            train_n = split // count
            total = len(x) // count
            if train_n < 3 or total - train_n < 4:
                continue
            rows = x[: total * count].reshape(total, count, len(channels))
            rows = rows - rows.mean(axis=1, keepdims=True)
            if count == 4:
                # Alternating accents alone do not identify a four-beat bar.
                rows = .5 * (rows - np.roll(rows, 2, axis=1))
            template = rows[:train_n].mean(axis=0)
            norm = np.linalg.norm(template)
            if norm < .10:
                continue
            hold = rows[train_n:]
            agreements = np.einsum("bij,ij->b", hold, template) / (
                np.maximum(.10, np.linalg.norm(hold, axis=(1, 2))) * norm
            )
            score = min(float(y.mean()) for y in np.array_split(agreements, 2))
            scores[count] = max(score, scores.get(count, -1))

    order = sorted(scores, key=scores.get, reverse=True)
    if not order:
        return None
    best = order[0]
    # Four-beat grouping is the common backbeat case; accept a clear 4 even
    # when the absolute template score is moderate, as long as 3 and 5 lose.
    floor = .28 if best == 4 else .50
    margin = .12 if best == 4 else .16
    if scores[best] < floor:
        return None
    if len(order) > 1 and scores[best] - scores[order[1]] < margin:
        return None
    return best
