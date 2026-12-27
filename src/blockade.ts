import { siegeModifier } from "./doctrine.ts";
import { brief, validSortie } from "./maneuvers.ts";
import {
  rations,
  type Game,
  type Front,
  type Contingent,
  PERSONAL,
  CENTRAL,
  post,
  royalPost,
  campName,
  cityTroops,
  fieldCounts,
  readyForRelief,
  station,
  travel,
  strength,
  sum,
  clamp,
} from "./game.ts";
import { type Invasion, strengthOf } from "./invasions.ts";
import { bases } from "./regions.ts";
import { theater } from "./war.ts";
export type Siege = {
  since: number;
  review: number;
  fort: number;
  repaired: number;
  consumed: number;
};
export function shelter(s: Game, r: Invasion): Siege {
  return {
    since: s.day,
    review: s.day,
    fort: Math.min(100, 40 + Math.round(s.cities[r.target].wall * 0.7)),
    repaired: -1,
    consumed: 0,
  };
}
export function pressure(s: Game, r: Invasion, resolvingToday = false) {
  const city = s.cities[r.target],
    garrison = sum(cityTroops(s, r.target));
  const n = strengthOf(r),
    power = Math.min(5, Math.floor(garrison / 2000));
  const first = resolvingToday ? s.day : Math.max(s.day, r.arrival) + 1;
  const base =
    6 + r.difficulty + Math.floor(n / 3000) - power - (city.wall >= 70 ? 1 : 0);
  const hurt = (day: number) => Math.max(3, base + siegeModifier(s, r, day));
  const damage = hurt(first);
  const grain = 40 + Math.ceil(city.pop / 3000) + Math.ceil(garrison / 250);
  const fort = (r.siege ?? shelter(s, r)).fort;
  // The calendar applies the siege ration before regular army upkeep.
  const daily = rations(s) + grain;
  const fed = s.grain < grain ? 0 : 1 + Math.floor((s.grain - grain) / daily);
  // Forecast at current force levels, allowing the surprise bonus to lapse.
  let days = 0,
    left = fort;
  while (left > 0) {
    left -= hurt(first + days) + (days >= fed ? 5 : 0);
    days++;
  }
  return { garrison, grain, damage, fort, days };
}
export const rescueFor = (s: Game, r: Invasion) =>
  s.rescues.find((f) => f.target === r.target);
export const awaitingOrders = (s: Game, r: Invasion) =>
  r.arrival <= s.day &&
  (!r.siege || r.siege.review <= s.day) &&
  !rescueFor(s, r);
// Keep each surviving column's origin for withdrawal and casualty accounting.
export function survivors(r: Invasion, left: number) {
  const prev = strengthOf(r);
  let seen = 0,
    assigned = 0;
  for (const u of r.columns) {
    seen += u.count;
    u.count = Math.round((left * seen) / prev) - assigned;
    assigned += u.count;
  }
  r.columns = r.columns.filter((u) => u.count > 0);
}
export function siegeDay(s: Game, r: Invasion) {
  const h = r.siege;
  if (!h || s.day <= h.since) return;
  const p = pressure(s, r, true),
    c = s.cities[r.target],
    war = theater(s, r.owner);
  const food = Math.min(s.grain, p.grain);
  s.grain -= food;
  h.consumed += food;
  war.spent += food;
  const hurt = p.damage + (food < p.grain ? 5 : 0);
  h.fort = Math.max(0, h.fort - hurt);
  c.wall = clamp(c.wall - Math.ceil(hurt / 4), 1);
  if (food < p.grain) c.love = clamp(c.love - 2);
  const size = strengthOf(r);
  const lost = Math.min(
    size - 1000,
    Math.ceil(size / 80) + Math.min(120, Math.floor(p.garrison / 100)),
  );
  if (lost > 0) {
    survivors(r, size - lost);
    war.theirs += lost;
  }
  if (!h.fort) return "陷落";
}
export type ReliefOption = {
  title: string;
  days: number;
  origin: number;
  count: number;
  power: number;
  rows: Contingent[];
  key?: number;
};
export function suggestions(s: Game, r: Invasion) {
  const options: ReliefOption[] = [];
  const target = r.target;
  const days = (origin: number) =>
    origin === target ? 0 : travel(origin, target);
  for (const a of s.legions) {
    if (
      !readyForRelief(s, a) ||
      a.leader < 0 ||
      a.review ||
      a.banner.mission?.status === "执行中"
    )
      continue;
    const [x, y, z] = fieldCounts(a);
    options.push({
      title: a.banner.name + " · " + s.officers[a.leader].name,
      days: days(a.city),
      origin: a.city,
      count: x + y + z,
      power: x * 5 + y * 3 + z,
      rows: [],
      key: a.banner.id,
    });
  }
  const camps = [
    CENTRAL,
    PERSONAL,
    ...bases(s),
    ...s.cities.flatMap((c, i) =>
      c.owner === s.side ? [post(i), royalPost(i)] : [],
    ),
  ];
  for (const source of camps) {
    const n = strength(s, source);
    if (n < 1000) continue;
    const origin = station(s, source);
    const weight =
      source >= 0
        ? 1
        : source === PERSONAL || source === royalPost(origin)
          ? 5
          : 3;
    // Elite troops hit harder but also take casualties. Keep enough men to hold the line.
    const count = Math.min(
      n,
      Math.max(
        1000,
        Math.ceil((brief(s, r).estimate * 1.25) / Math.sqrt(weight) / 100) *
          100,
      ),
    );
    options.push({
      title: campName(s, source),
      days: days(origin),
      origin,
      count,
      power: count * weight,
      rows: [{ source, count }],
    });
  }
  return options.sort(
    (a, b) => a.days - b.days || b.power - a.power || a.origin - b.origin,
  );
}
export function validSiege(s: Game, r: Invasion) {
  const h = r.siege;
  if (h === undefined) return true;
  return (
    !!h &&
    [h.fort, h.since, h.review, h.consumed, h.repaired].every(
      Number.isSafeInteger,
    ) &&
    h.fort > 0 &&
    h.fort <= 100 &&
    h.since >= r.arrival &&
    h.since <= s.day &&
    h.review >= h.since &&
    h.review <= s.day + 3 &&
    h.consumed >= 0 &&
    (h.repaired === -1 || (h.repaired >= h.since && h.repaired <= s.day))
  );
}
export function validRescue(s: Game, f: Front) {
  const r = s.invasions.find((a) => a.target === f.target);
  return (
    !!r &&
    (f.sortie ? validSortie(s, f, r, true) : !!r.siege) &&
    !f.assault &&
    f.duration === 0 &&
    !f.outcome &&
    f.foes === strengthOf(r) &&
    sum(f.enemy) === f.foes &&
    sum(f.ours) === f.start &&
    f.rival === r.leader &&
    f.difficulty === r.difficulty &&
    (!!f.sortie ||
      (f.target !== f.origin &&
        f.departed >= r.siege!.since &&
        f.arrival === f.departed + travel(f.origin, f.target) &&
        f.arrival >= s.day &&
        f.arrival > f.departed)) &&
    f.pending.every(
      (w) => w.arrival === f.departed + travel(w.origin, f.target),
    )
  );
}
