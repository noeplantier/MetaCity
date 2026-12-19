# Baseline cost (main 6b94d61)

Measured with `node tools/visual_views.mjs origin/main` in headless Chrome on an Apple M3, one run. Frame time is the median of 40 frames of drawing plus a one-pixel read-back; it compares builds and says nothing of a phone. "WebGL MB" adds up every buffer, texture and render target the page asked for (not driver overhead, not the canvas itself). Phone = 390x844 at 3x (1170x2532), desktop = 1440x900 at 1x.

| view | size | ms day / golden / evening | draws (day) | k triangles (day) | WebGL MB day / golden / evening |
|---|---|---|---|---|---|
| Market | phone | 11.6 / 16.9 / 18.9 | 151 | 502 | 78 / 113 / 113 |
| Temple gate | phone | 11.6 / 16.9 / 18.4 | 144 | 530 | 78 / 113 / 113 |
| Beach | phone | 8.8 / 13.6 / 16.4 | 92 | 174 | 78 / 113 / 113 |
| Procession | phone | 12.6 / 17.3 / 22.8 | 185 | 573 | 78 / 113 / 113 |
| Character close-up | phone | 11.4 / 9.2 / 10.7 | 141 | 368 | 78 / 113 / 113 |
| Warung street | phone | 7.9 / 8.5 / 11.1 | 128 | 295 | 78 / 113 / 113 |
| Manhattan street | phone | 7.9 / 10.3 / 10.9 | 84 | 129 | 65 / 100 / 100 |
| Aerial | phone | 7.7 / 9.0 / 11.3 | 86 | 442 | 62 / 98 / 98 |
| Market | desktop | 9.3 / 8.2 / 7.8 | 248 | 715 | 108 / 153 / 153 |
| Temple gate | desktop | 6.4 / 7.1 / 9.0 | 273 | 839 | 108 / 153 / 153 |
| Beach | desktop | 4.8 / 4.8 / 7.1 | 123 | 198 | 108 / 153 / 153 |
| Procession | desktop | 6.2 / 6.7 / 7.9 | 251 | 724 | 108 / 153 / 153 |
| Character close-up | desktop | 5.5 / 6.9 / 8.7 | 255 | 868 | 108 / 153 / 153 |
| Warung street | desktop | 5.6 / 7.2 / 8.3 | 212 | 429 | 108 / 153 / 153 |
| Manhattan street | desktop | 4.8 / 6.0 / 8.2 | 137 | 223 | 95 / 140 / 140 |
| Aerial | desktop | 5.4 / 7.6 / 7.7 | 84 | 363 | 92 / 138 / 138 |
