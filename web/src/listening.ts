import { data } from './generated/data';
import type { Pick, Track } from './generated/catalogue';

export const { profiles, tracks } = data.listening;
export const slots = { start: 'Start here', favourite: 'Crowd favourite', deeper: 'Dig deeper' } as const;

export function recommendations(act: string) {
  const picks = new Map<Pick['slot'], { track: Track; pick: Pick }>();
  for (const track of tracks) {
    for (const pick of track.picks) {
      if (pick.act === act) picks.set(pick.slot, { track, pick });
    }
  }
  return (Object.keys(slots) as Pick['slot'][]).flatMap((slot) => picks.get(slot) ?? []);
}

// A collaboration is one recording even when several chosen acts appear on it.
export function recordingsFor(acts: Set<string>) {
  return tracks.filter((track) => track.credits.some((c) => c.act && acts.has(c.act)));
}

export function destinationFor(track: Track) {
  if (track.spotify) return { service: 'Spotify', href: 'https://open.spotify.com/track/' + track.spotify };
  const href = track.alternative!;
  return { service: new URL(href).hostname === 'music.apple.com' ? 'Apple Music' : 'Bandcamp', href };
}
