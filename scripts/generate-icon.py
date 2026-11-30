"""Draws the extension icon as pixel art and scales it up without smoothing.

A mouse with its buttons to the right; the left button is pressed (a
flash on it) and two crescent waves stand to the right of it.

Usage: python3 scripts/generate-icon.py [output.png]   (needs Pillow)
"""
import math
import sys

from PIL import Image

SIZE = 32  # design units; all geometry below is in these
DETAIL = 4  # pixels per design unit: 4 -> a 128x128 pixel grid
RES = SIZE * DETAIL
SCALE = 256 // RES

# Palette: few colours, hard edges.
FRAME_DARK = (24, 27, 33)
FRAME_LIGHT = (128, 138, 156)
FRAME_SHADOW = (58, 64, 76)
BG_TOP = (14, 30, 66)
BG_BOTTOM = (7, 15, 36)
HALO = (26, 52, 112)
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
PRESSED = (150, 214, 255)
FLASH = (255, 255, 255)
FLASH_GLOW = (200, 240, 255)

# Mouse: centre, direction its buttons point to (screen y goes down), half sizes.
MOUSE_CENTRE = (9.5, 16.5)
HEADING = math.radians(0)
HALF_WIDTH = 5.6
HALF_LENGTH = 7.6
FRONT = (math.cos(HEADING), math.sin(HEADING))
RIGHT = (-FRONT[1], FRONT[0])  # the mouse's right-hand side
BUTTONS_FROM = 0.0  # local v where the buttons start

# Two upright crescents to the right, centred on the mouse.
WAVE_CENTRE = MOUSE_CENTRE
WAVE_DIR = (1.0, 0.0)


def design(x: int, y: int) -> tuple:
    """Pixel centre in design units."""
    return (x + 0.5) / DETAIL, (y + 0.5) / DETAIL


def local(x: int, y: int) -> tuple:
    """Pixel centre in mouse coordinates: (u to the right, v to the front)."""
    px, py = design(x, y)
    dx, dy = px - MOUSE_CENTRE[0], py - MOUSE_CENTRE[1]
    return dx * RIGHT[0] + dy * RIGHT[1], dx * FRONT[0] + dy * FRONT[1]


def in_mouse(x: int, y: int) -> bool:
    """Rounded, slightly egg-shaped body: a bit narrower at the buttons."""
    u, v = local(x, y)
    width = HALF_WIDTH * (1 - 0.12 * v / HALF_LENGTH)
    return (abs(u) / width) ** 2.4 + (abs(v) / HALF_LENGTH) ** 2.4 <= 1


def background(y: int) -> tuple:
    # Vertical gradient.
    t = min(1.0, max(0.0, (y / DETAIL - 2) / (SIZE - 5)))
    return tuple(round(a + (b - a) * t) for a, b in zip(BG_TOP, BG_BOTTOM))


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
    for radius, width in ((11.2, 3.4), (16.0, 3.6)):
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
    inside = range(2 * DETAIL, RES - 2 * DETAIL)

    for y in range(RES):
        for x in range(RES):
            px[x, y] = background(y)

    shape = set()
    mouse = {(x, y) for y in inside for x in inside if in_mouse(x, y)}

    # Waves (never over the mouse).
    for y in inside:
        for x in inside:
            colour = wave_colour(x, y)
            if colour and (x, y) not in mouse:
                px[x, y] = colour
                shape.add((x, y))

    # Mouse body, light from the top-left.
    for x, y in mouse:
        u, v = local(x, y)
        r = max(1, DETAIL // 2)
        edge = any(
            (x + dx, y + dy) not in mouse for dx in range(-r, r + 1) for dy in range(-r, r + 1)
        )
        if edge:
            colour = MOUSE_OUTLINE
        elif abs(v - BUTTONS_FROM) < 0.55 or (abs(u) < 0.5 and v > BUTTONS_FROM):
            colour = MOUSE_LINE
        elif abs(u) < 0.95 and 1.6 < v < 4.6:
            colour = WHEEL
        elif u < 0 and v > BUTTONS_FROM:
            colour = PRESSED  # the left button is down
        elif (x + DETAIL, y) not in mouse or (x, y + DETAIL) not in mouse:
            colour = MOUSE_SHADE
        elif u > 2.0 or v < -4.0:
            colour = MOUSE_MID
        else:
            colour = MOUSE_LIGHT
        px[x, y] = colour
    shape |= mouse

    # Click flash: a small four-ray star on the left button.
    fu, fv = -2.9, 3.6
    fx = MOUSE_CENTRE[0] + RIGHT[0] * fu + FRONT[0] * fv
    fy = MOUSE_CENTRE[1] + RIGHT[1] * fu + FRONT[1] * fv
    for y in inside:
        for x in inside:
            ux, uy = design(x, y)
            dx, dy = abs(ux - fx), abs(uy - fy)
            dist = math.hypot(dx, dy)
            ray = min(dx, dy) < 0.4 and max(dx, dy) < 2.3
            if dist < 0.9 or ray:
                px[x, y] = FLASH
            elif dist < 1.7 and px[x, y] != MOUSE_OUTLINE:
                px[x, y] = FLASH_GLOW

    # Halo around everything bright.
    reach = DETAIL
    for y in inside:
        for x in inside:
            if (x, y) in shape:
                continue
            if any(
                (x + dx, y + dy) in shape
                for dx in range(-reach, reach + 1)
                for dy in range(-reach, reach + 1)
                if abs(dx) + abs(dy) <= reach
            ):
                px[x, y] = HALO

    # Bevelled frame, one design unit per band.
    for y in range(RES):
        for x in range(RES):
            band = min(x, y, RES - 1 - x, RES - 1 - y) // DETAIL
            if band == 0:
                px[x, y] = FRAME_DARK
            elif band == 1:
                px[x, y] = FRAME_LIGHT if min(x, y) < min(RES - 1 - x, RES - 1 - y) else FRAME_SHADOW

    return img


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else 'images/icon.png'
    draw().resize((RES * SCALE, RES * SCALE), Image.NEAREST).save(out)
    print(f'wrote {out}')
