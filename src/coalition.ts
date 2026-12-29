import { objectives, sortie, fieldCounts, sum } from "./game.ts";
import { routeDays } from "./arms.ts";
import { member as assigned } from "./theaters.ts";
import {
  type Game,
  travel,
  roads,
  clamp,
  check,
  held,
  capital,
  loseCity,
  declareWar,
} from "./game.ts";
import { bond, record } from "./embassy.ts";
import { realmName } from "./foreign.ts";
import { court } from "./foreign-state.ts";
import { relation, joinWar } from "./world.ts";
import { remaining, ongoing, type Conflict } from "./war.ts";
import { takeBatch } from "./prisoners.ts";
import { cash } from "./accounts.ts";
import { rulerHeld } from "./captivity.ts";
import { nat, marchDays } from "./statecraft.ts";
import { terrain } from "./arms.ts";
import { changeThreat } from "./league.ts";
import { related } from "./schism-state.ts";

export const tasks = ["协同进攻", "牵制敌军", "驰援守城", "借道驻防"];
export const categories = ["杀敌", "取州", "折损", "军需", "救援"];
export const weights = [30, 30, 20, 15, 5];
type Column = { source: number; n: number; loss: number; path?: number[] };
export type Plan = {
  corps?: number;
  ally: number;
  enemy: number;
  task: number;
  target: number;
  men: number;
  day: number;
  us: boolean;
  share: number;
};
export type Joint = Plan & {
  order?: string;
  idx: number;
  start: number;
  arrive: number;
  until: number;
  units: Column[];
  status: "行军" | "驻营" | "撤回" | "倒戈" | "待分配" | "已结";
  mine: number[];
  theirs: number[];
  baseline: number[];
  outcome: string;
};
type Letter = { day: number; text: string };
export type Congress = {
  credit: number;
  meetings: Joint[];
  news: Letter[];
  gifts: { id: number; day: number }[];
};
export function congress(s: Game): Congress {
  return (s.congress ??= { credit: 60, meetings: [], news: [], gifts: [] });
}
const busy = (s: Game) => !!(s.event || s.battle || s.ending || !s.points);
export const credit = (s: Game) => s.congress?.credit ?? 60;
export const envoyBonus = (s: Game) => Math.trunc((credit(s) - 60) / 4);
const active = (j: Joint) => j.status === "行军" || j.status === "驻营";
export const alliedStrength = (j: Joint) =>
  j.units.reduce((n, u) => n + u.n - u.loss, 0);
export const activeColumns = (s: Game) =>
  s.congress?.meetings.filter(active) ?? [];
export const allowsPassage = (s: Game, id: number) =>
  !!s.congress?.meetings.some(
    (j) => active(j) && j.ally === id && !!bond(s, id),
  );
const name = realmName;
function say(s: Game, text: string) {
  const list = congress(s).news;
  list.unshift({ day: s.day, text });
  list.length = Math.min(36, list.length);
  record(s, text);
}
function trust(s: Game, id: number, points: number, delta: number) {
  const b = congress(s);
  b.credit = clamp(b.credit + delta);
  const c = court(s, id);
  if (c) c.favor = clamp(c.favor + points, -25, 25);
}
export function goodwill(s: Game, id: number) {
  if (
    busy(s) ||
    !court(s, id) ||
    s.wars[id] ||
    !s.cities.some((c) => c.owner === id) ||
    s.money < 600
  )
    return "须有一道政令与六百两，且双方未交战";
  const last = s.congress?.gifts.find((g) => g.id === id);
  if (last && last.day + 90 > s.day) return "同国九十日内只可修好一次";
  if (court(s, id)!.favor >= 25) return "对方已极为亲善";
  cash(s, "外交军情", 600);
  s.points--;
  if (last) last.day = s.day;
  else congress(s).gifts.push({ day: s.day, id });
  trust(s, id, 6, 0);
  say(s, "遣使修好" + name(s, id) + "，对宋好感提升。");
  return "";
}
export function abandon(s: Game, id: number) {
  if (busy(s) || bond(s, id)?.kind !== "盟友") return "暂无可解除的同盟";
  s.points--;
  s.embassy.pacts = s.embassy.pacts.filter((p) => p.realm !== id);
  s.truce[id] = s.day + 10;
  trust(s, id, -15, -20);
  changeThreat(s, id, 10, "单方面背盟");
  say(s, "我朝解除与" + name(s, id) + "的同盟，信誉下降二十，十日内互不侵犯。");
  councilDay(s);
  return "";
}
export function contenders(s: Game, ally: number) {
  return s.conflicts
    .filter(
      (w) =>
        !w.result &&
        w.enemy !== ally &&
        !!court(s, w.enemy) &&
        !rulerHeld(s, w.enemy) &&
        !related(s, ally, w.enemy) &&
        (!relation(s, ally, w.enemy) ||
          relation(s, ally, w.enemy)?.kind === "交战"),
    )
    .map((w) => w.enemy)
    .sort(
      (a, b) =>
        Number(relation(s, ally, b)?.kind === "交战") -
        Number(relation(s, ally, a)?.kind === "交战"),
    );
}
export function targets(s: Game, enemy: number, task: number, ally = -1) {
  const owner = task < 2 ? enemy : s.side;
  const reachable = new Set<number>();
  if (ally >= 0) {
    const queue = s.cities.flatMap((c, i) =>
      c.owner === ally && c.guards > 800 ? [i] : [],
    );
    const seen = new Set(queue);
    for (const i of queue) {
      for (const [a, b] of roads) {
        const n = a === i ? b : b === i ? a : -1;
        if (n < 0 || seen.has(n)) continue;
        const id = s.cities[n].owner;
        if (id === owner) reachable.add(n);
        if (id === s.side || id === ally) {
          queue.push(n);
          seen.add(n);
        }
      }
    }
  }
  return s.cities
    .flatMap((c, i) =>
      c.owner === owner && (ally < 0 || reachable.has(i)) ? [i] : [],
    )
    .sort(
      (a, b) =>
        Number(s.invasions.some((r) => r.target === b)) -
          Number(s.invasions.some((r) => r.target === a)) ||
        s.cities[b].guards - s.cities[a].guards,
    );
}
// Only cross the two signatories' land. The final leg may enter the agreed enemy province.
export function marchPlan(s: Game, p: Plan) {
  const d = new Map([[p.target, 0]]),
    next = new Map<number, number>(),
    todo = new Set([p.target]);
  while (todo.size) {
    let i = -1;
    for (const n of todo) if (i === -1 || d.get(n)! < d.get(i)!) i = n;
    todo.delete(i);
    for (const [a, b] of roads) {
      const n = i === a ? b : i === b ? a : -1;
      if (n < 0 || ![s.side, p.ally].includes(s.cities[n].owner)) continue;
      const time = d.get(i)! + travel(n, i) + (terrain(i) === 0 ? 0 : 1);
      if (time < (d.get(n) ?? Infinity)) {
        d.set(n, time);
        next.set(n, i);
        todo.add(n);
      }
    }
  }
  const camps = [...d.keys()]
    .filter(
      (i) =>
        s.cities[i].owner === p.ally &&
        s.cities[i].guards > 800 &&
        !s.fronts.some((f) => f.target === i),
    )
    .sort((a, b) => d.get(a)! - d.get(b)!);
  const units: Column[] = [];
  let total = 0,
    days = 0;
  for (const source of camps) {
    const n = Math.min(
      p.men - total,
      Math.floor((s.cities[source].guards - 800) * 0.65),
    );
    if (n > 0) {
      const path: number[] = [];
      for (let i: number | undefined = source; i !== undefined; i = next.get(i))
        path.push(i);
      units.push({ source, n, loss: 0, path });
      total += n;
      days = Math.max(days, d.get(source)!);
    }
    if (total >= p.men) break;
  }
  return { units, total, days, path: units.at(-1)?.path ?? [] };
}
export function availableCorps(s: Game) {
  return s.legions.filter(
    (a) =>
      a.ready <= s.day &&
      !a.retreat &&
      !a.wing &&
      !a.routes.length &&
      a.leader >= 0 &&
      !a.review &&
      a.banner.mission?.status !== "执行中" &&
      !assigned(s, a.banner.id) &&
      sum(fieldCounts(a)) >= 1000,
  );
}
export function scheduledDay(s: Game, j: Plan) {
  const a = availableCorps(s).find((r) => r.banner.id === j.corps);
  if (a && j.task < 2 && objectives(s, j.enemy).includes(j.target))
    return (
      j.day - marchDays(s, a.city, j.target, routeDays(s, a, j.target, j.day))
    );
}
export function cancelOrder(s: Game, idx: number) {
  const j = s.congress?.meetings.find((j) => j.idx === idx && active(j));
  if (!j || j.corps === undefined || j.order) return "军令已变";
  j.order = "已取消我军预令";
  say(s, j.order + "，盟军仍按期抵达。");
  return "";
}
export function jointDay(s: Game) {
  for (const j of activeColumns(s)) {
    if (
      j.corps === undefined ||
      j.order ||
      !s.wars[j.enemy] ||
      !bond(s, j.ally) ||
      relation(s, j.ally, j.enemy)?.kind !== "交战"
    )
      continue;
    const day = scheduledDay(s, j);
    if (day !== undefined && s.day < day) continue;
    const why =
      day === undefined
        ? "军团已改派或战场不可达"
        : sortie(s, j.corps, j.target);
    j.order = why ? "我军未启程 · " + why : "我军已奉令出征";
    say(s, s.cities[j.target].name + "会师 · " + j.order);
  }
}
export function terms(s: Game, p: Plan) {
  const pact = bond(s, p.ally),
    m = marchPlan(s, p),
    w = ongoing(s, p.enemy);
  const favor = court(s, p.ally)?.favor ?? 0;
  const will =
    credit(s) +
    2 * favor +
    (relation(s, p.ally, p.enemy)?.kind === "交战" ? 15 : 0) +
    (p.us ? 0 : 10);
  const minimum = clamp(
    45 - Math.floor(will / 5) + Math.floor(p.men / 2000) * 3,
    15,
    65,
  );
  const fee = 200 + Math.ceil(p.men / 5);
  const delay = p.day - s.day;
  const error =
    !pact ||
    pact.kind !== "盟友" ||
    !w ||
    !contenders(s, p.ally).includes(p.enemy) ||
    rulerHeld(s, p.ally)
      ? "须有在约盟友、我方交战国，且两国无和约或宗藩关系"
      : !nat(p.task, 3) ||
          typeof p.us !== "boolean" ||
          ![1000, 3000, 6000, 10000].includes(p.men) ||
          ![5, 10, 20, 30].includes(delay) ||
          !nat(p.share, 80) ||
          p.share < 10 ||
          !targets(s, p.enemy, p.task).includes(p.target)
        ? "请核对目标与议案"
        : p.corps !== undefined &&
            ((scheduledDay(s, p) ?? -1) <= s.day ||
              activeColumns(s).some((j) => !j.order && j.corps === p.corps))
          ? "我军无法如期抵达，请选接壤目标、延后日期或改派军团"
          : s.congress?.meetings.some(
                (j) =>
                  j.status !== "已结" &&
                  (j.ally === p.ally || j.enemy === p.enemy),
              )
            ? "该盟友或战场已有联军事务，请先结清"
            : will < 20
              ? "对方拒绝出兵，可先遣使修好"
              : m.total < p.men
                ? "通路受阻或盟军可调不足，请减兵或另选目标"
                : m.days > delay
                  ? "各营赶不及约定日期，请延后"
                  : pact.until <= p.day
                    ? "集结前盟约即将届满"
                    : p.share < minimum
                      ? "对方还价，要求至少分得 " + minimum + "% 的战利品"
                      : busy(s) || s.money < fee || s.grain < p.men
                        ? "须有一道政令及足额军费、粮草"
                        : "";
  return { ...m, error, fee, minimum, will };
}
const stats = (w: Conflict) => [
  w.theirs,
  w.gained.length,
  w.ours,
  w.spent + w.expense,
  0,
];
export function agree(s: Game, p: Plan) {
  const q = terms(s, p);
  if (q.error) return q.error;
  const w = ongoing(s, p.enemy)!;
  if (!relation(s, p.ally, p.enemy))
    joinWar(s, p.ally, p.enemy, "依联军会议之约出兵。");
  cash(s, "外交军情", q.fee);
  s.grain -= p.men;
  s.points--;
  for (const u of q.units) s.cities[u.source].guards -= u.n;
  congress(s).meetings.unshift({
    ...p,
    idx: s.conflicts.indexOf(w),
    start: s.day,
    arrive: p.day,
    until: p.day + 30,
    units: q.units,
    status: "行军",
    mine: [0, 0, 0, q.fee + Math.ceil(p.men / 8), 0],
    theirs: [0, 0, 0, 0, 0],
    baseline: stats(w),
    outcome: "",
  });
  say(
    s,
    name(s, p.ally) +
      "同意" +
      tasks[p.task] +
      "，调集 " +
      p.men +
      " 人赴" +
      s.cities[p.target].name +
      "，约分 " +
      p.share +
      "%。",
  );
  return "";
}
function hurt(j: Joint, n: number) {
  for (const u of j.units) {
    const lost = Math.min(n, u.n - u.loss);
    u.loss += lost;
    j.theirs[2] += lost;
    n -= lost;
  }
}
function recall(s: Game, j: Joint, why: string) {
  if (active(j)) {
    for (const u of j.units) {
      const c =
        s.cities[u.source].owner === j.ally
          ? s.cities[u.source]
          : s.cities.find((c) => c.owner === j.ally);
      if (c) c.guards += u.n - u.loss;
    }
    j.status = "撤回";
  }
  j.outcome = why;
  say(s, name(s, j.ally) + "联军 · " + why + "。");
}
export function campaignSupport(s: Game, target: number, enemy: number) {
  return activeColumns(s)
    .filter(
      (j) => j.status === "驻营" && j.target === target && j.enemy === enemy,
    )
    .reduce(
      (sum, j) =>
        sum + Math.min(j.us ? 24 : 18, Math.ceil(alliedStrength(j) / 280)),
      0,
    );
}
export function onAlliedBattle(
  s: Game,
  enemy: number,
  city: number,
  win: boolean,
) {
  for (const j of activeColumns(s))
    if (j.status === "驻营" && j.target === city && enemy === j.enemy) {
      hurt(j, Math.ceil(alliedStrength(j) * (win ? 0.06 : 0.2)));
      j.theirs[4] += 1;
      if (win && j.task === 0) j.mine[4]++;
    }
}
export function otherBattle(
  s: Game,
  a: number,
  b: number,
  won: boolean,
  attackLoss: number,
  defenseLoss: number,
) {
  for (const j of s.congress?.meetings ?? []) {
    if (j.status === "已结" || j.status === "待分配" || j.status === "倒戈")
      continue;
    if ((j.ally === a && j.enemy === b) || (j.ally === b && j.enemy === a)) {
      j.theirs[0] += j.ally === a ? defenseLoss : attackLoss;
      j.theirs[2] += j.ally === a ? attackLoss : defenseLoss;
      if (j.ally === a && won) j.theirs[1]++;
    }
  }
}
export function councilDay(s: Game) {
  for (const j of s.congress?.meetings ?? []) {
    if (j.status === "已结" || j.status === "待分配") continue;
    const w = s.conflicts[j.idx];
    if (!w) continue;
    if (w.result) {
      if (active(j)) recall(s, j, "停战归建");
      j.status = "待分配";
      say(s, "与" + name(s, j.enemy) + "的战事已结，请主持联军和谈。");
      continue;
    }
    if (!active(j)) continue;
    const c = s.cities[j.target],
      p = bond(s, j.ally);
    if (
      !p ||
      relation(s, j.ally, j.enemy)?.kind !== "交战" ||
      s.day >= j.until ||
      (j.task < 2 ? c.owner !== j.enemy : c.owner !== s.side)
    ) {
      recall(
        s,
        j,
        !p
          ? "盟约终止，撤回本国"
          : s.day >= j.until
            ? "任务期满，撤回本国"
            : c.owner === s.side && j.task < 2
              ? "目标已克，撤回本国"
              : "战局有变或单独议和，撤军",
      );
      continue;
    }
    if (
      j.status === "行军" &&
      j.units.some((u) =>
        u.path
          ?.slice(0, -1)
          .some((i) => ![s.side, j.ally].includes(s.cities[i].owner)),
      )
    ) {
      recall(s, j, "沿途失守，退回本国");
      continue;
    }
    if (j.status === "行军" && s.day >= j.arrive) {
      const favor = court(s, j.ally)?.favor ?? 0;
      if (credit(s) + favor * 2 < 15) {
        recall(s, j, "拒不赴约，撤军倒戈");
        j.status = "倒戈";
        s.embassy.pacts = s.embassy.pacts.filter((x) => x !== p);
        s.truce[j.ally] = s.day;
        declareWar(s, j.ally, false);
        continue;
      }
      if (credit(s) + favor * 2 < 28) {
        recall(s, j, "盟国为保存实力，拒绝接战");
        continue;
      }
      j.status = "驻营";
      j.theirs[3] += Math.ceil(j.men / 8);
      if (j.task < 2) {
        const lost = Math.min(
          Math.max(0, c.guards - 300),
          Math.floor(
            alliedStrength(j) * (j.task === 0 ? 0.42 : 0.23) * (j.us ? 1 : 1.2),
          ),
        );
        c.guards -= lost;
        j.theirs[0] += lost;
        hurt(j, Math.floor(j.men * (j.task === 0 ? 0.14 : 0.06)));
        if (j.task === 0) c.wall = Math.max(1, c.wall - 8);
      } else {
        j.theirs[4]++;
        if (j.task === 2) c.wall = clamp(c.wall + 6);
      }
      say(
        s,
        name(s, j.ally) +
          "援军抵达" +
          c.name +
          "，" +
          tasks[j.task] +
          "，现有 " +
          alliedStrength(j) +
          " 人。",
      );
    }
  }
}
export function distribution(s: Game, j: Joint) {
  const w = s.conflicts[j.idx];
  const a = stats(w).map((v, i) => Math.max(0, v - j.baseline[i]) + j.mine[i]),
    b = j.theirs;
  let total = 0,
    credit = 0;
  for (let i = 0; i < 5; i++)
    if (a[i] + b[i]) {
      total += weights[i];
      credit += (weights[i] * b[i]) / (a[i] + b[i]);
    }
  const score = total ? Math.round((100 * credit) / total) : 0;
  const share =
    s.wars[j.ally] ||
    j.outcome.includes("倒戈") ||
    !s.cities.some((c) => c.owner === j.ally)
      ? 0
      : Math.round((score + j.share) / 2);
  const towns = w.gained.filter(
    (i) =>
      s.cities[i].owner === s.side &&
      i !== capital(s) &&
      i !== s.hq &&
      !s.legions.some((x) => x.city === i) &&
      !s.invasions.some((x) => x.target === i) &&
      !s.authority.marches.some((m) =>
        s.zones.find((z) => z.id === m.zone)?.cities.includes(i),
      ),
  );
  return {
    a,
    b,
    score,
    share,
    towns,
    money: Math.max(0, w.terms.cash) + w.loot,
    prisoners: remaining(w),
  };
}
export function divide(s: Game, idx: number, percent: number, town: number) {
  const j = s.congress?.meetings.find(
    (x) => x.idx === idx && x.status === "待分配",
  );
  if (!j || !s.conflicts[idx]?.result || busy(s) || !nat(percent, 100))
    return "请核对待议战局及政令";
  const q = distribution(s, j),
    w = s.conflicts[idx];
  const live =
    s.cities.some((c) => c.owner === j.ally) &&
    !s.wars[j.ally] &&
    !j.outcome.includes("倒戈");
  if (!live && (percent || town !== -1)) return "对方已失国或与我交战";
  if (town !== -1 && (!q.towns.includes(town) || held(s).length < 2))
    return "该州不可割让";
  const money = Math.floor((q.money * percent) / 100),
    men = Math.floor((q.prisoners * percent) / 100);
  if (money > s.money) return "库银不足，可降低分成或先筹款";
  const dest = s.cities.find((c) => c.owner === j.ally);
  if (money) cash(s, "外交军情", money);
  if (men && dest) {
    takeBatch(w, men);
    w.freed += men;
    dest.guards += men;
  }
  if (town !== -1) loseCity(s, town, 0, j.ally);
  const fair = percent + (town === -1 ? 0 : 25) >= q.share;
  if (live) trust(s, j.ally, fair ? 6 : -15, fair ? 5 : -15);
  s.points--;
  j.status = "已结";
  j.outcome =
    "分银 " +
    money +
    " 两、移交俘兵 " +
    men +
    " 人" +
    (town !== -1 ? "、割让" + s.cities[town].name : "") +
    (live ? (fair ? "，守约" : "，失信") : "，旧盟失效");
  say(s, name(s, j.ally) + "和谈 · " + j.outcome + "。");
  check(s);
  return "";
}

export function validCongress(s: Game) {
  const b = s.congress;
  if (b === undefined) return true;
  const id = (n: number) => nat(n, s.wars.length - 1) && n !== s.side;
  const city = (n: number) => nat(n, s.cities.length - 1);
  const data = (a: number[]) =>
    Array.isArray(a) && a.length === 5 && a.every((n) => nat(n, 1e13));
  return (
    !!b &&
    nat(b.credit, 100) &&
    Array.isArray(b.gifts) &&
    b.gifts.every((g) => g && id(g.id) && nat(g.day, s.day)) &&
    new Set(b.gifts.map((g) => g.id)).size === b.gifts.length &&
    Array.isArray(b.news) &&
    b.news.length <= 36 &&
    b.news.every(
      (n) =>
        n &&
        nat(n.day, s.day) &&
        typeof n.text === "string" &&
        n.text.length < 240,
    ) &&
    Array.isArray(b.meetings) &&
    b.meetings.length <= s.conflicts.length &&
    b.meetings.every(
      (j) =>
        j &&
        (j.corps === undefined || nat(j.corps)) &&
        (j.order === undefined ||
          (typeof j.order === "string" && j.order.length <= 200)) &&
        id(j.ally) &&
        id(j.enemy) &&
        j.ally !== j.enemy &&
        nat(j.task, 3) &&
        city(j.target) &&
        typeof j.us === "boolean" &&
        nat(j.idx, s.conflicts.length - 1) &&
        s.conflicts[j.idx]?.enemy === j.enemy &&
        nat(j.start, s.day) &&
        j.start >= s.conflicts[j.idx].started &&
        [5, 10, 20, 30].includes(j.day - j.start) &&
        j.arrive === j.day &&
        j.until === j.day + 30 &&
        nat(j.share, 80) &&
        j.share >= 10 &&
        ["行军", "驻营", "撤回", "倒戈", "待分配", "已结"].includes(j.status) &&
        typeof j.outcome === "string" &&
        j.outcome.length < 200 &&
        data(j.mine) &&
        data(j.theirs) &&
        data(j.baseline) &&
        Array.isArray(j.units) &&
        j.units.length <= s.cities.length &&
        new Set(j.units.map((u) => u?.source)).size === j.units.length &&
        j.units.every(
          (u) =>
            u &&
            city(u.source) &&
            nat(u.n, 10000) &&
            u.n > 0 &&
            nat(u.loss, u.n) &&
            (u.path === undefined ||
              (Array.isArray(u.path) &&
                u.path.length <= s.cities.length &&
                u.path[0] === u.source &&
                u.path.at(-1) === j.target &&
                new Set(u.path).size === u.path.length &&
                u.path.every(city))),
        ) &&
        [1000, 3000, 6000, 10000].includes(j.men) &&
        j.men === j.units.reduce((n, u) => n + u.n, 0),
    ) &&
    new Set(b.meetings.map((j) => j.idx)).size === b.meetings.length
  );
}
