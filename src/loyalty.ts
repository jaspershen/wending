import type { Game } from "./game.ts";

type Officer = Game["officers"][number];
export function honors(credited = 0) {
  return {
    office: 0,
    title: 0,
    credited,
    waiting: -1,
    warned: -1,
    employer: -1,
    departures: 0,
  };
}

// Gameplay ranks only. Neither ladder changes a field or district assignment.
export const ladders = {
  封官: {
    key: "office",
    names: ["未授官", "校尉", "中郎将", "将军", "大将军"],
    merit: [0, 1, 4, 7, 10],
    price: 800,
    gain: 15,
  },
  加爵: {
    key: "title",
    names: ["无爵", "县男", "县子", "县伯", "郡侯", "国公"],
    merit: [0, 3, 6, 9, 12, 15],
    price: 1200,
    gain: 20,
  },
} as const;
export type Promotion = keyof typeof ladders;
export const threshold = 3,
  grace = 30,
  danger = 30;
export function nextRank(o: Officer, kind: Promotion) {
  const ladder = ladders[kind];
  const next = o.honors[ladder.key] + 1;
  return { ...ladder, rank: ladder.names[next], required: ladder.merit[next] };
}
export function pendingMerit(o: Officer) {
  return o.honors.office === ladders.封官.names.length - 1 &&
    o.honors.title === ladders.加爵.names.length - 1
    ? 0
    : o.merit - o.honors.credited;
}
export function review(o: Officer, day: number) {
  const h = o.honors;
  const pending = pendingMerit(o);
  const first = h.waiting < 0 ? -1 : Math.ceil((h.waiting + grace) / 10) * 10;
  const penalty = first < 0 ? 0 : Math.min(10, pending + 2);
  const risk = o.loyal > danger ? 0 : 15 + (danger - o.loyal) * 2;
  return { pending, first, penalty, risk, due: first >= 0 && day >= first };
}
export function validHonors(s: Game, i: number) {
  const o = s.officers[i],
    h = o.honors;
  const civil = Array.isArray(s.patents?.civil)
    ? s.patents.civil.find((p) => p?.name === o.id)
    : undefined;
  const credit = h.credited + (civil?.merit ?? 0);
  const date = (d: number) => d >= -1 && d <= s.day;
  return (
    o.loyal >= 0 &&
    o.loyal <= 100 &&
    h.credited >= 0 &&
    h.credited <= o.merit &&
    ladders.封官.merit[h.office] <= credit &&
    ladders.加爵.merit[h.title] <= credit &&
    date(h.waiting) &&
    (h.waiting < 0 || (i > 0 && o.hired && pendingMerit(o) >= threshold)) &&
    date(h.warned) &&
    (h.warned < 0 || (i > 0 && o.hired)) &&
    h.departures >= 0 &&
    (h.employer === -1 ||
      (i > 0 &&
        !o.hired &&
        h.departures > 0 &&
        h.employer >= 0 &&
        h.employer < s.wars.length &&
        h.employer !== s.side))
  );
}
