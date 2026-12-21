# Trad Atlas

[Explore the artist map](https://jamesowers.github.io/trad-atlas/) · [Credits and sources](https://jamesowers.github.io/trad-atlas/about.html)

Open index.html with its sibling files in the same directory. No build step or API key is needed. GitHub Pages publishes the root of main. Copy the URL after choosing an act to share a selection. Preserve existing IDs.

## Publishing visitor updates

Keep [Quick start](guide.html) in sync with control names and example URLs.
For visitor-facing changes, edit [What’s new](changelog.html) in the same PR.
Prepend a section with an ISO date as its ID and time datetime attribute,
or update the existing day. Use UK dates and describe what listeners can try.
Check historical changes against the merged PR and link it for context.

For new bands, copy a new-acts list and use the exact name and stable
`./#id` from artists.js for each profile. Omit the list for other updates.
Skip automatic listing refreshes. Both pages work without a build step.
The browser checks in tests/atlas.cjs validate dates, link names and IDs,
and run all three guide journeys with keyboard controls.

## Updating the map

- artists.js contains [name, electronics, vocal emphasis, followers, listed gigs, ID, listening note]. Use null for unknown counts. Numeric-prefix IDs are Songkick slugs. Update inactiveActs separately.
- index.html draws the SVG and computes the three closest acts by Euclidean distance in original coordinates. Map counts are a Songkick snapshot through 19 December 2026. Update the year, legend, footer and credits when refreshing counts.
- listings.js contains [start, end, artists, town, country, venue, festival, notes, URL, second URL]. Use ISO dates, empty strings for optional fields and exact names joined by " + " for shared bills. Use Scotland as the country for Scottish dates. Update the coverage dates in index.html and about.html when extending the snapshot. The source directory is generated automatically.
- shows.js checks MusicBrainz on selection, with a per-tab cooldown and cache. Only matching artist relationships with complete dates are shown. MAL requires additional disambiguation. The saved rows remain available offline. Review both sources for schedule changes and namesakes.
- style.css is shared across all pages.

Test a shared link such as #8564714-talisk, the Scotland and festival filters, an inactive act, and the source directory on desktop and mobile before publishing.

## Automatic listings

The refresh workflow runs daily at 06:23 UTC and can also be started manually. It batches MusicBrainz queries in refresh.cjs, parses the Skipinnish tour diary with tours.py, then writes events.json to the event-data branch. The site fetches the public JSON from raw.githubusercontent.com and falls back to direct MusicBrainz checks and saved listings. Each tour parser depends on the corresponding website markup. Check the Actions log for row counts when a site changes. The workflow avoids replacing the cache when all sources fail.

## Geography and calendars

Open map.html for the geographic view. Shared filters and calendar exports live in common.js. In origins.js each artist maps to region indices, one or more named towns or coordinate pairs, a label and a source. Add new town centres and venue overrides in places.js (latitude before longitude). Check any new countries and time zones against zoneFor. Map groups are formed by festival name, town and year. map.js handles the viewport, marker clusters and shared query string. Leaflet and map tiles need internet access.

On the map, choosing an event shows lines to its artists. Choosing an artist highlights their mapped gigs and festivals. Show all origins or Show all dates fits the connections. Repeat a selection to clear it. The artist query parameter accepts a stable artist ID. Near me deliberately omits the private centre from copied links. Google Calendar opens a draft in a new tab. Test overnight gigs, multi-day festivals and unknown times when modifying exports.

## Audience snapshots

The sound map and credits load audience.js after artists.js. The original Songkick figures are in artists.js. Additional Songkick [slug, followers] and Bandsintown [slug, display count] pairs are keyed by artist name in audience.js. Preserve stable atlas IDs. Keep K rounding as displayed, use only verified artist profiles and leave missing entries absent. The map uses one source at a time. Update the snapshot dates and coverage tests when refreshing counts.

## Usage analytics

The owner uses the private GoatCounter dashboard. Select a date range and compare
it with the preceding equal-length period. The site sends one count per page load or action.
With [Sessions](https://www.goatcounter.com/help/sessions) enabled the dashboard
estimates visits. Repeated views of the same path and repeated actions during
the eight-hour window are grouped. These are not raw page load or click totals.
For raw counts instead, disable Sessions and update the privacy notice.
To track both simultaneously, use a separate counter with Sessions off.
A visit is approximate and totals across different pages need not add up.
Compare the same weekdays for weekly trends. Use the aggregate CSV export below.

| Dashboard entry | Counting rule |
| --- | --- |
| /trad-atlas/, map.html, about.html, guide.html, changelog.html, network.html | One per document load including a reload. Direct visits to about.html#privacy are excluded. |
| act/{sound,similar,geo,lineup,musician}/ID | A new act selection from the sound map, a suggestion, the geographic map, a selected event’s line-up, or a credited musician’s other act. Excludes initial selections, restores and deselection. |
| gig/…, festival/… | Opening a map listing. Saved gigs use public date, act, venue and town. A festival groups by year, name and town. Unsaved live results share gig/live-listing. |
| map/… | Click to change maps, including act and listing shortcuts. |
| filter/…, near-me | Change a filter, click a reset or request location. No values or search terms. |
| listen/…, tour/outbound, listing/outbound | Click a listening, tour or listing link. Listings include ticket links and information pages. |
| calendar/google, calendar/ics, share/map | Click the corresponding control. No confirmation of purchase, save or share. |

Counts describe overall activity. No visitor histories or cross-page funnels.
Blocked requests, browsers declining analytics and bots affect totals.
Country and browser/OS breakdowns come from GoatCounter. No exact screen dimensions
are sent. Referrers are limited to the domains listed in analytics.js.

### Operating the counter

- Use the owner's verified GoatCounter site code in analytics.js. An empty code
  disables collection. This public code is the only configuration in the client.
- Keep dashboard access private, sessions enabled, country enabled, regions off,
  and retention at 730 days (approximately 24 months). Leave campaign
  query fields out of the client. Confirm the settings in the dashboard before deployment.
- To exclude your visits, open [privacy](https://jamesowers.github.io/trad-atlas/about.html#privacy)
  directly and turn off analytics in each browser. Clearing site storage resets this.
- Use the production hostname only. Automated browser tests use local files with an
  intercepted test collector. No API credentials or remote analytics scripts are needed.
- After deployment verify one page load and one deliberate selection in the dashboard.
  Check date comparisons and export. Run both browser suites in the check-map workflow
  when adding an action, including any future Spotify authorisation or playlist flow.

### Export daily statistics

Keep **Individual pageviews** off. GoatCounter's built-in CSV needs individual
records. Instead run the following locally with Python 3.10+ and a statistics-only
token created under your GoatCounter user menu → API. The prompt hides your
token. Keep it out of this repository and the browser client.

```sh
python3 export_stats.py 2027-01-01 2027-01-31 > january.csv
```

Dates are inclusive in UTC. Rows use the [aggregate statistics API](https://www.goatcounter.com/help/api)
daily counts for each path or action, which may group repeat visits. Compare
like-for-like periods and avoid summing across paths to estimate unique people.

## Musicians and evidence

[Browse the evidence](https://jamesowers.github.io/trad-atlas/about.html#musicians)
by act. The first pass covers every mapped act. All histories are partial. The
extra acts in the selector are research leads, excluded from both maps and
popularity counts. See #9 for the original design, #10–12 for the planned UI.

- Edit `musicians.js`. Person keys are permanent, even if a display name changes.
  A solo act and its performer always have distinct keys. Do not merge namesakes
  by normalising names. Verify aliases through the person's own biography, band
  credits or corroborating sources. Keep unresolved links unpublished.
- `archive.js` indexes observations by person and act. A group shares sources,
  type, scope and dates. Split a group if the evidence or dates differ.
  Each player links one person to that act with the instruments and roles in
  that context. Empty instrument lists mean unspecified. Keep fiddle and violin
  as credited. Unknown pipes need not be assumed to be Highland pipes.
- Use member for a band’s own published roster and solo for a named project.
  Former requires evidence of departure. Historical, snapshot, touring, live,
  guest and recording credits do not assert present membership. Never infer a
  departure solely from omission. Never infer continuity from missing dates.
  A recording date or release is not the start of a membership. Distinct
  stints, for example Bill Whelan with Planxty, stay separate. Multiple
  observations are not necessarily separate stints or proof of overlap.
- Dates use YYYY, YYYY-MM or YYYY-MM-DD at the precision supported. Null means
  unknown. Use start/end for membership bounds and at for a dated observation.
  Document conflicts in scope and leave disputed dates null. The Skerryvore
  founding year is an example. For inactive acts keep historical wording.
- Facts (origin, birthplace, education, tradition, alias or external identifier)
  have their own sources. Store only public musical biography. Use performing
  names where appropriate. A Spotify act link does not identify a person.
- Each reference pairs a URL with its last review date. Recheck the evidence
  before changing the date. If just one observation is refreshed, create a
  separate reference so other claims do not inherit the new date. Prefer first
  party biographies, programme notes, interviews and recording credits.
- When a source establishes an outside connection, add a related act with a
  permanent ID. Pitch candidates in a feature issue labelled acts with links
  to both sides of the connection. If promoted, reuse the ID in artists.js,
  remove it from relatedActs, and verify the map and origin data separately.
  Review the related-act count test on promotion.

Run `node tests/musicians.cjs` for integrity checks. These validate structure
and evidence references. Human review is still needed for identity, source
quality and whether each source supports the wording.

The sound profile loads members.js from the shared archive. Credit groups retain
their source-specific roster or role and dates. A musician may appear in several
groups, with a unique person count in the fold heading. Linked acts are joined
by person ID. Returning with browser history restores the originating link.

## Musician network and profiles

The fragment identifies the starting point. The open query parameter contains
expanded IDs and pick identifies the selected card. Explore follows expanded
nodes from the root, then draws all edges among the resulting visible IDs.
Shortest path uses to or path=1, and all=1 opens the whole filtered network.
Keep musicians.html as a redirect for links shared before the move.


Use network.html#m-adam-rhodes as the URL pattern. Preserve the person ID
when editing a name. Only join credits and facts by person ID, even when
display names match. The directory indexes names, aliases, acts, instruments
and roles locally. The fixed page counter excludes the fragment and searches.
The dated list sorts by observation date or the earliest documented membership
boundary. Undated credits stay separate. No ongoing membership is inferred.
