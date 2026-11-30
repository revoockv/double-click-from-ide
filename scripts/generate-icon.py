"""Draws the extension icon: a large supersampled render scaled down smoothly.

A mouse with its buttons to the right; the left button is pressed (a
flash on it) and two crescent waves stand to the right of it.

Usage: python3 scripts/generate-icon.py [output.png]   (needs Pillow)
"""
import math
import sys

from PIL import Image, ImageFilter

SIZE = 32  # design units; all geometry below is in these
DETAIL = 16  # render pixels per design unit (512 px), scaled down to OUT
RES = SIZE * DETAIL
OUT = 256

# Palette: few colours, hard edges.
FRAME_DARK = (24, 27, 33)
FRAME_LIGHT = (128, 138, 156)
FRAME_SHADOW = (58, 64, 76)
BG_TOP = (14, 30, 66)
BG_BOTTOM = (7, 15, 36)
GLOW = (52, 110, 220)
WAVE_INNER = (24, 78, 170)
WAVE_MID = (86, 160, 236)
WAVE_LIGHT = (176, 222, 255)
WAVE_EDGE = (240, 250, 255)
MOUSE_OUTLINE = (18, 48, 110)
MOUSE_LIGHT = (246, 251, 255)
MOUSE_MID = (196, 226, 252)
MOUSE_SHADE = (120, 174, 232)
MOUSE_LINE = (44, 92, 170)
WHEEL = (24, 66, 150)
STRIP = (226, 238, 250)
PRESSED = (150, 214, 255)
FLASH = (255, 255, 255)
FLASH_GLOW = (200, 240, 255)

# Mouse: centre, direction its buttons point to (screen y goes down), half length.
MOUSE_CENTRE = (10.0, 16.5)
HEADING = math.radians(0)
HALF_LENGTH = 7.5
FRONT = (math.cos(HEADING), math.sin(HEADING))
RIGHT = (-FRONT[1], FRONT[0])  # the mouse's right-hand side

# Mouse outline, top view: (v, half width), both in half lengths; v = 1 is the
# front (buttons), v = -1 the back. Narrow front, a waist, a wide palm rest.
PROFILE = [
    (1.00, 0.00), (0.985, 0.20), (0.95, 0.36), (0.90, 0.47), (0.82, 0.56),
    (0.65, 0.64), (0.50, 0.66), (0.25, 0.63), (0.02, 0.60), (-0.29, 0.66),
    (-0.60, 0.74), (-0.78, 0.70), (-0.90, 0.57), (-0.95, 0.46), (-0.985, 0.28),
    (-1.00, 0.00),
]
LINE = 0.05  # half thickness of the drawn lines, in half lengths

# Two upright crescents to the right, centred near the mouse.
WAVE_CENTRE = (9.5, 16.5)
WAVE_DIR = (1.0, 0.0)


def design(x: int, y: int) -> tuple:
    """Pixel centre in design units."""
    return (x + 0.5) / DETAIL, (y + 0.5) / DETAIL


def local(x: int, y: int) -> tuple:
    """Pixel centre in mouse coordinates, in half lengths: (u to the right, v to the front)."""
    px, py = design(x, y)
    dx, dy = px - MOUSE_CENTRE[0], py - MOUSE_CENTRE[1]
    return (
        (dx * RIGHT[0] + dy * RIGHT[1]) / HALF_LENGTH,
        (dx * FRONT[0] + dy * FRONT[1]) / HALF_LENGTH,
    )


def half_width(v: float) -> float:
    if not -1.0 <= v <= 1.0:
        return 0.0
    for (v1, w1), (v2, w2) in zip(PROFILE, PROFILE[1:]):
        if v2 <= v <= v1:
            return w2 + (w1 - w2) * (v - v2) / (v1 - v2)
    return 0.0


def in_mouse(x: int, y: int) -> bool:
    u, v = local(x, y)
    return abs(u) <= half_width(v)


def palm_line(u: float) -> float:
    """The curve between the buttons and the palm rest, bulging to the front."""
    return -0.27 - 0.12 * (u / 0.65) ** 2


def grip_inset(v: float) -> float:
    """How far the side grips reach in from the outline."""
    if not -0.95 < v < -0.05:
        return 0.0
    return 0.24 * math.sin(math.pi * (-v - 0.05) / 0.9)


def mouse_colour(u: float, v: float):
    """Colour of an inner mouse pixel (the outline is drawn separately)."""
    # Centre strip with the scroll wheel.
    strip_r, strip_bottom = 0.15, 0.10 + 0.15
    if v >= strip_bottom:
        strip = abs(u) - strip_r
    else:
        strip = math.hypot(u, v - strip_bottom) - strip_r
    if ((u / 0.075) ** 2 + ((v - 0.58) / 0.17) ** 2) <= 1:
        return WHEEL
    if abs(strip) < LINE:
        return MOUSE_OUTLINE
    if strip < 0:
        return STRIP

    palm = palm_line(u)
    if abs(v - palm) < LINE:
        return MOUSE_OUTLINE
    if abs(u) < LINE and palm < v < strip_bottom:
        return MOUSE_OUTLINE  # line between the buttons

    grip_edge = half_width(v) - grip_inset(v)
    if grip_inset(v) > LINE:
        if abs(abs(u) - grip_edge) < LINE:
            return MOUSE_OUTLINE
        if abs(u) > grip_edge:
            return MOUSE_SHADE

    if v < palm:
        return MOUSE_MID
    return PRESSED if u < 0 else MOUSE_LIGHT  # the left button is down


def background(y: int) -> tuple:
    # Vertical gradient.
    t = min(1.0, max(0.0, (y / DETAIL - 2) / (SIZE - 5)))
    return tuple(round(a + (b - a) * t) for a, b in zip(BG_TOP, BG_BOTTOM))


def mix(a: tuple, b: tuple, t: float) -> tuple:
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def wave_colour(x: int, y: int):
    """Colour of a crescent wave pixel, or None."""
    px, py = design(x, y)
    dx, dy = px - WAVE_CENTRE[0], py - WAVE_CENTRE[1]
    dist = math.hypot(dx, dy)
    if dist == 0:
        return None
    cos_a = (dx * WAVE_DIR[0] + dy * WAVE_DIR[1]) / dist
    angle = math.acos(max(-1.0, min(1.0, cos_a)))
    if angle > math.radians(58):
        return None
    # Crescents: thickest in the middle, thin at the tips.
    taper = max(0.0, math.cos(angle * 1.45)) ** 0.7
    for radius, width in ((11.6, 3.4), (16.2, 3.6)):
        thick = width * taper
        inner = radius - thick / 2
        if inner <= dist <= radius + thick / 2:
            t = (dist - inner) / max(thick, 0.01)
            if t < 0.3:
                return WAVE_INNER
            if t < 0.55:
                return WAVE_MID
            if t < 0.8:
                return WAVE_LIGHT
            return WAVE_EDGE
    return None


def draw() -> Image.Image:
    img = Image.new('RGB', (RES, RES))
    px = img.load()
    lo, hi = 2 * DETAIL, RES - 2 * DETAIL

    for y in range(RES):
        colour = background(y)
        for x in range(RES):
            px[x, y] = colour

    mouse_mask = Image.new('L', (RES, RES), 0)
    shape_mask = Image.new('L', (RES, RES), 0)
    mm, sm = mouse_mask.load(), shape_mask.load()
    waves = {}
    for y in range(lo, hi):
        for x in range(lo, hi):
            if in_mouse(x, y):
                mm[x, y] = sm[x, y] = 255
                continue
            colour = wave_colour(x, y)
            if colour:
                waves[x, y] = colour
                sm[x, y] = 255

    # Soft glow under everything bright.
    glow = shape_mask.filter(ImageFilter.GaussianBlur(DETAIL * 1.1)).load()
    for y in range(lo, hi):
        for x in range(lo, hi):
            if glow[x, y] and not sm[x, y]:
                px[x, y] = mix(px[x, y], GLOW, 0.85 * glow[x, y] / 255)

    for (x, y), colour in waves.items():
        px[x, y] = colour

    # Mouse body with its outline.
    r = max(1, DETAIL // 2)
    inner = mouse_mask.filter(ImageFilter.MinFilter(2 * r + 1)).load()
    for y in range(lo, hi):
        for x in range(lo, hi):
            if mm[x, y]:
                px[x, y] = mouse_colour(*local(x, y)) if inner[x, y] else MOUSE_OUTLINE

    # Click flash: a small four-ray star on the left button.
    fu, fv = -0.42, 0.34
    fx = MOUSE_CENTRE[0] + (RIGHT[0] * fu + FRONT[0] * fv) * HALF_LENGTH
    fy = MOUSE_CENTRE[1] + (RIGHT[1] * fu + FRONT[1] * fv) * HALF_LENGTH
    for y in range(int((fy - 2) * DETAIL), int((fy + 2) * DETAIL)):
        for x in range(int((fx - 2) * DETAIL), int((fx + 2) * DETAIL)):
            ux, uy = design(x, y)
            dx, dy = abs(ux - fx), abs(uy - fy)
            dist = math.hypot(dx, dy)
            ray = min(dx, dy) < 0.28 * (1 - max(dx, dy) / 1.5) + 0.06 and max(dx, dy) < 1.5
            if dist < 0.55 or ray:
                px[x, y] = FLASH
            elif dist < 1.4 and mm[x, y] and inner[x, y]:
                px[x, y] = mix(px[x, y], FLASH_GLOW, 1 - dist / 1.4)

    # Bevelled frame, one design unit per band.
    for y in range(RES):
        for x in range(RES):
            band = min(x, y, RES - 1 - x, RES - 1 - y) // DETAIL
            if band == 0:
                px[x, y] = FRAME_DARK
            elif band == 1:
                px[x, y] = FRAME_LIGHT if min(x, y) < min(RES - 1 - x, RES - 1 - y) else FRAME_SHADOW

    return img.resize((OUT, OUT), Image.LANCZOS)


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else 'images/icon.png'
    draw().save(out)
    print(f'wrote {out}')
