# Fieldbook style

Let the viewer find the clue, compare it and judge a competing explanation. Every image is full bleed, without words, a badge or a legend. Copy, uncertainty and credit belong next to the images.

1. Cut a circular window into the actual aerial view. Reveal relative ground relief at the same scale. The red guide fades along a suspected bend. A broken outline denotes a proposed plan.
2. Isolate the clue. Show a dip in local relief or a row of dark crop marks.
3. Keep the camera fixed. Test a field boundary against the dip or another photograph against the crop marks. Keep undated imagery undated.
4. Pull back to bare ground. White contours indicate 1 m levels with every fifth stronger. Vary their opacity by focus, never their height interval.
5. Turn across the slope. Use the same geometry, warm neutral shading and a 2.1× vertical scale.
6. Draw a measured section in solid red. White ticks mark 10 m in plan, not altitude. The 2× height scale must appear in the caption.

For a new entry, give it a registered source pair, evidence-specific story.json, configuration with a checked profile, a matched comparison and six distinct captions. Only reuse the existing render modes where the data support them. The viewer provides guides on/off, with the terrain reveal still active on frame one. Verify each clean pair at matching scale.

# Earlier image style

Give the reader the same landmark in four views. Use full-bleed square images. Keep the place name, history, measurements, question and source credit in the post. Leave the artwork free of words, numbers, titles, legends, panels and decorative frames. When a provider requires a visible credit, keep it attached to that image. Prefer open overhead photography that allows a separate credit if the set should contain no text.

1. **Place.** Blend a satellite or aerial photograph with shaded relief and fine contours from a registered terrain grid. Leave enough context to follow the landscape.
2. **Elevation.** Hold the camera and pin still. Bring out the ground model with warm high ground, deep teal low ground and fine contours. Retain the photo as a texture.
3. **Detail.** Move closer. A thin white section line can show where a measurement in the tweet was taken. Keep the same orientation and show how the feature relates to today’s land use.
4. **Perspective.** For an optional fourth image, tilt the camera over the measured grid with the photo draped on it. Let the landscape fill the frame. Avoid floating blocks and gradient backdrops. Explain any vertical exaggeration in the post and alt text. Omit the perspective view when elevation data are insufficient.

Use a flat coral disc with a cream Tabler icon from Iconify, a fine leader and an anchor dot. No shadows or gradient fills. Draw in ground coordinates. A continuous orange ribbon follows the picked bend at Ryn, with 10 m cross-marks. A broken orange ribbon at Dzwonowo marks the conjectural square. Hide it in the close-up and circle the visible tonal variations separately. Cyan follows an approximate watercourse. Leave missing edges open. Check alignment at phone size.

## Drawing the evidence

Use fine, light contours every metre and stronger lines every five metres on this survey. Warm high ground and dark teal low ground keep relief legible as the photo fades. Tapered strokes point downhill on steep terrain. The contour and slope convention draws on [Historic England’s earthwork survey guide](https://historicengland.org.uk/images-books/publications/graphical-and-plane-table-survey-archaeological-earthworks/). These are survey-derived illustrations. The strokes depict gradients and carry no claim of archaeological origin.

## Map references

- [Dzwonowo, fig. 13](https://nid.pl/dopobrania/OZA2017/Dzwonowo.-%C5%9Aredniowieczne-zaginione-miasto-tom-1-%C5%9Arodowisko-naturalne%2C-zarys-dziej%C3%B3w%2C-badania-nieinwazyjne.pdf#page=162) and [the reconstruction](https://nid.pl/dopobrania/OZA2017/Dzwonowo.-%C5%9Aredniowieczne-zaginione-miasto-tom-1-%C5%9Arodowisko-naturalne%2C-zarys-dziej%C3%B3w%2C-badania-nieinwazyjne.pdf#page=286) show why the marks in a field should be readable apart from an inferred plan.
- The [Tarradale survey plates](https://s3-eu-west-1.amazonaws.com/s3.spanglefish.com/s/37882/documents/70215-1a-c_2017-ttt-dsr_aoc_final.pdf#page=22) compare different finds across the same ground. Keep the same extent and orientation when switching evidence layers.

## Terrain drawing

The map and the tilted view sample the same 1 m elevation grid. Join the two arms of the Ryn ribbon at their exact common vertex (C0 continuity). Only round the watercourse. Draw the bands on the terrain before computing which nearer slopes hide the ground behind them. Check coverage at both ends of every projected column. Keep the icon upright. Use no background or cutaway walls. The oblique images use 2.35× vertical exaggeration.

## Entry files

Keep the images in numbered reading order under `series/`. Use `tweet.txt` for the post, the entry README for alt text and research notes, and `source.json` for source dates, rights, geometry, precision and processing. Check disclosure before release. A preview is for review only.

The renderer accepts a square 1 m terrain grid (little-endian Float32, row-major, no missing cells) and its matching north-up RGB image. Both have the same edges. The scene uses zero-based terrain cell centres, x east and y south. Each view specifies centre x, centre y and width in metres. Only include inputs whose terms allow reuse. Never drape a Google screenshot on the terrain.
