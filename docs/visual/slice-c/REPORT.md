# Slice C: night lighting

Pictures: [eight views, phone](before-after-phone.jpg), [eight views, desktop](before-after-desktop.jpg),
[four other cities by evening](cities-evening.jpg). Evening only: day and golden hour do not change.

## What changed
- Less light from the sky and the moon once the sun is down, so that lamps and windows carry the picture.
- Lamp pools on the ground are stronger, show on dark asphalt, and reach 16 m instead of 13.
- Lamps drawn out as reflections on roads and puddles.
- A ring of light round each of the 16 nearest lamps, hidden by walls.
- Warm light on doors and shop fronts, and on the ground next to houses.
- The evening has its own shaders, compiled the first time it falls: the day does not pay for it.
- Already there before this slice, and kept: windows lit at random, darker corners, the bloom of the evening grade.

## Measured (headless Chrome, Apple M3; no real iPhone)
| evening | before | slice C |
|---|---|---|
| median frame, 8 phone views | 10.4 ms | 10.6 ms |
| median frame, 8 desktop views | 7.5 ms | 8.0 ms |
| slowest of the 8 phone views | 13.0 ms | 13.7 ms |
| frames a second while running through Canggu | 60 (p95 16.7 ms) | 60 (p95 16.7 ms) |
| WebGL memory, Island Story on a phone / desktop | 106.8 / 146.4 MB | 106.8 / 146.4 MB |
| draw calls, market | 157 | 158 |

A first version drew the road reflections in a loop of their own and cost 3 ms a frame on the phone views, on sand too.
They are now worked out inside the lamp loop. Compiling the evening shaders the first time was not timed on its own.

| evening, phone | brightness before → after (references 38–70) | dark share before → after (references 41–88 %) |
|---|---|---|
| market | 85 → 74 | 37 → 66 % |
| temple gate | 87 → 80 | 49 → 56 % |
| beach | 145 → 113 | 4 → 6 % |
| procession | 86 → 74 | 45 → 51 % |
| character close-up | 88 → 78 | 39 → 64 % |
| warung street | 75 → 70 | 41 → 58 % |
| Manhattan street | 66 → 60 | 63 → 63 % |
| aerial | 55 → 44 | 67 → 80 % |

Warmth (red over blue) is 0.94–1.14; the references are 1.3–2.1.

## Against the references, what is still missing (most visible first)
1. The sky is lavender and bright, and the pictures stay cool: slices D (grade) and F (sky).
2. The beach is still far too light: pale sand with no lamp near it.
3. Only the 16 nearest lamps cast light, and the halos are round: shop signs get no light of their own beyond the
   bloom of the grade (slice D).
4. No fog that the lamps light up: tried as a term in every pixel, replaced by the halos.
5. Lamps cast no shadows.
