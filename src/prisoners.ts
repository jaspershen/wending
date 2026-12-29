import { permit } from "./war-budget.ts";
import { type Game, type Legion, fmt, log } from "./game.ts";
import { type Conflict, remaining } from "./war.ts";
import { rankOf } from "./doctrine.ts";
import { recruits, attackBonus } from "./service-roll.ts";
import { depot } from "./regions.ts";

export type Batch = { source: string; count: number; xp: number };
type Origin = "主力" | "守军" | "出征军" | "追击残军" | "援军" | "归降州兵";
const base = {
  主力: 25,
  守军: 5,
  出征军: 15,
  追击残军: 15,
  援军: 10,
  归降州兵: 5,
};
// Freeze the formation's quality on capture. A later defeat or tech advance
// in its home country must not change the quality of soldiers already held.
export function batches(w: Conflict): Batch[] {
  const count = remaining(w);
  return w.batches ?? (count ? [{ source: "旧档未详", count, xp: 0 }] : []);
}
export function registerCaptives(
  s: Game,
  w: Conflict,
  count: number,
  source: Origin,
  rank?: number,
) {
  if (!count) return;
  const v = s.rivals.find((x) => x.id === w.enemy);
  const tier = rank ?? (v ? rankOf(v.xp) : 0);
  const field =
    source === "主力" || source === "出征军" || source === "追击残军";
  const xp =
    100 *
    (base[source] +
      Math.max(0, tier) * (field ? 10 : 5) +
      (v?.tech[field ? 0 : 1] ?? 0) * 2);
  w.batches ??= batches(w);
  const row = w.batches.find((b) => b.source === source && b.xp === xp);
  if (row) row.count += count;
  else w.batches.push({ source, count, xp });
  w.prisoners += count;
}
export function validBatches(rows: Batch[], total: number) {
  return (
    Array.isArray(rows) &&
    rows.every(
      (r) =>
        r &&
        typeof r.source === "string" &&
        (Object.hasOwn(base, r.source) || r.source === "旧档未详") &&
        Number.isSafeInteger(r.count) &&
        r.count > 0 &&
        Number.isInteger(r.xp) &&
        r.xp >= 0 &&
        r.xp <= 10000 &&
        (r.source !== "旧档未详" || r.xp === 0),
    ) &&
    new Set(rows.map((r) => r.source + "-" + r.xp)).size === rows.length &&
    rows.reduce((n, r) => n + r.count, 0) === total
  );
}
export function takeBatch(w: Conflict, n: number, only?: Batch) {
  w.batches ??= batches(w);
  for (const b of w.batches) {
    if (only && (only.source !== b.source || only.xp !== b.xp)) continue;
    const take = Math.min(b.count, n);
    b.count -= take;
    n -= take;
    if (!n) break;
  }
  w.batches = w.batches.filter((b) => b.count > 0);
}
export function canAbsorb(s: Game, a: Legion) {
  return (
    !a.wing &&
    !a.retreat &&
    !a.routes.length &&
    a.ready <= s.day &&
    a.leader >= 0 &&
    s.cities[a.city].owner === s.side &&
    depot(s, a.city) >= 0 &&
    a.banner.mission?.status !== "执行中"
  );
}
type Action = { kind: "遣散" } | { kind: "军区" | "军团"; id: number };
export function screen(
  s: Game,
  index: number,
  source: string,
  xp: number,
  n: number,
  action: Action,
) {
  const w = s.conflicts[index],
    b = w && batches(w).find((b) => b.source === source && b.xp === xp);
  if (
    !w ||
    !b ||
    !Number.isSafeInteger(n) ||
    n <= 0 ||
    n > b.count ||
    n > remaining(w) ||
    s.battle ||
    s.ending ||
    s.event
  )
    return "请核对待处置的降卒";
  const msg = source + " " + fmt(n) + " 人";
  if (action.kind === "遣散") {
    takeBatch(w, n, b);
    w.freed += n;
    log(s, "遣散" + msg + "，放归乡里。");
  } else if (action.kind === "军团") {
    const a = s.legions.find((x) => x.banner.id === action.id);
    if (!a || !canAbsorb(s, a)) return "请选择已驻定且未奉命出征的军团";
    const denial = permit(s, a.banner.enemy, { men: n });
    if (denial) return denial;
    const home = depot(s, a.city);
    recruits(s, a, n, b.xp);
    const unit = a.units.find((u) => u.source === home && !u.guests?.length);
    if (unit) unit.count += n;
    else a.units.push({ source: home, personal: 0, count: n });
    takeBatch(w, n, b);
    w.enlisted += n;
    log(
      s,
      a.banner.name +
        "收编" +
        msg +
        "，按城防军计饷，军团进攻加成现为 " +
        attackBonus(a.banner.roll!.xp) +
        "%。",
    );
  } else if (action.kind === "军区") {
    const id = action.id;
    if (
      !Number.isInteger(id) ||
      s.cities[id]?.owner !== s.side ||
      depot(s, id) !== id
    )
      return "请选择己方大营";
    takeBatch(w, n, b);
    s.cities[id].guards += n;
    w.enlisted += n;
    log(s, s.cities[id].name + "补入" + msg + "，按普通城防军重新编练。");
  } else return "请选择处置方式";
  return "";
}
