# Trad Atlas

[Explore the interactive map](https://jamesowers.github.io/trad-atlas/)

Open `index.html` directly in a browser. The data, styles and JavaScript are self-contained. No build step or API key is needed. Select an artist and copy the resulting URL to share that selection.

## Updating the map

Edit the `artists` array in `index.html`. Each row contains a display name, horizontal position (more electronic to the right), vertical position (more song-led towards the bottom), Songkick followers, gig listings, Songkick ID and slug, and a listening note. Keep the IDs unique so shared links continue to work. Use `null` for missing gig counts and maintain the `disbanded` set separately.

Positions are listening judgements. The three nearest neighbours are calculated using Euclidean distance in the original coordinates. Circle area scales with followers. The Songkick figures are a snapshot through 19 December 2026. When refreshing the data, update the date and year labels too.

GitHub Pages serves the root of the default branch.
