import { type Host, engagedHost } from "./encounter.ts";
import { realmsOfFrontier, oldFactions } from "./frontier.ts";
import {
  type Game,
  type Battle,
  isFront,
  fieldCounts,
  cityTroops,
  travel,
} from "./game.ts";
import type { Invasion } from "./invasions.ts";
import { terrain } from "./arms.ts";
import { activeIntel, disrupted } from "./intel-state.ts";
import { court } from "./foreign-state.ts";
import { depot } from "./regions.ts";

// Each court has one veteran command. Its rank applies to real columns, never a
// second pool of soldiers. Names and preferences are game settings.
export const schools = [
  { id: 1, name: "晋阳军", land: 3, order: [1, 0, 2] },
  { id: 2, name: "漠北骑军", land: 0, order: [0, 2, 1] },
  { id: 3, name: "江淮军", land: 2, order: [2, 1, 0] },
  { id: 4, name: "剑门军", land: 3, order: [1, 2, 0] },
  { id: 5, name: "钱塘水军", land: 2, order: [1, 0, 2] },
  { id: 6, name: "江陵军", land: 2, order: [0, 1, 2] },
  { id: 9, name: "岭南军", land: 1, order: [2, 0, 1] },
  { id: 10, name: "武陵军", land: 1, order: [0, 2, 1] },
  ...realmsOfFrontier.map((r, i) => ({
    id: oldFactions + i,
    name: r.army,
    land: r.land,
    order: r.order,
  })),
];
export const studies = ["操骑", "重甲", "攻具"];
type Staff = {
  id: number;
  tech: number[];
  progress: number;
  xp: number;
  wins: number;
  losses: number;
  ready: number;
  host?: Host;
};
export function newRivals(): Staff[] {
  return schools.map(({ id }) => ({
    id,
    tech: [0, 0, 0],
    progress: 0,
    xp: 0,
    wins: 0,
    losses: 0,
    ready: 0,
  }));
}

export const enabled = (s: Game, difficulty = s.difficulty) =>
  s.side === 7 && difficulty > 0;
export const staffFor = (s: Game, id: number) =>
  s.rivals.find((x) => x.id === id);
export const rankOf = (xp: number) =>
  Number(xp >= 20) + Number(xp >= 50) + Number(xp >= 80);
export const grades = ["初训", "熟练", "精锐", "百战"];
export type Plan = {
  tactic: "偷袭" | "围点打援" | "强攻";
  role: "主攻" | "策应" | "独进";
  rank: number;
  tech: number[];
};
const nat = (x: number) => Number.isSafeInteger(x) && x >= 0;
const techOk = (a: number[]) =>
  Array.isArray(a) && a.length === 3 && a.every((n) => nat(n) && n <= 3);
export function validRivals(s: Game) {
  return (
    Array.isArray(s.rivals) &&
    s.rivals.length === schools.length &&
    s.rivals.every(
      (v, i) =>
        v &&
        v.id === schools[i].id &&
        techOk(v.tech) &&
        [v.xp, v.wins, v.losses, v.progress, v.ready].every(nat) &&
        v.xp <= 100 &&
        v.progress < 100 &&
        v.ready <= s.day + 30,
    )
  );
}
export function validPlan(s: Game, r: Invasion) {
  const p = r.plan;
  if (p === undefined) return true;
  const v = staffFor(s, r.owner);
  return !!(
    p &&
    r.difficulty > 0 &&
    v &&
    ["偷袭", "围点打援", "强攻"].includes(p.tactic) &&
    ["主攻", "策应", "独进"].includes(p.role) &&
    Number.isInteger(p.rank) &&
    p.rank >= -1 &&
    p.rank <= 3 &&
    techOk(p.tech) &&
    p.tech.every((n, i) => n <= v.tech[i])
  );
}
function activeOrders(s: Game) {
  return [
    ...s.invasions,
    ...s.defenses.flatMap((b) => (b.assault ? [b.assault] : [])),
    ...(s.battle?.assault && !s.battle.outcome ? [s.battle.assault] : []),
  ];
}
export function deployed(s: Game, id: number) {
  return activeOrders(s).find(
    (r) => r.owner === id && r.plan && r.plan.rank >= 0,
  );
}
export function research(s: Game, v: Staff) {
  const towns = s.cities.filter((c) => c.owner === v.id);
  const wealth = towns.reduce((n, c) => n + c.wealth, 0);
  const next = schools
    .find((p) => p.id === v.id)!
    .order.find((k) => v.tech[k] === Math.min(...v.tech) && v.tech[k] < 3);
  const gain =
    towns.length && enabled(s)
      ? Math.floor(
          (12 +
            Math.min(16, Math.floor(wealth / 90)) +
            (s.difficulty === 2 ? 6 : 0)) *
            (court(s, v.id)?.crisis ? 0.5 : 1),
        )
      : 0;
  return { next, gain, count: towns.length };
}
export function rivalMonth(s: Game) {
  if (!enabled(s) || s.day % 30) return;
  for (const v of s.rivals) {
    const { next, gain } = research(s, v);
    if (!gain) continue;
    if (v.ready <= s.day && !deployed(s, v.id) && v.xp < 50)
      v.xp = Math.min(50, v.xp + 3);
    if (next === undefined) continue;
    v.progress += gain;
    if (v.progress >= 100) {
      v.tech[next]++;
      v.progress = v.tech.every((n) => n === 3) ? 0 : v.progress - 100;
    }
  }
}
export function recordCommand(
  s: Game,
  id: number,
  won: boolean,
  order?: Invasion,
  difficulty = order?.difficulty ?? s.difficulty,
) {
  const v = staffFor(s, id);
  if (!v || !enabled(s, difficulty)) return;
  if (
    order
      ? !order.plan || order.plan.rank < 0
      : v.ready > s.day || deployed(s, id)
  )
    return;
  if (won) {
    v.wins++;
    v.xp = Math.min(100, v.xp + 12);
  } else {
    v.losses++;
    v.xp = Math.max(0, Math.floor(v.xp * 0.75));
    v.ready = s.day + 30;
  }
}
export function homePower(
  s: Game,
  id: number,
  target: number,
  defense: boolean,
  difficulty = s.difficulty,
) {
  const v = staffFor(s, id);
  if (!v || !enabled(s, difficulty)) return 1;
  const elite =
    v.ready <= s.day &&
    !deployed(s, id) &&
    (!defense || (!v.host && !engagedHost(s, id)))
      ? rankOf(v.xp)
      : 0;
  const specialty = schools.find((x) => x.id === id)!.land === terrain(target);
  return (
    1 + elite * 0.04 + v.tech[defense ? 1 : 0] * 0.03 + (specialty ? 0.04 : 0)
  );
}
const power = ([a, b, c]: number[]) => a * 5 + b * 3 + c;
function support(s: Game, target: number) {
  let local = power(cityTroops(s, target)),
    near = 0;
  for (const a of s.legions) {
    if (a.wing || a.retreat || a.ready > s.day) continue;
    const force = power(fieldCounts(a));
    if (a.city === target) local += force;
    else {
      const days = travel(a.city, target);
      if (days <= 5) near += force / (1 + days);
    }
  }
  const base = depot(s, target);
  if (base >= 0 && base !== target)
    near += power(cityTroops(s, base)) / (1 + travel(base, target));
  return { local, near };
}
export function threatScore(s: Game, id: number, target: number, base: number) {
  const profile = schools.find((x) => x.id === id);
  if (!enabled(s) || !profile) return base;
  const { local, near } = support(s, target);
  return (
    base * 0.35 +
    local +
    Math.min(20000, near) * 0.6 +
    (target === s.hq ? 6000 : 0) -
    (profile.land === terrain(target) ? 2400 : 0)
  );
}
export function tactics(
  s: Game,
  r: Invasion,
  role: Plan["role"],
): Plan["tactic"] {
  const { local, near } = support(s, r.target);
  if ((role === "主攻" && r.owner === 1) || near >= 5000 || local >= 8000)
    return "围点打援";
  if (
    role === "策应" ||
    (local < 2500 && near < 3500) ||
    (r.owner === 2 && terrain(r.target) === 0)
  )
    return "偷袭";
  return "强攻";
}
export function planOrders(s: Game, orders: Invasion[]) {
  if (!enabled(s)) return;
  const assigned = new Set<number>();
  const planned = orders.filter((r) => staffFor(s, r.owner));
  const joint = new Set(planned.map((r) => r.owner)).size > 1;
  for (const r of planned) {
    const v = staffFor(s, r.owner)!;
    const role = !joint
      ? "独进"
      : r.owner === planned[0].owner
        ? "主攻"
        : "策应";
    const elite =
      !assigned.has(r.owner) &&
      !v.host &&
      !engagedHost(s, r.owner) &&
      v.ready <= s.day &&
      !deployed(s, r.owner);
    r.plan = {
      role,
      tactic: tactics(s, r, role),
      rank: elite ? rankOf(v.xp) : -1,
      tech: [...v.tech],
    };
    assigned.add(r.owner);
  }
}
export function coordinated(s: Game, r: Invasion) {
  return (
    !!r.plan &&
    r.plan.role !== "独进" &&
    activeOrders(s).some(
      (a) =>
        a.plan &&
        a.plan.role !== "独进" &&
        a.owner !== r.owner &&
        a.departed === r.departed &&
        s.wars[a.owner],
    )
  );
}
export function countered(s: Game, r: Invasion) {
  const m = r.march;
  return !!(
    m?.cut ||
    disrupted(s, r.origin) ||
    (r.plan?.tactic !== "强攻" &&
      (m?.checked ||
        m?.cleared ||
        m?.clashes ||
        activeIntel(s, "刺探军情", r.owner)))
  );
}
export function siegeModifier(s: Game, r: Invasion, day: number) {
  const p = r.plan;
  if (!p) return 0;
  const surprise = countered(s, r)
    ? 0
    : p.tactic === "强攻"
      ? 2
      : p.tactic === "偷袭" && day <= r.arrival + 3
        ? 2
        : 0;
  return (
    p.tech[2] +
    surprise +
    Number(coordinated(s, r)) -
    Number(p.tactic === "围点打援")
  );
}
export function enemyPower(s: Game, b: Battle) {
  if (!b.defense)
    return homePower(
      s,
      s.cities[b.target].owner,
      b.target,
      !b.clash,
      b.difficulty ?? 0,
    );
  const r = b.assault,
    p = r?.plan;
  if (!r || !p) return 1;
  const surprise =
    b.duration <= 6 && !b.sortie && !countered(s, r)
      ? p.tactic === "围点打援" && isFront(b) && b.origin !== b.target
        ? 0.25
        : p.tactic === "偷袭"
          ? 0.16
          : 0
      : 0;
  return (
    1 +
    Math.max(0, p.rank) * 0.04 +
    p.tech[0] * 0.03 +
    Number(coordinated(s, r)) * 0.06 +
    surprise +
    (schools.find((x) => x.id === r.owner)?.land === terrain(r.target)
      ? 0.04
      : 0)
  );
}
