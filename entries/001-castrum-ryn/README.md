# Castrum Ryn? · Ryn Reszelski, Poland

[Survey paper (PDF)](paper/ryn-reszelski.pdf) · [Location, relief and sections](paper/) · [Station data](paper/stations.csv)

[Castle reconstruction and four-image post](post/README.md) · [Open the six-view fieldbook](fieldbook/index.html) · [Preview](fieldbook/preview.jpg) · [Posts](fieldbook/posts.txt) · [Data and processing](fieldbook/manifest.json)

### Earlier study

[Red and white terrain study · overhead and measured section](contours/README.md)

![Four registered views of the hillside and stream valley](preview.jpg)

[Aerial + elevation](series/01-fusion.jpg) · [Elevation](series/02-relief.jpg) · [Detail](series/03-detail.jpg) · [Angled view](series/04-angle.jpg) · [Tweet](tweet.txt)

## Alt text

1. An aerial photo with contour lines shows grass fields above the wooded Ryn valley. A white castle on a flat coral disc marks a hypothesis. The orange ribbon traces an undated bend. Cyan follows the approximate stream course.
2. The same 339 m square in relief. Warm high ground slopes into a narrow blue-green valley on the east and south. Fine lines mark 1 m elevation steps, with a stronger line every 5 m. Tapered lines point downhill.
3. A closer view of the bend, where the longer arm runs along a grassy strip. The white section runs 80 m east from the dot to lower ground.
4. Looking northwest from the southeast, the hillside stands above a curve in the stream. The oblique view exaggerates heights by a factor of 2.35.

## Elevation

A line from the pin to the valley 80 m east drops from 102.76 m to 89.98 m on the 2016 survey. Five-by-five-cell medians give a similar drop of 12.70 m. This describes the slope of the land. The sources checked here do not date the feature.

## What the pin means

The [coral dot](https://www.google.com/maps/search/?api=1&query=54.0239592%2C21.0155735) marks an undated change of slope at about 103 m elevation. Allow roughly 10 m for interpreting the bend. The orange trace partly follows a field edge. Blue follows the approximate stream valley. The castle’s footprint remains unknown. The fine bars across the ribbon are spaced 10 m apart in plan. Its width is graphic, not a measurement of a bank.

The [1351 record](<https://prussia.online/Data/Book/co/codex-diplomaticus-warmiensis-2/02.%20Codex%20Diplomaticus%20Warmiensis.%20Bd.%20II%20%281864%29%20Google%2C%20OCR.pdf#page=214>) lists two tavern grants. See *Codex diplomaticus Warmiensis* II, entry 170, printed page 171. The heading gives 27 June. [The place-name dictionary](https://rcin.org.pl/Content/234662/NMP%20XII_Ru.pdf#page=119) records Ryn alias Schelden for this village in 1339. [Robert Klimek](https://grodziska-warmia-mazury.pl/assets/pdf/tom1.pdf#page=221) proposed a possible L-shaped bank. The line here is an independent visual approximation. Neither its identity with that bank nor a medieval date has been established.

## Sources

GUGiK, Poland. The [2024 aerial photo](https://www.geoportal.gov.pl/pl/dane/ortofotomapa-orto/) and [2016 laser terrain](https://www.geoportal.gov.pl/pl/dane/numeryczny-model-terenu-nmt/) share a 400 m square in EPSG:2180. The terrain is an interpolated model. The first pair shares a frame, and the second pair uses different scales. The last view uses 2.35× vertical exaggeration. The [Ryn stream](https://www.openstreetmap.org/way/203158659) provided a cross-check on the valley alignment, [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The [Tabler castle](https://api.iconify.design/tabler/building-castle.svg) comes from Iconify under the [MIT licence](../../assets/LICENSE-Tabler.txt). See [measurements and sources](source.json), [scene](scene.json) and [render manifest](series/manifest.json).

## Optional local Google Maps version

[Google Maps satellite view](<https://www.google.com/maps/@?api=1&map_action=map&center=54.02377386%2C21.01590055&zoom=18&basemap=satellite>) viewed on 12 December 2026. Image acquisition date unavailable. Zdjęcia ©2026 Airbus,CNES / Airbus,Maxar Technologies,Dane mapy ©2026 Google. The [Google Geo guidelines](https://about.google/brand-resource-center/products-and-services/geo-guidelines/) cover static annotations and attribution. Keep the credits visible. This version is for a noncommercial history post. The repository excludes both the screenshot and the annotated JPEG.

The lines use [GUGiK’s 2016 elevation survey](https://opendata.geoportal.gov.pl/NumDaneWys/NMT/65516/65516_703361_N-34-67-C-c-3-1.asc) on a 1 m grid. [Survey comparison](https://www.google.com/maps/@54.023511,21.015773,16z) · [Village](https://www.google.com/maps/search/?api=1&query=54.023810%2C21.012240) · [Source and crop details](source.json).

The separate [Google overlay](overlay.svg) keeps provider credits on the finished image. To reproduce it with the original screenshot outside the repository, run `node render.cjs /path/to/Google-Maps-source.png` in this directory. The supplied screenshot must match the recorded hash.
