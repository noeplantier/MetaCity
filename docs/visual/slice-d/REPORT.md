# Slice D: the finishing of golden hour and evening

Pictures: eight views [golden, phone](golden-phone.jpg), [golden, desktop](golden-desktop.jpg),
[evening, phone](evening-phone.jpg), [evening, desktop](evening-desktop.jpg);
[four other cities](cities.jpg). By day there is no finishing pass: nothing changes.

## What changed
A pass was already there (bloom, warm and cool tint, a contrast curve, darker corners). Now:
- a soft shoulder rolls bright colours off instead of clipping them;
- the tint is a 16×16×16 colour table worked out by code (`web/js/grade.js`): teal shadows, warm middle tones and
  lights, one table for the golden hour, a stronger one for the evening;
- colour fringes toward the corners (none in the middle) and a light grain;
- evening bloom starts a little higher and is a little weaker, since the lamps now have their own halos.

## Measured (headless Chrome, Apple M3; no real iPhone)
| median frame of the 8 views | before | slice D |
|---|---|---|
| phone, golden / evening (3 runs each) | 8.7 / 10.5 ms | 8.9 / 10.6 ms |
| desktop, golden / evening (1 run each) | 7.0 / 8.2 ms | 6.8 / 8.1 ms |
| frames a second while running through Canggu by evening | 60 | 60 (p95 16.7 ms) |
| WebGL memory, Island Story, phone / desktop | 106.8 / 146.4 MB | 106.8 / 146.4 MB |

The two colour tables are 16 KB each.

| warmth (red over blue), phone | golden before → after | evening before → after (references 1.3–2.1) |
|---|---|---|
| market | 1.26 → 1.37 | 1.14 → 1.28 |
| temple gate | 1.10 → 1.11 | 1.07 → 1.20 |
| beach | 1.91 → 2.16 | 1.02 → 1.12 |
| procession | 1.31 → 1.33 | 1.04 → 1.18 |
| character close-up | 1.23 → 1.25 | 0.94 → 1.07 |
| warung street | 1.24 → 1.24 | 1.08 → 1.22 |
| Manhattan street | 1.25 → 1.28 | 0.94 → 1.06 |
| aerial | 2.15 → 2.22 | 1.12 → 1.39 |

## Against the references, what is still missing (most visible first)
1. The sky is a flat gradient with soft clouds: no painted dusk, no sun disc (slice F). It is also why evening warmth
   stays under the references in most views.
2. The beach stays pale by evening, and very yellow by golden hour.
3. Few things live in the frame: slice E.
4. No depth of field (slice G, if the frame budget allows).
