# archeo

A field notebook of historical places and open questions.

[Indiana Jones](https://github.com/kits-software/indiana-jones) · [Research and image style](#research-and-image-style) · [Interactive fieldbooks](#interactive-fieldbooks)

## [Where did Ryn Castle stand?](entries/001-castrum-ryn/paper/)

[Read the two-page survey note](entries/001-castrum-ryn/paper/ryn-reszelski.pdf) · [See the three figures](entries/001-castrum-ryn/paper/) · [Check the measurements](entries/001-castrum-ryn/paper/stations.csv)

A 1351 charter names the castle. A modern elevation survey shows a hollow
on one side of a bend east of the village. We can trace it for 24 m, but
a field drain could also explain it. The castle’s location is still unknown.

[![Oblique terrain model of the Ryn hillside with the 24 m run marked in red](entries/001-castrum-ryn/paper/02-terrain.png)](entries/001-castrum-ryn/paper/)

### Earlier reconstruction

[![Illustrative reconstruction of a timber castle above a stream in Warmia](entries/001-castrum-ryn/post/01-castrum-ryn.png)](entries/001-castrum-ryn/post/README.md)

Castrum Ryn, 1351 · AI illustration. [Read the post and compare the terrain](entries/001-castrum-ryn/post/README.md). The site and architecture remain uncertain.

## [Can we find a castle before we read the map?](studies/castle-search/)

We fixed 24 terrain picks in Greater Poland before opening the heritage records.
The fifth fell inside a registered stronghold. An old map calls its hollow
*Alter Burggraben* — old castle ditch. Could this be the stronghold mentioned
in a 1532 boundary record?

[![The ring at Czerwona Wieś in two laser surveys](studies/castle-search/ground.png)](studies/castle-search/)

[Read the paper](studies/castle-search/castle-search.pdf) · [Check the blind search](studies/castle-search/method.md) · [Castle Toot and the missed castle](studies/castle-search/english-check.md)

## Research and image style

The [Indiana Jones plugin for Codex](https://github.com/kits-software/indiana-jones) helps researchers compare historical records with aerial photographs and elevation data. Its [research method](https://github.com/kits-software/indiana-jones#method) asks what else could explain each trace. At the proposed site, one arm of the bend follows a field boundary.

The [visual guide](STYLE.md) shows how to draw each layer. White contours show elevation. Red guides mark features for comparison. Turn the guides off to inspect the ground. The [reconstruction brief](entries/001-castrum-ryn/post/brief.json) separates the evidence from the choices behind the illustration.

[Install the plugin](https://github.com/kits-software/indiana-jones#install) to start a new investigation. You can explore the existing maps without the plugin.

[Research skills](https://github.com/kits-software/indiana-jones/tree/main/plugins/indiana-jones/skills) · [Castle post](entries/001-castrum-ryn/post/README.md) · [Site comparison](entries/001-castrum-ryn/fieldbook/preview.jpg)

## Interactive fieldbooks

Open either index.html locally. In the first image, drag the circle to see the ground under the aerial photograph. Switch the guides off to test the reading. Views 2 and 3 share a crop. Views 4–6 put the feature in context.

| Site | Album | Six frames | Draft captions |
| --- | --- | --- | --- |
| Castrum Ryn? | [Open](entries/001-castrum-ryn/fieldbook/index.html) | [Preview](entries/001-castrum-ryn/fieldbook/preview.jpg) | [Posts](entries/001-castrum-ryn/fieldbook/posts.txt) |
| Dzwonowo | [Open](entries/002-dzwonowo/fieldbook/index.html) | [Preview](entries/002-dzwonowo/fieldbook/preview.jpg) | [Posts](entries/002-dzwonowo/fieldbook/posts.txt) |

Build both offline with `npm run fieldbook` after installing the dependencies. Each album contains its exports under `images/`, corresponding unmarked views in `clean/`, two local reveal layers and a manifest. Credit GUGiK, Poland when sharing. The map links identify approximate research reference points. Keep the notes with the pictures.

## Earlier studies and sources

### [001 · Castrum Ryn](entries/001-castrum-ryn/README.md)

[![Four views of the terrain at Ryn Reszelski](entries/001-castrum-ryn/preview.jpg)](entries/001-castrum-ryn/README.md)

[Four images](entries/001-castrum-ryn/series) · [Tweet](entries/001-castrum-ryn/tweet.txt) · [Image style](STYLE.md)

### [002 · Dzwonowo](entries/002-dzwonowo/README.md)

[![Four views of the proposed market square and visible crop marks](entries/002-dzwonowo/preview.jpg)](entries/002-dzwonowo/README.md)

[Four images](entries/002-dzwonowo/series) · [Tweet](entries/002-dzwonowo/tweet.txt) · [Image style](STYLE.md)

## Reproduce the earlier sets

With Node.js 22 or later, run `npm install`, `npm run render`, then `npm test`. Each entry includes its matching aerial and terrain crops. Rendering uses local files only. The optional Google Maps version has a separate workflow described in the entry.

To render a new entry, use `node render.cjs entries/<slug>`. Store its imagery, terrain and manual picks in the same format as the first entry. The current scene types are `castle` and `market`. Each uses its own symbol and treatment of the evidence.
