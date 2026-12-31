"""Sound Director: Cinematic 48kHz stereo sound design, heartbeat, ball whooshes, crowd ambiance & auto-ducking."""
from __future__ import annotations

import json
import math
import re
import subprocess
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.ndimage import uniform_filter1d
from scipy.signal import butter, filtfilt, resample_poly

SR = 48000
DUR_S = 12.0
N_SAMPLES = int(SR * DUR_S)


def _load_audio(path: Path) -> np.ndarray:
    sr, data = wavfile.read(str(path))
    x = data.astype(np.float64) / 32768.0
    if sr != SR:
        x = resample_poly(x, SR, sr, axis=0)
    return x


def _bandpass(x: np.ndarray, lo_hz: float, hi_hz: float, order: int = 3) -> np.ndarray:
    nyq = 0.5 * SR
    lo = max(10.0, lo_hz) / nyq
    hi = min(nyq - 100.0, hi_hz) / nyq
    b, a = butter(order, [lo, hi], btype="band")
    return filtfilt(b, a, x)


def _lowpass(x: np.ndarray, cut_hz: float, order: int = 3) -> np.ndarray:
    nyq = 0.5 * SR
    b, a = butter(order, min(0.95, cut_hz / nyq), btype="low")
    return filtfilt(b, a, x)


def _add_stereo(buf: np.ndarray, t0: float, clip: np.ndarray, gain: float = 1.0, pan: float = 0.0) -> None:
    p = int(round(t0 * SR))
    if p >= len(buf):
        return
    if clip.ndim == 1:
        gl = gain * math.sqrt(max(0.0, min(1.0, 0.5 * (1.0 - pan)))) * 1.414
        gr = gain * math.sqrt(max(0.0, min(1.0, 0.5 * (1.0 + pan)))) * 1.414
        st = np.column_stack([clip * gl, clip * gr])
    else:
        st = clip * gain
    if p < 0:
        st = st[-p:]
        p = 0
    n = min(len(st), len(buf) - p)
    if n > 0:
        buf[p : p + n] += st[:n]


def build_audio_mix(audio_dir: Path, out_wav: Path) -> dict:
    """Synthesizes multi-bus stereo 48kHz mix preserving mako.wav + trilha.wav and adding full anime SFX."""
    mako_raw = _load_audio(audio_dir / "mako.wav")
    if mako_raw.ndim > 1:
        mako_raw = mako_raw.mean(axis=1)
    music_raw = _load_audio(audio_dir / "trilha.wav")
    if music_raw.ndim == 1:
        music_raw = np.column_stack([music_raw, music_raw])

    # Pad or trim music cleanly to exactly 12.0s
    music_bus = np.zeros((N_SAMPLES, 2), dtype=np.float64)
    n_m = min(N_SAMPLES, len(music_raw))
    music_bus[:n_m] = music_raw[:n_m]

    voice_bus = np.zeros((N_SAMPLES, 2), dtype=np.float64)
    sfx_bus = np.zeros((N_SAMPLES, 2), dtype=np.float64)
    crowd_bus = np.zeros((N_SAMPLES, 2), dtype=np.float64)

    # 1. VOICE TRACK (Preserve authentic Mako TTS with crisp clean splits & subtle UI echo)
    splits = [
        (0.00, 5.02, 0.00, 0.00, 0.00),   # "Cinco bolas na sua direção! E só sobrou você na queimada. Fecha os olhos..."
        (5.02, 6.69, 5.80, 0.22, 0.14),   # "INSTINTO SUPREMO!" (arena UI reverb echo)
        (6.69, 8.30, 10.02, 0.08, 0.05),  # "Ele desviou de todas!"
    ]
    for src_a, src_b, dst_t, echo_g1, echo_g2 in splits:
        seg = mako_raw[round(src_a * SR) : round(src_b * SR)].copy()
        fade = min(len(seg) // 6, 320)
        if fade > 4:
            seg[:fade] *= np.linspace(0.0, 1.0, fade)
            seg[-fade:] *= np.linspace(1.0, 0.0, fade)
        seg = 0.72 * np.tanh(seg * (0.34 / max(1e-4, float(np.std(seg)))))
        _add_stereo(voice_bus, dst_t, seg, gain=1.0, pan=0.0)
        if echo_g1 > 0:
            _add_stereo(voice_bus, dst_t + 0.13, _lowpass(seg, 3200.0), gain=echo_g1, pan=-0.22)
        if echo_g2 > 0:
            _add_stereo(voice_bus, dst_t + 0.27, _lowpass(seg, 2400.0), gain=echo_g2, pan=0.22)

    # 2. CROWD STADIUM AMBIANCE (cheer -> hush gasp -> shock roar -> triumphant cheer)
    rng = np.random.default_rng(42)
    t_all = np.arange(N_SAMPLES) / SR
    noise_l = rng.standard_normal(N_SAMPLES)
    noise_r = rng.standard_normal(N_SAMPLES)
    crowd_l = _bandpass(noise_l, 260.0, 2100.0) * 0.55 + _bandpass(noise_l, 650.0, 1250.0) * 0.45
    crowd_r = _bandpass(noise_r, 280.0, 2200.0) * 0.55 + _bandpass(noise_r, 680.0, 1300.0) * 0.45
    crowd_env = np.interp(
        t_all,
        [0.0, 1.6, 2.2, 3.3, 3.9, 5.72, 5.95, 7.2, 9.6, 10.1, 11.4, 11.98],
        [0.14, 0.18, 0.24, 0.12, 0.015, 0.010, 0.26, 0.11, 0.07, 0.25, 0.22, 0.03],
    )
    crowd_bus[:, 0] = crowd_l * crowd_env
    crowd_bus[:, 1] = crowd_r * crowd_env

    # 3. ANIME SOUND DESIGN LAYER (Heartbeats, Whip Cuts, 10 Ball Whooshes, UI Awakening, Crackle & Landing)
    def add_whoosh(t0: float, dur: float, gain: float, f_hi: float, f_lo: float, pan: float) -> None:
        n = int(dur * SR)
        t = np.arange(n) / SR
        u = t / dur
        env = (np.sin(math.pi * u) ** 1.6) * np.exp(-1.5 * u)
        air = _bandpass(rng.standard_normal(n), 380.0, 3600.0)
        sweep = np.sin(math.tau * np.cumsum(f_hi + (f_lo - f_hi) * (u ** 0.8)) / SR)
        sig = (air * 0.85 + sweep * 0.35) * env
        _add_stereo(sfx_bus, t0, sig, gain=gain, pan=pan)

    def add_heartbeat(t0: float, gain: float) -> None:
        for dt_b, amp, hz in [(0.0, 1.0, 56.0), (0.17, 0.62, 48.0)]:
            n = int(0.24 * SR)
            t = np.arange(n) / SR
            thump = np.sin(math.tau * (hz * (1.0 - 0.38 * t / 0.24)) * t) * np.exp(-16.0 * t)
            click = _lowpass(rng.standard_normal(n), 280.0) * np.exp(-32.0 * t) * 0.35
            _add_stereo(sfx_bus, t0 + dt_b, (thump + click) * amp, gain=gain, pan=0.0)

    def add_impact_boom(t0: float, gain: float, has_crack: bool = True) -> None:
        n = int(0.72 * SR)
        t = np.arange(n) / SR
        sub = np.sin(math.tau * np.cumsum(92.0 * np.exp(-4.5 * t) + 28.0) / SR) * np.exp(-4.6 * t)
        punch = _bandpass(rng.standard_normal(n), 140.0, 1800.0) * np.exp(-18.0 * t)
        sig = sub * 0.9 + punch * (0.65 if has_crack else 0.25)
        if has_crack:
            # Ground slab crackle bursts
            crackle = _bandpass(rng.standard_normal(n), 900.0, 6500.0) * np.exp(-11.0 * t) * 0.45
            sig += crackle
        _add_stereo(sfx_bus, t0, sig, gain=gain, pan=0.0)

    # Whip cuts in fast throw montage (0.04, 0.42, 0.80) + converging reverse whoosh (1.42)
    for idx, (t_w, pan_w) in enumerate([(0.05, -0.55), (0.42, 0.55), (0.80, -0.45), (1.38, 0.0), (1.88, 0.35)]):
        add_whoosh(t_w, 0.30, 0.28, 180.0, 95.0, pan_w)
    add_impact_boom(1.70, gain=0.22, has_crack=False)  # Nico panics & braces

    # Slow-mo silence dive + rising electric hum + 3 deep heartbeats (4.05..5.65s)
    for t_hb, g_hb in [(4.06, 0.45), (4.68, 0.52), (5.28, 0.62)]:
        add_heartbeat(t_hb, gain=g_hb)

    # UI Iris Lock Shing! at 5.38s (when eyelid snaps open reflecting balls)
    n_sh = int(0.65 * SR)
    t_sh = np.arange(n_sh) / SR
    shing = (
        np.sin(math.tau * 1760.0 * t_sh) * 0.45
        + np.sin(math.tau * 2640.0 * t_sh) * 0.35
        + np.sin(math.tau * 3520.0 * t_sh) * 0.25
    ) * np.exp(-6.2 * t_sh) * np.minimum(1.0, t_sh * 180.0)
    _add_stereo(sfx_bus, 5.26, shing, gain=0.22, pan=0.0)

    # Ultra Instinct Explosion at 5.86s (frame 352->355): Massive sub + crack + shimmering electric aura!
    add_impact_boom(5.86, gain=0.68, has_crack=True)
    n_au = int(2.6 * SR)
    t_au = np.arange(n_au) / SR
    hum = (
        np.sin(math.tau * 110.0 * t_au + 1.8 * np.sin(24.0 * t_au)) * 0.35
        + np.sin(math.tau * 220.0 * t_au + 2.5 * np.sin(37.0 * t_au)) * 0.25
    ) * np.minimum(1.0, t_au * 6.0) * np.exp(-0.85 * t_au)
    zaps = _bandpass(rng.standard_normal(n_au), 2400.0, 8500.0) * (0.3 + 0.7 * (np.sin(t_au * 53.0) > 0.75)) * np.exp(-0.9 * t_au)
    _add_stereo(sfx_bus, 5.88, hum * 0.42 + zaps * 0.14, gain=0.55, pan=0.0)

    # FIVE DODGE BALL WHOOSHES (exact peaks: 7.75, 8.20, 8.72, 9.28, 9.85s) + foot slide grit!
    dodge_hits = [
        (7.56, 0.36, -0.75),
        (8.02, 0.38, 0.75),
        (8.52, 0.42, -0.60),
        (9.08, 0.38, 0.80),
        (9.64, 0.40, -0.55),
    ]
    for t_d, g_d, pan_d in dodge_hits:
        add_whoosh(t_d, 0.36, g_d, 260.0, 110.0, pan_d)
    # Foot plant & floor slide foley at dodge 4 (9.22s) and final landing (10.22s)
    for t_st in (6.68, 9.22, 10.24):
        n_st = int(0.18 * SR)
        t_s = np.arange(n_st) / SR
        stomp = _lowpass(rng.standard_normal(n_st), 650.0) * np.exp(-22.0 * t_s) + np.sin(math.tau * 78.0 * t_s) * np.exp(-26.0 * t_s)
        _add_stereo(sfx_bus, t_st, stomp, gain=0.28, pan=0.0)

    # 4. MUSIC ACT CURVE & AUTOMATIC VOICE SIDECHAIN DUCKING
    act_env = np.interp(
        t_all,
        [0.0, 3.65, 3.98, 5.65, 5.84, 6.10, 7.25, 7.50, 9.85, 10.05, 11.45, 11.98],
        [0.64, 0.68, 0.02, 0.015, 0.68, 0.72, 0.56, 0.88, 0.84, 0.42, 0.40, 0.05],
    )
    voice_mono = np.abs(voice_bus).mean(axis=1)
    voice_env = uniform_filter1d(voice_mono, size=int(0.12 * SR))
    # Smooth sidechain compression under speech so Mako cuts clearly above drops
    duck_gain = 1.0 - 0.58 * np.clip(voice_env / max(1e-4, float(np.percentile(voice_env, 95))), 0.0, 1.0)

    music_ducted = music_bus * act_env[:, None] * duck_gain[:, None]
    crowd_ducted = crowd_bus * duck_gain[:, None]

    mix = voice_bus * 1.15 + music_ducted * 0.72 + sfx_bus * 0.92 + crowd_ducted * 0.65
    # Gentle edge fade out last 40 ms for zero click
    tail_n = int(0.04 * SR)
    mix[-tail_n:] *= np.linspace(1.0, 0.0, tail_n)[:, None]
    mix[:240] *= np.linspace(0.0, 1.0, 240)[:, None]

    raw_tmp = out_wav.with_name("_tmp_raw_mix.wav")
    clipped = np.clip(mix * 0.82, -0.98, 0.98)
    wavfile.write(str(raw_tmp), SR, (clipped * 32767.0).astype(np.int16))

    # 5. TWO-PASS FFMPEG LOUDNORM MASTERING (-14.0 LUFS, -1.2 dBTP, LRA 6)
    p1 = subprocess.run(
        ["ffmpeg", "-y", "-i", str(raw_tmp), "-af", "loudnorm=I=-14:TP=-1.2:LRA=6:print_format=json", "-f", "null", "-"],
        capture_output=True, text=True, check=True,
    )
    m = re.search(r"\{.*?\}", p1.stderr, re.S)
    stats = json.loads(m.group(0))
    ln_filter = (
        f"loudnorm=I=-14:TP=-1.2:LRA=6:"
        f"measured_I={stats['input_i']}:measured_TP={stats['input_tp']}:"
        f"measured_LRA={stats['input_lra']}:measured_thresh={stats['input_thresh']}:"
        f"offset={stats['target_offset']}:linear=true"
    )
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", str(raw_tmp), "-af", ln_filter, "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(out_wav)],
        check=True,
    )
    raw_tmp.unlink(missing_ok=True)
    return stats


if __name__ == "__main__":
    base = Path(__file__).resolve().parents[1]
    res = build_audio_mix(base / "assets" / "audio", base / "assets" / "audio" / "mix_v2.wav")
    print("AUDIO_MIX_OK", res)
