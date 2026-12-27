#!/usr/bin/env python3
"""Generate AiVance launcher icons and splash screens for the Android project."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent / "android" / "app" / "src" / "main" / "res"
WHITE = (244, 247, 246, 255)
ORANGE = (255, 77, 28, 255)
BG = (17, 18, 20, 255)
TEAL = (14, 75, 76, 255)
MUTED = (156, 166, 163, 255)

# AiVance mark in a 40x40 viewBox
POLYGONS = [
    ([(14.6, 4.5), (19.2, 4.5), (9.0, 31.5), (4.4, 31.5)], "white"),
    ([(18.0, 4.5), (22.6, 4.5), (32.8, 31.5), (28.2, 31.5)], "white"),
    ([(9.6, 21.5), (27.2, 21.5), (29.2, 26.7), (7.6, 26.7)], "white"),
    ([(28.6, 5.5), (33.8, 5.5), (21.4, 34.0), (16.8, 34.0)], "white"),
    ([(3.2, 7.6), (8.6, 7.6), (10.4, 12.3), (6.4, 14.7)], "orange"),
    ([(27.6, 22.6), (33.4, 22.6), (35.2, 27.5), (29.0, 29.6)], "orange"),
]

FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def draw_mark(draw: ImageDraw.ImageDraw, cx: float, cy: float, scale: float) -> None:
    for pts, color in POLYGONS:
        mapped = [(cx + (x - 20) * scale, cy + (y - 20) * scale) for x, y in pts]
        draw.polygon(mapped, fill=ORANGE if color == "orange" else WHITE)


def make_legacy(size: int, round_icon: bool) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if round_icon:
        d.ellipse((0, 0, size - 1, size - 1), fill=TEAL)
    else:
        d.rounded_rectangle((0, 0, size - 1, size - 1), radius=int(size * 0.24), fill=TEAL)
    draw_mark(d, size / 2, size / 2 + size * 0.01, size * (0.86 if round_icon else 0.95) / 40)
    return img


def make_foreground(size: int) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    draw_mark(d, size / 2, size / 2, size * 0.50 / 40)
    return img


def make_splash(w: int, h: int) -> Image.Image:
    img = Image.new("RGBA", (w, h), BG)
    d = ImageDraw.Draw(img)
    m = min(w, h)
    draw_mark(d, w / 2, h * 0.43, m * 0.30 / 40)
    font = ImageFont.truetype(FONT_BOLD, max(18, int(m * 0.085)))
    ai, vance = "Ai", "Vance"
    total = d.textlength(ai, font=font) + d.textlength(vance, font=font)
    x = (w - total) / 2
    y = h * 0.60
    d.text((x, y), ai, font=font, fill=ORANGE)
    d.text((x + d.textlength(ai, font=font), y), vance, font=font, fill=WHITE)
    tag_font = ImageFont.truetype(FONT_BOLD, max(10, int(m * 0.026)))
    tag = "C A R E E R   O S"
    d.text(((w - d.textlength(tag, font=tag_font)) / 2, y + m * 0.125), tag, font=tag_font, fill=MUTED)
    return img


def main() -> None:
    for folder in sorted(ROOT.glob("mipmap-*")):
        if not folder.is_dir() or "anydpi" in folder.name:
            continue
        for name, fn in (("ic_launcher.png", lambda s: make_legacy(s, False)),
                         ("ic_launcher_round.png", lambda s: make_legacy(s, True)),
                         ("ic_launcher_foreground.png", make_foreground)):
            target = folder / name
            if not target.exists():
                continue
            with Image.open(target) as existing:
                size = existing.size[0]
            fn(size).save(target)
    for splash in ROOT.glob("drawable*/splash.png"):
        with Image.open(splash) as existing:
            w, h = existing.size
        make_splash(w, h).save(splash)
    print("AiVance icons and splashes generated.")


if __name__ == "__main__":
    main()
