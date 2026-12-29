import { recordDraft } from "./realm-cycle.ts";
import { withheld } from "./authority.ts";
import {
  type Game,
  type Legion,
  capital,
  cityTroops,
  corps,
  fieldCounts,
  fmt,
  isGuard,
  log,
  payroll,
  rations,
  share,
  sum,
} from "./game.ts";

export type Reduction = {
  tier: number;
  site: string;
  count: number;
  pause: boolean;
};
const idle = (s: Game, a: Legion) =>
  !a.routes.length &&
  !a.wing &&
  a.ready <= s.day &&
  !a.retreat &&
  a.banner.mission?.status !== "执行中" &&
  s.cities[a.city].owner === s.side;
function pool(s: Game, tier: number) {
  return s.cities.flatMap((c, i) => {
    if (c.owner !== s.side || (tier === 2 && withheld(s, i))) return [];
    const n = cityTroops(s, i)[tier];
    return n ? [{ id: i, n }] : [];
  });
}
export function availableGroups(s: Game, tier: number) {
  const rows = pool(s, tier);
  return [
    { site: "all", name: "全国留守", max: sum(rows.map((r) => r.n)) },
    ...rows.map((r) => ({
      site: "c" + r.id,
      name: s.cities[r.id].name + "留守",
      max: r.n,
    })),
    ...s.legions.flatMap((a) => {
      if (!idle(s, a)) return [];
      const counts = fieldCounts(a),
        max = Math.min(counts[tier], sum(counts) - 1);
      return max > 0
        ? [
            {
              site: "l" + a.banner.id,
              name: a.banner.name + " · " + s.cities[a.city].name,
              max,
            },
          ]
        : [];
    }),
  ];
}
export function reductionPlan(s: Game, o: Reduction) {
  const { tier, site, count } = o;
  const group = availableGroups(s, tier).find((g) => g.site === site);
  const error =
    s.battle || s.event || s.ending
      ? "请先处理当前事务"
      : !group || ![0, 1, 2].includes(tier) || typeof o.pause !== "boolean"
        ? "兵源已变，请重新选择"
        : !group.max
          ? "暂无可遣散士兵"
          : !Number.isSafeInteger(count) || count <= 0
            ? "请输入正整数人数"
            : count > group.max
              ? "超过可遣散人数"
              : "";
  const n = error ? 0 : count;
  const wage = payroll(s),
    food = rations(s),
    after = payroll(s, -n, tier);
  const local = tier === 2 && !site.startsWith("l");
  const daily = rations(s, local ? 0 : -n);
  return {
    group,
    error,
    local,
    wage,
    food,
    after,
    daily,
    cash: wage - after,
    grain: food - daily,
    pause: tier === 1 && s.autoGuard && o.pause,
  };
}
// Retired troops return to the population at their current station. A legion
// keeps its command, its mission record and at least one soldier.
export function retire(s: Game, o: Reduction) {
  const p = reductionPlan(s, o);
  if (p.error || !p.group) return p.error;
  const { tier, site, count } = o;
  if (site.startsWith("l")) {
    const a = s.legions.find((a) => "l" + a.banner.id === site)!;
    let remaining = count;
    for (const u of a.units) {
      const pool =
        tier === 0
          ? u.personal
          : tier === 1
            ? isGuard(u.source)
              ? u.count - u.personal
              : 0
            : u.source >= 0
              ? u.count
              : 0;
      const n = Math.min(remaining, pool);
      if (!n) continue;
      if (u.guests) u.guests = share(u.guests, u.count, u.count - n);
      u.count -= n;
      if (!tier) u.personal -= n;
      remaining -= n;
      if (!remaining) break;
    }
    a.units = a.units.filter((u) => u.count > 0);
    s.cities[a.city].pop += count;
    recordDraft(s, a.city, -count);
  } else {
    const seat = capital(s);
    let cumulative = 0,
      removed = 0;
    for (const { id, n } of pool(s, tier)) {
      if (site !== "all" && site !== "c" + id) continue;
      cumulative += n;
      const take = Math.round((cumulative * count) / p.group.max) - removed;
      if (!take) continue;
      removed += take;
      const c = s.cities[id];
      if (tier === 2) {
        c.guests = share(c.guests, c.guards, c.guards - take);
        c.guards -= take;
      } else if (id === seat) {
        if (tier === 0) s.personal -= take;
        else s.regular -= take;
      } else if (tier === 0) c.royal -= take;
      else c.imperial -= take;
      c.pop += take;
      recordDraft(s, id, -take);
    }
  }
  if (p.pause) s.autoGuard = false;
  log(
    s,
    p.group.name +
      " · 遣散" +
      corps[tier].name +
      " " +
      fmt(count) +
      " 人，就地归民。每日省 " +
      fmt(p.cash) +
      " 两、" +
      fmt(p.grain) +
      " 石。" +
      (p.pause ? "已暂停禁军自动补员。" : ""),
  );
  return "";
}
