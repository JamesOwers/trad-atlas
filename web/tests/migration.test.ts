import { test, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import {
  bands,
  inactiveActs,
  roots,
  listeningNotes,
  listings,
  musicianArchive,
  regions,
  towns,
  venues,
} from '../src/data';
import { buildArchive } from '../src/profiles/archive';
const legacy = process.env.ATLAS_BASELINE;
test.skipIf(!legacy)('matches all published values at 4e4c8a0', () => {
  const source = ['artists', 'audience', 'origins', 'places', 'listings', 'musicians']
    .map((f) => readFileSync(legacy + '/' + f + '.js', 'utf8'))
    .join('\n');
  const previous = JSON.parse(
    runInNewContext(
      source +
        '\nJSON.stringify({bands,inactiveActs:Object.fromEntries(inactiveActs),roots,listeningNotes,listings,musicianArchive,regions,towns,venues})',
    ),
  );
  const current = {
    bands: bands.map((b) => {
      const copy = { ...b };
      return Object.fromEntries(Object.entries(copy).filter(([k]) => !['cx', 'cy', 'r'].includes(k)));
    }),
    inactiveActs: Object.fromEntries(inactiveActs),
    roots,
    listeningNotes,
    listings,
    musicianArchive,
    regions,
    towns,
    venues,
  };
  expect(JSON.parse(JSON.stringify(current))).toEqual(previous);
  const archive = buildArchive(musicianArchive, bands);
  expect([
    bands.length,
    archive.byPerson.size,
    [...archive.byAct.values()].flat().length,
    Object.keys(archive.sources).length,
    listings.length,
  ]).toEqual([62, 243, 359, 115, 228]);
});
