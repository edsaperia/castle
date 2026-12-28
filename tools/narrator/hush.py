"""A whisper made of a recording: see docs/NARRATOR.md, *Making the recordings*."""
import numpy as np
from scipy.linalg import solve_toeplitz
from scipy.signal import butter, lfilter, sosfilt

def whispered(x, rate, order=26):
    """The same words in the same mouth, with breath in place of the voice: the resonances of each hundredth of a second
    are kept (linear prediction), and noise as strong is put through them."""
    rng = np.random.default_rng(3)
    n = rate * 3 // 100
    window = np.hanning(n)
    bright = np.pad(lfilter([1, -0.94], [1], x), (n, n))
    out, weight = np.zeros(len(bright)), np.zeros(len(bright))
    for i in range(0, len(bright) - n, n // 3):
        weight[i:i + n] += window
        frame = bright[i:i + n] * window
        r = np.correlate(frame, frame, 'full')[n - 1:n + order]
        if r[0] < 1e-7: continue
        # Each resonance a little wider, as with the throat open.
        r = r * np.exp(-0.5 * (2 * np.pi * 45 * np.arange(order + 1) / rate) ** 2)
        r[0] *= 1.0005
        breath = lfilter([1], np.r_[1, -solve_toeplitz(r[:-1], r[1:])], rng.standard_normal(n + 300))[300:] * window
        out[i:i + n] += breath * np.sqrt(r[0] / ((breath ** 2).sum() + 1e-12))
    breath = out[n:-n] / np.maximum(weight[n:-n], 0.3)
    # A whisper has little below 300 Hz, and falls less towards the top than a voice.
    return sosfilt(butter(2, 260, 'highpass', fs=rate, output='sos'), lfilter([1], [1, -0.8], breath))
