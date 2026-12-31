"""Color palettes, HSV-safe energy transitions (no muddy gray midpoints!), and multi-tier anime cel shading."""
from __future__ import annotations

import colorsys
from dataclasses import dataclass

from engine_v5.core.math_utils import clamp

# Core anime ink and neutral tones
INK_DEEP = 0x10102A
INK_SOFT = 0x262248
WHITE = 0xFFFFFF
CYAN_ENERGY = 0x58F8FF
CYAN_CORE = 0xDFFBFF
CYAN_DEEP = 0x0A7EC2
BLUE_AURA = 0x1466FF
GOLD_ACCENT = 0xFFD83B


def rgb_to_tuple(col: int) -> tuple[float, float, float]:
    return (
        ((col >> 16) & 0xFF) / 255.0,
        ((col >> 8) & 0xFF) / 255.0,
        (col & 0xFF) / 255.0,
    )


def tuple_to_rgb(r: float, g: float, b: float) -> int:
    ri = int(round(clamp(r, 0.0, 1.0) * 255.0))
    gi = int(round(clamp(g, 0.0, 1.0) * 255.0))
    bi = int(round(clamp(b, 0.0, 1.0) * 255.0))
    return (ri << 16) | (gi << 8) | bi


def mix_rgb(c0: int, c1: int, t: float) -> int:
    t = clamp(t, 0.0, 1.0)
    r0, g0, b0 = rgb_to_tuple(c0)
    r1, g1, b1 = rgb_to_tuple(c1)
    return tuple_to_rgb(r0 + (r1 - r0) * t, g0 + (g1 - g0) * t, b0 + (b1 - b0) * t)


def energy_transition_rgb(c_base: int, c_ui: int, t: float, flash_col: int = 0x9AF8FF) -> int:
    """Transitions costume/hair colors through luminous energy instead of muddy gray.

    In V4, linear RGB mixing between gold (0xFFD532) and blue (0x2155BC) produced
    a dull gray shirt around t=0.5 (visible at t=36.20s). Here we route mid-transition
    through a crisp cyan-white energy surge so the transformation stays vibrant.
    """
    t = clamp(t, 0.0, 1.0)
    if t <= 0.001:
        return c_base
    if t >= 0.999:
        return c_ui
    if t < 0.45:
        u = t / 0.45
        return mix_rgb(c_base, flash_col, u * u * 0.82)
    elif t < 0.62:
        u = (t - 0.45) / 0.17
        return mix_rgb(mix_rgb(c_base, flash_col, 0.82), mix_rgb(c_ui, flash_col, 0.72), u)
    else:
        u = (t - 0.62) / 0.38
        return mix_rgb(mix_rgb(c_ui, flash_col, 0.72), c_ui, u * (2.0 - u))


def apply_aura_bounce(base_col: int, aura_power: float, aura_col: int = 0x5CEEFF, strength: float = 0.24) -> int:
    """Applies subtle cool-cyan environmental bounce light from Ultra Instinct aura onto skin/cloth."""
    if aura_power <= 0.01:
        return base_col
    return mix_rgb(base_col, aura_col, clamp(aura_power * strength, 0.0, 0.55))


def shade_tier(col: int, darkness: float = 0.28, cool_shift: float = 0.14) -> int:
    """Generates anime-style cool-shifted shadow tone from a base color (avoids muddy black shadows)."""
    r, g, b = rgb_to_tuple(col)
    h, s, v = colorsys.rgb_to_hsv(r, g, b)
    # Shift hue slightly toward cool violet/blue and boost saturation slightly
    target_h = 0.66
    dh = ((target_h - h + 0.5) % 1.0) - 0.5
    h2 = (h + dh * cool_shift) % 1.0
    s2 = clamp(s * 1.12, 0.0, 1.0)
    v2 = clamp(v * (1.0 - darkness), 0.0, 1.0)
    return tuple_to_rgb(*colorsys.hsv_to_rgb(h2, s2, v2))


@dataclass
class NicoPalette:
    skin: int
    skin_shade1: int
    skin_shade2: int
    skin_light: int
    hair_base: int
    hair_mid: int
    hair_top: int
    hair_deep: int
    shirt_base: int
    shirt_shade1: int
    shirt_shade2: int
    shirt_hi: int
    pants_base: int
    pants_shade1: int
    pants_shade2: int
    pants_stripe: int
    shoe_base: int
    shoe_shade: int
    scarf_base: int
    scarf_shade: int
    rim_col: int


def get_nico_palette(ui_power: float, hair_ui: float | None = None) -> NicoPalette:
    """Computes full 3-tier cel-shaded palette for Nico with aura bounce lighting."""
    p = clamp(ui_power, 0.0, 1.0)
    hp = p if hair_ui is None else clamp(hair_ui, 0.0, 1.0)

    skin = apply_aura_bounce(0xFFBC8E, p, 0xA8F6FF, 0.16)
    skin_sh1 = apply_aura_bounce(0xDA7D62, p, 0x4E86C8, 0.24)
    skin_sh2 = apply_aura_bounce(0xA85148, p, 0x264A88, 0.28)
    skin_hi = apply_aura_bounce(0xFFEBD2, p, 0xE6FFFF, 0.35)

    # Hair transitions cleanly from midnight navy -> electric cyan -> luminous silver-white
    hair_b = energy_transition_rgb(0x161632, 0xA4B8DC, hp, 0x76E6FF)
    hair_m = energy_transition_rgb(0x2E2E5A, 0xDCE8FF, hp, 0xC6FAFF)
    hair_t = energy_transition_rgb(0x6E6C9E, 0xFFFFFF, hp, 0xFFFFFF)
    hair_d = energy_transition_rgb(0x0B0B1E, 0x62749E, hp, 0x2A7ED0)

    # Costume: School gold/navy -> Goku UI gi (deep royal blue + vibrant orange pants)
    shirt_b = energy_transition_rgb(0xFFD538, 0x1E56C8, p, 0x92F6FF)
    shirt_s1 = energy_transition_rgb(0xE88928, 0x123280, p, 0x4CC2F0)
    shirt_s2 = energy_transition_rgb(0xB8591E, 0x0B1E54, p, 0x2268B0)
    shirt_hi = energy_transition_rgb(0xFFF39C, 0x5EA8FF, p, 0xE8FFFF)

    pants_b = energy_transition_rgb(0x2B2A5C, 0xFF8A18, p, 0xA8F6FF)
    pants_s1 = energy_transition_rgb(0x1B1B3E, 0xD84C14, p, 0x52B8E8)
    pants_s2 = energy_transition_rgb(0x10102A, 0x9A2B12, p, 0x2462A4)
    pants_st = energy_transition_rgb(0xFFD83B, 0xFFC048, p, 0xFFFFFF)

    shoe_b = apply_aura_bounce(0xF03842, p, 0x48C8FF, 0.14)
    shoe_s = apply_aura_bounce(0x9E1B2D, p, 0x265496, 0.22)

    scarf_b = mix_rgb(0x4DF7FF, 0x98FFFF, p * 0.65)
    scarf_s = mix_rgb(0x0A82A8, 0x20B4E0, p * 0.55)
    rim_c = mix_rgb(0xFFE4AA, 0x82FCFF, p)

    return NicoPalette(
        skin=skin,
        skin_shade1=skin_sh1,
        skin_shade2=skin_sh2,
        skin_light=skin_hi,
        hair_base=hair_b,
        hair_mid=hair_m,
        hair_top=hair_t,
        hair_deep=hair_d,
        shirt_base=shirt_b,
        shirt_shade1=shirt_s1,
        shirt_shade2=shirt_s2,
        shirt_hi=shirt_hi,
        pants_base=pants_b,
        pants_shade1=pants_s1,
        pants_shade2=pants_s2,
        pants_stripe=pants_st,
        shoe_base=shoe_b,
        shoe_shade=shoe_s,
        scarf_base=scarf_b,
        scarf_shade=scarf_s,
        rim_col=rim_c,
    )
