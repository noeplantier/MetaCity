#!/usr/bin/env python3
"""Numbers for the visual audit, so that "warmer" or "flatter" can be checked.

    python3 tools/visual_traits.py image[:left,top,right,bottom] ...      (fractions of the picture, 0..1)

For each picture: its five main colours and their share; the warmth of the light (red over blue in the
brightest tenth: above 1 is warm); mean luminance and the share of dark pixels; the share of small warm
lights (lit windows, lamps); the texture of the lower quarter (mean difference from a blurred copy, 0 is a
flat colour); the share of edge pixels (how many things there are to see); the colour of the top, the middle
and the bottom of the upper third (the sky, where the sky is what is there). Needs Pillow.
"""
import json
import sys

from PIL import Image, ImageChops, ImageFilter, ImageStat


def hexa(rgb):
    return '#%02x%02x%02x' % tuple(int(round(v)) for v in rgb[:3])


def traits(path, box=None):
    image = Image.open(path).convert('RGB')
    w, h = image.size
    if box:
        image = image.crop((int(box[0] * w), int(box[1] * h), int(box[2] * w), int(box[3] * h)))
    image = image.resize((360, max(1, round(360 * image.height / image.width))), Image.LANCZOS)
    w, h = image.size
    pixels = list(getattr(image, "get_flattened_data", image.getdata)())
    luma = [0.2126 * r + 0.7152 * g + 0.0722 * b for r, g, b in pixels]

    quantized = image.quantize(colors=5, method=Image.Quantize.MEDIANCUT)
    palette = quantized.getpalette()
    colours = sorted(quantized.getcolors(), reverse=True)
    main = ['%s %d%%' % (hexa(palette[i * 3:i * 3 + 3]), round(100 * n / (w * h))) for n, i in colours]

    bright = sorted(range(len(pixels)), key=luma.__getitem__)[-len(pixels) // 10:]
    red = sum(pixels[i][0] for i in bright) / len(bright)
    blue = sum(pixels[i][2] for i in bright) / len(bright)

    lights = sum(1 for (r, g, b), y in zip(pixels, luma) if r > 180 and r - b > 50 and y > 135)

    grey = image.convert('L')
    ground = grey.crop((0, h * 3 // 4, w, h))
    texture = ImageStat.Stat(ImageChops.difference(ground, ground.filter(ImageFilter.GaussianBlur(2)))).mean[0]
    edges = grey.filter(ImageFilter.FIND_EDGES).crop((1, 1, w - 1, h - 1))
    busy = sum(edges.histogram()[40:]) / ((w - 2) * (h - 2))

    sky = []
    for at in (0.01, 0.16, 0.32):
        band = image.crop((0, int(at * h), w, int(at * h) + 4))
        sky.append(hexa(ImageStat.Stat(band).median))

    return {
        'palette': ' '.join(main),
        'warmth': round(red / max(blue, 1), 2),
        'luminance': round(sum(luma) / len(luma)),
        'dark_pct': round(100 * sum(1 for y in luma if y < 60) / len(luma), 1),
        'warm_lights_pct': round(100 * lights / len(pixels), 2),
        'ground_texture': round(texture, 1),
        'edge_pct': round(100 * busy, 1),
        'sky': ' > '.join(sky),
    }


if __name__ == '__main__':
    out = {}
    for argument in sys.argv[1:]:
        path, _, box = argument.partition(':')
        out[path.rsplit('/', 1)[-1]] = traits(path, [float(v) for v in box.split(',')] if box else None)
    print(json.dumps(out, indent=1))
