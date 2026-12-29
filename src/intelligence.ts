import { observeCity } from "./border-watch.ts";
import { realmName } from "./foreign.ts";
import { cash as postCash } from "./accounts.ts";
import {
  clamp,
  date,
  fmt,
  log,
  raidStrength,
  travel,
  type Game,
} from "./game.ts";
import {
  activeIntel,
  duration,
  operations,
  personal,
  slots,
  type Target,
  type Operation,
} from "./intel-state.ts";
import { service, sovereigns, rivalFor } from "./command.ts";
import { prestige, rejoin } from "./captivity.ts";
import { enemyRelief } from "./opposition.ts";
import { courtSeat } from "./war.ts";
import { mobilize, strengthOf } from "./invasions.ts";

export const plans: Record<
  Operation,
  { cost: number; days: number; base: number; description: string }
> = {
  刺探军情: {
    cost: 180,
    days: 2,
    base: 85,
    description:
      "查探守将、援军来源及来袭方向。得手当日核实该州守军，30 日内对该国其他行动成功率加 15 个百分点，多城不叠加。",
  },
  破坏粮道: {
    cost: 450,
    days: 4,
    base: 65,
    description:
      "仅限交战国。30 日内攻打该城，邻城援军减半，守军反击减弱 20%。议和后失效。",
  },
  反间计: {
    cost: 380,
    days: 5,
    base: 68,
    description:
      "以假信离间君臣。敌将忠诚降低 15，30 日内不得领兵，可趁机策反。",
  },
  策反敌将: {
    cost: 800,
    days: 7,
    base: 55,
    description:
      "密邀敌将归附。得手后可直接任命或出征，初始忠诚 55，不带原部。",
  },
};
const cityId = (s: Game, key: string) =>
  s.cities.findIndex((c) => c.id === key);
const officerId = (s: Game, key: string) =>
  s.officers.findIndex((o) => o.id === key);
export function engaged(s: Game, name: string) {
  return (
    [...s.fronts, ...s.defenses, ...(s.battle ? [s.battle] : [])].some(
      (b) =>
        !b.outcome &&
        (b.rival === name ||
          b.clash?.deputy === name ||
          b.assault?.leader === name ||
          b.assault?.deputy === name),
    ) ||
    s.rivals.some((v) => v.host?.leader === name || v.host?.deputy === name) ||
    s.invasions.some((r) => r.leader === name || r.deputy === name)
  );
}
export function candidates(s: Game, enemy: number) {
  return s.officers.flatMap((o, i) =>
    i > 0 &&
    enemy !== s.side &&
    o.id !== sovereigns[enemy] &&
    service(s, i) === enemy
      ? [i]
      : [],
  );
}
function unavailable(s: Game, r: Target) {
  if (r.enemy === s.side || !s.cities.some((c) => c.owner === r.enemy))
    return "目标势力已变";
  if (personal(r.kind)) {
    if (!r.target) return "无合适的将领";
    if (!candidates(s, r.enemy).includes(officerId(s, r.target)))
      return "此将已不在该国任职";
    if (engaged(s, r.target)) return "此将正在领兵，无法接触";
  } else if (s.cities[cityId(s, r.target)]?.owner !== r.enemy)
    return "目标州城已经易主";
  if (r.kind === "破坏粮道" && !s.wars[r.enemy]) return "须先与该国交战";
  return "";
}
export function estimate(s: Game, r: Target) {
  const p = plans[r.kind],
    per = personal(r.kind);
  const i = per ? courtSeat(s, r.enemy) : cityId(s, r.target);
  const distance = i < 0 ? 1 : travel(s.hq, i);
  const loyal = per ? (s.officers[officerId(s, r.target)]?.loyal ?? 0) : 0;
  const network =
    r.kind !== "刺探军情" && activeIntel(s, "刺探军情", r.enemy) ? 15 : 0;
  const alert = s.intel.alerts.some(
    (a) => a.enemy === r.enemy && a.until > s.day,
  )
    ? 15
    : 0;
  const resistance =
    r.kind === "策反敌将"
      ? Math.round((loyal - 45) * 0.8)
      : per
        ? Math.round((loyal - 55) * 0.4)
        : 0;
  const chance = clamp(
    Math.round(
      p.base +
        (s.glory - prestige(s, r.enemy)) * 0.25 -
        resistance +
        network -
        alert,
    ),
    5,
    95,
  );
  const days = p.days + Math.ceil(distance / 2);
  const error =
    unavailable(s, r) ||
    (s.ending || s.event || s.battle
      ? "请先处理当前事务"
      : s.intel.orders.length >= slots
        ? "密探均已派出"
        : s.intel.orders.some(
              (o) =>
                o.enemy === r.enemy &&
                (per
                  ? personal(o.kind) && o.target === r.target
                  : o.kind === r.kind && o.target === r.target),
            )
          ? "已有密探前往"
          : activeIntel(s, r.kind, r.enemy, r.target)
            ? "计策仍在生效"
            : !s.points
              ? "本旬政令已用尽"
              : s.money < p.cost
                ? "库银不足"
                : "");
  return { cost: p.cost, days, chance, error, alert, network };
}
export function dispatch(
  s: Game,
  r: Target,
  random: () => number = Math.random,
) {
  if (!operations.includes(r.kind)) return "无此计策";
  const { cost, days, chance, error } = estimate(s, r);
  if (error) return error;
  postCash(s, "外交军情", cost);
  s.points--;
  const { kind, enemy, target } = r;
  s.intel.orders.push({
    kind,
    enemy,
    target,
    sent: s.day,
    due: s.day + days,
    chance,
    roll: Math.floor(random() * 100),
  });
  log(
    s,
    "密令 · " +
      kind +
      "，目标" +
      realmName(s, enemy) +
      target +
      "，支出 " +
      cost +
      " 两。",
  );
  return "";
}
function scout(s: Game, r: Target) {
  const i = cityId(s, r.target),
    c = s.cities[i],
    relief = enemyRelief(s, i),
    leader = rivalFor(s, r.enemy, i);
  const lines = [
    c.name +
      "守军 " +
      fmt(c.guards) +
      " 人，城防 " +
      c.wall +
      "，预计由" +
      (leader || "偏将") +
      "迎战。",
    relief.total
      ? "预计驰援 " +
        fmt(relief.total) +
        " 人，来自" +
        relief.sources
          .map((x) => s.cities[x.city].name + " " + fmt(x.count))
          .join("、") +
        "。"
      : "暂无可调援军。",
  ];
  const march = s.invasions.filter((a) => a.owner === r.enemy);
  if (march.length)
    lines.push(
      ...march.map(
        (a) =>
          a.leader +
          "已从" +
          s.cities[a.origin].name +
          "出兵 " +
          fmt(strengthOf(a)) +
          " 人，预计" +
          date(a.arrival) +
          "抵达" +
          s.cities[a.target].name +
          "。",
      ),
    );
  else if (s.regional && s.nextRaid > s.day + 10) {
    // Mobilization deducts garrisons. Run the forecast only on a private snapshot.
    const orders = mobilize(
      structuredClone(s),
      s.nextRaid,
      raidStrength(s.nextRaid, s.difficulty),
    ).filter((a) => a.owner === r.enemy);
    lines.push(
      orders.length
        ? "据现有布防推演，" +
            orders
              .map(
                (a) =>
                  (a.leader || "偏将") +
                  "或率 " +
                  fmt(strengthOf(a)) +
                  " 人自" +
                  s.cities[a.origin].name +
                  "攻" +
                  s.cities[a.target].name,
              )
              .join("；") +
            "，可能于" +
            date(s.nextRaid) +
            "抵达。军情随布防而变。"
        : "据现有布防推演，该国下轮暂无进犯迹象。",
    );
  }
  return lines.join("\n");
}
function execute(s: Game, r: Target) {
  const { enemy, kind, target } = r,
    z = s.intel,
    until = s.day + duration;
  const i = officerId(s, target),
    o = s.officers[i];
  if (kind === "策反敌将") {
    rejoin(s, i);
    o.hired = true;
    o.loyal = 55;
    z.effects = z.effects.filter(
      (x) => x.kind !== "反间计" || x.target !== target,
    );
    return (
      o.name +
      "已归附，统率 " +
      o.skill +
      "，忠诚 55，可任命为军区将领或随军出征。"
    );
  }
  z.effects.unshift({ enemy, kind, target, until });
  if (kind === "刺探军情") observeCity(s, cityId(s, target));
  if (kind === "刺探军情")
    return (
      scout(s, r) +
      "\n" +
      date(until) +
      "前对该国其余行动成功率加 15 个百分点。"
    );
  if (kind === "反间计") {
    const old = o.loyal;
    o.loyal = clamp(old - 15);
    return (
      o.name +
      "受疑，忠诚 " +
      old +
      " → " +
      o.loyal +
      "。" +
      date(until) +
      "前停职，可乘机策反。"
    );
  }
  return (
    target +
    "粮运受阻。" +
    date(until) +
    "前，邻城援军减半，守军反击减弱 20%。议和后失效。"
  );
}
function record(
  s: Game,
  r: Target,
  outcome: "得手" | "失手" | "撤回",
  detail: string,
) {
  const z = s.intel,
    { enemy, kind, target } = r;
  z.reports.unshift({ kind, enemy, target, day: s.day, outcome, detail });
  z.reports.length = Math.min(30, z.reports.length);
  z.unread = Math.min(z.reports.length, z.unread + 1);
  log(
    s,
    "密报 · " +
      realmName(s, enemy) +
      " · " +
      target +
      " · " +
      kind +
      outcome +
      "。",
  );
}
export function recall(s: Game, r: Target) {
  const z = s.intel,
    i = z.orders.findIndex(
      (o) => o.kind === r.kind && o.enemy === r.enemy && o.target === r.target,
    );
  if (i < 0) return "密令已结";
  z.orders.splice(i, 1);
  record(s, r, "撤回", "奉命撤回，已用经费不退。");
  return "";
}
export function processIntel(s: Game) {
  const z = s.intel;
  z.alerts = z.alerts.filter((a) => a.until > s.day);
  z.effects = z.effects.filter(
    (x) =>
      x.until > s.day &&
      (x.kind === "反间计"
        ? service(s, officerId(s, x.target)) === x.enemy
        : x.kind === "破坏粮道"
          ? s.wars[x.enemy] && s.cities[cityId(s, x.target)]?.owner === x.enemy
          : s.cities.some((c) => c.owner === x.enemy)),
  );
  const due = z.orders.filter((r) => r.due <= s.day);
  z.orders = z.orders.filter((r) => r.due > s.day);
  for (const r of due) {
    const reason = unavailable(s, r);
    if (reason) record(s, r, "撤回", reason + "，密探撤回，已用经费不退。");
    else if (r.roll < r.chance) record(s, r, "得手", execute(s, r));
    else {
      const until = s.day + duration;
      z.alerts = z.alerts.filter((x) => x.enemy !== r.enemy);
      z.alerts.push({ enemy: r.enemy, until });
      record(
        s,
        r,
        "失手",
        "密探行迹暴露。" +
          date(until) +
          "前，对该国新派行动成功率降低 15 个百分点。",
      );
    }
  }
}
