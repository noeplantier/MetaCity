#!/usr/bin/env python3
"""Draw the web app's home screen icons (needs Pillow): python3 tools/make_web_icons.py"""
import os

from PIL import Image, ImageDraw

OUTPUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "icons")
SIZE = 1024


def draw(scale):
    """The skyline at `scale` of the canvas: full size for icons, smaller inside a maskable one."""
    image = Image.new("RGB", (SIZE, SIZE))
    canvas = ImageDraw.Draw(image)
    for y in range(SIZE):                                   # night-navy sky, lighter at the horizon
        t = y / SIZE
        canvas.line([(0, y), (SIZE, y)], fill=(int(7 + 20 * t), int(20 + 46 * t), int(38 + 78 * t)))

    def at(x, y):
        return (SIZE / 2 + (x - SIZE / 2) * scale, SIZE / 2 + (y - SIZE / 2) * scale)

    def tower(x, top, width, depth, base=800):
        half = width / 2
        canvas.polygon([at(x - half, top), at(x, top + depth), at(x, base + depth), at(x - half, base)], fill=(57, 135, 255))
        canvas.polygon([at(x, top + depth), at(x + half, top), at(x + half, base), at(x, base + depth)], fill=(31, 84, 178))
        canvas.polygon([at(x - half, top), at(x, top - depth), at(x + half, top), at(x, top + depth)], fill=(160, 201, 255))
        for row in range(int(top + depth + 46), int(base - 10), 62):
            canvas.line([at(x - half + 24, row - depth * 0.55), at(x - 22, row - 6)], fill=(214, 232, 255), width=int(15 * scale))

    tower(300, 500, 190, 52)
    tower(722, 420, 190, 52)
    tower(512, 236, 232, 64)
    return image


def main():
    os.makedirs(OUTPUT, exist_ok=True)
    full, safe = draw(1.0), draw(0.76)
    for name, source, size in [("icon-180.png", full, 180), ("icon-192.png", full, 192),
                               ("icon-512.png", full, 512), ("icon-maskable-512.png", safe, 512)]:
        source.resize((size, size), Image.LANCZOS).save(os.path.join(OUTPUT, name), optimize=True)
        print(name)


if __name__ == "__main__":
    main()
