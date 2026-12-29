import { frontier, oldFactions } from "./frontier.ts";
import { breakawayNames } from "./schism-state.ts";
import { title } from "./foreign-state.ts";
import { bond } from "./embassy.ts";
import { rebelLeaders } from "./command.ts";
import {
  factions,
  guardsAt,
  rebelColor,
  army,
  posted,
  postedRoyal,
  roads,
  type Game,
} from "./game.ts";

// Terracotta, jade, ochre and indigo: each map wash has a darker ink for
// labels, small markers and the corresponding faction seal.
export const fills = [
  "#87bfad",
  "#e99876",
  "#c6a6cf",
  "#90b5e7",
  "#e6bc6d",
  "#b0ca79",
  "#e7a3b2",
  "#e16a55",
  "#7bcdda",
  "#efa470",
  "#8ac6dd",
  ...[...rebelLeaders, ...breakawayNames.slice(0, 16)].map((_, i) =>
    rebelColor(i, true),
  ),
  ...Array.from(
    { length: factions.length - oldFactions },
    (_, i) => frontier(i + oldFactions)?.color ?? rebelColor(i + 53, true),
  ),
];
export const inks = [
  "#18554d",
  "#8b321e",
  "#643e72",
  "#254c87",
  "#80501c",
  "#3d6222",
  "#8b3855",
  "#852019",
  "#14556f",
  "#8e3b15",
  "#145372",
  ...[...rebelLeaders, ...breakawayNames.slice(0, 16)].map((_, i) =>
    rebelColor(i, false),
  ),
  ...Array.from(
    { length: factions.length - oldFactions },
    (_, i) => frontier(i + oldFactions)?.ink ?? rebelColor(i + 53, false),
  ),
];
export function realms(s: Game) {
  return factions
    .flatMap((name, id) => {
      const cities = s.cities.flatMap((c, i) => (c.owner === id ? [i] : []));
      if (!cities.length) return [];
      const neighbors = new Set<number>();
      for (const [a, b] of roads) {
        const l = s.cities[a].owner,
          r = s.cities[b].owner;
        if (l !== r && (l === id || r === id)) neighbors.add(l === id ? r : l);
      }
      const total = (key: "guards" | "pop" | "love" | "wall" | "refugees") =>
        cities.reduce((n, i) => n + s.cities[i][key], 0);
      const mine = id === s.side,
        p = bond(s, id);
      const truce = Math.max(0, (s.truce[id] ?? 0) - s.day);
      const relation = mine
        ? "我方"
        : p
          ? p.kind + " " + (p.until - s.day) + " 日"
          : truce
            ? "停战 " + truce + " 日"
            : s.wars[id]
              ? "交战中"
              : neighbors.has(s.side)
                ? "邻接"
                : "远方";
      return [
        {
          id,
          name: title(s, id, name),
          cities,
          neighbors: [...neighbors],
          mine,
          relation,
          population: total("pop"),
          guards: cities.reduce((n, i) => n + guardsAt(s, i), 0),
          mobile: mine ? army(s) + posted(s) + postedRoyal(s) : null,
          refugees: total("refugees"),
          defense: Math.round(total("wall") / cities.length),
          love: Math.round(total("love") / cities.length),
        },
      ];
    })
    .sort((a, b) => b.cities.length - a.cities.length || b.guards - a.guards);
}
export type Realm = ReturnType<typeof realms>[number];
