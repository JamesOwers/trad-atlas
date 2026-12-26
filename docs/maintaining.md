# Maintaining Trad Atlas

## Publishing visitor updates

Keep [Quick start](../web/guide.html) in sync with control names and example URLs.
For visitor-facing changes, edit [What’s new](../web/changelog.html) in the same PR.
Prepend a section with an ISO date as its ID and time datetime attribute,
or update the existing day. Use UK dates and describe what listeners can try.
Check historical changes against the merged PR and link it for context.

For new bands, copy a new-acts list and use the exact name and stable
`./#id` from data/acts/ for each profile. Omit the list for other updates.
Skip automatic listing refreshes. Check both pages through Vite.
The browser checks in web/tests/atlas.cjs validate dates, link names and IDs,
and run all three guide journeys with keyboard controls.

## Updating the map

- Edit data/acts/<id>.json. Coordinates are editorial judgements. Higher electronics moves right and higher vocals moves down. Numeric IDs with a slug originally came from Songkick. Preserve all IDs. Use null for unknown counts and record evidence for inactive status.
- Compare representative releases with nearby acts on both 0–100 scales. Distinguish electric arrangements from synth-led production and judge how prominently singing carries the repertoire. Record the evidence, uncertainty and before/after neighbours. Keep the [worked example](../web/about.html#sound-placement) in sync with the scores.
- web/src/maps/sound/index.ts draws the SVG and computes the three closest acts by Euclidean distance in original coordinates. Activity uses the resolved past bills shared with both networks.
- data/events/<year>.json uses the start year. Use ISO dates, null for an unknown end or secondary URL, and stable act IDs in bill order. Use Scotland for Scottish dates. A confirmed festival window can have an empty acts list. Replace that placeholder with verified bills when available. Never carry performers forward from a previous edition. Keep past rows and evidence. Use the same rolling window for new tour research as for automated discovery. The source directory is generated automatically.
- web/src/shows.ts checks MusicBrainz on selection, with a per-tab cooldown and cache. Only matching artist relationships with complete dates are shown. MAL requires additional disambiguation. The saved rows remain available offline. Review both sources for schedule changes and namesakes.
- style.css is shared across all pages.

Test a shared link such as #8564714-talisk, the Scotland and festival filters, an inactive act, and the source directory on desktop and mobile before publishing.

## Automatic listings

Discovery runs from the UTC run date through its twelve-month anniversary, inclusive. Clamp 29 February to 28 February in a common year. Fetch subsequent MusicBrainz pages and keep provider IDs for deduplication. Browser fallback uses the visitor’s local calendar. A saved listing remains visible until its final local calendar day ends, including a festival in progress. All upcoming includes verified saved shows beyond the discovery horizon. Never prune canonical records during refresh.

The scheduled workflow runs at 06:23 UTC and also supports manual dispatch. It restores watch.json from the event-data branch, checks MusicBrainz and the daily sources in data/research.json, then commits events.json and watch.json together. The website reads only events.json. A total feed failure leaves both files intact.

### Source audit on 22 December 2026

| Register | Tour parser | Monitor | Manual |
|---|---:|---:|---:|
| Acts | 11 | 35 | 25 |
| Festivals | 0 | 17 | 2 |
| Venues | 0 | 16 | 4 |

The baseline covers the registered page of each host. Some list only featured shows. Review the [source register](coverage.md) for individual classifications. The audit found 202 challenge pages, HTTP errors, a parked domain, third-party widgets and unrelated background profiles. We keep unsuitable pages manual. Leave third-party aggregators out of automated polling. Do not fetch links or scripts supplied by downloaded pages.

Every new source needs an explicit daily setting. Use manual for restricted or unsuitable sources. Use monitor for public pages with dates or line-ups. It compares visible dates and cancellation terms and checks known act names on host pages. A mention alone cannot establish a booking. The first run records a baseline. Check the Actions summary after each run for changes, failures and listings requiring review. Compare the branch history of [watch.json](https://github.com/JamesOwers/trad-atlas/blob/event-data/watch.json) to recover older changes. Only the latest check is summarised.

For a first-party tour diary, test the structured parser or add a narrowly scoped layout and a regression fixture. Recheck availability from GitHub Actions. Run `uv run --locked trad-atlas refresh gigs --dry-run` for a read-only check. Use `--output /tmp/events.json --state /tmp/watch.json --summary /tmp/review.md` instead to simulate successive runs with the same state. Inspect the resulting dates, name, venue and country. Monitor-only pages never contribute calendar rows. Check the source before resolving possible moves, cancellations, same-day conflicts and festival windows in the saved catalogue. A missing date is a review signal. Diary dates held for review stay out of the feed. A failed source can reuse prior dates for up to three days with a cache label.

Elapsed diary additions move to the history section of watch.json as evidence for the next archive pass. Check for cancellations, festival overlap and duplicate aliases before promoting them into the scored catalogue. Saved dates already become past bills automatically.

## Geography and calendars

Open map.html for the geographic view. Shared filters and calendar exports live in web/src/common.ts. In data/acts/ each artist maps to region indices, one or more named towns or coordinate pairs, a label and a source. Add new town centres and venue overrides in data/reference.json (latitude before longitude). Check any new countries and time zones against zoneFor. Map groups are formed by festival name, town and year. web/src/maps/geographic/index.ts handles the viewport, marker clusters and shared query string. Leaflet is bundled. Background tiles need internet access.

On the map, choosing an event shows lines to its artists. Choosing an artist highlights their mapped gigs and festivals. Show all origins or Show all dates fits the connections. Repeat a selection to clear it. The artist query parameter accepts a stable artist ID. Near me deliberately omits the private centre from copied links. Google Calendar opens a draft in a new tab. Test overnight gigs, multi-day festivals and unknown times when modifying exports.

## Audience snapshots

Keep each service separate in the act file. Record Songkick slug and integer followers and Bandsintown slug and original display count, including K rounding. Leave unavailable profiles null. Preserve the atlas ID independently. Verify identity before changing the check date. The map uses one service at a time. Update coverage tests and About on refresh. About displays the checked date beside each provider count. Keep collection dates in the catalogue so a partial refresh does not redate unrelated profiles.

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
are sent. Referrers are limited to the domains listed in web/src/analytics.ts.

### Operating the counter

- Use the owner's verified GoatCounter site code in web/src/analytics.ts. An empty code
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
records. Instead run the following locally with Python 3.13 and a statistics-only
token created under your GoatCounter user menu → API. The prompt hides your
token. Keep it out of this repository and the browser client.

```sh
uv run --locked trad-atlas analytics export 2027-01-01 2027-01-31 > january.csv
```

Dates are inclusive in UTC. Rows use the [aggregate statistics API](https://www.goatcounter.com/help/api)
daily counts for each path or action, which may group repeat visits. Compare
like-for-like periods and avoid summing across paths to estimate unique people.

## Musicians and evidence

[Browse the evidence](https://jamesowers.github.io/trad-atlas/about.html#musicians)
by act. The first pass covers every mapped act. All histories are partial. The
extra acts in the selector are research leads, excluded from both maps and
popularity counts. See #9 for the original design, #10–12 for the planned UI.

- Edit data/musicians/, data/credits.json and data/sources/catalogue.json. Person keys are permanent, even if a display name changes.
  A solo act and its performer always have distinct keys. Do not merge namesakes
  by normalising names. Verify aliases through the person's own biography, band
  credits or corroborating sources. Keep unresolved links unpublished.
- `web/src/profiles/archive.ts` indexes observations by person and act. A group shares sources,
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
  to both sides of the connection. If promoted, reuse the ID in data/acts/,
  remove it from relatedActs, and verify the map and origin data separately.
  Review the related-act count test on promotion.

Run `uv run --locked just test` for integrity checks. These validate structure
and evidence references. Human review is still needed for identity, source
quality and whether each source supports the wording.

The sound profile loads web/src/profiles/members.ts from the shared archive. Credit groups retain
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

## Shared stages

Start with festival programmes and cross-check retrospective accounts, artist diaries and venue bills. Check the programme year, cancellations, aliases, competing namesakes and date precision. Record only sourced observations. Review new editions before publishing and revisit the bills after each festival. The automated gig feed cannot confirm performances.

Run `uv run --locked trad-atlas report live-coverage` before a research pass. Start with zeroes, thin years and reviews due after 30 days. For a new active act, search at least the year before the review date and the next 12 months. Keep earlier evidence. For broader archive reviews use data/research.json to check each active act’s diary and history against the next 12 months and the last five calendar years. Follow recurring venues, festival archives, promoter announcements, ticket offices, support acts and post-show reports. Open a profile by stable ID and verify individual performers. Match accents, town, room, date and showtime. Hold conflicting locations or cancellations for review. Record a source on every bill, even when the act has a diary in the register. Use the register’s reviewed date for the last search, including a search that found no dates. Keep background pages for namesakes. Add aliases for recurring venues only after checking they refer to the same room. The host list is a research aid and never creates edges.

Store new historical standalone bills in data/gigs by start year. Keep existing calendar entries in data/events even after the show. Check both before adding a record. Refresh docs/coverage.md with `uv run --locked trad-atlas report live-coverage > docs/coverage.md` and review changes in totals. See Automatic listings for the daily sources and review process.

Use data/live.json for editions and existing shared bills. Its festival keys persist across years. Each bill ID represents one edition or standalone gig. Merge duplicate sources into its sources array. Set keys within a bill are stable performance IDs. Use a suffix for repeat sets. Store an exact day only when known. A stage name is local to one edition. Keep venues as text. Matching festival names and dates automatically absorb saved listings. Set calendar to true to require a match. For gigs, use the same venue and date plus the full act list. Timed shows with separate tickets stay separate in the diary. Allowlist only verified stage names in stages. A multi-venue catch-all or generic festival site cannot establish a shared stage.

A published bill is sufficient for billed status. Reserve performed for retrospective evidence. Record cancelled or unconfirmed for withdrawals or unresolved conflicts. Inspect uv run --locked trad-atlas report stages for unexpected counts. The report includes future bills. Only elapsed editions count for historical ranking. Scores use one point per gig, or the reciprocal of inclusive festival days plus one if the two acts share any stage across those days. Multiple sets do not accumulate bonuses. Apply a four-year half-life from the closing date.

### Admission and promotion

Keep incidental names in research notes. Admit a verified identity to live.related for a direct bill, shared stage, repeat festival editions, a musician connection or explicit editorial selection. Reuse existing IDs, including reference.relatedActs. Record links on the bill. Keep namesakes separate. No origin, audience or sound values are required. Promotion needs verified musical relevance to trad, representative recordings, an explained neighbour comparison and editorial review. Move the same ID into data/acts, preserving every reference. Use off_map to retain researched records and incoming links for acts outside the default selection. Never expand the entire roster just because a festival has published a poster.

Use the coverage section in web/about.html for the selective 2022–26 audit. Keep it in sync as programmes are added. Include a known edition with empty sets if no catalogue acts could be matched. Omit cancelled festivals.

Generation normalises saved calendar entries and live history into bills. A calendar-only record has a null check date, and listing_festival marks incomplete festival date evidence. Do not enter these fields in the archive. Review the complete festival span before scoring. Shading counts distinct elapsed bills per act, even for a solo listing. The old gigs2026 field is a historical snapshot only. Never sum it with documented shows. Live feed results need review before entering history. Absence of a shared bill is not evidence that two acts have never appeared together.

### Musician portraits

Use the optional portrait in data/musicians/m-mohsen-amini.json as an example.
Check the Commons file description and the musician’s identity against the linked biography.
Reject namesakes, ambiguous groups and unverified reuse terms. Record the file page,
creator, exact licence and date checked. Use a stable 500 px Wikimedia thumbnail
without tracking parameters. Check the square crop and enlarged view on a phone.
Keep photos external. Review host privacy and attribution before extending the
allowlist or adding licences. If an image disappears, revisit the source and related
credits before replacing or removing the portrait. A broken URL alone says nothing
about membership.

Run `uv run --locked trad-atlas report portrait-gaps` to find missing musicians,
their acts and candidate searches. Also check the band’s Commons category for
identified solo photographs. Confirm the instrument and act against the credits.
Search results alone are insufficient evidence.

For a group photo, verify the individual by caption or by instrument and the
documented line-up at that performance. Skip ambiguous cases. See
`data/musicians/m-angus-lyon.json` for the optional square crop. Measure
`left`, `top` and `size` in pixels on the 500 px image. Check both edges
and describe the subject’s position for the uncropped view. The browser
frames the external image. No separate image file is needed.

Run `uv run --locked trad-atlas report portraits` to check thumbnail responses.
The Monday **Review portrait links** workflow publishes the same report in its
run summary. It retries missing files and invalid content once. Review repeated
failures alongside the original file and the musician’s sources. Retry outages or
rate limits later. The check never edits the catalogue or gates deployment.

Act records support the same optional portrait. Choose a landscape photo
that identifies the act and check the whole frame at phone width. Historical
photos illustrate the act and do not establish a current line-up. Both reports
include mapped acts. The act thumbnail preserves the original aspect ratio.

## Checking listening picks

Run `uv run --locked trad-atlas report listening` for remaining slots. Use
`data/listening.json` for verified recordings and keep existing act links intact.

1. Match the stable act ID to an official release, credits or collaborator. Record
   an independent identity source in profiles. Check the Spotify artist ID, especially
   for namesakes such as MAL. Never use the first search result alone.
2. Give each distinct recording a stable ID. Check the exact title, release, duration
   in milliseconds, track ID and every billed credit against the provider listing.
   Store the check date and supporting URL. Keep guests by name if outside the catalogue.
   A joint recording has one record with multiple credits and may have different picks
   for each act. Reuse the same ID across reissues of the same recording.
3. Prefer studio versions. Include a live version or remix when it offers a distinct
   introduction. Write an original note for each pick. For favourite, link a published
   top tracks list showing that recording on the date checked. Do not infer popularity
   from search order. Keep empty slots when evidence is missing.
4. With no verified Spotify match, set spotify to null and give the direct official
   Bandcamp or Apple Music song URL in alternative. Exclude such tracks from Spotify
   export. Do not store audio, previews, artwork, tracking parameters or listener data.
5. Run validation and the browser checks. Verify profile changes, source links,
   track destinations and namesake cases. Recheck selections when releases change.
