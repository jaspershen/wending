import type { Game, Battle } from "./game.ts";
import type { Conflict } from "./war.ts";

export type Hostage = {
  id: number;
  city: number;
  day: number;
  retry: number;
  method: "" | "赎回" | "换俘" | "谈判" | "和约" | "获救";
  paid: number;
  swap: number;
};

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
      (fallen ? 20 : 0),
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
    retry: 0,
    paid: 0,
    swap: -1,
  });
  return id;
}

export function validCaptives(s: Game) {
  const waiting = new Set<number>();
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
        !["", "赎回", "换俘", "谈判", "和约", "获救"].includes(p.method) ||
        !Number.isSafeInteger(p.paid) ||
        (p.method === "赎回" ? p.paid <= 0 || p.paid > 10000 : p.paid !== 0)
      )
        return false;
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
      if (g.action === "交换") {
        const key = w.enemy + "-" + g.id;
        returned.set(key, (returned.get(key) ?? 0) + 1);
      }
    }
  }
  return (
    exchanged.size === returned.size &&
    [...exchanged].every(([k, n]) => returned.get(k) === n)
  );
}
