# How we tested the search

[Study](README.md) · [Recorded results](selection.json) · [Profile data](profiles.json) · [Counts by draw](samples.json)

## What the readers knew

We chose a region of Greater Poland near Kościan and Krzywiń. The 24 × 12 km rectangle covers 18 adjoining squares of 4 × 4 km. It does not overlap our 62 earlier Polish screening squares. The choice of region was deliberate. No settlement names, site descriptions or local maps entered the terrain score.

The primary analysis used unlabelled elevation grids and ranked the terrain. A separate researcher compiled the reference set from administrative boundaries and the two official archaeological layers, without reading the ranked picks. The primary reader singled out the fifth point visually after the ranking was fixed and before seeing the site records. The whole 24-point list remained the test.

| Record on 12 December 2026 | UTC |
| --- | --- |
| Scoring rules and comparison code saved | 22:43:02 |
| Rank order and comparison samples saved | 22:45:00 |
| Reader’s observations saved | 22:45:28 |
| Reference archive sealed separately | 22:49:58 |
| Place labels opened | 22:51:03 |

The timestamps and SHA-256 digests document the sequence of the local files. They are not an independent time certification. The terrain observations, original selections, archive and local notes are retained separately. The public package omits precise positions of protected earthworks and sensitive alternatives.

## Terrain search

We used the [Polish national bare-earth elevation model](https://www.geoportal.gov.pl/pl/dane/numeryczny-model-terenu-nmt/) in PL-1992, EPSG:2180. The search grid was 2 m. The outer 96 m of each tile was unavailable for candidate centres, leaving about 261 km² of eligible interiors. Scoring every part of that area at the same detail was beyond this test.

1. Search for low perimeters, banks, elevated cores and projecting spurs. Retain up to 18 responses per family in each tile. A location can appear in more than one family.
2. Score 36 bearings at radii of 14, 18, 22, 26, 32, 40, 50 and 58 m. Grade the fall from the core, recovery beyond the low ground, consistency across sectors, elevation relative to the exterior and core flatness. A partial fit can survive a damaged margin. The score is a ranking, with no calibrated probability.
3. Recheck the best radius at the original centre and after shifts of 4 m in either direction on each axis. At each of the nine centres, vary the radius by −10%, 0% and +10%. Retain the median score across all 27 variants. Omit a radius if a variant would leave the tile.
4. Sort by score and suppress any lower-ranked centre within 100 m of one already retained. This left 663 proposals. Select the first 24, without substitutions.

The method favours compact earthworks. Built-over castles, broad enclosures and sites with slight relief can escape it. A quarry, a farm structure or an island can also score highly. The first-ranked point showed irregular hollows beside a wooded field edge. We found no reference match there.

## A separate draw and a textual check

Before opening the records we also drew one exploratory case from ranks 25–48. The unsigned 64-bit draw was `c4a3e852fd89199e` in hexadecimal. Its remainder modulo 24, plus 25, selected rank 47. The photograph shows a developed yard near ponds in Przysieka Polska. We kept that outcome without drawing again. It did not enter the 24-point test.

For documentary follow-up we removed accents, joined line-break hyphenation, supplied place-name variants and searched 250-token passages at 125-token intervals within each page. The forms included *Czerwona Wieś*, *Czerwoną Wsią*, *Czerwonej Wsi* and *Czerwony Kościół*. A person checked each passage in context. This is a way to find text after selection. It did not generate the terrain match.

One revealing false association came from [page 53 of the NID report](https://nid.pl/dopobrania/KSIEGARNIA/RaportyZabytki/RaportZabytki2017_WLK.pdf#page=53). A passage contains both the word *zamek* and Czerwona Wieś. The word occurs in a general list of site types. The local sentence concerns site 1. A window match alone would have given the wrong answer.

## Independent reference and comparisons

We used the [NID public data](https://nid.pl/zasoby/) and [download guide](https://nid.pl/wp-content/uploads/2025/12/instrukcja-pobierania-danych-na-portalu-mapowym-nid.pdf). Two archaeological archives for each of nine intersecting administrative units gave 18 source files. The broad rule admitted recorded strongholds of any period and explicitly fortified medieval residences. The narrow rule required an explicit conical stronghold or fortified medieval residence in the frozen fields. We did not change that definition after reading the literature.

The broad comparison contained 13 approximate polygon records across seven locality names. Records can overlap or refer to the same site. The selected centre fell directly inside two records with the same locality and site number. Their overlap covers about 95.5% of the smaller polygon. We counted a selected point at most once. Eleven polygons lacked a top-24 match, including records in all six other localities. We cannot infer a denominator of 13 separate sites. The narrower comparison had no eligible entries.

Each comparison list preserved the number of ranked points in each tile. We used seed 12122026 for 999 draws from eligible 4 m lattice points, keeping centres at least 100 m apart, and 999 further draws without replacement within each list from the 663 terrain proposals. A point counted if it was inside a qualifying polygon or no farther than 50 m from it. The ranked list still had one match at zero tolerance.

The 24 selected points occupied 11 of the 18 tiles. The comparisons are conditional on that tile mix. Only six of the 13 reference polygons were within reach of the 50 m rule on the lattice in those 11 tiles. All 13 were within reach somewhere on the whole-block lattice. The comparisons therefore test the choice of points within tiles. They do not measure the effect of choosing the tiles.

| Source of 24 points | No match | One match | Two matches |
| --- | ---: | ---: | ---: |
| Uniform grid | 982 | 17 | 0 |
| Terrain proposals | 938 | 60 | 1 |

We can also calculate the second comparison exactly. For each tile, divide the number of ways to draw its allotted points entirely from nonmatching proposals by the number of ways to draw them from all proposals. Multiply those fractions across tiles and subtract the product from one. The result is **7.46%** for a random list to get at least one match from this particular pool. The simulated 61 out of 999 draws vary with the seed. [Anonymized tile counts](samples.json) and the [offline verifier](verify.py) reproduce the exact calculation.

The random samples test this particular selection and this particular archive. They are not the probability of finding a castle in another region. The records also exclude unknown, unpublished and withheld sites.

## Measuring the recovered form

The profiles came from 1 m GUGiK / PZGiK laser surveys, with the original input hashes in [profiles.json](profiles.json). For each of 72 bearings, take the median ground height at 0–10 m, the lowest value at 17–32 m and the median exterior height at 37–47 m. The diagnostic requires a drop of at least 1 m and an outward rise of at least 0.30 m. At a stricter 0.75 m rise the counts fall to 43 and 34. These directions overlap and are not independent trials.

The separate profile test uses the 26 m template, which gave the strongest response of four profile sizes at this site. It describes the selected feature after ranking. The detector itself used graded scores. The two surveys use different vertical references, so each section uses its own exterior ground as zero. The chart shows the median and spread of normalized heights at each metre. The median of differences in the table need not equal a difference between two points on that curve.

The unlocated relief detail covers 80 m across. It uses the 2024 grid smoothed at 0.92 m for display, 0.25 m contour intervals and hillshade with 3.7× vertical exaggeration. The measurements use the original grids. The national screening mosaic may reuse a dated survey. Its resampled views provide no additional independent dates.

## Replay and provenance

A separate analysis replayed the search on all 18 local terrain grids. It reproduced 1,296 first-pass responses, 1,132 distinct seeds, 663 retained proposals, the 24 ranks and both comparison histograms. It checked the 18 NID source files and the 30 members of the sealed reference archive. The first-pass implementation and input tiles were available for the replay but were outside the original ranking lock. This confirms consistency with the saved outputs. It does not independently certify the original access order.

The screening code and the controls followed the terrain-first approach in [Indiana Jones](https://github.com/kits-software/indiana-jones). For this study we adapted the separate Atlantis project’s spelling-variant search and single-draw protocol. The terms in the historical search were selected after the location was known.

## Checking this package

Run `python3 verify.py` from this folder. The offline checks cover published hashes, ranks, sample counts, the separate draw and profile summaries. Full spatial reproduction requires the original grids, selected coordinates and reference geometry. The public package deliberately leaves out that spatial key.

Images and analysis by Archeo using GUGiK / PZGiK public terrain data. Historical map sheets are linked to their providers. No site access, excavation or physical dating formed part of this study.
