"""Sound Design for Episode 02 ('Sempre no Mesmo Lugar'): Full 48s mix with Mako voice, Lyria music & Doppler SFX."""
from __future__ import annotations

from pathlib import Path

import numpy as np
from scipy.io.wavfile import write as wav_write

from engine_v5.sound_design.mixer_v5 import (
    R,
    _add_stereo,
    _bandpass,
    _compute_sidechain_duck,
    _load_stereo,
    _synth_doppler_whoosh,
    _synth_riser,
    _synth_sneaker_squeak,
    _synth_sub_impact,
)


def _synth_teleport_zap(rng: np.random.Generator, dur: float = 0.28, amp: float = 0.38) -> np.ndarray:
    n = round(R * dur)
    t = np.arange(n) / R
    u = t / dur
    f_sweep = 2900.0 * np.exp(-9.0 * t) + 520.0
    chime = np.sin(2.0 * np.pi * np.cumsum(f_sweep) / R) * np.exp(-10.5 * t)
    spark = _bandpass(rng.normal(size=n), 1800.0, 8200.0) * np.exp(-25.0 * t) * 0.78
    pop = np.sin(2.0 * np.pi * (140.0 * t + 1.9 * (1.0 - np.exp(-92.0 * t)))) * np.exp(-20.0 * t) * 0.75
    return (chime * 0.65 + spark * 0.65 + pop * 0.88) * amp * np.minimum(1.0, (1.0 - u) * 18.0)


def _synth_dry_tap(dur: float = 0.14, amp: float = 0.50) -> np.ndarray:
    """Crisp comedic shoulder-tap impact for the dry 'PEGO!' climax."""
    n = round(R * dur)
    t = np.arange(n) / R
    slap = np.sin(2.0 * np.pi * 240.0 * t) * np.exp(-55.0 * t)
    body = np.sin(2.0 * np.pi * 78.0 * t) * np.exp(-22.0 * t)
    return (slap * 0.75 + body * 0.65) * amp


def build_ep02_full_mix(
    voice_path: Path,
    music_path: Path,
    out_wav: Path,
    duration_s: float = 48.0,
) -> Path:
    n_samples = round(duration_s * R)
    rng = np.random.default_rng(42)

    voice = np.tanh(_load_stereo(voice_path, n_samples) * 1.65) * 0.76
    music = _load_stereo(music_path, n_samples) * 0.36

    t_arr = np.arange(n_samples) / R
    # Dynamic music arc: dramatic silence drop at 34.6..38.2s & dry cutoff at 39.3s and 44.6s!
    env = np.interp(
        t_arr,
        [0.0, 0.75, 0.86, 3.2, 9.3, 14.0, 17.2, 22.3, 24.4, 31.2, 34.4, 34.8, 37.9, 38.4, 39.30, 39.45, 40.3, 44.4, 44.7, 46.8, 48.0],
        [0.20, 0.16, 0.92, 0.62, 0.88, 0.95, 1.00, 0.65, 0.72, 0.38, 0.10, 0.00, 0.00, 0.45, 0.00, 0.00, 0.55, 0.12, 0.00, 0.35, 0.00],
    )[:, None]

    if music_path.stem == "trilha57":
        # This score's final sting peaks at 43.8. Place it after the reveal.
        tail = music[int(39.5*R):].copy()
        music[int(39.5*R):] = 0
        start = int(42.5*R)
        if start < n_samples:
            music[start:] = tail[:n_samples-start]
        env = np.interp(t_arr,
            [0, .78, .88, 3.2, 8.9, 9.35, 13.75, 17.4, 22.45, 24, 31.25, 34.4, 34.8,
             38.1, 38.9, 39.32, 42.5, 44.75, 46.3, 46.8, 47.45, 48],
            [.48, .3, 1.1, .82, .78, 1.35, .9, 1.24, 1.08, 1.42, 1.1, .42, 0,
             0, .84, 0, 0, .45, .75, 1.5, .85, 0])[:, None]

    duck_m = _compute_sidechain_duck(voice, depth=0.38)
    duck_s = _compute_sidechain_duck(voice, depth=0.22)
    sfx = np.zeros((n_samples, 2), dtype=np.float32)

    # 1. Opening Hook (0.0 -> 3.2s)
    _add_stereo(sfx, 0.0, _synth_riser(rng, 0.84, 0.24), 0.0)
    _add_stereo(sfx, 0.85, _synth_teleport_zap(rng, 0.32, 0.44), 0.0)
    _add_stereo(sfx, 0.85, _synth_sub_impact(0.50, 0.48, 0.88, 0.50), 0.0)
    _add_stereo(sfx, 2.05, _synth_teleport_zap(rng, 0.28, 0.36), 0.4, 0.0)

    # 2. Cut whooshes
    for ct, pan in ((3.25, 0.4), (6.30, -0.4), (9.35, 0.5), (13.75, -0.5), (22.45, 0.4), (24.45, -0.4), (31.25, 0.3), (40.15, -0.5), (44.75, 0.4)):
        _add_stereo(sfx, ct - 0.13, _synth_doppler_whoosh(rng, 0.26, 0.12, 2600.0), pan, -pan)

    # 3. Rival #1 Super Speed passes (9.6s, 10.5s, 11.4s)
    for st, p0, p1 in ((9.7, -0.8, 0.8), (10.5, 0.8, -0.8), (11.3, -0.8, 0.8)):
        _add_stereo(sfx, st - 0.18, _synth_doppler_whoosh(rng, 0.36, 0.25, 4200.0), p0, p1)
        _add_stereo(sfx, st, _synth_sneaker_squeak(0.12, 0.10, 2550.0), p1 * 0.4)

    # 4. Golden Teleport activation + 4 rapid teleports (15.0s, 17.5s, 18.6s, 19.6s, 20.6s)
    _add_stereo(sfx, 15.05, _synth_sub_impact(0.58, 0.46, 0.90, 0.45), 0.0)
    for tt, pan in ((17.45, -0.65), (18.10, 0.65), (18.95, 0.55), (19.85, 0.35)):
        _add_stereo(sfx, tt, _synth_teleport_zap(rng, 0.30, 0.40), pan, -pan * 0.5)
        _add_stereo(sfx, tt, _synth_sub_impact(0.42, 0.36, 0.98, 0.38), pan * 0.2)

    # 5. Dramatic silence & heartbeats (34.8 -> 37.3s)
    for hb_t in (34.95, 35.95):
        _add_stereo(sfx, hb_t, _synth_sub_impact(0.30, 0.34, 0.78), 0.0)
        _add_stereo(sfx, hb_t + 0.16, _synth_sub_impact(0.22, 0.20, 0.92), 0.0)

    # 6. Final teleport vanish (37.2s) -> materialize behind #1 (38.1s) -> DRY TAP "PEGO!" (39.35s)
    _add_stereo(sfx, 37.20, _synth_teleport_zap(rng, 0.34, 0.46), -0.3, 0.3)
    _add_stereo(sfx, 38.10, _synth_teleport_zap(rng, 0.26, 0.38), 0.35, 0.0)
    _add_stereo(sfx, 39.35, _synth_dry_tap(0.16, 0.55), 0.0)
    _add_stereo(sfx, 39.35, _synth_sub_impact(0.52, 0.50, 0.82, 0.25), 0.0)

    # 7. Final punchline beat (46.8s)
    _add_stereo(sfx, 46.85, _synth_sub_impact(0.40, 0.30, 0.95), 0.0)

    mix = voice + (music * env * duck_m) + (sfx * duck_s)
    mix_lim = np.tanh(mix * 1.06) * 0.94
    wav_write(str(out_wav), R, (mix_lim * 32000.0).astype(np.int16))
    return out_wav


# Keep alias for preview compatibility
def build_ep02_preview_mix(music_path: Path, out_wav: Path, duration_s: float = 15.0, voice_path: Path | None = None) -> Path:
    if voice_path is not None and voice_path.exists():
        return build_ep02_full_mix(voice_path, music_path, out_wav, duration_s)
    return build_ep02_full_mix(music_path, music_path, out_wav, duration_s)
