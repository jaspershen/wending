import { modifiers } from "./foreign-state.ts";
import { unsettled } from "./annals.ts";
import { tiesToCourt } from "./careers.ts";
import { honors } from "./loyalty.ts";
import type { Game, Battle } from "./game.ts";
import type { Conflict } from "./war.ts";

export type Hostage = {
  id: number;
  city: number;
  day: number;
  retry: number;
  // Scheduled approach while detained, actual defection date once recruited.
  offerDay: number;
  returned?: true;
  method: "" | "投敌" | "赎回" | "换俘" | "谈判" | "和约" | "获救";
  paid: number;
  swap: number;
};

export const firstApproach = 10,
  approachInterval = 20;
export function defectorRealm(s: Game, id: number) {
  const employer = s.officers[id]?.honors.employer;
  if (employer >= 0) return employer;
  return s.conflicts.find((w) =>
    w.captives.some((p) => p.id === id && p.method === "投敌" && !p.returned),
  )?.enemy;
}
export function rejoin(s: Game, id: number) {
  s.annals.refuge = s.annals.refuge.filter((x) => x.name !== s.officers[id].id);
  const o = s.officers[id];
  o.honors = { ...honors(o.merit), departures: o.honors.departures };
  for (const w of s.conflicts) {
    const record = w.captives.find(
      (p) => p.id === id && p.method === "投敌" && !p.returned,
    );
    if (record) record.returned = true;
  }
}
// Scenario values on the same 0–100 scale as the player's prestige.
// Completed campaigns still affect a court's reputation after a truce.
const courtGlory = [55, 63, 78, 71, 56, 65, 48, 60, 50, 52, 59];
export function prestige(s: Game, enemy: number) {
  if (enemy === s.side) return s.glory;
  let score =
    (courtGlory[enemy] ?? 50) - unsettled(s, enemy) + modifiers(s, enemy).glory;
  for (const w of s.conflicts)
    if (w.enemy === enemy) {
      score += 3 * (w.defeats - w.wins) + 2 * (w.lost.length - w.gained.length);
      if (w.court.length) score -= 8;
    }
  return Math.max(0, Math.min(100, score));
}
export function rulerHeld(s: Game, enemy: number) {
  return s.conflicts.some(
    (w) => w.enemy === enemy && !w.result && w.court.at(-1)?.escape === -1,
  );
}
export function defectionChance(s: Game, enemy: number, p: Hostage) {
  if (p.method || rulerHeld(s, enemy)) return 0;
  const days = Math.max(s.day, p.offerDay) - p.day;
  const pressure = Math.min(
    12,
    Math.floor(Math.max(0, days - firstApproach) / 10) * 2,
  );
  const risk =
    32 +
    0.6 * prestige(s, enemy) -
    0.7 * s.officers[p.id].loyal -
    0.15 * s.glory +
    pressure -
    tiesToCourt(s, p.id);
  return Math.max(1, Math.min(85, Math.round(risk)));
}

export const captor = (s: Game, id: number) =>
  s.conflicts.find((w) => w.captives.some((p) => p.id === id && !p.method));
export const heldBy = (s: Game, enemy: number) =>
  s.conflicts.flatMap((w) =>
    w.enemy === enemy ? w.captives.filter((p) => !p.method) : [],
  );
export const ransom = (s: Game, id: number) => {
  const o = s.officers[id];
  return 600 + Math.floor(o.skill / 5) * 100 + Math.min(10, o.merit) * 150;
};
export const treatyCost = (s: Game, enemy: number) =>
  heldBy(s, enemy).reduce(
    (n, p) => n + Math.ceil(ransom(s, p.id) / 200) * 100,
    0,
  );
export const offers = (s: Game, enemy: number) =>
  s.conflicts.flatMap((w) =>
    w.enemy === enemy ? w.generals.filter((g) => g.action === "待处置") : [],
  );
const chance = (n: number) => Math.max(5, Math.min(95, Math.round(n)));
export function recruitChance(s: Game, w: Conflict, id: number) {
  const fallen = !s.cities.some((c) => c.owner === w.enemy);
  const advantage = Math.max(-10, Math.min(10, 3 * (w.wins - w.defeats)));
  return chance(
    48 +
      0.6 * s.glory -
      0.8 * s.officers[id].loyal +
      advantage +
      (fallen ? 20 : 0) +
      tiesToCourt(s, id),
  );
}
export function talkChance(s: Game, w: Conflict, p: Hostage) {
  const war = s.conflicts.find((a) => a.enemy === w.enemy && !a.result);
  const leverage = war
    ? Math.min(25, Math.max(-20, (war.wins - war.defeats) * 8))
    : 18;
  return chance(
    16 + s.glory * 0.55 + leverage + Math.min(16, (s.day - p.day) / 3),
  );
}
// Only soldiers actually present at the rout can be taken. An unopposed
// recall, a voluntary withdrawal and units still on the road are excluded.
export function loseOfficer(
  s: Game,
  w: Conflict,
  b: Battle,
  staff: number[],
  random: () => number,
) {
  const ids = staff.filter(
    (i) => i > 0 && s.officers[i]?.hired && !captor(s, i),
  );
  const losses = 1 - b.ours.reduce((a, n) => a + n, 0) / b.start;
  if (!ids.length || (!b.duration && losses <= 0 && b.morale > 0)) return -1;
  const risk = chance(12 + losses * 42 + (b.morale <= 0 ? 15 : 0));
  if (random() * 100 >= risk) return -1;
  const id = ids[Math.floor(random() * ids.length)];
  w.captives.push({
    id,
    city: b.target,
    day: s.day,
    method: "",
    offerDay: s.day + firstApproach,
    retry: 0,
    paid: 0,
    swap: -1,
  });
  return id;
}

export function validCaptives(s: Game) {
  const waiting = new Set<number>(),
    turned = new Set<number>();
  const departures = new Map(
    s.officers.map((o, i) => [i, o.honors.departures]),
  );
  const exchanged = new Map<string, number>();
  const returned = new Map<string, number>();
  const officer = (id: number) =>
    Number.isInteger(id) && id > 0 && !!s.officers[id];
  for (const w of s.conflicts) {
    if (!Array.isArray(w.captives) || w.captives.length > w.defeats)
      return false;
    for (const p of w.captives) {
      if (
        !p ||
        !officer(p.id) ||
        !Number.isInteger(p.city) ||
        !s.cities[p.city] ||
        !Number.isInteger(p.day) ||
        p.day < w.started ||
        p.day > (w.result ? w.ended : s.day) ||
        !Number.isSafeInteger(p.retry) ||
        p.retry < 0 ||
        p.retry > s.day + 10 ||
        !Number.isSafeInteger(p.offerDay) ||
        p.offerDay < p.day + firstApproach ||
        p.offerDay > s.day + approachInterval ||
        (p.returned !== undefined &&
          (p.method !== "投敌" || p.returned !== true)) ||
        !["", "赎回", "换俘", "谈判", "和约", "获救", "投敌"].includes(
          p.method,
        ) ||
        !Number.isSafeInteger(p.paid) ||
        (p.method === "赎回" ? p.paid <= 0 || p.paid > 10000 : p.paid !== 0)
      )
        return false;
      if (p.method === "投敌") {
        if (p.offerDay > s.day || w.enemy === s.side) return false;
        departures.set(p.id, (departures.get(p.id) ?? 0) + 1);
        if (!p.returned) {
          if (
            s.officers[p.id].hired ||
            s.officers[p.id].honors.employer >= 0 ||
            turned.has(p.id)
          )
            return false;
          turned.add(p.id);
        }
      }
      if (!p.method) {
        if (
          waiting.has(p.id) ||
          !s.officers[p.id].hired ||
          w.enemy === s.side ||
          !s.cities.some((c) => c.owner === w.enemy)
        )
          return false;
        waiting.add(p.id);
      }
      if (p.method === "换俘") {
        if (!officer(p.swap) || p.swap === p.id) return false;
        const key = w.enemy + "-" + p.swap;
        exchanged.set(key, (exchanged.get(key) ?? 0) + 1);
      } else if (p.swap !== -1) return false;
    }
    for (const g of w.generals) {
      if (
        g.retry !== undefined &&
        (!Number.isSafeInteger(g.retry) || g.retry < 0 || g.retry > s.day + 10)
      )
        return false;
      if (g.action === "转投")
        departures.set(g.id, (departures.get(g.id) ?? 0) - 1);
      if (g.action === "交换") {
        const key = w.enemy + "-" + g.id;
        returned.set(key, (returned.get(key) ?? 0) + 1);
      }
    }
  }
  return (
    [...departures.values()].every((n) => n >= 0) &&
    exchanged.size === returned.size &&
    [...exchanged].every(([k, n]) => returned.get(k) === n)
  );
}
