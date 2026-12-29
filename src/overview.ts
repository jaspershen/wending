export function nationalTasks(s: Game) {
  const list = [];
  const empire = s.policies?.empire,
    n = s.policies?.cases.length ?? 0;
  if (empire && empire.event >= 0)
    list.push({
      route: "盛世考课",
      title: "季事待决",
      info:
        s.cities[empire.city].name + " · 余 " + (empire.due - s.day) + " 日",
      priority: 11,
    });
  const wars =
    s.congress?.meetings.filter((j) => j.status === "待分配").length ?? 0;
  if (wars)
    list.push({
      route: "联军和谈",
      title: "联军和谈 · " + wars + " 案",
      info: "议定土地、赔款与俘兵",
      priority: 12,
    });
  if (n)
    list.push({
      route: "巡按地方",
      title: "州账亏空 · " + n + " 案",
      info: "核查地方官员",
      priority: 20,
    });
  return list;
}
import { invitation, callTitle, replyDays } from "./invitations.ts";
import { currentPetition, postName } from "./appointments.ts";
import {
  type Game,
  fmt,
  rations,
  totalArmy,
  fieldArmy,
  payroll,
  advance,
} from "./game.ts";
import {
  due,
  rule,
  subject,
  ministers,
  type Petition,
} from "./deliberation.ts";
import { observe } from "./watch.ts";
import { brief } from "./maneuvers.ts";
import { pressure } from "./blockade.ts";
import { dueBy, ledger, totals, fiscalYear } from "./accounts.ts";
import { realmName } from "./foreign.ts";

export const shortcuts = [
  "市集购粮",
  "组军",
  "军器监",
  "早朝",
  "国家财政",
  "开源筹粮",
  "御前督战",
  "军队招募",
  "战区与会战",
  "天下势力",
  "外交",
  "兵势",
  "国史",
  "局势",
  "军区",
  "文官与朝廷",
  "敌情研判",
] as const;
export const triggers = [
  "来袭与前线告急",
  "急奏",
  "粮饷告急",
  "新军报",
  "普通奏折",
  "每月初一",
  "密报与使节消息",
  "州政与宗室消息",
];
export const measures = ["库银", "粮草", "兵力", "在外", "州城", "声望"];
type Month = { day: number; values: number[]; balance: number };
export function snapshot(s: Game): Month {
  return {
    day: s.day,
    balance: totals(ledger(s)).net,
    values: [
      s.money,
      s.grain,
      totalArmy(s),
      fieldArmy(s),
      s.cities.filter((c) => c.owner === s.side).length,
      s.glory,
    ],
  };
}
export function netFlow(s: Game) {
  const prev = s.survey.months.at(-1),
    book = ledger(s),
    net = totals(book).net;
  if (prev && fiscalYear(prev.day) === fiscalYear(s.day))
    return { name: "本月结余", value: net - prev.balance };
  return {
    name:
      Math.floor(book.start / 30) === Math.floor(s.day / 30)
        ? "本月结余"
        : "年内结余",
    value: net,
  };
}
export function newSurvey() {
  return {
    months: [] as Month[],
    pinned: [0, 1, 2, 3],
    stops: [true, true, true, false, false, false, true, true],
  };
}
export function closeMonth(s: Game) {
  if (s.day % 30 !== 29) return;
  const rows = s.survey.months;
  // A discontinuous calendar cannot provide adjacent monthly deltas.
  if (rows.length && rows.at(-1)!.day !== s.day - 30) rows.length = 0;
  rows.push(snapshot(s));
  if (rows.length > 12) rows.shift();
}
export function validSurvey(s: Game) {
  const z = s.survey;
  return (
    !!z &&
    Array.isArray(z.pinned) &&
    z.pinned.length <= 4 &&
    new Set(z.pinned).size === z.pinned.length &&
    z.pinned.every(
      (i) => Number.isInteger(i) && i >= 0 && i < shortcuts.length,
    ) &&
    Array.isArray(z.stops) &&
    z.stops.length === triggers.length &&
    z.stops.every((n) => typeof n === "boolean") &&
    Array.isArray(z.months) &&
    z.months.length <= 12 &&
    z.months.every(
      (r, i) =>
        r &&
        Number.isSafeInteger(r.balance) &&
        Number.isSafeInteger(r.day) &&
        r.day >= 0 &&
        r.day < s.day &&
        r.day % 30 === 29 &&
        (!i || z.months[i - 1].day + 30 === r.day) &&
        Array.isArray(r.values) &&
        r.values.length === measures.length &&
        r.values.every(
          (v, j) => Number.isSafeInteger(v) && (j === 0 || v >= 0),
        ) &&
        r.values[3] <= r.values[2] &&
        r.values[4] <= s.cities.length &&
        r.values[5] <= 100,
    )
  );
}
export function pin(s: Game, i: number) {
  const a = s.survey.pinned;
  if (!Number.isInteger(i) || i < 0 || i >= shortcuts.length) return "入口无效";
  if (a.includes(i)) a.splice(a.indexOf(i), 1);
  else if (a.length >= 4) return "最多收藏四项，请先取消一项";
  else a.push(i);
  return "";
}
export type Notice = {
  key: string;
  title: string;
  info: string;
  route: string;
  target?: number;
  priority: number;
};
export function grainDays(s: Game) {
  const daily = rations(s);
  return daily ? Math.floor(s.grain / daily) : null;
}
export function warnings(s: Game) {
  const list: Notice[] = [];
  for (const r of s.invasions) {
    const days = r.siege ? pressure(s, r).days : Math.max(0, r.arrival - s.day);
    list.push({
      key: "raid" + r.target + (r.siege ? "siege" : ""),
      priority: (r.siege ? 0 : 4) + Math.min(9, days),
      title: s.cities[r.target].name + (r.siege ? "被围" : "遇袭"),
      info:
        realmName(s, r.owner) +
        " · " +
        brief(s, r).range +
        " 人 · " +
        (r.siege ? "预计可守 " + days + " 日" : days + " 日后抵达"),
      route: "来袭",
      target: r.target,
    });
  }
  for (const f of s.fronts) {
    const o = observe(s, f);
    if (o.flags)
      list.push({
        key: "line" + f.target + "-" + o.flags,
        priority: o.food === 0 ? 1 : 20,
        title: s.cities[f.target].name + "告急",
        info:
          (f.banner?.name ?? s.officers[f.leader].name) +
          " · " +
          o.alarms.filter(Boolean).join(" · "),
        route: "调度",
        target: f.target,
      });
  }
  const days = grainDays(s);
  if (days !== null && days <= 7)
    list.push({
      key: days ? "grain" : "empty",
      priority: days === 0 ? 0 : 15,
      title: days ? "军粮仅余约 " + days + " 日" : "军粮告罄",
      info: "日用 " + fmt(rations(s)) + " 石 · 前往购粮",
      route: "市集购粮",
    });
  const debt = dueBy(s, s.day + 10);
  if (s.arrears || s.money < payroll(s) || debt > s.money)
    list.push({
      key: s.arrears ? "arrears" : "cash",
      priority: 12,
      title: s.arrears ? "欠饷 " + fmt(s.arrears) + " 两" : "库银告急",
      info:
        "日饷 " +
        fmt(payroll(s)) +
        " 两" +
        (debt ? " · 十日内应还 " + fmt(debt) + " 两" : ""),
      route: "国家财政",
    });
  return list.sort((a, b) => a.priority - b.priority);
}
export function business(s: Game) {
  const rows: Notice[] = nationalTasks(s).map((r) => ({ ...r, key: r.route }));
  const add = (route: string, title: string, info: string, priority = 45) =>
    rows.push({ route, title, info, priority, key: route });
  for (const w of s.conflicts)
    if (!w.result && w.budget?.hold)
      rows.push({
        key: "war" + w.enemy,
        route: "战争预算",
        target: w.enemy,
        title: realmName(s, w.enemy) + "战役 · 待复核",
        priority: 10,
        info: w.budget.hold,
      });
  const letter = invitation(s)?.p;
  if (letter)
    add(
      "邀盟",
      callTitle(s, letter),
      "共讨" +
        realmName(s, letter.enemy) +
        " · 余 " +
        (letter.day + replyDays - s.day) +
        " 日",
      16,
    );
  const staff = currentPetition(s);
  if (staff)
    add(
      "军区换将",
      staff.p.author + (staff.p.personal ? "上表请调" : "奏请换将"),
      staff.z.name +
        " · " +
        postName(staff.p.role) +
        " · " +
        (staff.p.current || "空缺") +
        " → " +
        staff.p.nominee,
      18,
    );
  const referrals = s.courtBook?.grants.filter((a) => a.ask);
  if (referrals?.length)
    add(
      "中枢授权",
      "中枢请旨 · " + referrals.length + " 件",
      referrals[0].ask,
      15,
    );
  if (s.annals.pending) add("国史", s.annals.pending.key, "国史待裁", 24);
  if (s.chronicle.pending)
    add("天下纪事", s.chronicle.pending.kind, "纪事待裁", 25);
  if (!ministers(s).length)
    add("补任中枢", "中枢待任", "补齐中枢，让大臣按旬上奏", 25);
  if (s.counsel.meeting) add("早朝", "继续朝议", s.counsel.meeting.topic, 27);
  const p = s.politics.petition;
  if (p)
    add(
      "朝廷派系",
      p.target + "案",
      p.notified ? "查毕待裁" : p.due ? "查证中" : "弹章待审",
      29,
    );
  if (s.conflicts.some((w) => w.envoy && !w.result))
    add("外交", "来使候旨", "查看议和条件", 22);
  if (s.desk.unread)
    add("御前督战", "督报 " + s.desk.unread + " 封", "查看各路战损和营粮", 32);
  if (s.intel.unread)
    add("密报", "密报 " + s.intel.unread + " 封", "查阅最新情报", 34);
  if (s.embassy.unread && !letter)
    add("使节", "使节来报 " + s.embassy.unread + " 封", "查阅列国往来", 36);
  if (s.civil.unread)
    add("州政", "州政月报 " + s.civil.unread + " 封", "查看各地政绩与开支");
  if (s.house.unread)
    add("宗室", "宗室纪事 " + s.house.unread + " 条", "查看皇室近况");
  return rows.sort((a, b) => a.priority - b.priority);
}
const routine = [
  "安置流民",
  "开垦屯田",
  "整训三军",
  "小额购粮",
  "加固城防",
  "兴修水利",
  "开设市集",
  "兴办工坊",
];
export function ordinary(s: Game, p: Petition) {
  return (
    !p.urgent &&
    p.defer <= s.day &&
    s.counsel.meeting?.source !== p.id &&
    routine.includes(p.motion.act)
  );
}
function simulate(s: Game, ids: number[]) {
  if (!ids.length || new Set(ids).size !== ids.length)
    return { error: "请勾选常奏" };
  const g = structuredClone(s);
  for (const id of ids) {
    const p = g.counsel.papers.find((x) => x.id === id);
    if (!p || !ordinary(g, p)) return { error: "奏折已变，请重新核对" };
    const e = rule(g, id, "照准", p.note);
    if (e) return { error: subject(p.motion) + " · " + e };
  }
  return { error: "", g };
}
export function preview(s: Game, ids: number[]) {
  const { g, error } = simulate(s, ids);
  return {
    error,
    money: g ? s.money - g.money : 0,
    grain: g ? s.grain - g.grain : 0,
    orders: g ? s.points - g.points : 0,
  };
}
export function approve(s: Game, ids: number[]) {
  const { g, error } = simulate(s, ids);
  if (g) Object.assign(s, g);
  return error;
}
export function runSpan(s: Game, n: number, random = Math.random) {
  for (let i = 0; i < n; i++) {
    const note = runDay(s, random);
    if (note) return note;
  }
  return "";
}
export function runDay(s: Game, random = Math.random, quiet = false) {
  const pending = business(s)
    .filter((x) => x.priority <= 15)
    .map((x) => x.key + x.info);
  if (
    s.event ||
    s.ending ||
    s.battle ||
    s.conflicts.some((w) => w.notice) ||
    s.legions.some((a) => a.review)
  )
    return "有要事待处理";
  const [war, urgent, treasury, army, regular, month, foreign, domestic] =
    s.survey.stops;
  const seen = new Set(warnings(s).map((w) => w.key));
  const papers = new Set(due(s).map((p) => p.id + ":" + p.urgent));
  const before = [
    s.reports[0],
    s.intel.reports[0],
    s.embassy.news[0],
    s.civil.reports[0],
    s.house.news[0],
    s.chronicle.pending,
    s.annals.pending,
  ];
  const priorRequest = currentPetition(s),
    previousLetter = invitation(s);
  const day = s.day;
  advance(s, 1, random, true);
  if (
    s.event ||
    s.battle ||
    s.ending ||
    s.conflicts.some((w) => w.notice) ||
    s.legions.some((a) => a.review) ||
    day === s.day
  )
    return "要事待处理";
  if (
    (s.chronicle.pending && before[5] !== s.chronicle.pending) ||
    (s.annals.pending && before[6] !== s.annals.pending)
  )
    return "有新史事待裁";
  const newAsk = business(s).find(
    (x) => x.priority <= 15 && !pending.includes(x.key + x.info),
  );
  if (newAsk) return newAsk.title;
  const notice = warnings(s).find(
    (w) => !seen.has(w.key) && (w.target !== undefined ? war : treasury),
  );
  if (notice) return notice.title;
  const p = due(s).find(
    (p) => !papers.has(p.id + ":" + p.urgent) && (p.urgent ? urgent : regular),
  );
  if (p) return (p.urgent ? "急奏" : "新奏") + " · " + subject(p.motion);
  if (month && s.day % 30 === 0) return "月初结算";
  if (regular && !priorRequest && currentPetition(s)) return "军区换将待批";
  const incoming = invitation(s);
  if (foreign && !previousLetter && incoming)
    return callTitle(s, incoming.p) + "，国书待复";
  if (quiet) return "";
  if (army && before[0] !== s.reports[0]) return "收到新军报";
  if (
    foreign &&
    (before[1] !== s.intel.reports[0] || before[2] !== s.embassy.news[0])
  )
    return "密报或使节来信";
  if (
    domestic &&
    (before[3] !== s.civil.reports[0] || before[4] !== s.house.news[0])
  )
    return "州政或宗室来报";
  return "";
}
