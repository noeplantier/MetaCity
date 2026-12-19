# Slice G: camera

Pictures, eight views before and after: [day, desktop](day-desktop.jpg), [golden, desktop](golden-desktop.jpg),
[evening, desktop](evening-desktop.jpg); [day](day-phone.jpg), [golden](golden-phone.jpg) and
[evening](evening-phone.jpg) on a phone held upright.

## What changed
- On a wide screen the story's third-person camera opens from 50 to 60 degrees (top to bottom). It steps in by as
  much (7.5 m becomes 6.1 m), so the character keeps their size and the street shows wider. An upright phone was
  already at 64 degrees and does not change.
- This changes the story's picture at every time of day on a wide screen, day included, as the slice asks for.
  The viewer's own cameras do not change: its 10 day reference views are pixel-identical to `main`.
- No depth of field. The gap audit does not list it against the references, and the frame budget of a real iPhone
  cannot be checked here.

## Measured (headless Chrome, Apple M3, 1440 × 900; no real iPhone)
| four story views, median of 3 runs | main | slice G |
|---|---|---|
| frame, day / golden / evening | 5.65 / 7.55 / 8.30 ms | 5.80 / 7.65 / 8.60 ms |
| triangles, market / temple gate / close-up / warung | 739 / 858 / 893 / 453 k | 835 / 874 / 1045 / 473 k |

Draw calls rise by 4 to 33 on the six story views (the wider lens sees more). WebGL memory does not change.
Running through Canggu by evening stays at 60 frames a second (p95 16.7 ms).

## Against the references, what is still missing after slices A to G (most visible first)
1. People are smooth low-poly figures: no modelled face, stiff walk, and dark away from the lamps by evening.
2. Trees, palms and roofs are flat facets: the references have leaves, tiles and relief.
3. Ground and walls are patterns made by code, not paintings by an artist; the beach is pale and flat.
4. The day sky is pale grey-blue (references: saturated blue), and the viewer's day streets are sparser than the
   references. Both change the day reference views and need the owner's approval.
5. In a crowd, what stands close to the camera looms larger now that the camera is closer (the procession's parasol).
6. Nothing has been tried on a real iPhone.
