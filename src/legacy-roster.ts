import { regions } from "./regions.ts";
import { calendar } from "./era.ts";
import { fresh, type Game } from "./game.ts";
// Expected additions to pre-V0.48 fixtures. Compare every original entry unchanged.
export function withGovernors(old: Game) {
  const s = fresh();
  return {
    ...old,
    calendar: calendar(old.side, old.day),
    cities: [...old.cities, ...s.cities.slice(284)],
    zones: old.zones.length
      ? [...old.zones, ...structuredClone(regions.slice(28))]
      : [],
    wars: [...old.wars, ...s.wars.slice(old.wars.length)],
    truce: [...old.truce, ...s.truce.slice(old.truce.length)],
    officers: [...old.officers, ...s.officers.slice(42)],
  };
}

// Add only the new columns to an expected old snapshot. Deep comparisons still
// cover every saved city, officer, military district and diplomatic record.
export function withFrontier(old: Game) {
  const base = fresh();
  return {
    ...old,
    calendar: calendar(old.side, old.day),
    cities: [...old.cities, ...base.cities.slice(284)],
    officers: [...old.officers, ...base.officers.slice(44)],
    zones: old.zones.length
      ? [...old.zones, ...structuredClone(regions.slice(28))]
      : [],
    ...(old.version < 51
      ? {}
      : {
          foreign: {
            ...old.foreign,
            courts: [...old.foreign.courts, ...base.foreign.courts.slice(8)],
          },
        }),
    wars: [...old.wars, ...base.wars.slice(old.wars.length)],
    truce: [...old.truce, ...base.truce.slice(old.truce.length)],
  };
}
