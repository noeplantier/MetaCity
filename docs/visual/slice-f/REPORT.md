# Slice F: sky and atmosphere

Pictures, eight views before and after: [golden, phone](golden-phone.jpg), [golden, desktop](golden-desktop.jpg),
[evening, phone](evening-phone.jpg), [evening, desktop](evening-desktop.jpg);
[toward the sun, the sunset and the moon](sun-sunset-moon.jpg). By day nothing changes.

## What changed
- Golden hour and evening have a sky shader of their own, in every city: three bands of colour, long clouds lit from
  underneath, a sun with a clear disc, or a moon with its seas, two sizes of stars (the larger ones twinkle).
- The sky's colours are now apart from the colours that light the streets: the buildings are lit as before.
- Distance fades into the sky's own horizon, with thicker air (×1.6 golden, ×1.5 evening). The story's far things
  no longer drift to daylight blue at night.
- In the story the moon hangs at 22° instead of 38°: its camera never looks high enough to see it otherwise.

## Measured (headless Chrome, Apple M3; no real iPhone)
| top of the sky, evening, phone | before | slice F |
|---|---|---|
| market | `#ecd9d8` (white cloud) | `#1a195f` |
| temple gate | `#aa8ac3` | `#231e63` |
| character close-up | `#9074b8` | `#141455` |
| warung street | `#7c5fa3` | `#1c1656` |
| Manhattan street | `#4b4b99` | `#392d70` |

The night references have `#11053e` to `#271f42` at the top: much nearer, still bluer and a shade lighter.

| evening, phone: mean luminance / dark share | before | slice F (references 38–70 / 41–88 %) |
|---|---|---|
| market | 76 / 32 % | 52 / 45 % |
| temple gate | 84 / 46 % | 48 / 64 % |
| close-up | 80 / 30 % | 44 / 50 % |
| warung | 70 / 30 % | 54 / 42 % |
| beach | 115 / 4 % | 84 / 11 % (pale sand) |
| Manhattan | 62 / 56 % | 34 / 73 % (a little under) |

| cost | main | slice F |
|---|---|---|
| desktop, golden / evening, three views full of sky (3 runs each) | 6.9 / 8.3 ms | 6.9 / 7.4 ms: nothing measurable |
| frames a second while running through Canggu by evening | 60 (p95 16.8 ms) | 60 (p95 16.8 ms) |
| WebGL memory | 146.6 MB | 146.6 MB |

The 10 day reference views of the five cities are pixel-identical to `main`. By day in the story, two runs of the same
build already differ where people and animals move; the only differences found fall on them.

## Against the references, what is still missing (most visible first)
1. By evening, people and grass read dark away from the lamps.
2. The beach stays pale and flat: its sand has no light of its own, and no lamps.
3. The clouds are drawn by noise, not painted: streaky, and alike from one place to another.
4. Haze is mild in the aerial view.
5. The day sky is still pale grey-blue (the references: saturated blue). Changing it changes the viewer's day
   pictures and needs the owner's approval.
6. No depth of field (slice G, if the frame budget allows).
