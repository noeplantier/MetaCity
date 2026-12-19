# Slice A: characters

Pictures: [close up, before and after](characters.jpg), [eight views, phone](before-after-phone.jpg),
[eight views, desktop](before-after-desktop.jpg).

## What changed
- Head and hair are one surface. Hair, face and neck shade are painted on a 512 px picture, one a sex, so there is
  no second shell for skin to show through.
- Shirt folds, collar, placket and pocket, and the printed kebaya with its open front, are painted on the same
  picture. It is painted by code (`tools/people_atlas.mjs`), not by an artist.
- Hands with four fingers and a thumb; thicker arms, legs and neck; broader shoulders; a head 13 % larger.
- A softer contact shadow with a darker core, shade near the feet, a cool rim on people in the evening.
- Each villager keeps their own way of standing (three) or walking (two) and their own place in the step.
- The six bodies now share two textures instead of carrying six copies.

## Measured (headless Chrome, Apple M3; no real iPhone)
| | main | slice A |
|---|---|---|
| triangles, man / shorts / woman | 6872 / 7796 / 6204 | 6522 / 7234 / 5838 |
| triangles, far bodies | 1255 to 1299 | 964 to 1008 |
| draw calls, procession view (day) | 185 | 185 |
| WebGL memory, Island Story, phone: day / evening | 77.6 / 113.2 MB | 67.1 / 102.8 MB |
| WebGL memory, Island Story, desktop: day / evening | 107.6 / 152.8 MB | 97.1 / 142.4 MB |
| median frame, 8 phone views: day / golden / evening | 7.6 / 8.7 / 10.5 ms | 7.0 / 8.5 / 10.0 ms |
| frames a second while running through Canggu | 60 (p95 16.8 ms) | 60 (p95 16.8 ms) |
| model files | 1.76 MB | 2.11 MB |

Frame times differ by more between two runs of one build than between the two builds: no speed gain is claimed.
The viewer's ten day views are pixel-identical to main.

## Against the references, what is still missing (most visible first)
1. The bodies still read as smooth mannequins: the arm is a separate piece with a visible join at the shoulder,
   elbows and knees have no shape.
2. No ankle joint: in stride the sandal shows as a slab under the foot (as on main).
3. Folds are faint and only read within about 3 m; men have no printed shirts; her under-bodice is a flat patch.
4. One face a sex: no age, no change of expression.
5. The cap is a smooth dome that can read as dyed hair.
6. Animals are drawn over the 3D picture, so one can sit on a person (as on main).
7. Ground, walls, props, night light and sky are untouched: slices B to F.
