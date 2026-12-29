import {
  type Game,
  CENTRAL,
  PERSONAL,
  addUnit,
  capital,
  cityTroops,
  links,
  log,
  fmt,
  post,
  royalPost,
  station,
  strength,
  sum,
  transfer,
  travel,
  raidRoute,
} from "./game.ts";
import { distance } from "./regions.ts";
import { enemyCamps } from "./encounter.ts";
import { bond } from "./embassy.ts";

export type Order = {
  targets: number[]; // empty selects the most urgent directions
  from: number; // -1 all, -2 outside the capital, otherwise a single province
  corps: "两军" | "亲军" | "禁军";
  percent: number;
};
export const defaults: Order = {
  targets: [],
  from: -1,
  corps: "两军",
  percent: 50,
};
type Alert = { target: number; reason: string; due?: number };
export function alerts(s: Game): Alert[] {
  const result: Alert[] = [];
  function add(target: number, reason: string, due?: number) {
    if (!result.some((r) => r.target === target))
      result.push({ target, reason, due });
  }
  for (const r of [...s.invasions].sort((a, b) => a.arrival - b.arrival))
    add(r.target, r.siege ? "围城" : "来袭", r.arrival);
  if (!s.invasions.length && s.nextRaid > s.day && s.nextRaid - s.day <= 10) {
    const raid = raidRoute(s, s.nextRaid);
    if (raid) add(raid.target, "斥候预警", s.nextRaid);
  }
  for (const h of enemyCamps(s)) add(h.target, "敌军集结");
  for (const b of s.fronts) add(b.target, "我军出征");
  // If no contact is reported, rank exposed borders using visible garrisons.
  // Exclude our forward detachments so issuing an order cannot change its own target.
  if (result.length) return result;
  const seen = new Set<number>();
  const borders = s.cities
    .flatMap((c, i) => {
      if (
        c.owner === s.side ||
        s.truce[c.owner] > s.day ||
        (!s.wars[c.owner] && bond(s, c.owner))
      )
        return [];
      return links[i]
        .filter((j) => s.cities[j].owner === s.side)
        .map((j) => ({
          target: i,
          owner: c.owner,
          war: s.wars[c.owner],
          risk: c.guards - s.cities[j].guards - 40 * s.cities[j].wall,
        }));
    })
    .sort((a, b) => Number(b.war) - Number(a.war) || b.risk - a.risk);
  for (const b of borders) {
    if (!b.war && result.length) break;
    if (!seen.has(b.owner)) {
      add(b.target, b.war ? "交战边境" : "边境推演");
      seen.add(b.owner);
    }
  }
  return result;
}
export function staging(s: Game, target: number) {
  if (!s.cities[target]) return -1;
  const blocked = new Set([
    ...s.defenses.map((f) => f.target),
    ...s.invasions
      .filter((r) => r.siege || r.arrival <= s.day)
      .map((r) => r.target),
  ]);
  const safe = (i: number) => s.cities[i].owner === s.side && !blocked.has(i);
  if (safe(target)) return target;
  const adjacent = links[target].filter(safe);
  const sites = adjacent.length
    ? adjacent
    : s.cities.flatMap((_, i) => (safe(i) ? [i] : []));
  return (
    sites.sort((a, b) => distance(a, target) - distance(b, target))[0] ?? -1
  );
}
const sourceAt = (seat: number, i: number, k: number) =>
  i === seat ? (k ? CENTRAL : PERSONAL) : k ? post(i) : royalPost(i);
type Route = {
  source: number;
  origin: number;
  to: number;
  count: number;
  days: number;
  tier: number;
};
export function forwardPlan(s: Game, order: Order) {
  const seat = capital(s),
    signals = alerts(s);
  const routes: Route[] = [];
  const sites: {
    to: number;
    alert: Alert;
    here: number[];
    incoming: number[];
    add: number[];
  }[] = [];
  const totals = [0, 0],
    reserve = [s.personal, s.regular];
  function finish(error = "") {
    routes.sort(
      (a, b) => a.days - b.days || a.origin - b.origin || a.to - b.to,
    );
    return { routes, sites, totals, reserve, total: sum(totals), error };
  }
  if (s.battle || s.ending || s.event || seat < 0)
    return finish("请先处理当前事务");
  if (
    !Array.isArray(order.targets) ||
    ![25, 50, 75, 100].includes(order.percent) ||
    !["两军", "亲军", "禁军"].includes(order.corps) ||
    !Number.isInteger(order.from) ||
    (order.from !== -1 &&
      order.from !== -2 &&
      s.cities[order.from]?.owner !== s.side) ||
    order.targets.length > 3 ||
    order.targets.some((t) => !Number.isInteger(t) || !s.cities[t])
  )
    return finish("请重新选择战场与兵源");
  const chosen = order.targets.length
    ? order.targets.map(
        (target) =>
          signals.find((r) => r.target === target) ?? {
            target,
            reason: "指定战场",
          },
      )
    : signals;
  const protectedPosts = new Set([
    ...signals.filter((r) => r.due !== undefined).map((r) => r.target),
    ...s.defenses.map((b) => b.target),
    ...enemyCamps(s).map((h) => h.target),
  ]);
  for (const alert of chosen) {
    const to = staging(s, alert.target);
    if (to < 0) continue;
    if (sites.some((x) => x.to === to)) continue;
    const incoming = [0, 0, 0];
    for (const m of s.moves)
      if (m.kind === "调防" && station(s, m.target) === to)
        for (const u of m.units) addUnit(incoming, u);
    sites.push({ to, alert, here: cityTroops(s, to), incoming, add: [0, 0] });
    protectedPosts.add(to);
    if (sites.length === 3) break;
  }
  if (!sites.length) return finish("暂无可用前哨，请指定战场");
  for (const k of [0, 1]) {
    if (order.corps === (k ? "亲军" : "禁军")) continue;
    const pool = s.cities.flatMap((c, i) => {
      if (
        c.owner !== s.side ||
        protectedPosts.has(i) ||
        (order.from === -2 ? i === seat : order.from !== -1 && order.from !== i)
      )
        return [];
      const source = sourceAt(seat, i, k),
        n = strength(s, source);
      return n ? [{ source, i, n }] : [];
    });
    // Include troops already there or en route. Repeating the same order must
    // never draw a fresh percentage of the remainder.
    const placed = sites.map((x) => x.here[k] + x.incoming[k]);
    const available = sum(pool.map((p) => p.n));
    const goal = Math.floor(((available + sum(placed)) * order.percent) / 100);
    let remaining = Math.min(available, goal - sum(placed));
    if (remaining <= 0) continue;
    // Fill the least stocked destinations first to an equal final strength.
    const need = sites.map(() => 0);
    const sorted = sites.map((_, i) => i).sort((a, b) => placed[b] - placed[a]);
    let budget = goal;
    for (const [j, i] of sorted.entries()) {
      const share = Math.ceil(budget / (sites.length - j));
      need[i] = Math.max(0, share - placed[i]);
      budget -= placed[i] + need[i];
    }
    const pairs = sites
      .flatMap(({ to }, j) =>
        pool.map((p) => ({ p, j, to, d: distance(p.i, to) })),
      )
      .sort((a, b) => a.d - b.d);
    for (const { p, j, to } of pairs) {
      const count = Math.min(need[j], p.n, remaining);
      if (count <= 0) continue;
      routes.push({
        source: p.source,
        origin: p.i,
        to,
        count,
        days: travel(p.i, to),
        tier: k,
      });
      sites[j].add[k] += count;
      totals[k] += count;
      if (p.i === seat) reserve[k] -= count;
      p.n -= count;
      need[j] -= count;
      remaining -= count;
    }
  }
  return finish(routes.length ? "" : "已达部署比例，或所选驻地没有可调兵力");
}

export function deployForward(s: Game, order: Order) {
  const plan = forwardPlan(s, order);
  if (plan.error) return plan.error;
  // Each source is debited once per allocation. Preflight the full ledger
  // before committing any orders, including sources split across several sites.
  const used = new Map<number, number>();
  for (const r of plan.routes) {
    const n = (used.get(r.source) ?? 0) + r.count;
    if (
      !Number.isSafeInteger(n) ||
      n > strength(s, r.source) ||
      r.origin === r.to ||
      s.cities[r.to].owner !== s.side
    )
      return "兵力或驻地已变";
    used.set(r.source, n);
  }
  for (const r of plan.routes) {
    const error = transfer(s, r.source, r.to, r.count, true);
    if (error) return error;
  }
  log(
    s,
    "前沿部署 · 亲军 " +
      fmt(plan.totals[0]) +
      "、禁军 " +
      fmt(plan.totals[1]) +
      "，分赴" +
      plan.sites
        .filter((x) => sum(x.add))
        .map((x) => s.cities[x.to].name)
        .join("、") +
      "。",
  );
  return "";
}
