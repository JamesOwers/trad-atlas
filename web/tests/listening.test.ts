import { expect, test } from 'vitest';
import { destinationFor, recommendations, recordingsFor, tracks } from '../src/listening';

test('a joint recording appears once even when both acts are selected', () => {
  const chosen = recordingsFor(new Set(['5502348-elephant-sessions', '10180239-valtos']));
  expect(chosen.filter((t) => t.id === 'elephant-sessions-bloom')).toHaveLength(1);
  expect(recommendations('5502348-elephant-sessions').map((r) => r.pick.slot)).toEqual([
    'start',
    'favourite',
    'deeper',
  ]);
  expect(recommendations('missing')).toEqual([]);
});
test('an official alternative never becomes a Spotify search', () => {
  const href = 'https://example.bandcamp.com/track/example';
  expect(destinationFor({ ...tracks[0], spotify: null, alternative: href })).toEqual({
    service: 'Bandcamp',
    href,
  });
});

test('every mix uses only the displayed profile picks, including for guest artists', () => {
  for (const id of new Set(tracks.flatMap((track) => track.credits.map((c) => c.act).filter(Boolean)))) {
    if (!id) continue;
    expect(
      recordingsFor(new Set([id]))
        .map((t) => t.id)
        .sort(),
    ).toEqual(
      recommendations(id)
        .map((r) => r.track.id)
        .sort(),
    );
  }
  expect(recordingsFor(new Set(['related-chronicles']))).toEqual([]);
});

test('YouTube queues omit missing videos and split in order', async () => {
  const { videoQueues } = await import('../src/maps/sound/mix');
  const input = Array.from({ length: 51 }, (_, i) => ({
    ...tracks[0],
    youtube: String(i).padStart(11, '0'),
  }));
  const { count, links } = videoQueues([...input, { ...tracks[0], youtube: null }]);
  expect(count).toBe(51);
  expect(links).toHaveLength(2);
  expect(links.flatMap((link) => new URL(link).searchParams.get('video_ids')?.split(','))).toEqual(
    input.map((t) => t.youtube),
  );
});
