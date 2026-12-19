# Slice E: density

Pictures, eight views before and after: [day, phone](day-phone.jpg), [day, desktop](day-desktop.jpg),
[golden, phone](golden-phone.jpg), [golden, desktop](golden-desktop.jpg), [evening, phone](evening-phone.jpg),
[evening, desktop](evening-desktop.jpg). [Headlights off and on](headlights.jpg).

## What changed
- Nine new things, made by `tools/make_models.mjs` (58 to 748 triangles each): parked scooter, minibus, crates and
  sack, frangipani pot, "WARUNG" sign with its lantern, table and stools, bin and bags, waving umbul-umbul flag,
  poles with sagging wires. A tenth is the smaller parasol a procession bearer holds.
- About a hundred of them, with more penjor, offerings, baskets, chickens and a dog, stand round the market, the
  temple gate, the beach, the warung and south of the market. The loose ones are solid. None of it is surveyed.
- Headlights lay a fan of light on the road by evening, in the story and in every city.

## Two bugs found and fixed on the way
- **The procession's parasols were never drawn**, and their list grew every frame (about 20 KB a second).
- **Small placed things could vanish.** A model was drawn only if the *middle* of all its copies was within 120 m.
  Copies far apart put that middle nowhere near any of them. It is now the nearest copy that counts.

## Measured (headless Chrome, Apple M3; no real iPhone)
Things of the story drawn in the picture within 60 m (not its people, not floors; animals move, so ±2):

| day view | phone before → after | desktop before → after |
|---|---|---|
| market | 19 → 39 | 23 → 75 |
| temple gate | 10 → 20 | 14 → 34 |
| beach | 2 → 7 | 3 → 11 |
| procession | 6 → 20 | 16 → 37 |
| character close-up | 0 → 4 | 0 → 8 |
| warung street | 0 → 7 | 7 → 36 |

| cost | before | slice E |
|---|---|---|
| draw calls, story views, day / evening | | +8 to +10 / +11 to +15 |
| triangles, story views | | +25 to +27 thousand |
| WebGL memory, Island Story | | +0.2 MB |
| median frame of the 6 story views, phone, day / evening (3 runs each) | 7.10 / 10.20 ms | 7.15 / 10.25 ms |
| densest desktop views, day (3 runs each) | market 5.9, gate 5.9, close-up 5.2 ms | 5.9, 6.1, 5.4 ms |
| frames a second while running through Canggu by evening | 60 | 60 (p95 16.8 ms) |

The 10 day reference views of the five cities are pixel-identical to `main`.

## Against the references, what is still missing (most visible first)
1. The sky is a flat gradient with soft clouds: no painted dusk, no sun disc (slice F).
2. Manhattan and the aerial view have the same prop count as before. More street life there would change the day
   pictures of the viewer, which needs the owner's approval.
3. The new things are plain solids close up: the scooters and the minibus most of all.
4. No new market stalls (no free ground beside the four there), and no new cars in traffic, only their headlights.
5. The phone's narrow field shows much less of the added life than the desktop does.
6. No depth of field (slice G, if the frame budget allows).
