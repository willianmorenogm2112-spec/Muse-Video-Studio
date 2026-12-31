"""Sound Design for Episode 02 Preview (15s): Golden Teleport zaps, Super-Speed Doppler & EBU R128 mastering."""
from __future__ import annotations

from pathlib import Path

import numpy as np
from scipy.io.wavfile import write as wav_write

from engine_v5.sound_design.mixer_v5 import (
    R,
    _add_stereo,
    _bandpass,
    _load_stereo,
    _synth_doppler_whoosh,
    _synth_riser,
    _synth_sneaker_squeak,
    _synth_sub_impact,
)


def _synth_teleport_zap(rng: np.random.Generator, dur: float = 0.28, amp: float = 0.34) -> np.ndarray:
    """Signature anime teleport sound: crisp high-frequency chime + downward electric snap + air pop."""
    n = round(R * dur)
    t = np.arange(n) / R
    u = t / dur
    f_sweep = 2800.0 * np.exp(-9.0 * t) + 520.0
    chime = np.sin(2.0 * np.pi * np.cumsum(f_sweep) / R) * np.exp(-11.0 * t)
    spark = _bandpass(rng.normal(size=n), 1800.0, 8200.0) * np.exp(-26.0 * t) * 0.75
    pop = np.sin(2.0 * np.pi * (140.0 * t + 1.8 * (1.0 - np.exp(-90.0 * t)))) * np.exp(-22.0 * t) * 0.7
    return (chime * 0.65 + spark * 0.65 + pop * 0.85) * amp * np.minimum(1.0, (1.0 - u) * 18.0)


def build_ep02_preview_mix(music_path: Path, out_wav: Path, duration_s: float = 15.0) -> Path:
    n_samples = round(duration_s * R)
    rng = np.random.default_rng(42)

    music = _load_stereo(music_path, n_samples) * 0.36
    # Subtle volume curve opening space for impact beats
    t_arr = np.arange(n_samples) / R
    env = np.interp(t_arr, [0.0, 0.3, 2.3, 4.7, 6.8, 9.7, 12.5, 14.5, 15.0], [0.25, 0.88, 0.55, 0.65, 0.92, 1.0, 0.78, 0.65, 0.0])[:, None]
    sfx = np.zeros((n_samples, 2), dtype=np.float32)

    # Opening teleport flashes (0.35s, 1.40s)
    for tt, pan in ((0.35, -0.55), (1.40, 0.55)):
        _add_stereo(sfx, tt, _synth_teleport_zap(rng, 0.30, 0.38), pan, -pan * 0.4)
        _add_stereo(sfx, tt, _synth_sub_impact(0.45, 0.38, 1.05, 0.35), pan * 0.3)

    # Cut whooshes
    for ct, pan in ((2.4, 0.4), (4.8, -0.4), (6.8, 0.5), (9.8, -0.5), (12.6, 0.0)):
        _add_stereo(sfx, ct - 0.14, _synth_doppler_whoosh(rng, 0.28, 0.14, 2600.0), pan, -pan)

    # Rival #1 Super Speed passes (7.2s, 8.2s, 9.1s)
    for st, p0, p1 in ((7.2, -0.8, 0.8), (8.2, 0.8, -0.8), (9.1, -0.8, 0.8)):
        _add_stereo(sfx, st - 0.18, _synth_doppler_whoosh(rng, 0.38, 0.28, 4200.0), p0, p1)
        _add_stereo(sfx, st, _synth_sneaker_squeak(0.12, 0.11, 2550.0), p1 * 0.4)

    # Nico's 3 Lightning Teleports (10.1s, 11.0s, 11.9s)
    for tt, pan in ((10.1, -0.65), (11.0, 0.65), (11.9, 0.0)):
        _add_stereo(sfx, tt, _synth_teleport_zap(rng, 0.32, 0.44), pan, -pan * 0.5)
        _add_stereo(sfx, tt, _synth_sub_impact(0.48, 0.42, 0.95, 0.45), pan * 0.25)

    # Overhead reveal tension riser (12.6 -> 14.8s)
    _add_stereo(sfx, 12.6, _synth_riser(rng, 2.1, 0.22), 0.0)
    _add_stereo(sfx, 14.3, _synth_sub_impact(0.55, 0.45, 0.85, 0.5), 0.0)

    mix = music * env + sfx
    mix_lim = np.tanh(mix * 1.08) * 0.94
    wav_write(str(out_wav), R, (mix_lim * 32000.0).astype(np.int16))
    return out_wav
