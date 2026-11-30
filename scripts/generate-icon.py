"""Draws the extension icon as 32x32 pixel art and scales it up without smoothing.

Usage: python3 scripts/generate-icon.py [output.png]   (needs Pillow)
"""
import math
import sys

from PIL import Image

SIZE = 32
SCALE = 8  # 32 px -> 256 px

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
CORD = (150, 200, 245)

# Mouse centre; the waves spread from here.
CX, CY = 9.5, 17.0


def background(y: int) -> tuple:
    # Banded vertical gradient, like old game UI.
    t = min(1.0, max(0.0, (y - 2) / (SIZE - 5)))
    t = round(t * 4) / 4
    return tuple(round(a + (b - a) * t) for a, b in zip(BG_TOP, BG_BOTTOM))


def in_mouse(x: int, y: int) -> bool:
    # Rounded capsule: x 5..14, y 9..25.
    left, right, top, bottom = 4.5, 14.5, 8.5, 25.5
    r = (right - left) / 2
    px, py = x + 0.5, y + 0.5
    if not (left <= px <= right and top <= py <= bottom):
        return False
    cx = (left + right) / 2
    if py < top + r:
        return (px - cx) ** 2 + (py - (top + r)) ** 2 <= r * r
    if py > bottom - r:
        return (px - cx) ** 2 + (py - (bottom - r)) ** 2 <= r * r
    return True


def wave_colour(x: int, y: int):
    """Colour of a crescent wave pixel, or None."""
    dx, dy = x + 0.5 - CX, y + 0.5 - CY
    if dx <= 0:
        return None
    dist = math.hypot(dx, dy)
    angle = abs(math.atan2(dy, dx))
    if angle > math.radians(58):
        return None
    # Crescents: thickest in the middle, thin at the tips.
    taper = math.cos(angle * 1.45) ** 0.7
    for radius, width in ((11.2, 3.4), (16.4, 3.6)):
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
    img = Image.new('RGB', (SIZE, SIZE))
    px = img.load()

    for y in range(SIZE):
        for x in range(SIZE):
            px[x, y] = background(y)

    # Waves.
    shape = set()
    for y in range(2, SIZE - 2):
        for x in range(2, SIZE - 2):
            colour = wave_colour(x, y)
            if colour:
                px[x, y] = colour
                shape.add((x, y))

    # Mouse body with light from the top-left.
    mouse = {(x, y) for y in range(SIZE) for x in range(SIZE) if in_mouse(x, y)}
    for x, y in mouse:
        edge = any((x + dx, y + dy) not in mouse for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        if edge:
            px[x, y] = MOUSE_OUTLINE
        elif (x + 1, y) not in mouse or (x, y + 1) not in mouse or (x + 1, y + 1) not in mouse:
            px[x, y] = MOUSE_SHADE
        elif x + y > 30 or x >= 12:
            px[x, y] = MOUSE_MID
        else:
            px[x, y] = MOUSE_LIGHT
    shape |= mouse

    # Buttons: split line and divider, scroll wheel.
    for x in range(5, 14):
        if (x, 14) in mouse and px[x, 14] != MOUSE_OUTLINE:
            px[x, 14] = MOUSE_LINE
    for y in range(9, 14):
        if px[9, y] != MOUSE_OUTLINE:
            px[9, y] = MOUSE_LINE
    for y in (11, 12):
        px[9, y] = WHEEL

    # Cord.
    for x, y in ((9, 8), (9, 7), (8, 6), (7, 5), (6, 5), (5, 4), (4, 3)):
        px[x, y] = CORD
        shape.add((x, y))

    # One-pixel halo around everything bright.
    for y in range(2, SIZE - 2):
        for x in range(2, SIZE - 2):
            if (x, y) in shape:
                continue
            if any((x + dx, y + dy) in shape for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                px[x, y] = HALO

    # Bevelled frame.
    for i in range(SIZE):
        for x, y in ((i, 0), (i, SIZE - 1), (0, i), (SIZE - 1, i)):
            px[x, y] = FRAME_DARK
    for i in range(1, SIZE - 1):
        px[i, 1] = FRAME_LIGHT
        px[1, i] = FRAME_LIGHT
        px[i, SIZE - 2] = FRAME_SHADOW
        px[SIZE - 2, i] = FRAME_SHADOW

    return img


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else 'images/icon.png'
    draw().resize((SIZE * SCALE, SIZE * SCALE), Image.NEAREST).save(out)
    print(f'wrote {out}')
