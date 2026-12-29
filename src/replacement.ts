import {
  type Game,
  type Legion,
  type Front,
  type Contingent,
  sum,
  station,
  capital,
  travel,
  post,
  royalPost,
  CENTRAL,
  PERSONAL,
  strength,
  musterCounts,
  fieldCounts,
  battleCounts,
  addUnit,
  supplement,
  report,
  fmt,
  date,
} from "./game.ts";
import { profile, recruits, record } from "./service-roll.ts";
import { depot, bases } from "./regions.ts";
import { batches, takeBatch, type Batch } from "./prisoners.ts";
import { ongoing } from "./war.ts";
import { cash } from "./accounts.ts";
import {
  reserveFloor,
  capitalGuard,
  charge,
  fromCapital,
  permit,
} from "./war-budget.ts";

export type Policy = {
  threshold: number;
  mix: number[];
  veterans: boolean;
  note: string;
};
export function validPolicy(p?: Policy) {
  return (
    p === undefined ||
    (!!p &&
      Number.isInteger(p.threshold) &&
      p.threshold >= 1 &&
      p.threshold <= 100 &&
      Array.isArray(p.mix) &&
      p.mix.length === 3 &&
      p.mix.every((n) => Number.isSafeInteger(n) && n >= 0 && n <= 1e9) &&
      sum(p.mix) > 0 &&
      typeof p.veterans === "boolean" &&
      typeof p.note === "string" &&
      p.note.length <= 120)
  );
}
function composition(s: Game, a: Legion | Front) {
  if ("city" in a) return fieldCounts(a);
  const mix = battleCounts(s, a);
  for (const r of a.pending) addUnit(mix, r.unit);
  return mix;
}
export function configure(
  s: Game,
  key: number,
  threshold: number,
  veterans = false,
) {
  const a = [...s.legions, ...s.fronts].find((f) => f.banner?.id === key);
  if (!a?.banner || s.event || s.battle || s.ending) return "军团不可用";
  if (threshold === 0) {
    delete a.banner.refill;
    return "";
  }
  const mix = a.banner.refill?.mix ?? composition(s, a);
  const policy = { threshold, veterans, mix, note: "" };
  if (!validPolicy(policy)) return "请核对军团兵力和补员比例";
  record(s, a);
  a.banner.refill = policy;
  return "";
}
// One pass over real camps, reserving both the capital floor and besieged districts.
export function pool(
  s: Game,
  city: number,
  guard: number,
  nearby: boolean,
  needs: number[],
  total: number,
) {
  const sites = s.cities.flatMap((c, i) =>
    c.owner === s.side && (c.royal || c.imperial) ? [i] : [],
  );
  const blocked = new Set(
    s.invasions.flatMap((r) => [r.target, depot(s, r.target)]),
  );
  const options = [
    CENTRAL,
    ...sites.map(post),
    ...bases(s),
    PERSONAL,
    ...sites.map(royalPost),
  ].flatMap((source) => {
    const at = station(s, source),
      n = strength(s, source);
    if (!n || blocked.has(at)) return [];
    const tier = musterCounts(s, source, 1).indexOf(1);
    return [{ source, at, n, tier, days: travel(at, city) }];
  });
  const priority = [2, 0, 1];
  options.sort(
    (a, b) =>
      (nearby ? a.days - b.days : 0) ||
      priority[a.tier] - priority[b.tier] ||
      a.days - b.days,
  );
  let room = Math.max(0, capitalGuard(s) - guard);
  const rows: Contingent[] = [];
  for (const { source, at, tier, n } of options) {
    const home = at === capital(s);
    const count = Math.min(needs[tier], total, n, home ? room : n);
    if (count <= 0) continue;
    rows.push({ source, count });
    needs[tier] -= count;
    if (home) room -= count;
    total -= count;
    if (!total) break;
  }
  return rows;
}
function gaps(a: Legion, mix: number[], target: number) {
  const now = fieldCounts(a),
    n = sum(mix);
  const first = Math.round((target * mix[0]) / n),
    two = Math.round((target * (mix[0] + mix[1])) / n);
  return [first, two - first, target - two].map((x, i) =>
    Math.max(0, x - now[i]),
  );
}
export function refillDay(s: Game) {
  if (s.battle || s.ending || s.event) return;
  for (const a of s.legions) {
    const k = a.banner,
      p = k.refill,
      w = ongoing(s, k.enemy);
    if (
      !p ||
      !w ||
      !s.wars[k.enemy] ||
      a.review ||
      a.retreat ||
      a.wing ||
      a.routes.length ||
      a.ready > s.day ||
      a.leader < 0 ||
      k.roll?.exercise ||
      s.cities[a.city].owner !== s.side ||
      s.invasions.some((r) => r.target === a.city)
    )
      continue;
    const target = profile(s, a).target,
      n = sum(fieldCounts(a));
    if (n * 100 >= p.threshold * target) {
      p.note = "";
      continue;
    }
    if (permit(s, k.enemy, {}, true)) continue;
    const request = (msg: string) => {
      if (p.note !== msg) report(s, k.name + " · 补员请示 · " + msg);
      p.note = msg;
    };
    const needs = gaps(a, p.mix, target),
      home = depot(s, a.city);
    const veterans: { batch: Batch; count: number }[] = [];
    let old = 0;
    if (p.veterans && home >= 0) {
      for (const batch of batches(w)
        .filter((b) => b.xp >= 2500)
        .sort((a, b) => b.xp - a.xp)) {
        const count = Math.min(batch.count, needs[2], target - n - old);
        if (!count) break;
        veterans.push({ batch, count });
        needs[2] -= count;
        old += count;
      }
    }
    const rows = pool(
      s,
      a.city,
      reserveFloor(s, k.enemy, w.budget?.limits.guard ?? 0),
      true,
      needs,
      target - n - old,
    );
    const total = sum(rows.map((r) => r.count)) + old;
    const missing = needs
      .map((x, i) => (x ? ["亲军", "禁军", "城防军"][i] : ""))
      .filter(Boolean)
      .join("、");
    if (!total) {
      request(missing + "兵源不足，请在军务 · 募兵补充，或调整京师留守。");
      continue;
    }
    const order = {
      silver: Math.ceil(total / 100),
      grain: Math.ceil(total / 10),
      men: total,
      extra: total,
      guard: fromCapital(s, rows),
    };
    if (permit(s, k.enemy, order, true)) continue;
    if (s.money < order.silver || s.grain < order.grain) {
      request("库银或国粮不足，请先筹措军需。");
      continue;
    }
    if (rows.length) {
      const err = supplement(s, k.id, rows, true);
      if (err) {
        request(err);
        continue;
      }
    }
    if (old) {
      if (!rows.length) {
        a.routes = a.units.map(() => ({ origin: a.city, arrival: s.day }));
        a.departed = s.day;
      }
      const arrival = s.day + Math.max(1, travel(home, a.city));
      const xp = Math.floor(
        sum(veterans.map((v) => v.batch.xp * v.count)) / old,
      );
      recruits(s, a, old, xp);
      a.units.push({ source: home, personal: 0, count: old });
      a.routes.push({ origin: home, arrival });
      a.ready = Math.max(a.ready, arrival);
      for (const v of veterans) takeBatch(w, v.count, v.batch);
      w.enlisted += old;
    }
    charge(s, k.enemy, order);
    cash(s, "军需", order.silver);
    w.expense += order.silver;
    w.spent += order.grain;
    s.grain -= order.grain;
    p.note = "";
    report(
      s,
      k.name +
        " · 自动补入 " +
        fmt(total) +
        " 人" +
        (old ? "（含降卒老兵 " + fmt(old) + " 人）" : "") +
        "，耗银 " +
        fmt(order.silver) +
        " 两、粮 " +
        fmt(order.grain) +
        " 石，" +
        date(a.ready) +
        "会齐。",
    );
    if (n + total < target && missing)
      request(missing + "兵源不足，请在军务 · 募兵补充，或调整京师留守。");
  }
}
