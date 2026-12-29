import { regions } from "./regions.ts";
import { calendar } from "./era.ts";
import { fresh, type Game } from "./game.ts";
// Expected text in historical fixtures, independently of the game migration.
// Only units change in the historical accounts, never the amounts.
export function silverFixture<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value)
      .replace(/\u8d2f/g, "两")
      .replace(/库钱/g, "库银")
      .replace(/钱财/g, "白银")
      .replace(/耗钱/g, "耗银")
      .replace(/入钱 /g, "入银 ")
      .replace(/现钱/g, "现银")
      .replace(/用钱 /g, "用银 "),
  );
}
// Expected additions to pre-V0.48 fixtures.
export function withGovernors(old: Game) {
  old = silverFixture(old);
  const s = fresh();
  return {
    ...old,
    ...(old.revenue ? { revenue: { ...old.revenue, lease: null } } : {}),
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
  old = silverFixture(old);
  const base = fresh();
  return {
    ...old,
    ...(old.revenue ? { revenue: { ...old.revenue, lease: null } } : {}),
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
