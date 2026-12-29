import {
  type Game,
  capital,
  travel,
  report,
  check,
  clamp,
  fmt,
} from "./game.ts";
import { type Bond, record as dispatch, tribute, bond } from "./embassy.ts";
import { type Ties, newTies, rates } from "./vassal-state.ts";
import { cash } from "./accounts.ts";
import { realmName, monarch } from "./foreign.ts";
import { court, minor } from "./foreign-state.ts";
import { conflict } from "./schism-state.ts";
import { courtSeat } from "./war.ts";
import { rulerHeld } from "./captivity.ts";
import { peace } from "./world.ts";
import { acceptLand } from "./events.ts";

export function warsOf(s: Game, id: number) {
  return s.world.relations.filter(
    (r) => r.kind === "交战" && (r.a === id || r.b === id),
  );
}
export function stage(t: Ties, day: number) {
  return t.command >= 0
    ? "交出兵权"
    : t.guard
      ? t.guard.arrival > day
        ? "禁军在途"
        : "接受驻军"
      : "称臣纳贡";
}
const troubled = (s: Game, id: number) =>
  !!conflict(s, id) ||
  s.schisms.warnings.some((w) => w.origin === id) ||
  !!court(s, id)?.crisis;
function announce(s: Game, id: number, text: string, urgent = false) {
  const msg = realmName(s, id) + " · " + text;
  dispatch(s, msg);
  if (urgent) report(s, msg + " 详见「外交 → 附庸与纳土」。");
}
export function recall(s: Game, p: Bond) {
  const t = p.ties,
    d = t?.guard;
  if (!t || !d) return 0;
  s.regular += d.men;
  t.guard = null;
  t.command = -1;
  return d.men;
}
export function withdraw(s: Game, p: Bond, why: string) {
  const men = recall(s, p);
  if (men)
    announce(
      s,
      p.realm,
      why + "，驻外禁军 " + fmt(men) + " 人撤回京师。",
      true,
    );
}
export function changes(s: Game, id: number, t: Ties) {
  const c = court(s, id);
  const protectedSeat = !!t.guard && t.guard.arrival <= s.day;
  const tributeMood =
    t.rate === 0 ? 7 : t.rate === 50 ? 4 : t.rate === 125 ? -8 : 1;
  const prestige = s.glory >= 70 ? 2 : s.glory < 40 ? -3 : 0;
  const tension = troubled(s, id)
    ? -6
    : warsOf(s, id).length && !protectedSeat
      ? -3
      : 0;
  const courtMood = c && c.power[2] >= 45 ? -2 : c && c.power[1] >= 45 ? 1 : 0;
  const trust =
    tributeMood + prestige + tension + courtMood + (protectedSeat ? 1 : 0);
  const integration =
    1 +
    (protectedSeat ? 5 : 0) +
    (t.command >= 0 ? 4 : 0) +
    (c && minor(s, c) ? 1 : 0);
  return { trust, integration };
}
// Run once per day after settling the previous month's tribute. Never replay missed months on import.
export function clientDay(s: Game, p: Bond) {
  if (p.kind !== "附庸" || s.side !== 7 || p.until <= s.day) return;
  const t = (p.ties ??= newTies()),
    id = p.realm;
  if (t.guard?.arrival === s.day)
    announce(
      s,
      id,
      "驻外禁军抵达" + s.cities[t.guard.seat].name + "，开始协防。",
    );
  if (s.day % 30 === 0 && s.day > p.since && t.last !== s.day) {
    const d = changes(s, id, t);
    t.trust = clamp(t.trust + d.trust);
    t.integration = clamp(t.integration + d.integration);
    t.last = s.day;
  }
  if (t.trust >= 30) t.ultimatum = -1;
  if (t.trust < 20 && t.ultimatum < 0) {
    t.ultimatum = s.day + 30;
    announce(s, id, "归心低于 20，扬言脱离宗主。三十日内须恢复至 30。", true);
  }
  if (t.ultimatum >= 0 && s.day >= t.ultimatum) {
    withdraw(s, p, "附庸离叛");
    if (s.truce[id] === p.until) s.truce[id] = s.day + 30;
    s.embassy.pacts = s.embassy.pacts.filter((x) => x !== p);
    announce(s, id, "拒绝再贡，脱离宗主。两国暂不交兵。", true);
    return;
  }
  if (p.until - s.day === 60)
    announce(s, id, "附庸之约尚余六十日，可议续约。", true);
}
export const actions = [
  "核定贡额",
  "赐金安抚",
  "互市兴学",
  "派驻禁军",
  "撤回禁军",
  "接掌兵权",
  "调停外战",
  "续约一年",
  "接纳国土",
] as const;
export type Order = {
  id: number;
  kind: (typeof actions)[number];
  value?: number;
};
export function estimate(s: Game, o: Order) {
  const { id, kind: k, value: v = 0 } = o,
    p = bond(s, id),
    t = p?.ties ?? newTies();
  const towns = s.cities.filter((c) => c.owner === id);
  const n = towns.length,
    men = towns.reduce((a, c) => a + c.guards, 0);
  const seat = courtSeat(s, id),
    home = capital(s);
  const days = seat >= 0 && home >= 0 ? travel(home, seat) : 0;
  const wars = warsOf(s, id);
  let cost = 0,
    grain = 0,
    error = "",
    detail = "";
  const unstable = troubled(s, id);
  const wait = (until: number) =>
    s.day >= until ? "" : "还需 " + (until - s.day) + " 日";
  const g = t.guard;
  switch (k) {
    case "核定贡额":
      detail =
        "下月起月贡 " +
        fmt(Math.floor((Math.min(500, 40 * n) * v) / 100)) +
        " 两。每三十日可调整一次。";
      error = !rates.includes(v)
        ? "贡额无效"
        : v === t.rate
          ? "已执行此贡额"
          : wait(t.rateDay);
      break;
    case "赐金安抚":
      cost = 500;
      detail = "归心 +15。与互市兴学共用三十日间隔。";
      error = t.trust >= 100 ? "归心已满" : wait(t.next);
      break;
    case "互市兴学":
      cost = 650;
      grain = 500;
      detail = "归心 +6，融合 +15。与赐金安抚共用三十日间隔。";
      error =
        t.trust >= 100 && t.integration >= 100
          ? "归心、融合已满"
          : wait(t.next);
      break;
    case "派驻禁军":
      cost = Math.ceil(v / 10);
      grain = Math.ceil((v * days) / 100);
      detail =
        "从京师调 " +
        fmt(v) +
        " 名中央禁军，" +
        days +
        " 日抵达" +
        (s.cities[seat]?.name ?? "行都") +
        "。按原编制计饷耗粮，参与守城并承担战损。";
      error = g
        ? "已有驻军"
        : ![2000, 5000, 10000].includes(v)
          ? "兵力无效"
          : !days
            ? "无可达驻地"
            : t.trust < 55
              ? "归心须达 55"
              : s.regular < v
                ? "京师留守禁军不足"
                : p && s.day + days >= p.until
                  ? "约期不足，须先续约"
                  : "";
      break;
    case "撤回禁军":
      detail = "余部立即返回京师，交还兵权，融合 −8。";
      error = !g ? "未派驻禁军" : "";
      break;
    case "接掌兵权":
      cost = 800;
      detail = "归心 −5，融合 +10。该国不再主动发动对外战争，仍可奉诏出兵。";
      error =
        t.command >= 0
          ? "已接掌兵权"
          : !g
            ? "须先驻军"
            : wait(g.arrival + 30) ||
              (unstable
                ? "朝局未稳"
                : t.trust < 70
                  ? "归心须达 70"
                  : t.integration < 45
                    ? "融合须达 45"
                    : "");
      break;
    case "调停外战":
      cost = 600 * wars.length;
      detail = "每场外战支付 600 两，各守现境，停战九十日。";
      error = conflict(s, id)
        ? "请先处置内战"
        : !wars.length
          ? "暂无外战"
          : s.glory < 45
            ? "声望须达 45"
            : "";
      break;
    case "续约一年":
      cost = 400;
      detail = "原约再延长 360 日，保留现有驻军和兵权。";
      error =
        p && p.until - s.day > 60
          ? "约满前六十日可续"
          : t.trust < 40
            ? "归心须达 40"
            : "";
      break;
    case "接纳国土":
      cost = 1000 + n * 40 + (v ? Math.ceil(men / 25) : 0);
      detail =
        "接管 " +
        n +
        " 州，" +
        fmt(men) +
        " 名守军" +
        (v ? "留编为当地城防军，继续计饷" : "还乡入籍") +
        "。禁军回京，各州转入战后治理。";
      error = ![0, 1].includes(v)
        ? "安置方式无效"
        : t.command < 0
          ? "须先接掌兵权"
          : wait(t.command + 30) ||
            (unstable
              ? "朝局未稳"
              : wars.length
                ? "请先调停外战"
                : s.embassy.missions.some(
                      (m) => m.realm === id || m.other === id,
                    )
                  ? "请等使节复命"
                  : s.glory < 50
                    ? "大宋声望须达 50"
                    : t.trust < 85
                      ? "归心须达 85"
                      : t.integration < 75
                        ? "融合须达 75"
                        : "");
      break;
    default:
      error = "诏令有误";
  }
  const block =
    s.side !== 7 ||
    !p ||
    p.kind !== "附庸" ||
    !n ||
    s.wars[id] ||
    rulerHeld(s, id)
      ? "当前无有效附庸之约"
      : s.ending || s.battle || s.event
        ? "请先处理当前事务"
        : !s.points
          ? "本旬政令已用尽"
          : error ||
            (s.money < cost ? "库银不足" : s.grain < grain ? "粮草不足" : "");
  return { cost, grain, days, seat, men, n, detail, error: block };
}
export function issue(s: Game, o: Order) {
  const q = estimate(s, o);
  if (q.error) return q.error;
  const { id, kind: k, value: v = 0 } = o,
    p = bond(s, id)!,
    t = (p.ties ??= newTies());
  cash(s, "外交军情", q.cost);
  s.grain -= q.grain;
  s.points--;
  let message = k + "。";
  switch (k) {
    case "核定贡额":
      t.rate = v;
      t.rateDay = s.day + 30;
      message = "贡额调为常额的 " + v + "%，月贡 " + tribute(s, id) + " 两。";
      break;
    case "赐金安抚":
    case "互市兴学":
      t.next = s.day + 30;
      t.trust = clamp(t.trust + (k === "赐金安抚" ? 15 : 6));
      if (k === "互市兴学") t.integration = clamp(t.integration + 15);
      if (t.trust >= 30) t.ultimatum = -1;
      break;
    case "派驻禁军":
      s.regular -= v;
      t.guard = {
        men: v,
        origin: capital(s),
        seat: q.seat,
        departed: s.day,
        arrival: s.day + q.days,
      };
      message =
        "派驻禁军 " + fmt(v) + " 人，赴" + s.cities[q.seat].name + "协防。";
      break;
    case "撤回禁军":
      message = "撤回禁军 " + fmt(recall(s, p)) + " 人。";
      t.integration = clamp(t.integration - 8);
      break;
    case "接掌兵权":
      t.command = s.day;
      t.trust -= 5;
      t.integration = clamp(t.integration + 10);
      break;
    case "调停外战":
      for (const w of warsOf(s, id))
        if (w.kind === "交战") peace(s, w, "宋廷调停外战。");
      break;
    case "续约一年":
      p.until += 360;
      t.renewals++;
      s.truce[id] = Math.max(s.truce[id], p.until);
      break;
    case "接纳国土": {
      const ruler = monarch(s, id);
      acceptLand(s, id, true, !!v);
      message = ruler + "奉表纳土，" + q.detail;
      s.glory = clamp(s.glory + 5);
      break;
    }
  }
  announce(
    s,
    id,
    message + (q.cost ? "支出 " + fmt(q.cost) + " 两。" : ""),
    k === "接纳国土",
  );
  if (k === "接纳国土") check(s);
  return "";
}
