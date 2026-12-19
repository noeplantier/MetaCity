# Visual gap audit: references against MetaCity (main `6b94d61`, 2026-12-19)

## How this was measured

- Our pictures: `node tools/visual_views.mjs origin/main`, the heads-up display hidden, time frozen.
  [Phone grid](baseline/views-phone.jpg) (columns: market, gate, beach, procession, close-up, warung street,
  Manhattan street, aerial; rows: day, golden, evening), [desktop grid](baseline/views-desktop.jpg),
  [costs](baseline/cost.md).
- Numbers: `python3 tools/visual_traits.py` (palette, warmth = red/blue of the brightest tenth, mean
  luminance 0-255, dark = share of pixels under 60, lights = small warm bright pixels, meaningful at night only,
  texture = local contrast of the lower quarter, edges = how much there is to see).
- Character proportions were measured by hand on two standing figures of the references (±0.3 head), and
  from the model's own dimensions for ours. Ratings (High / Med / Low) are judgement.
- The references are kept in `refs/` on the owner's computer and are not committed: the repository is public
  and their licences are unknown. Five of them (07, 08, 09, 10, 11) are New York night scenes, four of which are
  interiors or a rooftop: the game has no interiors, so only their sky, light and skyline can be compared.
- Nothing here was measured on a real iPhone.

## Traits of each reference

| reference | palette (main three) | light: warmth, luminance, dark % | lights % (night) | ground texture | edges % (prop density) | sky / upper third (top > middle) | people |
|---|---|---|---|---|---|---|---|
| 01 beach, boats, day | `#0b777f` `#98baf5` `#37879d` | 0.68, 125, 1 | – | 5.2 (water) | 9.7 | `#85acff` > `#92bfff` | two seated, painted skin and cloth |
| 02 mountain road, day | `#735f57` `#84aae0` `#6d7673` | 0.61, 116, 4 | – | 2.1 (asphalt) | 9.5 | `#75a3fe` > `#8ec1fe` | rider, about 6.5 heads |
| 03 market vendor, day | `#784631` `#8f6444` `#432d1f` | 1.19, 99, 18 | – | 7.4 | 21.1 | roof overhead | face, fingers, flower, printed kebaya |
| 04 temple procession, day | `#845a4b` `#8b754e` `#594532` | 0.89, 118, 5 | – | 6.8 | 20.9 | `#86adfe` > trees | about 6.5 heads with headband |
| 05 night street, Bali | `#533022` `#6b483a` `#1f112b` | 2.10, 70, 41 | 3.6 | 7.2 | 16.9 | `#180a19` > roofs | about 7.5 heads, bare chest, printed shorts |
| 06 mountain road, day | `#735f55` `#83aae9` `#707a7a` | 0.60, 114, 7 | – | 3.4 | 10.7 | `#6d9afd` > `#7fb1fe` | rider |
| 07 jazz club | `#2e0d0c` `#190806` `#391a14` | 1.71, 38, 84 | 2.6 | 4.7 | 8.5 | interior | seated, painted faces |
| 08 penthouse, night | `#65534b` `#2a2335` `#403438` | 1.32, 49, 66 | 0.1 | 3.5 | 6.7 | `#1f1e38` > `#23213a` | couple, about 7.5 heads |
| 09 helipad, blue hour | `#110639` `#4b3a3a` `#564544` | 1.39, 49, 60 | 0.5 | 2.1 | 7.2 | `#11053e` > `#11063e` > `#271f42` | small figures |
| 10 poker room | `#260d09` `#38100d` `#42221b` | 1.91, 40, 81 | 0.4 | 6.4 | 8.3 | interior | seated, painted faces and suits |
| 11 library, dusk | `#3b1514` `#1d0e15` `#382223` | 1.75, 38, 88 | 0.1 | 4.8 | 8.6 | interior | one seated |

## Gaps, one trait a row

| # | trait | references | MetaCity now | gap | where it is decided | slice |
|---|---|---|---|---|---|---|
| 1 | Hands | fingers readable at 3 m (03, 04) | a flat paddle and a thumb | High | `tools/make_models.mjs` `sculpt()` | A |
| 2 | Limbs, neck, shoulders | full forearms and calves, broad shoulders | forearm radius 4.3 to 2.7 cm, stick-like beyond 5 m | High | `tools/make_models.mjs` `sculpt()`, `person()` | A |
| 3 | Faces | painted eyes, brows, lips, shading | a few tiny solids, unreadable past 3 m | High | `tools/make_models.mjs` `sculpt()` | A |
| 4 | Hair | volume with strands, clean hairline | a second flat shell over the head; skin shows through at the hairline | High | `tools/make_models.mjs` `sculpt()` | A |
| 5 | Cloth | folds, prints, sashes | flat colour with a tiled pattern, no folds | High | `tools/make_models.mjs` `PATTERNS`, `web/js/models.js` `MODEL_FS` | A |
| 6 | Proportions | 6.5 to 7.5 heads | 7.9 heads (head 22 cm in 174 cm) | Med | `tools/make_models.mjs` `sculpt()` | A |
| 7 | Crowd movement | varied poses | one idle and one walk for everybody | Med | `web/js/models.js` `Stage.person()`, `tools/make_models.mjs` `CLIPS` | A |
| 8 | Contact shadows | soft, dark where things touch | one faint disc | Med | `web/js/models.js` `BLOB_FS` | A |
| 9 | Grass | organic clumps | a visible square grid (rice clumps and rows) | High | `web/js/renderer.js` `GROUND_FS`, `uFields == 1` | B |
| 10 | Ground near the camera | texture 2.1 to 7.4, stones, stains, litter | 0.0 on market foreground and beach, 11.1 on brick (too regular) | High | `web/js/renderer.js` `GROUND_FS` | B |
| 11 | Walls | weathered brick, stained plaster | flat colour | High | `web/js/renderer.js` `BUILDING_FS` | B |
| 12 | Prop density | edges 17 to 21 % in street and market scenes | 10 to 13 % on market, gate, procession | High | `web/js/story-data.js` `CANGGU_SCENE`, `web/js/island.js` | E |
| 13 | Vehicles, scooters, signs, cables | present in every street | no scooter, no sign, no cable in the story | High | `web/js/story-data.js`, `tools/make_models.mjs` `PROPS` | E |
| 14 | Plants | layered leaves, banana, frangipani | flat polygon leaves | Med | `web/js/renderer.js` `TREE_FS`, `web/js/island.js` | E |
| 15 | Night light colour | warmth 1.3 to 2.1 | 1.06 to 1.12: bluish violet overall | High | `web/js/renderer.js` `lamplight()`, `GRADE_FS`, `applyLighting()` | C, D |
| 16 | Night exposure | luminance 38 to 70, dark 41 to 88 % | luminance 84 to 93, dark 27 to 45 % (Manhattan matches: 67, 63 %) | Med | `web/js/renderer.js` `applyLighting()`, `GRADES.evening` | C, D |
| 17 | Lamps and bulbs | halo round the bulb, pool underneath | pools yes, halo weak | Med | `web/js/renderer.js` `lamplight()`, `BRIGHT_FS` | C |
| 18 | Lit windows (Manhattan) | lights 0.5 % (09) | 0.6 % | Low | `web/js/renderer.js` `BUILDING_FS` | C |
| 19 | Evening sky | deep navy `#11053e` to `#271f42` | lavender `#9183b1` to `#9a89bd` | High | `web/js/renderer.js` `applyLighting()`, `SKY_FS` | F |
| 20 | Day sky | saturated blue `#75a3fe` to `#8ec1fe` | pale grey-blue `#c5d1dc`, heavy cloud | Med | `web/js/renderer.js` `SKY_FS` (changing the viewer's day sky needs the owner's approval) | F |
| 21 | Day palette | brick, ochre, deep green | yellow-green `#bddd50` and white-hot sand | Med | `web/js/renderer.js` `GROUND_FS`, `finish()` (story only) | B |
| 22 | Grade | tone-mapped, teal shadows, warm highlights, grain | bloom and a simple grade at golden and evening; no curve, grain or aberration | Med | `web/js/renderer.js` `GRADE_FS` | D |
| 23 | Camera | close third person | field of view 64° upright, 50° wide | Low | `web/js/main.js` `matrices()` | G |
| 24 | Interiors | four of the references | none exist | not comparable | – | – |

## Order

A (rows 1-8), then B (9-11, 21), C (15-18), D (22), E (12-14), F (19-20), G (23). Rows 9, 12 and 19 are the
largest after the characters.

## What these numbers cannot say

The edge and texture figures are proxies: a picture can score well and still look wrong. The references look
like offline renders or generated images; a phone drawing in real time will stay short of them.
