# An undated hollow at Ryn Reszelski

[Read the survey note (PDF, 2 pages)](ryn-reszelski.pdf) ·
[Inspect all 130 sections](stations.csv) ·
[Compare the source files](../inputs/)

A 1351 charter mentions a tavern near *Castrum Ryn*. Could a bend in the
ground east of the village trace two sides of an enclosure? The elevation
model shows a sustained hollow along **one** arm. The measurements do
not establish its age, what made it or where the castle stood.

## The field evidence

[![Location of the 200 m survey square and point P east of Ryn Reszelski](01-location.png)](01-location.png)

**I. Location.** [Point P](https://www.google.com/maps/search/?api=1&query=54.0239592%2C21.0155735)
is the bend we picked visually, with about 10 m of uncertainty. The white
square is the area shown below. Neither is a castle boundary.

[![Oblique terrain view with the proposed bend in dashes and the measured run in red](02-terrain.png)](02-terrain.png)

**II. Terrain.** The 3D view exaggerates height by 2.4×. The red line joins
25 consecutive low points at one-metre intervals from 54 to 78 m along
the guide. The last point is the limit of our test, not a known end of
the hollow.

[![A strip of shaded relief with section A to A prime and a profile showing a drop of 0.47 m](03-sections.png)](03-sections.png)

**III. Sections.** At 66 m from P, the two ends of the 12 m section are
95.27 and 95.75 m above the reference datum. The low point is 94.81 m.
The difference from the lower endpoint rounds to **0.47 m** using the
unrounded samples. This is a relative height in the model, not an
excavated depth or a claim of centimetre accuracy.

[Draft post](tweet.txt) · [Alt text for the three plates](alt-text.txt) ·
[How to make a paper and figures](https://github.com/kits-software/indiana-jones/blob/main/plugins/indiana-jones/skills/report-archaeological-evidence/references/paper-plates.md)

## Sources and interpretation

- **Historical record.** Woelky and Saage (eds.), [*Codex diplomaticus Warmiensis*,
  vol. II, no. 170, p. 171](https://prussia.online/Data/Book/co/codex-diplomaticus-warmiensis-2/02.%20Codex%20Diplomaticus%20Warmiensis.%20Bd.%20II%20%281864%29%20Google%2C%20OCR.pdf#page=214)
  (1864). The heading dates the grants to 27 June 1351. Heilsberg
  is the place of issue, not the castle location.
- **Earlier field observation.** [Robert Klimek (2013), pp. 218–221](https://grodziska-warmia-mazury.pl/assets/pdf/tom1.pdf#page=221)
  describes an L-shaped bank. We have not matched his bank to this
  independently drawn guide. His July date differs from the printed edition.
- **Survey.** GUGiK, Poland: [orthophoto 1374145](https://www.geoportal.gov.pl/pl/dane/ortofotomapa-orto/)
  (10 July 2024, 25 cm) and [terrain model 703361](https://www.geoportal.gov.pl/pl/dane/numeryczny-model-terenu-nmt/)
  (27 October 2016, 1 m). The [job](job.json) records the tile URLs,
  projected bounds, vertical datum and input hashes. Country outline:
  [Natural Earth](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/).

The photo shows the field edge. The profile and relief model come from the
same survey. A drain, an agricultural boundary or slope erosion could
explain the feature. Compare dated parcel and drainage maps next, and
check the ground classification beneath the trees. The [four papers on
figure design](https://github.com/kits-software/indiana-jones#papers-behind-the-figures) informed how we show
the evidence, not the interpretation of Ryn.

## Reproduce the comparison

Use the [Indiana Jones plugin](https://github.com/kits-software/indiana-jones) and its
[Python dependencies](https://github.com/kits-software/indiana-jones/blob/main/plugins/indiana-jones/README.md#runtime).
The following commands assume the `archeo` and `indiana-jones` repositories
are next to one another. Run them from the root of `archeo`. The two
[local inputs](../inputs/) already match the hashes in [job.json](job.json).
The sampler reproduces the numeric test and its SVG, not the typeset PDF.

```bash
study=$(mktemp -d)
cp entries/001-castrum-ryn/paper/job.json "$study/"
cp entries/001-castrum-ryn/inputs/ortho.png "$study/"
cp entries/001-castrum-ryn/inputs/elevation.f32 "$study/"
python3 ../indiana-jones/plugins/indiana-jones/skills/report-archaeological-evidence/scripts/sample_trace.py \
  --job "$study/job.json" --out-dir "$study/result" --min-drop-m 0.20
```

Open `comparison.svg`, `stations.csv` and `manifest.json` in the result
directory. Each cut compares the lowest sample in the central ±4 m
with both ends at ±6 m. A minimum on the search window edge does not
qualify. For this trace, the results are:

| Minimum drop below both ends | Short arm | Long arm | Longest uninterrupted span |
| --- | ---: | ---: | --- |
| 20 cm | 0 of 51 | 37 of 79 | 54–78 m (24 m) |
| 30 cm | 0 of 51 | 23 of 79 | 59–78 m (19 m) |

To repeat the second test, change the output directory and set
`--min-drop-m 0.30`. These settings describe one visually selected guide.
Neighbouring samples are correlated. A failed test on a slope cannot rule
out a bank elsewhere.

This is a working survey note, not a peer-reviewed paper. Astra assisted
the research in Codex. The illustrations use measured data; no generated
reconstruction appears in the plates.
