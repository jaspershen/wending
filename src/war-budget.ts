import {
  type Game,
  type Contingent,
  army,
  capital,
  station,
  sum,
  fieldCounts,
  isAid,
  moveCount,
  isFront,
  pendingCount,
  report,
  fmt,
  log,
} from "./game.ts";
import { ongoing, type Conflict } from "./war.ts";
import { realmName } from "./foreign.ts";

export const standard = {
  silver: 50000,
  grain: 400000,
  men: 200000,
  extra: 50000,
  guard: 30000,
  losses: 40000,
  days: 360,
};
export type Ceiling = typeof standard;
export type Budget = {
  limits: Ceiling;
  since: number;
  before: number;
  silver: number;
  grain: number;
  extra: number;
  hold: string;
  request?: Ceiling;
};
const nat = (n: number) => Number.isSafeInteger(n) && n >= 0 && n <= 1e9;
export function validLimits(l: Ceiling) {
  return (
    !!l &&
    (Object.keys(standard) as (keyof Ceiling)[]).every((k) => nat(l[k])) &&
    l.days >= 1 &&
    l.days <= 3600 &&
    l.men >= 1000 &&
    l.losses > 0
  );
}
export function validBudget(s: Game, w: Conflict) {
  const b = w.budget;
  return (
    b === undefined ||
    (!!b &&
      validLimits(b.limits) &&
      nat(b.since) &&
      b.since >= w.started &&
      b.since <= (w.result ? w.ended : s.day) &&
      nat(b.before) &&
      typeof b.hold === "string" &&
      b.hold.length <= 160 &&
      (b.request === undefined || (!!b.hold && validLimits(b.request))) &&
      (["silver", "grain", "extra"] as const).every(
        (k) => nat(b[k]) && b[k] <= b.limits[k],
      ))
  );
}
export function capitalGuard(s: Game) {
  const c = s.cities[capital(s)];
  return army(s) + (c ? c.royal + c.imperial + c.guards : 0);
}
export function fromCapital(s: Game, rows: Contingent[]) {
  const i = capital(s);
  return sum(rows.map((r) => (station(s, r.source) === i ? r.count : 0)));
}
export function committed(s: Game, enemy: number) {
  const battle = s.battle;
  const fronts =
    battle && isFront(battle) && !battle.outcome && !battle.defense
      ? [...s.fronts, battle]
      : s.fronts;
  const active = fronts.filter(
    (f) => (f.banner?.enemy ?? s.cities[f.target].owner) === enemy,
  );
  return (
    sum(
      s.legions.map((a) =>
        a.banner.enemy === enemy ? sum(fieldCounts(a)) : 0,
      ),
    ) +
    sum(active.map((f) => sum(f.ours) + pendingCount(f))) +
    sum(
      s.moves.map((m) =>
        isAid(m) && active.some((b) => b.target === m.target)
          ? moveCount(m)
          : 0,
      ),
    )
  );
}
export function grainUsed(s: Game, w: Conflict) {
  const active = s.fronts.filter(
    (f) => (f.banner?.enemy ?? s.cities[f.target].owner) === w.enemy,
  );
  return w.spent + sum(active.map((f) => f.spent));
}
export function reserveFloor(s: Game, enemy: number, minimum: number) {
  return s.conflicts.reduce(
    (n, w) =>
      !w.result && w.enemy !== enemy && w.budget
        ? Math.max(n, w.budget.limits.guard)
        : n,
    minimum,
  );
}
function casualties(s: Game, w: Conflict) {
  const b = s.battle;
  const live =
    b && !b.outcome
      ? [...s.fronts, ...s.defenses, b]
      : [...s.fronts, ...s.defenses];
  return (
    w.ours +
    sum(
      live.map((f) =>
        (f.assault?.owner ??
          (isFront(f) ? f.banner?.enemy : undefined) ??
          s.cities[f.target]?.owner) === w.enemy
          ? Math.max(0, f.start - sum(f.ours))
          : 0,
      ),
    )
  );
}
export function usage(s: Game, w: Conflict) {
  const b = w.budget;
  return {
    silver: b?.silver ?? 0,
    grain: b?.grain ?? 0,
    extra: b?.extra ?? 0,
    guard: capitalGuard(s),
    men: committed(s, w.enemy),
    days: b ? s.day - b.since : 0,
    losses: b ? Math.max(0, casualties(s, w) - b.before) : 0,
  };
}
type Order = Partial<
  Pick<Ceiling, "grain" | "silver" | "men" | "guard" | "extra">
>;
export function checkBudget(s: Game, w: Conflict, l: Ceiling, o: Order = {}) {
  if (!validLimits(l))
    return "请核对授权，期限为 1 至 3,600 日，兵力至少一千，伤亡上限须大于零";
  const u = usage(s, w);
  if (u.days >= l.days) return "已满 " + l.days + " 日，请延长期限";
  if (u.losses >= l.losses)
    return "折损已达 " + fmt(u.losses) + " 人，请调整伤亡上限或撤军";
  const floor = o.guard ? reserveFloor(s, w.enemy, l.guard) : l.guard;
  if (u.guard - (o.guard ?? 0) < floor)
    return "京师留守不足 " + fmt(floor) + " 人，请调兵回京或下调底线";
  for (const [k, title, unit] of [
    ["men", "参战", "人"],
    ["extra", "自动补员", "人"],
    ["grain", "发粮", "石"],
    ["silver", "用银", "两"],
  ] as const) {
    const n = u[k] + (o[k] ?? 0);
    if (n > l[k])
      return (
        title +
        "需 " +
        fmt(n) +
        " " +
        unit +
        "，超额 " +
        fmt(n - l[k]) +
        " " +
        unit
      );
  }
  return "";
}
export function authorize(s: Game, enemy: number, l: Ceiling) {
  const w = ongoing(s, enemy);
  if (!w || !s.wars[enemy] || s.battle || s.event || s.ending)
    return "请先确认交战对象";
  const err = checkBudget(s, w, l);
  if (err) return err;
  w.budget = {
    since: s.day,
    before: casualties(s, w),
    silver: 0,
    grain: 0,
    extra: 0,
    ...w.budget,
    limits: { ...l },
    hold: "",
  };
  delete w.budget.request;
  log(
    s,
    realmName(s, enemy) +
      "战役 · 核准授权，期限共 " +
      l.days +
      " 日，限银 " +
      fmt(l.silver) +
      " 两、粮 " +
      fmt(l.grain) +
      " 石。",
  );
  return "";
}
export function suspend(s: Game, enemy: number) {
  const b = ongoing(s, enemy)?.budget;
  if (!b) return "尚未授权";
  delete b.request;
  b.hold = "奉旨暂停";
  log(s, realmName(s, enemy) + "战役暂停，交战及在途部队按原令行动。");
  return "";
}
// A hold never interrupts a battle, withdrawal or delivery already under way.
export function permit(s: Game, enemy: number, o: Order = {}, ask = false) {
  const w = ongoing(s, enemy),
    b = w?.budget;
  if (!w || !b) {
    if (o.guard && capitalGuard(s) - o.guard < reserveFloor(s, enemy, 0))
      return "须保留其他战役核定的京师守军";
    return "";
  }
  if (b.hold) return b.hold + " · 请至战役筹划复核";
  const err = checkBudget(s, w, b.limits, o);
  if (ask && err) {
    b.hold = err;
    // Quote all exceeded amounts together. Never suggest lowering the capital floor.
    const u = usage(s, w),
      next = { ...b.limits };
    for (const k of ["silver", "grain", "men", "extra"] as const)
      next[k] = Math.max(next[k], u[k] + (o[k] ?? 0));
    if (u.losses >= next.losses) next.losses = u.losses + 1000;
    if (u.days >= next.days) next.days = Math.min(3600, u.days + 30);
    if (validLimits(next) && !checkBudget(s, w, next, o)) b.request = next;
    report(
      s,
      realmName(s, enemy) +
        "战役请示 · " +
        err +
        "。已暂停后续调拨及出击，请至军务 · 战役筹划批复。",
    );
  }
  return err;
}
export function charge(s: Game, enemy: number, o: Order) {
  const b = ongoing(s, enemy)?.budget;
  if (!b) return;
  b.silver += o.silver ?? 0;
  b.grain += o.grain ?? 0;
  b.extra += o.extra ?? 0;
}
export function reviewBudgets(s: Game) {
  for (const w of s.conflicts)
    if (!w.result && w.budget && !w.budget.hold) permit(s, w.enemy, {}, true);
}
