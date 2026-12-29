import { forage, distribute } from "./arms.ts";
import { forecast, titleOf } from "./encounter.ts";
import {
  type Game,
  available,
  stagingSites,
  musterPlan,
  declareWar,
  combatRating,
  clamp,
  sum,
  travel,
  capital,
  log,
  staffError,
  fmt,
  links,
} from "./game.ts";
import { commissionMission, type Mandate } from "./strategy.ts";
import { activeIntel } from "./intel-state.ts";
import { enemyField, strengthOf } from "./invasions.ts";
import { general } from "./ratings.ts";
import { speakers } from "./special.ts";
import { issue, roadTo } from "./supply.ts";
import { patron } from "./patronage.ts";
import { ongoing, courtSeat, begin } from "./war.ts";
import {
  type Ceiling,
  capitalGuard,
  reserveFloor,
  checkBudget,
  fromCapital,
  authorize,
  standard,
} from "./war-budget.ts";
import { pool, configure } from "./replacement.ts";

export type Draft = {
  enemy: number;
  site: number;
  leader: number;
  deputy: number;
  count: number;
  nearby: boolean;
  goal: Mandate["goal"];
  limits: Ceiling;
  threshold: number;
  veterans: boolean;
};
const round = (n: number) => Math.ceil(n / 1000) * 1000;
export function candidates(s: Game) {
  return s.officers
    .flatMap((_, i) => (i > 0 && available(s, i) ? [i] : []))
    .sort((a, b) => general(s, b).attack - general(s, a).attack);
}
export function reconnaissance(s: Game, enemy: number) {
  const towns = s.cities.filter((c) => c.owner === enemy);
  const intel = !!activeIntel(s, "刺探军情", enemy);
  const field = enemyField(s, enemy);
  const troops = sum(towns.map((c) => c.guards)) + field;
  const spread = intel ? 0.05 : 0.25;
  const band = (n: number) =>
    n
      ? fmt(Math.floor((n * (1 - spread)) / 100) * 100) +
        "–" +
        fmt(Math.ceil((n * (1 + spread)) / 100) * 100)
      : "未见集结";
  const allies = s.world.relations
    .flatMap((p) =>
      p.kind === "结盟" && (p.a === enemy || p.b === enemy)
        ? [p.a === enemy ? p.b : p.a]
        : [],
    )
    .filter((i) => i !== s.side);
  const lord = patron(s, enemy)?.a;
  if (lord !== undefined && lord !== s.side && !allies.includes(lord))
    allies.push(lord);
  const risk =
    allies.length || s.league.threat >= 70
      ? "高"
      : s.league.threat >= 35 || s.wars.some((x, i) => x && i !== enemy)
        ? "中"
        : "低";
  const advised = round(
    Math.max(
      8000,
      Math.min(
        180000,
        (troops * 0.74 + towns.length * 470 + field * 0.25) *
          [0.82, 1, 1.28][s.difficulty],
      ),
    ),
  );
  return {
    towns: towns.length,
    intel,
    field: band(field),
    troops: band(troops),
    risk,
    allies,
    advised,
  };
}
export function draft(s: Game, enemy: number): Draft {
  const sites = stagingSites(s, enemy),
    seat = courtSeat(s, enemy);
  const guard = Math.min(standard.guard, capitalGuard(s));
  const limits = ongoing(s, enemy)?.budget?.limits ?? { ...standard, guard };
  return {
    enemy,
    site:
      sites.sort(
        (a, b) =>
          travel(a, seat < 0 ? capital(s) : seat) -
          travel(b, seat < 0 ? capital(s) : seat),
      )[0] ?? -1,
    leader: candidates(s)[0] ?? -1,
    deputy: -1,
    count: reconnaissance(s, enemy).advised,
    nearby: false,
    goal: "攻灭",
    limits: { ...limits },
    threshold: 0,
    veterans: false,
  };
}
export function estimate(s: Game, d: Draft) {
  const { enemy, leader, site, count, limits: l } = d;
  const info = reconnaissance(s, enemy);
  const ready = stagingSites(s, enemy).includes(site);
  const ok = Number.isSafeInteger(count) && count >= 1000 && count <= 10000000;
  const rows =
    ready && ok
      ? pool(
          s,
          site,
          reserveFloor(s, enemy, Number.isFinite(l.guard) ? l.guard : 0),
          d.nearby,
          [count, count, count],
          count,
        )
      : [];
  const plan = musterPlan(s, site, rows);
  const gather = Math.max(0, ...plan.routes.map((r) => r.arrival - s.day));
  const chief =
    leader > 0 && s.officers[leader] ? general(s, leader).attack : 0;
  const power =
    plan.total *
    Math.sqrt(combatRating(plan.counts) / 100) *
    (0.62 + chief / 175 + (d.deputy > 0 ? 0.04 : 0));
  const seat = courtSeat(s, enemy);
  const distance = seat >= 0 && ready ? travel(site, seat) : 1;
  const stages =
    d.goal === "连取三州"
      ? Math.min(3, info.towns)
      : d.goal === "夺都"
        ? Math.min(info.towns, Math.max(1, Math.ceil(distance / 2)))
        : info.towns;
  const resistance =
    info.advised *
    (0.78 + (0.56 * stages) / Math.max(1, info.towns)) *
    (info.risk === "高" ? 1.22 : info.risk === "中" ? 1.1 : 1);
  const ratio = power / Math.max(1, resistance);
  const chance = power
    ? clamp(Math.round((100 * ratio ** 1.6) / (1 + ratio ** 1.6)), 3, 96)
    : 0;
  const days =
    gather + Math.ceil(stages * (6 + 6 / Math.max(0.55, ratio)) + distance);
  const reserve = round(0.2 * plan.total);
  const loss = Math.min(
    0.85,
    (0.06 + Math.sqrt(stages) * 0.045) / Math.max(0.55, ratio),
  );
  const margin = info.intel ? 0.2 : 0.45;
  const low = Math.floor(plan.total * loss * (1 - margin)),
    high = Math.ceil(plan.total * Math.min(1, loss * (1 + margin)));
  const border = ready
    ? links[site].filter((i) => s.cities[i].owner === enemy)
    : [];
  const roads = border.map((i) => roadTo(s, i).days).filter(Boolean);
  const route = roads.length ? Math.min(...roads) : 0;
  const main = border.length ? forecast(s, enemy, border[0]) : undefined;
  const host = main
    ? titleOf(enemy) +
      " · " +
      (Math.round(strengthOf(main) / 1000) * 1000).toLocaleString("en-US") +
      " 人左右"
    : "";
  const daily =
    2 *
    Math.ceil((plan.total * forage(distribute(plan.counts, s.arms))) / 18500);
  const convoys =
    daily *
    Math.max(
      6,
      route + 2,
      Math.ceil((days - gather) / Math.max(stages, 1) - 7),
    );
  const grain = plan.total
    ? Math.ceil(
        stages *
          (issue(plan.total) + convoys * (1 + Math.min(0.2, 0.02 * route))) +
          (d.threshold ? high / 10 : 0),
      )
    : 0;
  const silver = 480 * stages + (d.threshold ? Math.ceil(high / 100) : 0);
  const guard = fromCapital(s, rows);
  const staff = {
    name: "第" + s.nextLegion + "军团",
    deputies: d.deputy < 0 ? [] : [d.deputy],
    generals: [],
  };
  const error = !s.regional
    ? "请先设立军区"
    : !ready
      ? "暂无接壤的集结地"
      : s.truce[enemy] > s.day
        ? "停战期内不能发兵"
        : !ok
          ? "请填写至少一千人的整数兵力"
          : plan.total < count
            ? "扣除京师留守及受袭军区后，兵源不足"
            : plan.error ||
              (leader <= 0 ? "请选择主将" : staffError(s, leader, staff)) ||
              (d.goal === "夺都" && seat < 0 ? "敌君已被俘" : "") ||
              (!Number.isInteger(d.threshold) ||
              d.threshold < 0 ||
              d.threshold > 100
                ? "补员阈值无效"
                : "") ||
              checkBudget(
                s,
                ongoing(s, enemy) ?? begin(enemy, s.day, info.towns),
                l,
                { men: count, guard },
              );
  return {
    info,
    host,
    route,
    staff,
    rows,
    plan,
    gather,
    days,
    reserve,
    low,
    high,
    grain,
    silver,
    chance,
    error,
    border,
    remaining: capitalGuard(s) - guard,
  };
}
export function launch(s: Game, d: Draft) {
  if (s.ending || s.battle || s.event) return "请先处理当前事务";
  if (ongoing(s, d.enemy)?.budget?.hold) return "请先恢复战役";
  const q = estimate(s, d);
  if (q.error) return q.error;
  // A declaration can call in a protector. Commit only after every order succeeds.
  const g = structuredClone(s);
  const err =
    (!g.wars[d.enemy] && declareWar(g, d.enemy)) ||
    authorize(g, d.enemy, d.limits) ||
    commissionMission(g, d.enemy, d.site, d.leader, q.staff, q.rows, {
      goal: d.goal,
      days: 0,
      interval: 10,
    }) ||
    configure(g, g.legions.at(-1)!.banner.id, d.threshold, d.veterans);
  if (err) return err;
  log(
    g,
    "御批战役 · " +
      g.officers[d.leader].name +
      "奉命" +
      d.goal +
      "，每十日奏报。",
  );
  Object.assign(s, g);
  return "";
}
export function conference(s: Game, d: Draft) {
  const speak = speakers(s),
    q = reconnaissance(s, d.enemy);
  function advice(
    seat: string,
    title: string,
    reason: string,
    changes: Partial<Draft>,
  ) {
    return { who: speak(seat), title, reason, changes };
  }
  return [
    advice(
      "枢密使",
      "集中主力",
      "先调禁军，扩军两成。缺员逾一成即补，宜备足钱粮。",
      {
        goal: "攻灭",
        nearby: false,
        count: round(q.advised * 1.2),
        threshold: 90,
      },
    ),
    advice("宰相", "先夺京师", "缩短纵深，先争敌都。敌国仍有可能迁都抵抗。", {
      goal: "夺都",
      count: q.advised,
      nearby: false,
    }),
    advice("御史中丞", "沿边蚕食", "就近调兵，取三州即止，保留后续兵力。", {
      goal: "连取三州",
      nearby: true,
      count: round(q.advised * 0.7),
      threshold: 75,
    }),
    advice(
      "翰林学士",
      "留重兵守京",
      "先守京畿，留守底线提高至现有京兵的六成。",
      {
        goal: "连取三州",
        count: round(q.advised * 0.6),
        nearby: true,
        limits: {
          ...d.limits,
          guard: Math.max(d.limits.guard, Math.ceil(capitalGuard(s) * 0.6)),
        },
      },
    ),
    advice(
      "三司使",
      "暂缓出兵",
      "现有白银 " +
        fmt(s.money) +
        " 两、国粮 " +
        fmt(s.grain) +
        " 石。先行筹措，以免断供。",
      {},
    ),
  ];
}
