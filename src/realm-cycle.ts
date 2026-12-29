import { type Game, links, fmt, totalArmy } from "./game.ts";
import { cash, room } from "./accounts.ts";
import { terrain } from "./arms.ts";
import { regionName } from "./realm-life.ts";
import {
  type Century,
  cap100,
  enacted,
  note,
  recordBorders,
  ways,
} from "./century.ts";
import { realmName } from "./foreign.ts";
import { court } from "./foreign-state.ts";

import { hasWater } from "./works.ts";
import { dynastyMonth, resolvePolicy } from "./realm-life.ts";
import { district } from "./regions.ts";

export function census(s: Game, i: number) {
  const x = s.century,
    c = s.cities[i],
    draft = x?.drafts[i] ?? 0;
  const registered = c.pop,
    actual = registered + c.refugees;
  const working = Math.max(0, Math.floor(registered * 0.54 - draft * 0.36));
  const levy = Math.max(
    0,
    Math.min(
      registered - 5000,
      Math.floor(registered * (enacted(s, 1) ? 0.125 : 0.105) - draft * 0.895),
    ),
  );
  return { registered, actual, working, levy, draft };
}
export function taxModifier(s: Game, i: number) {
  const x = s.century;
  if (!x) return 0;
  const c = s.cities[i],
    strain = Math.min(45, Math.floor((x.drafts[i] * 95) / Math.max(1, c.pop)));
  return (
    (enacted(s, 0) ? 8 : 0) +
    (enacted(s, 1) ? 3 : 0) +
    Math.floor((x.culture - 30) / 12) -
    Math.floor(x.land / 8) -
    Math.floor(x.palace / 12) -
    Math.floor(x.fatigue / 6) -
    strain +
    advisor(s, i, false)
  );
}
export function recordDraft(s: Game, i: number, n: number) {
  const x = s.century;
  if (x) x.drafts[i] = Math.max(0, x.drafts[i] + n);
}
export function advisor(s: Game, i: number, military: boolean) {
  const p = s.century?.people.find(
    (r) => r.service === i && r.military === military,
  );
  return p && s.cities[i]?.owner === s.side
    ? 3 + Math.floor(p.training / 10)
    : 0;
}
function population(s: Game, x: Century) {
  let natural = 0,
    loss = 0,
    arrivals = 0;
  const exposed = new Set(
    [...s.invasions, ...s.fronts, ...s.defenses].map((f) => f.target),
  );
  const flows: { from: number; to: number; n: number }[] = [];
  const total = totalArmy(s);
  x.fatigue = cap100(
    x.fatigue +
      (exposed.size
        ? Math.min(6, exposed.size + 1)
        : s.legions.some((a) => a.banner.mission?.status === "执行中")
          ? 1
          : -3) +
      (s.arrears ? 3 : 0),
  );
  for (const [i, c] of s.cities.entries()) {
    x.drafts[i] = Math.floor(x.drafts[i] * 0.965);
    const own = c.owner === s.side;
    const gain = Math.floor(
      (c.pop *
        (c.love +
          c.wealth * 0.5 +
          (hasWater(c) ? 15 : 0) -
          60 -
          (own ? x.fatigue : 0) * 0.4)) /
        33000,
    );
    const delta = Math.max(-c.pop, gain);
    c.pop += delta;
    if (own) natural += delta;
    if (exposed.has(i)) {
      const fled = Math.floor(c.pop / 250),
        dead = Math.floor(c.pop / 1400);
      c.pop -= fled + dead;
      c.refugees += fled;
      if (own) loss += dead;
    }
    if (!own && !exposed.has(i) && c.guards < Math.min(9500, c.pop / 17)) {
      const n = Math.min(Math.floor(c.pop / 1000), 160, 9500 - c.guards);
      c.pop -= n;
      c.guards += n;
    }
    if (own || !x.migration || c.pop < 6000) continue;
    const j = links[i]
      .filter((j) => s.cities[j].owner === s.side && !exposed.has(j))
      .sort((a, b) => s.cities[b].love - s.cities[a].love)[0];
    if (j === undefined) continue;
    const dest = s.cities[j],
      gap =
        dest.love + dest.wealth - c.love - c.wealth + (exposed.has(i) ? 55 : 0);
    if (gap < 25 || dest.love < 65) continue;
    const n = Math.min(300, Math.floor((c.pop * gap * x.migration) / 60000));
    if (n) flows.push({ from: i, to: j, n });
  }
  for (const f of flows) {
    if (x.migration === 2) {
      if (s.grain < f.n) continue;
      s.grain -= f.n;
    }
    s.cities[f.from].pop -= f.n;
    s.cities[f.to].pop += f.n;
    arrivals += f.n;
  }
  x.births = natural < 0 ? 0 : natural;
  x.arrivals = arrivals;
  x.losses = loss;
  x.growth = natural + arrivals - loss;
  if (s.day % 90 === 0)
    note(
      s,
      "户部月计 · 自然增减 " +
        fmt(natural) +
        "，入境 " +
        fmt(arrivals) +
        "，战地死伤 " +
        fmt(loss) +
        "，在籍兵 " +
        fmt(total) +
        "。",
    );
}
export const ambitions: Record<number, string> = {
  1: "联辽守晋，争上党",
  2: "控燕云，夺河北",
  3: "图淮南，收闽地",
  4: "守剑门，出三峡",
  5: "保两浙，通闽海",
  6: "据江陵，结邻自保",
  9: "固岭南，争湖南",
  10: "守湘江，图荆南",
  70: "据滇洱，窥川南",
  71: "保甘肃，争河西",
  72: "守瓜沙，通商路",
  73: "守天山，争绿洲",
  74: "守南道绿洲",
  75: "保诸社海口",
  100: "控河套渡口",
  129: "保泉漳，通海贸",
  134: "守武威东口",
};
const aims: Record<number, number[]> = {
  1: [7],
  2: [7, 100],
  3: [129, 5, 7, 10],
  4: [6, 70, 7],
  5: [129, 3],
  6: [10],
  9: [10, 129],
  10: [6, 9],
  70: [4],
  71: [134, 72],
  72: [71],
  73: [72, 74],
  74: [73],
  75: [129],
  100: [2],
  129: [5],
  134: [71],
};
export const grandGoal = (s: Game, id: number) =>
  s.century?.goals.find((p) => p.id === id);
export function reviewGoals(s: Game) {
  const x = s.century;
  if (!x) return;
  const power = new Map<number, number>(),
    adj = new Map<number, Set<number>>();
  for (const [i, c] of s.cities.entries()) {
    power.set(c.owner, (power.get(c.owner) ?? 0) + c.guards);
    if (!adj.has(c.owner)) adj.set(c.owner, new Set());
    for (const j of links[i])
      if (c.owner !== s.cities[j].owner)
        adj.get(c.owner)!.add(s.cities[j].owner);
  }
  power.set(s.side, totalArmy(s));
  const next: Century["goals"] = [];
  for (const [id, borders] of adj) {
    if (id === s.side || !court(s, id)) continue;
    const old = grandGoal(s, id);
    if (
      old &&
      s.day - old.since < 180 &&
      borders.has(old.target) &&
      !(s.wars[id] && old.target !== s.side)
    ) {
      next.push(old);
      continue;
    }
    const target =
      s.wars[id] && borders.has(s.side)
        ? s.side
        : (aims[id]?.find((j) => borders.has(j)) ??
          [...borders].sort((a, b) => power.get(a)! - power.get(b)!)[0] ??
          -1);
    const n = power.get(id)!,
      ratio = n / Math.max(1, power.get(target) ?? 1);
    const encircled =
      borders.has(s.side) &&
      s.league.threat >= 50 &&
      power.get(s.side)! > n * 1.25;
    const way = encircled
      ? 3
      : n < 5000
        ? 0
        : ratio > 0.68 || s.wars[id] || id === 2
          ? 2
          : 1;
    next.push({ id, way, target: encircled ? s.side : target, since: s.day });
    if (old && old.way !== way)
      note(s, realmName(s, id) + "转向" + ways[way] + "。");
  }
  x.goals = next;
}
export function geopolitical(s: Game, a: number, b: number) {
  const g = grandGoal(s, a);
  if (!g) return 0;
  return g.way === 0
    ? -2
    : g.way === 1
      ? -0.55
      : g.way === 3
        ? -1
        : g.target === b
          ? 1.65
          : -0.2;
}
export function frontierBias(s: Game, a: number, i: number) {
  const g = grandGoal(s, a);
  if (!g) return 0;
  const c = s.cities[i],
    z = regionName(c.id);
  const pref =
    (a === 2 &&
      ["河北", "镇定", "朔方"].includes(district(i, s).name.slice(0, -2))) ||
    (a === 1 && z === 2) ||
    (a === 3 && ["淮南军区", "淮东军区"].includes(district(i, s).name));
  return (
    (pref ? 4200 : 0) +
    (g.way === 2 && g.target === s.side ? 3600 : g.way === 0 ? -5000 : 0)
  );
}
export const structures = ["军用驿道", "山口堡", "渡口舟桥", "边墙"];
export const cost = [700, 1100, 900, 1400];
export function possibleSite(s: Game, i: number, k: number) {
  const t = terrain(i);
  return (
    k === 0 ||
    (k === 1 && (t === 1 || t === 3)) ||
    (k === 2 && t === 2) ||
    (k === 3 && links[i].some((j) => s.cities[j].owner !== s.side))
  );
}
export function work(s: Game, i: number, k: number) {
  return s.century?.works.find((w) => w.city === i && w.k === k);
}
export function worksDone(s: Game, i: number, k: number) {
  return (work(s, i, k)?.due ?? Infinity) <= s.day;
}
export function construct(s: Game, i: number, k: number) {
  const x = s.century;
  if (
    !x ||
    s.cities[i]?.owner !== s.side ||
    !Number.isInteger(k) ||
    !structures[k] ||
    !possibleSite(s, i, k) ||
    work(s, i, k)
  )
    return "此地不可兴建";
  if (
    x.works.some((w) => w.city === i && w.due > s.day) ||
    s.policies?.sites.some((w) => w.city === i && w.due)
  )
    return "本州另有工程在建";
  if (!s.points || cost[k] > Math.min(s.money, room(s, "兴业")))
    return "政令、库银或兴业预算不足";
  cash(s, "兴业", cost[k]);
  s.points--;
  x.works.push({ city: i, k, due: s.day + 15 + 5 * k });
  note(s, s.cities[i].name + "开工营建" + structures[k] + "。");
  return "";
}
export function roadDelay(s: Game, from: number, to: number) {
  if (!s.century || from === to) return 0;
  const t = terrain(to);
  return (
    (t === 1 || t === 3 ? 1 : t === 2 && !worksDone(s, to, 2) ? 1 : 0) -
    Number(worksDone(s, from, 0)) -
    Number(worksDone(s, to, 0))
  );
}
export function bonusAt(s: Game, i: number, defending: boolean) {
  if (!s.century || i < 0 || !s.cities[i]) return 0;
  return (
    (defending
      ? (worksDone(s, i, 1) ? 15 : 0) +
        (worksDone(s, i, 3) ? 12 : 0) +
        (worksDone(s, i, 2) ? 8 : 0) +
        (enacted(s, 3) ? 6 : 0)
      : 0) + advisor(s, i, true)
  );
}
export function cycle(s: Game) {
  const x = s.century;
  if (!x || s.ending) return;
  if (!x.goals.length || s.day % 30 === 0) reviewGoals(s);
  if (s.day % 30 === 0) population(s, x);
  resolvePolicy(s, x);
  if (s.day % 30 === 0) dynastyMonth(s, x);
  for (const w of x.works)
    if (w.due === s.day && s.cities[w.city].owner === s.side)
      note(s, s.cities[w.city].name + structures[w.k] + "完工。");
  if (x.directive && !s.cities.some((c) => c.owner === x.directive!.enemy)) {
    note(s, "主攻方向已平，三年方略撤回。");
    x.directive = null;
  }
  if (x.directive && s.day >= x.directive.until) {
    note(s, "三年方略期满，越境授权收回。");
    x.directive = null;
  }
  recordBorders(s);
}
