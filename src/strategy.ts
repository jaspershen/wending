import { permit } from "./war-budget.ts";
import { forecast, fieldEstimate } from "./encounter.ts";
import { strengthOf } from "./invasions.ts";
import { forceRatings } from "./ratings.ts";
import { realmName } from "./foreign.ts";
import { routeDays, suitability } from "./arms.ts";
import { member } from "./theaters.ts";
import { issue, roadTo, demand, besieging } from "./supply.ts";
import {
  type Game,
  type Legion,
  type Front,
  type Staff,
  type Contingent,
  assemble,
  sortie,
  report,
  log,
  redirect,
  objectives,
  fieldCounts,
  rations,
  travel,
  stage,
  fmt,
  date,
  sum,
  pendingCount,
  strength,
  station,
  CENTRAL,
  PERSONAL,
  royalPost,
  post,
} from "./game.ts";
import { courtSeat } from "./war.ts";
import { enemyRelief } from "./opposition.ts";
import { bases } from "./regions.ts";

export const goals = ["攻灭", "夺都", "连取三州"] as const;
export type Mandate = {
  goal: (typeof goals)[number];
  days: number;
  interval: number;
};
export type Mission = Mandate & {
  since: number;
  next: number;
  won: number;
  losses: number;
  priorLoss: number;
  gains: string[];
  status: "执行中" | "暂停" | "完成" | "终止";
  note: string;
};
type Unit = Legion | Front;
export function validMandate(m: Mandate) {
  return (
    !!m &&
    goals.includes(m.goal) &&
    [0, 90, 180, 360].includes(m.days) &&
    [10, 30].includes(m.interval)
  );
}
export function validMission(s: Game, a: Unit, done: boolean) {
  const m = a.banner?.mission;
  if (m === undefined) return true;
  const nat = (n: number) => Number.isSafeInteger(n) && n >= 0 && n < 1e10;
  return (
    validMandate(m) &&
    nat(m.since) &&
    m.since <= s.day &&
    nat(m.next) &&
    m.next >= m.since &&
    m.next <= s.day + m.interval &&
    nat(m.losses) &&
    nat(m.priorLoss) &&
    m.priorLoss <= ("target" in a ? a.start : 0) &&
    Array.isArray(m.gains) &&
    m.gains.length <= m.won &&
    m.gains.length <= 30 &&
    m.gains.every((name) => typeof name === "string" && name.length <= 32) &&
    nat(m.won) &&
    m.won <= a.banner!.victories &&
    typeof m.note === "string" &&
    m.note.length <= 200 &&
    ["执行中", "暂停", "完成", "终止"].includes(m.status) &&
    (done ||
      m.status !== "执行中" ||
      (a.leader > 0 &&
        s.wars[a.banner!.enemy] &&
        !("target" in a ? a.direct || a.defense : a.review)))
  );
}
export const title = (s: Game, enemy: number, m: Mandate) =>
  m.goal === "攻灭"
    ? "攻灭" + realmName(s, enemy)
    : m.goal === "夺都"
      ? "夺取" + realmName(s, enemy) + "京师"
      : "攻取" + realmName(s, enemy) + "三州";
export const force = (a: Unit) =>
  "target" in a ? sum(a.ours) + pendingCount(a) : sum(fieldCounts(a));
export function autoMuster(
  s: Game,
  site: number,
  total: number,
  localFirst = false,
) {
  if (!Number.isSafeInteger(total) || total < 1000) return [];
  const nearest = (i: number, j: number) =>
    travel(i, site) - travel(j, site) || i - j;
  const posts = s.cities
    .flatMap((c, i) =>
      c.owner === s.side && (c.imperial || c.royal) ? [i] : [],
    )
    .sort(nearest);
  const rows: Contingent[] = [];
  // Keep the royal guard in reserve unless the other formations cannot fill the order.
  const camps = [
    CENTRAL,
    ...posts.map(post),
    ...bases(s).sort(nearest),
    PERSONAL,
    ...posts.map(royalPost),
  ];
  if (localFirst) camps.sort((a, b) => nearest(station(s, a), station(s, b)));
  for (const source of camps) {
    const count = Math.min(total, strength(s, source));
    if (count > 0) {
      rows.push({ source, count });
      total -= count;
    }
    if (!total) return rows;
  }
  return [];
}
function message(s: Game, a: Unit, text: string) {
  const k = a.banner!,
    m = k.mission!;
  m.note = text;
  report(
    s,
    k.name +
      " · " +
      (s.officers[a.leader]?.name ?? "主将空缺") +
      " · " +
      title(s, k.enemy, m) +
      " · " +
      text,
  );
}
function begin(s: Game, a: Unit, m: Mandate) {
  const k = a.banner!;
  k.mission = {
    goal: m.goal,
    days: m.days,
    interval: m.interval,
    since: s.day,
    next: s.day + m.interval,
    won: 0,
    losses: 0,
    priorLoss: "target" in a ? a.start - sum(a.ours) : 0,
    gains: [],
    status: "执行中",
    note: "",
  };
  if ("target" in a) {
    a.direct = false;
    a.mode = 2;
    a.stance = 0;
  }
  message(
    s,
    a,
    "奉令统兵 " +
      fmt(force(a)) +
      " 人，" +
      (m.days ? "限 " + m.days + " 日，" : "") +
      "每 " +
      m.interval +
      " 日奏报。",
  );
}
export function commissionMission(
  s: Game,
  enemy: number,
  site: number,
  leader: number,
  staff: Staff,
  rows: Contingent[],
  m: Mandate,
) {
  if (!validMandate(m) || leader <= 0) return "请选择主将和战略任务";
  if (m.goal === "夺都" && courtSeat(s, enemy) < 0) return "敌君已被俘";
  const err = assemble(s, enemy, site, leader, staff, rows);
  if (err) return err;
  begin(s, s.legions.at(-1)!, m);
  return "";
}
function active(s: Game, key: number) {
  return [...s.legions, ...s.fronts].find((a) => a.banner?.id === key);
}
export function setMission(s: Game, key: number, m: Mandate, enemy: number) {
  if (member(s, key)) return "请先解除战区指挥";
  const a = active(s, key);
  if (
    !a?.banner ||
    !validMandate(m) ||
    !s.wars[enemy] ||
    a.leader <= 0 ||
    ("target" in a && a.defense) ||
    s.battle ||
    s.ending ||
    s.event ||
    ("target" in a ? a.banner.enemy !== enemy : !!a.review)
  )
    return "请选已交战的敌国，并任命主将";
  if (m.goal === "夺都" && courtSeat(s, enemy) < 0) return "敌君已被俘";
  const denial = permit(s, enemy, {
    men: a.banner.enemy === enemy ? 0 : force(a),
  });
  if (denial) return denial;
  a.banner.enemy = enemy;
  begin(s, a, m);
  return "";
}
// Starting a fresh order mid-siege must not charge earlier losses twice.
export function missionLoss(a: Unit, m: Mission) {
  return (
    m.losses +
    ("target" in a && (m.status === "执行中" || m.status === "暂停")
      ? Math.max(0, a.start - sum(a.ours) - m.priorLoss)
      : 0)
  );
}
export function stopMission(
  s: Game,
  a: Unit,
  reason: string,
  status: Mission["status"] = "暂停",
) {
  const m = a.banner?.mission;
  if (!m || m.status === "完成" || m.status === "终止" || m.status === status)
    return;
  if (status === "完成" || status === "终止") {
    m.losses = missionLoss(a, m);
    m.priorLoss = 0;
  }
  m.status = status;
  message(
    s,
    a,
    "任务" +
      status +
      " · " +
      reason +
      "。已取 " +
      m.won +
      " 州，折损 " +
      fmt(missionLoss(a, m)) +
      " 人，余 " +
      fmt(force(a)) +
      " 人。",
  );
}
export function intervene(
  s: Game,
  key: number,
  action: "暂停" | "恢复" | "接管" | "撤令",
) {
  const a = active(s, key),
    m = a?.banner?.mission;
  if (
    !a?.banner ||
    !m ||
    s.event ||
    s.ending ||
    s.battle ||
    m.status === "终止" ||
    m.status === "完成"
  )
    return "当前没有可调整的任务";
  if (action === "恢复" && member(s, key)) return "请先解除战区指挥";
  if (action === "接管") {
    if (!("target" in a)) return "军团尚未出击";
    stopMission(s, a, "由你接管本战");
    a.direct = true;
    a.mode = 0;
    a.stance = 0;
    if (a.arrival <= s.day && !besieging(a)) {
      s.fronts.splice(s.fronts.indexOf(a), 1);
      s.battle = a;
    }
  } else if (action === "恢复") {
    if (
      m.status !== "暂停" ||
      !s.wars[a.banner.enemy] ||
      a.leader <= 0 ||
      ("city" in a && a.review)
    )
      return "请先任命主将并处理军令";
    if (m.days && s.day >= m.since + m.days) return "已过期限，请改令";
    if ("target" in a) {
      a.mode = 2;
      a.direct = false;
      a.stance = 0;
    }
    m.status = "执行中";
    m.next = s.day + m.interval;
    message(s, a, "已恢复自主作战。");
  } else if (action === "撤令") {
    stopMission(s, a, "奉旨撤销，保留军团", "终止");
  } else stopMission(s, a, "奉旨暂停后续行动");
  return "";
}

// Pick only open border towns. Compare the full defending force, not just
// the garrison, and prefer routes leading to the current seat of government.
export function assess(s: Game, a: Legion) {
  const enemy = a.banner.enemy,
    seat = courtSeat(s, enemy),
    m = a.banner.mission!,
    o = s.officers[a.leader];
  const rating = forceRatings(s, a);
  const power = Math.sqrt(
    (rating.size * rating.power) / (1 - rating.protection / 100),
  );
  const options = objectives(s, enemy).map((id) => {
    const c = s.cities[id],
      distance = routeDays(s, a, id);
    const host = forecast(s, enemy, id);
    const guards = host
      ? strengthOf(host)
      : c.guards + enemyRelief(s, id).total;
    const danger = host
      ? Math.sqrt(guards * fieldEstimate(s, host))
      : (guards * (1 + c.wall / 160) + c.wall * 25) *
        (seat === id ? 1.25 : 1) *
        [0.75, 1.2, 1.7][s.difficulty];
    const ratio = (power * suitability(s, a, id)) / Math.max(1, danger);
    const score =
      (seat === id && m.goal !== "连取三州" ? 25 : 0) -
      (seat >= 0 && m.goal !== "连取三州" ? travel(id, seat) * 2 : 0) -
      distance * (o.style === 3 ? 2 : 1) -
      Math.min(20, 10 / Math.max(0.1, ratio));
    return { id, guards, ratio, score, distance };
  });
  const viable = options
    .filter((t) => t.ratio >= (o.style === 1 ? 0.82 : o.style === 2 ? 1.25 : 1))
    .sort((a, b) => b.score - a.score || a.id - b.id);
  return viable.find((t) => roadTo(s, t.id).days > 0) ?? viable[0];
}
function planAttack(s: Game, a: Legion, m: Mission) {
  const k = a.banner,
    leader = s.officers[a.leader];
  if (a.ready > s.day || a.routes.length || a.review) return;
  if (m.goal === "夺都" && courtSeat(s, k.enemy) < 0) {
    stopMission(s, a, "敌君已被俘，无需再攻行都", "终止");
    return;
  }
  if (force(a) < 1000) {
    stopMission(s, a, "兵力不足千人，请补兵");
    return;
  }
  if (a.morale < 55) {
    m.note = "士气低落，原地休整至 55 再战。";
    return;
  }
  const t = assess(s, a);
  if (!t) {
    if (s.fronts.some((b) => b.banner?.enemy === k.enemy))
      m.note = "友军正攻坚，等待战机。";
    else
      stopMission(
        s,
        a,
        objectives(s, k.enemy).length
          ? "敌军势强，请补兵或亲自调度"
          : "没有可达的边城",
      );
    return;
  }
  if (s.grain < issue(force(a)) + rations(s) * (t.distance + 1)) {
    stopMission(s, a, "粮草不足以行军接战，请先购粮");
    return;
  }
  if (!roadTo(s, t.id).days) {
    stopMission(s, a, "京仓粮道受阻，请改派目标或亲自调度");
    return;
  }
  if (permit(s, k.enemy, { grain: issue(force(a)) }, true)) return;
  const err = sortie(s, k.id, t.id);
  if (err) {
    stopMission(s, a, err);
    return;
  }
  const b = s.fronts.find((f) => f.banner?.id === k.id)!;
  b.banner!.mission = m;
  b.stance = leader.style === 1 && t.ratio > 2 ? 1 : 0;
  m.note =
    "选攻" +
    s.cities[t.id].name +
    (b.clash ? "，先战敌军团 " : "，预计守军及援兵 ") +
    fmt(t.guards) +
    " 人，" +
    date(b.arrival) +
    "抵达。";
  log(s, k.name + " · " + leader.name + " " + m.note);
}

function stranded(s: Game, a: Front) {
  if (!a.train) return s.grain < Math.ceil(sum(a.ours) / 185);
  const t = a.train;
  return t.hungry >= 2 && (!t.convoy || t.convoy.left * 14 >= a.morale);
}
export function runMissions(s: Game) {
  for (const a of [...s.legions, ...s.fronts]) {
    const k = a.banner,
      m = k?.mission;
    if (!k || !m || m.status === "完成" || m.status === "终止") continue;
    if (!s.wars[k.enemy] || a.leader <= 0) {
      stopMission(s, a, "战线或主将已变", "终止");
      continue;
    }
    if (m.days && s.day >= m.since + m.days) {
      stopMission(s, a, "期限已到，停止后续出击", "终止");
      continue;
    }
    if (m.status === "暂停") continue;
    if ("city" in a) {
      if (!permit(s, k.enemy, {}, true)) planAttack(s, a, m);
    } else if (
      !a.direct &&
      (a.duration || a.train?.hungry) &&
      (a.morale < 28 || sum(a.ours) < a.start * 0.38 || stranded(s, a))
    ) {
      const base = s.cities
        .flatMap((c, i) => (c.owner === s.side ? [i] : []))
        .sort((i, j) => travel(i, a.target) - travel(j, a.target))[0];
      if (base !== undefined) {
        const why = stranded(s, a) ? "军粮告急" : "战损过重";
        stopMission(s, a, why + "，撤往" + s.cities[base].name + "休整");
        redirect(s, a.target, base, false);
      }
    }
  }
}
export function sendBriefs(s: Game) {
  for (const a of [...s.legions, ...s.fronts]) {
    const k = a.banner,
      m = k?.mission;
    if (!k || !m || m.status !== "执行中" || m.next > s.day) continue;
    const where =
      "city" in a
        ? s.cities[a.city].name +
          (a.routes.length
            ? "集结中"
            : a.ready > s.day || a.morale < 55
              ? "休整"
              : "待命")
        : s.cities[a.target].name + " · " + stage(s, a);
    const remaining = s.cities.filter((c) => c.owner === k.enemy).length;
    report(
      s,
      k.name +
        " · " +
        s.officers[a.leader].name +
        "奏报 · " +
        title(s, k.enemy, m) +
        "第 " +
        (s.day - m.since) +
        " 日 · " +
        where +
        (m.gains.length ? "。新克" + m.gains.join("、") : "") +
        "。已取 " +
        m.won +
        " 州，敌余 " +
        remaining +
        " 州。现有 " +
        fmt(force(a)) +
        " 人，士气 " +
        a.morale +
        "，本阵战斗力 " +
        fmt(forceRatings(s, a).power) +
        "，累计折损 " +
        fmt(missionLoss(a, m)) +
        " 人" +
        ("target" in a && a.train
          ? "，营粮 " +
            fmt(a.train.stock) +
            " 石（约 " +
            Math.floor(a.train.stock / demand(a)) +
            " 日）"
          : "") +
        "，国粮 " +
        fmt(s.grain) +
        " 石。",
    );
    m.gains = [];
    m.next = s.day + m.interval;
  }
}
