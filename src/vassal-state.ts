import type { Game } from "./game.ts";

export type Detachment = {
  men: number;
  origin: number;
  seat: number;
  departed: number;
  arrival: number;
};
export type Ties = {
  trust: number;
  integration: number;
  rate: number;
  next: number;
  rateDay: number;
  last: number;
  guard: Detachment | null;
  command: number;
  ultimatum: number;
  paid: number;
  renewals: number;
};
export function newTies(): Ties {
  return {
    trust: 50,
    integration: 20,
    rate: 100,
    next: 0,
    rateDay: 0,
    last: -1,
    guard: null,
    command: -1,
    ultimatum: -1,
    paid: 0,
    renewals: 0,
  };
}
export const rates = [0, 50, 100, 125];
export const clients = (s: Game) =>
  s.embassy.pacts.filter((p) => p.kind === "附庸" && p.until > s.day);
export const charter = (s: Game, id: number) =>
  s.embassy.pacts.find((p) => p.realm === id && p.kind === "附庸");
export const abroad = (s: Game) =>
  s.embassy.pacts.reduce((n, p) => n + (p.ties?.guard?.men ?? 0), 0);
export function stationAt(s: Game, id: number, city: number) {
  const d = charter(s, id)?.ties?.guard;
  return d && d.seat === city && d.arrival <= s.day ? d : undefined;
}
export function validTies(s: Game, t: Ties, since: number, id: number) {
  const int = (v: number, lo = 0, hi = 100) =>
    Number.isSafeInteger(v) && v >= lo && v <= hi;
  if (
    !t ||
    !int(t.trust) ||
    !int(t.integration) ||
    !rates.includes(t.rate) ||
    !int(t.next, 0, s.day + 30) ||
    !int(t.rateDay, 0, s.day + 30) ||
    !int(t.last, -1, s.day) ||
    (t.last !== -1 && (t.last % 30 !== 0 || t.last <= since)) ||
    !int(t.paid, 0, 1e10) ||
    !int(t.renewals, 0, Math.floor((s.day - since + 60) / 360)) ||
    !(t.ultimatum === -1 || int(t.ultimatum, s.day + 1, s.day + 30)) ||
    !(t.command === -1 || int(t.command, since, s.day))
  )
    return false;
  const g = t.guard;
  if (g === null) return t.command === -1;
  return (
    !!g &&
    int(g.men, 1, 10000) &&
    int(g.origin, 0, s.cities.length - 1) &&
    int(g.seat, 0, s.cities.length - 1) &&
    s.cities[g.seat].owner === id &&
    int(g.departed, since, s.day) &&
    int(g.arrival, g.departed + 1, g.departed + 120) &&
    (t.command === -1 || t.command >= g.arrival + 30)
  );
}
