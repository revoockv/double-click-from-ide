"""Draws images/demo.gif: an illustration of the extension at work.

A schematic VS Code window: a single click previews a file, a double-click
opens it in an external app window and closes the tab.

Usage: python3 scripts/generate-demo.py [output.gif]   (needs Pillow)
"""
import math
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 880, 480
FONT_PATH = '/System/Library/Fonts/HelveticaNeue.ttc'  # faces: 0 regular, 2 italic


def font(size: int, italic: bool = False) -> ImageFont.FreeTypeFont:
    try:
        return ImageFont.truetype(FONT_PATH, size, index=2 if italic else 0)
    except OSError:
        return ImageFont.load_default()


F_SMALL = font(11)
F_TEXT = font(13)
F_ITALIC = font(13, italic=True)
F_TITLE = font(12)
F_CAPTION = font(15)

# Dark theme.
TITLE_BG = (31, 31, 31)
BAR_BG = (24, 24, 24)
EDITOR_BG = (31, 31, 31)
BORDER = (43, 43, 43)
TEXT = (204, 204, 204)
DIM = (140, 140, 140)
SELECTED = (4, 57, 94)
HOVER = (42, 45, 46)
ACCENT = (0, 120, 212)
WAVE = (120, 190, 255)

SIDEBAR_X, SIDEBAR_W = 48, 232
EDITOR_X = SIDEBAR_X + SIDEBAR_W
TOP = 30
ROW_H = 24
FIRST_ROW = TOP + 64
FILES = [
    ('report.pdf', 'PDF', (229, 83, 83)),
    ('budget.xlsx', 'XLS', (76, 175, 80)),
    ('index.html', '<>', (227, 140, 60)),
    ('notes.md', 'M', (80, 150, 230)),
    ('main.ts', 'TS', (60, 130, 220)),
]


def row_y(index: int) -> int:
    return FIRST_ROW + index * ROW_H


def row_centre(index: int) -> tuple:
    return (SIDEBAR_X + 110, row_y(index) + ROW_H // 2)


def draw_cursor(d: ImageDraw.ImageDraw, x: float, y: float) -> None:
    pts = [(0, 0), (0, 17), (4, 13), (7, 20), (10, 19), (7, 12), (12, 12)]
    poly = [(x + px, y + py) for px, py in pts]
    d.polygon(poly, fill=(255, 255, 255), outline=(0, 0, 0))


def draw_vscode(img: Image.Image, state: dict) -> None:
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, W, H), fill=EDITOR_BG)

    # Title bar.
    d.rectangle((0, 0, W, TOP), fill=TITLE_BG)
    for i, colour in enumerate(((90, 90, 90),) * 3):
        d.ellipse((12 + i * 18, 10, 24 + i * 18, 22), fill=colour)
    d.text((W // 2, TOP // 2), 'my-project', font=F_TITLE, fill=DIM, anchor='mm')
    d.line((0, TOP, W, TOP), fill=BORDER)

    # Activity bar.
    d.rectangle((0, TOP + 1, SIDEBAR_X - 1, H), fill=BAR_BG)
    for i in range(4):
        y = TOP + 16 + i * 44
        d.rounded_rectangle((14, y, 34, y + 20), radius=4, outline=DIM if i else TEXT, width=2)
    d.line((SIDEBAR_X - 1, TOP, SIDEBAR_X - 1, H), fill=BORDER)

    # Sidebar file tree.
    d.rectangle((SIDEBAR_X, TOP + 1, EDITOR_X - 1, H), fill=BAR_BG)
    d.text((SIDEBAR_X + 16, TOP + 14), 'EXPLORER', font=F_SMALL, fill=DIM)
    cx, cy = SIDEBAR_X + 16, TOP + 45
    d.line((cx - 4, cy - 2, cx, cy + 2, cx + 4, cy - 2), fill=TEXT, width=2)
    d.text((SIDEBAR_X + 28, TOP + 45), 'MY-PROJECT', font=F_SMALL, fill=TEXT, anchor='lm')
    for i, (name, badge, colour) in enumerate(FILES):
        y = row_y(i)
        if state.get('selected') == i:
            d.rectangle((SIDEBAR_X, y, EDITOR_X - 1, y + ROW_H - 1), fill=SELECTED)
            d.rectangle((SIDEBAR_X, y, EDITOR_X - 1, y + ROW_H - 1), outline=ACCENT)
        elif state.get('hover') == i:
            d.rectangle((SIDEBAR_X, y, EDITOR_X - 1, y + ROW_H - 1), fill=HOVER)
        d.text((SIDEBAR_X + 30, y + ROW_H // 2), badge, font=F_SMALL, fill=colour, anchor='lm')
        d.text((SIDEBAR_X + 58, y + ROW_H // 2), name, font=F_TEXT, fill=TEXT, anchor='lm')
    d.line((EDITOR_X - 1, TOP, EDITOR_X - 1, H), fill=BORDER)

    # Tabs: notes.md is open; a preview tab may follow it.
    tabs_y = TOP + 1
    d.rectangle((EDITOR_X, tabs_y, W, tabs_y + 34), fill=BAR_BG)
    tabs = [('notes.md', False)]
    if state.get('preview'):
        tabs.append((state['preview'], True))
    x = EDITOR_X
    for i, (name, preview) in enumerate(tabs):
        active = i == len(tabs) - 1
        width = 130
        d.rectangle((x, tabs_y, x + width, tabs_y + 34), fill=EDITOR_BG if active else BAR_BG)
        if active:
            d.line((x, tabs_y, x + width, tabs_y), fill=ACCENT, width=2)
        d.text(
            (x + 14, tabs_y + 17),
            name,
            font=F_ITALIC if preview else F_TEXT,
            fill=TEXT if active else DIM,
            anchor='lm',
        )
        d.line((x + width, tabs_y, x + width, tabs_y + 34), fill=BORDER)
        x += width + 1

    # Editor content.
    top = tabs_y + 50
    if state.get('preview'):
        d.text(
            ((EDITOR_X + W) // 2, (top + H) // 2 - 10),
            'The file is not displayed in the text editor because it is binary.',
            font=F_TEXT,
            fill=DIM,
            anchor='mm',
        )
    else:
        widths = [220, 340, 280, 0, 300, 380, 190, 0, 260, 330]
        for i, width in enumerate(widths):
            y = top + i * 22
            d.text((EDITOR_X + 18, y), str(i + 1), font=F_SMALL, fill=(90, 90, 90))
            if width:
                d.rounded_rectangle(
                    (EDITOR_X + 50, y + 3, EDITOR_X + 50 + width, y + 11),
                    radius=4,
                    fill=(70, 90, 120) if i % 4 == 0 else (75, 75, 75),
                )


def app_window(kind: str) -> Image.Image:
    """An external app window (RGBA) with a soft shadow."""
    ww, wh = 430, 330
    pad = 24
    layer = Image.new('RGBA', (ww + pad * 2, wh + pad * 2), (0, 0, 0, 0))
    shadow = Image.new('L', layer.size, 0)
    ImageDraw.Draw(shadow).rounded_rectangle((pad, pad + 6, pad + ww, pad + wh + 6), radius=12, fill=150)
    layer.putalpha(shadow.filter(ImageFilter.GaussianBlur(10)))
    d = ImageDraw.Draw(layer)
    box = (pad, pad, pad + ww, pad + wh)
    d.rounded_rectangle(box, radius=10, fill=(246, 246, 246), outline=(200, 200, 200))
    d.rounded_rectangle((pad, pad, pad + ww, pad + 30), radius=10, fill=(232, 232, 232))
    d.rectangle((pad, pad + 20, pad + ww, pad + 30), fill=(232, 232, 232))
    for i, colour in enumerate(((255, 95, 87), (254, 188, 46), (40, 200, 64))):
        d.ellipse((pad + 12 + i * 18, pad + 9, pad + 24 + i * 18, pad + 21), fill=colour)
    title = 'report.pdf — PDF Viewer' if kind == 'pdf' else 'budget.xlsx — Spreadsheet'
    d.text((pad + ww // 2, pad + 15), title, font=F_TITLE, fill=(60, 60, 60), anchor='mm')

    if kind == 'pdf':
        page = (pad + 95, pad + 46, pad + ww - 95, pad + wh - 14)
        d.rectangle(page, fill=(255, 255, 255), outline=(215, 215, 215))
        d.rectangle((page[0] + 22, page[1] + 22, page[0] + 150, page[1] + 32), fill=(60, 60, 60))
        for i in range(9):
            y = page[1] + 52 + i * 21
            d.rectangle((page[0] + 22, y, page[2] - 22 - (i % 3) * 30, y + 6), fill=(190, 190, 190))
    else:
        left, top = pad + 14, pad + 44
        cols, rows, cw, rh = 5, 10, 80, 26
        for c in range(cols):
            for r in range(rows):
                x0, y0 = left + c * cw, top + r * rh
                header = r == 0 or c == 0
                d.rectangle((x0, y0, x0 + cw, y0 + rh), fill=(232, 240, 232) if header else (255, 255, 255), outline=(210, 210, 210))
                if r and c:
                    d.text((x0 + cw - 8, y0 + rh // 2), f'{(r * 37 + c * 11) % 900 + 100}', font=F_SMALL, fill=(60, 60, 60), anchor='rm')
                elif r == 0 and c:
                    d.text((x0 + cw // 2, y0 + rh // 2), 'ABCDE'[c - 1], font=F_SMALL, fill=(60, 60, 60), anchor='mm')
                elif c == 0 and r:
                    d.text((x0 + cw // 2, y0 + rh // 2), str(r), font=F_SMALL, fill=(60, 60, 60), anchor='mm')
    return layer


def draw_click(img: Image.Image, x: float, y: float, progress: float, waves: bool) -> None:
    """A click ring; for a double-click, two arcs spreading to the right."""
    d = ImageDraw.Draw(img)
    r = 6 + progress * 14
    alpha = 1 - progress
    colour = tuple(round(c * alpha + e * (1 - alpha)) for c, e in zip((255, 255, 255), (60, 60, 60)))
    d.ellipse((x - r, y - r, x + r, y + r), outline=colour, width=2)
    if waves:
        for i, base in enumerate((16, 28)):
            radius = base + progress * 18
            width = max(1, round(5 * (1 - progress)) + 1)
            col = tuple(round(c * (1 - progress * 0.7)) for c in WAVE)
            d.arc((x - radius, y - radius, x + radius, y + radius), -50, 50, fill=col, width=width)


def draw_caption(img: Image.Image, text: str) -> None:
    if not text:
        return
    d = ImageDraw.Draw(img)
    cx = (EDITOR_X + W) // 2
    tw = d.textlength(text, font=F_CAPTION)
    box = (cx - tw / 2 - 16, H - 52, cx + tw / 2 + 16, H - 20)
    d.rounded_rectangle(box, radius=16, fill=(0, 0, 0))
    d.text((cx, H - 36), text, font=F_CAPTION, fill=(255, 255, 255), anchor='mm')


def ease(t: float) -> float:
    return 0.5 - 0.5 * math.cos(math.pi * max(0.0, min(1.0, t)))


def scenario():
    """Yields (state, duration_ms) for each frame."""
    start = (620, 330)
    for target, kind in ((0, 'pdf'), (1, 'xlsx')):
        name = FILES[target][0]
        tx, ty = row_centre(target)
        # Move to the file.
        for i in range(14):
            t = ease((i + 1) / 14)
            yield {'cursor': (start[0] + (tx - start[0]) * t, start[1] + (ty - start[1]) * t),
                   'hover': target if i > 10 else None}, 40
        yield {'cursor': (tx, ty), 'hover': target, 'caption': 'Single click: preview in VS Code'}, 350
        # First click: preview tab.
        for i in range(4):
            yield {'cursor': (tx, ty), 'selected': target, 'preview': name,
                   'click': i / 4, 'caption': 'Single click: preview in VS Code'}, 45
        # Second click: waves, then the app opens and the tab closes.
        for i in range(7):
            yield {'cursor': (tx, ty), 'selected': target, 'preview': name,
                   'click': i / 7, 'waves': True, 'caption': 'Double click: opens in the default app'}, 45
        for i in range(6):
            yield {'cursor': (tx, ty), 'selected': target, 'window': kind, 'fade': (i + 1) / 6,
                   'caption': 'Double click: opens in the default app'}, 45
        yield {'cursor': (tx, ty), 'selected': target, 'window': kind, 'fade': 1.0,
               'caption': 'Double click: opens in the default app'}, 1800
        for i in range(5):
            yield {'cursor': (tx, ty), 'selected': target, 'window': kind, 'fade': 1 - (i + 1) / 5}, 45
        start = (tx, ty)
    yield {'cursor': start, 'selected': 1}, 600


def render(state: dict) -> Image.Image:
    img = Image.new('RGB', (W, H))
    draw_vscode(img, state)
    if state.get('window') and state.get('fade', 0) > 0:
        layer = app_window(state['window'])
        fade = ease(state['fade'])
        alpha = layer.getchannel('A').point(lambda a: round(a * fade))
        layer.putalpha(alpha)
        scale = 0.92 + 0.08 * fade
        size = (round(layer.width * scale), round(layer.height * scale))
        layer = layer.resize(size, Image.LANCZOS)
        x = EDITOR_X + (W - EDITOR_X - layer.width) // 2 + 40
        y = TOP + 40 + (H - TOP - 40 - layer.height) // 2
        img.paste(layer, (x, y), layer)
    if 'click' in state:
        draw_click(img, *state['cursor'], state['click'], state.get('waves', False))
    draw_caption(img, state.get('caption', ''))
    draw_cursor(ImageDraw.Draw(img), *state['cursor'])
    return img


def main(out: str) -> None:
    frames, durations = [], []
    for state, duration in scenario():
        frames.append(render(state).convert('P', palette=Image.ADAPTIVE, colors=128))
        durations.append(duration)
    frames[0].save(out, save_all=True, append_images=frames[1:], duration=durations, loop=0, optimize=True)
    print(f'wrote {out} ({len(frames)} frames)')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'images/demo.gif')
