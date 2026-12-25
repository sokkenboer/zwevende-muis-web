#!/usr/bin/env python3
"""Genereert de PNG-iconen voor Gebaren met Lucas (generieke oranje kat + sparkles)."""
import math
import os
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(__file__), "..", "icons")
BG = (11, 18, 32, 255)
ORANGE = (245, 158, 66, 255)
DARK_ORANGE = (224, 127, 46, 255)
CREAM = (246, 196, 143, 255)
NAVY = (38, 50, 74, 255)
PINK = (229, 107, 140, 255)
BLUE = (47, 111, 237, 255)
YELLOW = (255, 217, 77, 255)


def star(draw, cx, cy, r, color):
    pts = []
    for i in range(8):
        ang = math.pi / 4 * i - math.pi / 2
        rad = r if i % 2 == 0 else r * 0.32
        pts.append((cx + rad * math.cos(ang), cy + rad * math.sin(ang)))
    draw.polygon(pts, fill=color)


def draw_icon(size, maskable=False):
    s = size / 512.0
    img = Image.new("RGBA", (size, size), BG)
    d = ImageDraw.Draw(img)
    pad = 70 * s if maskable else 26 * s
    # blauwe pil onderaan
    d.rounded_rectangle([pad, size - 92 * s, size - pad, size - 40 * s],
                        radius=26 * s, fill=BLUE)
    cx, cy = size / 2, size * 0.46
    rx, ry = size * 0.30, size * 0.27
    # oren
    d.polygon([(cx - rx * 0.95, cy - ry * 0.55), (cx - rx * 1.02, cy - ry * 1.45),
               (cx - rx * 0.25, cy - ry * 0.95)], fill=DARK_ORANGE)
    d.polygon([(cx + rx * 0.95, cy - ry * 0.55), (cx + rx * 1.02, cy - ry * 1.45),
               (cx + rx * 0.25, cy - ry * 0.95)], fill=DARK_ORANGE)
    d.polygon([(cx - rx * 0.82, cy - ry * 0.68), (cx - rx * 0.88, cy - ry * 1.22),
               (cx - rx * 0.38, cy - ry * 0.92)], fill=CREAM)
    d.polygon([(cx + rx * 0.82, cy - ry * 0.68), (cx + rx * 0.88, cy - ry * 1.22),
               (cx + rx * 0.38, cy - ry * 0.92)], fill=CREAM)
    # kop
    d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=ORANGE)
    # strepen
    for dx in (-0.38, 0, 0.38):
        x = cx + dx * rx
        d.line([x, cy - ry * 0.92, x, cy - ry * 0.62], fill=DARK_ORANGE, width=max(2, int(13 * s)))
    # ogen
    for dx in (-0.38, 0.38):
        x, y = cx + dx * rx, cy - ry * 0.08
        r = 17 * s
        d.ellipse([x - r, y - r, x + r, y + r], fill=NAVY)
        d.ellipse([x - r * 0.35, y - r * 0.65, x + r * 0.25, y - r * 0.05], fill=(255, 255, 255, 255))
    # neus + mond
    d.polygon([(cx - 16 * s, cy + ry * 0.28), (cx + 16 * s, cy + ry * 0.28),
               (cx, cy + ry * 0.48)], fill=PINK)
    d.arc([cx - 52 * s, cy + ry * 0.30, cx, cy + ry * 0.78], 15, 150, fill=NAVY, width=max(2, int(9 * s)))
    d.arc([cx, cy + ry * 0.30, cx + 52 * s, cy + ry * 0.78], 30, 165, fill=NAVY, width=max(2, int(9 * s)))
    # snorharen
    for side in (-1, 1):
        for dy in (0.30, 0.48):
            d.line([cx + side * rx * 0.55, cy + ry * dy,
                    cx + side * rx * 1.18, cy + ry * (dy - 0.06)],
                   fill=CREAM, width=max(2, int(8 * s)))
    # sparkles
    star(d, size * 0.16, size * 0.16, 34 * s, YELLOW)
    star(d, size * 0.86, size * 0.13, 26 * s, YELLOW)
    star(d, size * 0.90, size * 0.34, 18 * s, (157, 191, 255, 255))
    return img


def main():
    os.makedirs(OUT, exist_ok=True)
    draw_icon(512).save(os.path.join(OUT, "icon-512.png"))
    draw_icon(192).save(os.path.join(OUT, "icon-192.png"))
    draw_icon(180).save(os.path.join(OUT, "apple-touch-icon.png"))
    draw_icon(512, maskable=True).save(os.path.join(OUT, "icon-maskable-512.png"))
    print("iconen gemaakt in", os.path.normpath(OUT))


if __name__ == "__main__":
    main()
