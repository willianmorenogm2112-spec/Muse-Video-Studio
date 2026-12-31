"""Sound Design V5: Layered cinematic anime SFX, Doppler whooshes, sidechain voice ducking & EBU R128 mastering.

Strictly preserves the approved Gemini 3.8 Flash TTS (Mako) narration and Lyria soundtrack.
"""
from __future__ import annotations

import subprocess as sp
from pathlib import Path
from typing import Tuple

import numpy as np
from scipy.io.wavfile import write as wav_write
from scipy.signal import butter, sosfilt

R = 48000


def _load_stereo(path: Path, n_samples: int) -> np.ndarray:
    raw = sp.check_output(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ar", str(R), "-ac", "2", "-f", "f32le", "-"]
    )
    x = np.frombuffer(raw, "<f4").reshape(-1, 2)
    if len(x) < n_samples:
        return np.pad(x, ((0, n_samples - len(x)), (0, 0)))
    return x[:n_samples].copy()


def _envelope_curve(points, n_samples: int) -> np.ndarray:
    a, b = zip(*points)
    return np.interp(np.arange(n_samples) / R, a, b)[:, None]


def _bandpass(x: np.ndarray, lo: float, hi: float, order: int = 2) -> np.ndarray:
    sos = butter(order, [max(25.0, lo), min(R * 0.45, hi)], btype="band", fs=R, output="sos")
    return sosfilt(sos, x)


def _lowpass(x: np.ndarray, cutoff: float, order: int = 2) -> np.ndarray:
    sos = butter(order, min(R * 0.45, cutoff), btype="low", fs=R, output="sos")
    return sosfilt(sos, x)


def _compute_sidechain_duck(voice_stereo: np.ndarray, depth: float = 0.38) -> np.ndarray:
    """Computes smooth RMS sidechain gain reduction envelope whenever Mako speaks."""
    mono = np.mean(np.abs(voice_stereo), axis=1)
    # 40ms moving RMS smoothing via lowpass
    env = _lowpass(mono, 14.0, order=2)
    peak = max(1e-4, float(np.percentile(env, 98)))
    norm = np.clip(env / (peak * 0.45), 0.0, 1.0)
    return (1.0 - depth * norm)[:, None]


def _add_stereo(buf: np.ndarray, at_s: float, sig: np.ndarray, pan0: float = 0.0, pan1: float | None = None) -> None:
    """Adds a mono signal into stereo buffer with optional dynamic Doppler stereo pan sweep."""
    i0 = round(at_s * R)
    if i0 >= len(buf) or i0 + len(sig) <= 0:
        return
    start_s = max(0, -i0)
    start_b = max(0, i0)
    length = min(len(sig) - start_s, len(buf) - start_b)
    if length <= 0:
        return
    seg = sig[start_s : start_s + length]
    p_end = pan0 if pan1 is None else pan1
    pans = np.linspace(pan0, p_end, length)
    gl = np.sqrt(np.clip(1.0 - pans, 0.0, 2.0) * 0.5) * 1.414
    gr = np.sqrt(np.clip(1.0 + pans, 0.0, 2.0) * 0.5) * 1.414
    buf[start_b : start_b + length, 0] += seg * gl
    buf[start_b : start_b + length, 1] += seg * gr


def _synth_doppler_whoosh(rng: np.random.Generator, dur: float, level: float, f_hi: float = 2800.0) -> np.ndarray:
    """Doppler-shifted air displacement whoosh (pitch & filter rise then drop through peak)."""
    n = round(R * dur)
    t = np.arange(n) / R
    u = t / max(1e-4, dur)
    noise = rng.normal(size=n)
    # Two overlapping filtered bands simulating Doppler shift
    hi_band = _bandpass(noise, 700.0, f_hi, 2) * (np.sin(np.pi * np.clip(u * 1.15, 0, 1)) ** 2.4)
    lo_band = _bandpass(noise, 140.0, 950.0, 2) * (np.sin(np.pi * np.clip((u - 0.12) * 1.12, 0, 1)) ** 2.2)
    # Subtle tonal air core sweeping downward through pass-by
    freq = 440.0 * (1.35 - 0.72 * u)
    phase = 2.0 * np.pi * np.cumsum(freq) / R
    core = np.sin(phase) * (np.sin(np.pi * u) ** 3) * 0.22
    return (hi_band * 0.75 + lo_band * 0.95 + core) * level


def _synth_sub_impact(dur: float = 0.58, amp: float = 0.42, pitch: float = 1.0, metallic: float = 0.0) -> np.ndarray:
    """Layered anime sub-bass drop + punchy transient + optional metallic ring."""
    n = round(R * dur)
    t = np.arange(n) / R
    sub = np.sin(2.0 * np.pi * pitch * (48.0 * t + 3.2 * (1.0 - np.exp(-62.0 * t)))) * np.exp(-9.5 * t)
    punch = np.sin(2.0 * np.pi * 165.0 * t) * np.exp(-48.0 * t) * 0.45
    out = (sub + punch) * amp
    if metallic > 0.01:
        ring = (np.sin(2.0 * np.pi * 880.0 * t) + 0.5 * np.sin(2.0 * np.pi * 1340.0 * t)) * np.exp(-16.0 * t)
        out += ring * amp * 0.25 * metallic
    return out


def _synth_riser(rng: np.random.Generator, dur: float = 2.4, amp: float = 0.22) -> np.ndarray:
    """Tension riser combining rising harmonic shimmer + filtered air suction."""
    n = round(R * dur)
    t = np.arange(n) / R
    u = t / dur
    env = (u ** 2.4) * np.minimum(1.0, (1.0 - u) * 24.0)
    f1 = 110.0 * (2.0 ** (u * 2.6))
    f2 = 165.0 * (2.0 ** (u * 2.8))
    tonal = 0.5 * np.sin(2.0 * np.pi * np.cumsum(f1) / R) + 0.35 * np.sin(2.0 * np.pi * np.cumsum(f2) / R)
    air = _bandpass(rng.normal(size=n), 320.0, 4200.0) * 0.65
    return (tonal * 0.55 + air * 0.55) * env * amp


def _synth_aura_crackle(rng: np.random.Generator, dur: float, amp: float = 0.14) -> np.ndarray:
    """Layered Ultra Instinct low hum + procedural electric crackle arcs."""
    n = round(R * dur)
    t = np.arange(n) / R
    hum = (np.sin(2.0 * np.pi * 64.0 * t) * 0.6 + np.sin(2.0 * np.pi * 128.0 * t + 0.4 * np.sin(2.0 * np.pi * 4.5 * t)) * 0.35)
    sparks = np.zeros(n)
    # Random micro-discharges
    for _ in range(int(dur * 14)):
        pos = int(rng.integers(0, max(1, n - 1200)))
        ln = int(rng.integers(320, 1100))
        tt = np.arange(ln) / R
        sp = _bandpass(rng.normal(size=ln), 1800.0, 7800.0) * np.exp(-tt * 38.0)
        sparks[pos : pos + ln] += sp * float(rng.uniform(0.5, 1.2))
    fade = np.minimum(1.0, t / 0.35) * np.minimum(1.0, (dur - t) / 0.45)
    return (hum * 0.45 + sparks * 0.85) * fade * amp


def _synth_sneaker_squeak(dur: float = 0.14, amp: float = 0.11, base_f: float = 2450.0) -> np.ndarray:
    """Athletic court sneaker friction squeak during sharp dodges & step-back."""
    n = round(R * dur)
    t = np.arange(n) / R
    u = t / dur
    freq = base_f * (1.0 + 0.18 * np.sin(np.pi * u) - 0.12 * u)
    sig = np.sin(2.0 * np.pi * np.cumsum(freq) / R) * (np.sin(np.pi * u) ** 1.6)
    return sig * amp


def _synth_crack_debris(rng: np.random.Generator, dur: float = 0.85, amp: float = 0.24) -> np.ndarray:
    """Court concrete fracture crack + falling pebble rubble."""
    n = round(R * dur)
    t = np.arange(n) / R
    crack = _bandpass(rng.normal(size=n), 600.0, 5200.0) * np.exp(-t * 22.0)
    rubble = _bandpass(rng.normal(size=n), 180.0, 1600.0) * (np.exp(-t * 4.5) * (0.5 + 0.5 * np.sin(t * 48.0)))
    return (crack * 0.85 + rubble * 0.55) * amp


def build_mix_v5(
    voice_path: Path,
    music_path: Path,
    out_wav: Path,
    duration_s: float = 60.0,
) -> Path:
    """Builds the full layered cinematic V5 stereo mix preserving Mako voice & Lyria music."""
    n_samples = round(duration_s * R)
    rng = np.random.default_rng(15)

    voice = _load_stereo(voice_path, n_samples)
    voice_clean = np.tanh(voice * 1.65) * 0.72

    music = _load_stereo(music_path, n_samples)
    # Dramatic music volume automation (silence drop before awakening & before final punchline!)
    music_env = _envelope_curve(
        [
            (0.0, 0.32), (10.0, 0.24), (19.0, 0.32), (24.0, 0.42),
            (25.0, 0.16), (28.2, 0.10), (29.0, 0.0), (31.2, 0.0),
            (34.0, 0.24), (35.38, 0.04), (35.60, 0.45), (39.0, 0.38),
            (42.6, 0.43), (44.2, 0.17), (50.0, 0.20), (52.41, 0.04),
            (54.38, 0.0), (56.0, 0.13), (58.26, 0.0), (59.09, 0.34),
            (59.84, 0.27), (60.0, 0.0),
        ],
        n_samples,
    )
    # Dynamic sidechain ducking on music & SFX so Mako's narration is always crystal clear
    duck_music = _compute_sidechain_duck(voice_clean, depth=0.34)
    duck_sfx = _compute_sidechain_duck(voice_clean, depth=0.22)

    sfx = np.zeros((n_samples, 2), dtype=np.float32)

    # 1. Doppler whooshes on dodgeballs, cuts & fast dodges
    dodge_whooshes = [
        (0.34, 0.38, -0.65, 0.65, 0.14),
        (1.06, 0.36, 0.65, -0.65, 0.15),
        (13.36, 0.34, 0.70, -0.70, 0.17),
        (16.76, 0.40, -0.70, 0.70, 0.18),
        (39.83, 0.38, 0.75, -0.75, 0.23),  # Dodge 1 ("Uma!")
        (40.48, 0.36, -0.75, 0.75, 0.24),  # Dodge 2 ("Duas!")
        (41.26, 0.42, 0.75, -0.75, 0.25),  # Dodge 3 ("Por baixo!")
        (41.97, 0.38, -0.75, 0.75, 0.24),  # Dodge 4 ("De costas!")
        (42.54, 0.40, 0.70, -0.70, 0.25),  # Dodge 5 ("Todas!")
    ]
    for hit_t, dur, p0, p1, lvl in dodge_whooshes:
        _add_stereo(sfx, hit_t - 0.55 * dur, _synth_doppler_whoosh(rng, dur, lvl), p0, p1)

    # Cut transition air sweeps
    for j, cut_t in enumerate([3.11, 5.25, 8.46, 11.48, 12.17, 17.18, 19.0, 21.62, 24.96, 26.20, 31.22, 38.94, 44.20, 46.20, 48.12, 50.76, 57.24]):
        p = (-1) ** j * 0.45
        _add_stereo(sfx, cut_t - 0.14, _synth_doppler_whoosh(rng, 0.26, 0.085, 2200.0), p, -p * 0.5)

    # 2. Sub-bass impacts & metallic accents
    for hit_t, amp, pitch, met in [
        (0.0, 0.36, 1.0, 0.0), (1.32, 0.30, 1.0, 0.0), (9.73, 0.36, 1.05, 0.2),
        (13.35, 0.38, 1.1, 0.15), (20.62, 0.46, 1.55, 0.0), (21.63, 0.38, 1.15, 0.35),
        (25.0, 0.34, 0.92, 0.2), (26.2, 0.34, 0.95, 0.1), (34.12, 0.36, 1.12, 0.4),
        (35.58, 0.56, 0.85, 0.55), (36.55, 0.52, 0.92, 0.45),
        (42.57, 0.40, 1.0, 0.25), (54.49, 0.46, 0.95, 0.30),
    ]:
        _add_stereo(sfx, hit_t, _synth_sub_impact(0.58, amp, pitch, met), 0.0)

    # 3. Dramatic heartbeats during eyes-shut silence (29.0 -> 33.0s)
    for hb_t in (29.04, 30.18, 31.22, 32.35):
        _add_stereo(sfx, hb_t, _synth_sub_impact(0.32, 0.36, 0.80), 0.0)
        _add_stereo(sfx, hb_t + 0.16, _synth_sub_impact(0.24, 0.22, 0.95), 0.0)

    # 4. Transformation riser + energy compression + court crack & debris + UI aura crackle
    _add_stereo(sfx, 33.40, _synth_riser(rng, 2.20, 0.24), 0.0)
    _add_stereo(sfx, 35.58, _synth_crack_debris(rng, 1.15, 0.28), -0.15, 0.15)
    _add_stereo(sfx, 35.60, _synth_aura_crackle(rng, 8.65, 0.15), 0.0)

    # 5. Sneaker squeaks on fast footwork & final step out
    for sq_t, pan, freq in [
        (39.72, -0.35, 2500.0), (40.38, 0.35, 2320.0),
        (41.78, -0.25, 2650.0), (42.42, 0.30, 2400.0),
        (54.10, 0.20, 2200.0),
    ]:
        _add_stereo(sfx, sq_t, _synth_sneaker_squeak(0.13, 0.095, freq), pan)

    # 6. Referee whistle at rule call & elimination
    for wt in (8.48, 54.52):
        t_w = np.arange(int(0.32 * R)) / R
        whistle = 0.11 * np.sin(2.0 * np.pi * (2210.0 * t_w + 0.65 * np.sin(105.0 * t_w))) * (np.sin(np.pi * t_w / 0.32) ** 0.6)
        _add_stereo(sfx, wt, whistle, 0.0)

    # 7. Subtle stereo echo on the awakening reveal phrase ("Instinto Superior do Goku!")
    for delay, amp, pan in ((0.14, 0.18, 0.38), (0.28, 0.09, -0.38)):
        a, b = int(35.43 * R), int(37.25 * R)
        if b <= len(voice_clean):
            _add_stereo(sfx, 35.43 + delay, voice_clean[a:b, 0] * amp, pan)

    # Combine layers with sidechain ducking + soft tape-style saturation limiter
    mix = voice_clean + (music * 0.86 * music_env * duck_music) + (sfx * duck_sfx)
    mix_limited = np.tanh(mix * 1.05) * 0.94
    wav_write(str(out_wav), R, (mix_limited * 32000.0).astype(np.int16))
    return out_wav


def mux_and_master_audio(video_in: Path, wav_in: Path, video_out: Path, ss: float | None = None, dur: float | None = None) -> None:
    """Muxes video with EBU R128 loudness-normalized audio (-15 LUFS, TP <= -1.2 dBTP)."""
    cmd = ["ffmpeg", "-v", "error", "-y", "-i", str(video_in)]
    if ss is not None and dur is not None:
        cmd += ["-ss", f"{ss:.3f}", "-t", f"{dur:.3f}"]
    cmd += [
        "-i", str(wav_in),
        "-c:v", "copy",
        "-af", "loudnorm=I=-15:TP=-1.2:LRA=8",
        "-ar", "48000", "-c:a", "aac", "-b:a", "192k",
        "-movflags", "+faststart",
        str(video_out),
    ]
    sp.run(cmd, check=True)
