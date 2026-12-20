# Trad Atlas

[Explore the artist map](https://jamesowers.github.io/trad-atlas/) · [Credits and sources](https://jamesowers.github.io/trad-atlas/about.html)

Open index.html with its sibling files in the same directory. No build step or API key is needed. GitHub Pages publishes the root of main. Copy the URL after choosing an act to share a selection. Preserve existing IDs.

## Updating the map

- artists.js contains [name, electronics, vocal emphasis, followers, listed gigs, ID, listening note]. Use null for unknown counts. Numeric-prefix IDs are Songkick slugs. Update inactiveActs separately.
- index.html draws the SVG and computes the three closest acts by Euclidean distance in original coordinates. Map counts are a Songkick snapshot through 19 December 2026. Update the year, legend, footer and credits when refreshing counts.
- listings.js contains [start, end, artists, town, country, venue, festival, notes, URL, second URL]. Use ISO dates, empty strings for optional fields and exact names joined by " + " for shared bills. Use Scotland as the country for Scottish dates. Update the coverage dates in index.html and about.html when extending the snapshot. The source directory is generated automatically.
- shows.js checks MusicBrainz on selection, with a per-tab cooldown and cache. Only matching artist relationships with complete dates are shown. MAL requires additional disambiguation. The saved rows remain available offline. Review both sources for schedule changes and namesakes.
- style.css is shared between the map and credits.

Test a shared link such as #8564714-talisk, the Scotland and festival filters, an inactive act, and the source directory on desktop and mobile before publishing.

## Automatic listings

The refresh workflow runs daily at 06:23 UTC and can also be started manually. It batches MusicBrainz queries in refresh.cjs, parses the Skipinnish tour diary with tours.py, then writes events.json to the event-data branch. The site fetches the public JSON from raw.githubusercontent.com and falls back to direct MusicBrainz checks and saved listings. Each tour parser depends on the corresponding website markup. Check the Actions log for row counts when a site changes. The workflow avoids replacing the cache when all sources fail.

## Geography and calendars

Open map.html for the geographic view. Shared filters and calendar exports live in common.js. In origins.js each artist maps to region indices, one or more named towns or coordinate pairs, a label and a source. Add new town centres and venue overrides in places.js (latitude before longitude). Check any new countries and time zones against zoneFor. Map groups are formed by festival name, town and year. map.js handles the viewport, marker clusters and shared query string. Leaflet and map tiles need internet access.

On the map, choosing an event shows lines to its artists. Choosing an artist highlights their mapped gigs and festivals. Show all origins or Show all dates fits the connections. Repeat a selection to clear it. The artist query parameter accepts a stable artist ID. Near me deliberately omits the private centre from copied links. Google Calendar opens a draft in a new tab. Test overnight gigs, multi-day festivals and unknown times when modifying exports.

## Audience snapshots

The sound map and credits load audience.js after artists.js. The original Songkick figures are in artists.js. Additional Songkick [slug, followers] and Bandsintown [slug, display count] pairs are keyed by artist name in audience.js. Preserve stable atlas IDs. Keep K rounding as displayed, use only verified artist profiles and leave missing entries absent. The map uses one source at a time. Update the snapshot dates and coverage tests when refreshing counts.
