import { capacity, markets, proposal, openLine } from "./economy.ts";
import {
  type Game,
  buyGrain,
  develop,
  enact,
  fmt,
  frontier,
  log,
  payroll,
  plan,
  rations,
  setTax,
} from "./game.ts";
import {
  at,
  appoint,
  budgets,
  cabinetSlate,
  candidates,
  decree,
  ministries,
  profile,
  recommend,
  titleOf,
  type Post,
} from "./civil.ts";
import { forecast, grainError, grainPrice, monthlyTax } from "./finance.ts";
import {
  constructionError,
  localBlock,
  projects,
  reforms,
  type Construction,
} from "./works.ts";

export const topics = [
  "粮饷筹措",
  "边防军备",
  "安民赈济",
  "兴业理财",
  "整饬吏治",
] as const;
export type Topic = (typeof topics)[number];
const choices = {
  粮饷筹措: ["小额购粮", "增储军粮", "节减经费", "劝课农桑", "兴修水利"],
  边防军备: ["加固城防", "整训三军", "增储军粮", "小额购粮"],
  安民赈济: ["安置流民", "减半征收", "开垦屯田", "兴修水利"],
  兴业理财: [
    "开辟商路",
    "开设市集",
    "兴办工坊",
    "疏通漕运",
    "劝课农桑",
    "开放夜市",
    "开垦屯田",
  ],
  整饬吏治: [
    "试办州政",
    "广施州政",
    "调换知州",
    "补任知州",
    "节减经费",
    "休养生息",
    "因地制宜",
    "充实府库",
  ],
} as const;
type Act = (typeof choices)[Topic][number];
const local: Act[] = [
  "开辟商路",
  "加固城防",
  "安置流民",
  "减半征收",
  "开垦屯田",
  "开设市集",
  "兴办工坊",
  "兴修水利",
  "调换知州",
];
export type Motion = { act: Act; city: string; before: string; after: string };
type Voice = { name: string; seat: string; motion: Motion; reason: string };
export type Petition = Voice & {
  id: number;
  day: number;
  topic: Topic;
  urgent: boolean;
  defer: number;
  note: string;
};
type Session = {
  id: number;
  day: number;
  topic: Topic;
  source: number;
  voices: Voice[];
};
type Minute = {
  day: number;
  topic: Topic;
  subject: string;
  result: string;
  lines: string[];
  note: string;
};
export function newCounsel() {
  return {
    next: 1,
    last: -1,
    cursor: 0,
    papers: [] as Petition[],
    meeting: null as Session | null,
    minutes: [] as Minute[],
  };
}
export function ministers(s: Game) {
  return ministries.map((seat) => at(s, seat)).filter((p): p is Post => !!p);
}
export const author = (v: Voice) => titleOf(v.seat) + " " + v.name;
export const subject = (m: Motion) =>
  m.act === "开辟商路"
    ? "开辟商路 · " + m.city + "至" + m.after
    : m.act === "调换知州"
      ? "改任" + m.city + "知州"
      : m.city + m.act;
export const due = (s: Game) =>
  s.counsel.papers.filter((p) => p.defer <= s.day);
const same = (a: Motion, b: Motion) =>
  a.act === b.act &&
  a.city === b.city &&
  (a.act !== "开辟商路" || a.after === b.after);
const busy = (s: Game) =>
  s.event || s.battle || s.ending ? "请先处理当前事务" : "";
const central = (seat: string) => ministries.includes(seat);
const present = (s: Game, v: Voice) => at(s, v.seat)?.name === v.name;
const location = (s: Game, m: Motion) =>
  s.cities.findIndex((c) => c.id === m.city && c.owner === s.side);
const grainDays = (s: Game) => Math.floor(s.grain / Math.max(1, rations(s)));
const grainCost = (act: Act) =>
  act === "小额购粮" ? 500 : act === "增储军粮" ? 1500 : 0;
const kind = (a: Act) =>
  a === "加固城防"
    ? 5
    : a === "安置流民"
      ? 0
      : a === "开垦屯田"
        ? 1
        : a === "整训三军"
          ? 4
          : -1;
const order = (s: Game, m: Motion) => ({
  kind: kind(m.act),
  scope: m.city ? location(s, m) : ("全国" as const),
  tier: 1,
  limit: 1,
});
function construction(s: Game, m: Motion): Construction | null {
  const r = reforms.findIndex((p) => p.name === m.act);
  if (r >= 0) return { kind: "reform", index: r };
  const i = projects.findIndex((p) => p.name === m.act);
  return i < 0 ? null : { kind: "local", index: i, ids: [location(s, m)] };
}
const vacant = (s: Game) =>
  s.cities.filter((c) => c.owner === s.side).length -
  (s.civil.posts.length - ministers(s).length);
export function appointCabinet(s: Game) {
  const no = busy(s);
  if (no) return no;
  const slate = cabinetSlate(s);
  if (!slate.length) return "中枢已满";
  if (!s.points) return "政令已用尽";
  for (const { seat, name } of slate)
    s.civil.posts.push({
      seat,
      name,
      policy: "遵朝令",
      last: -1,
      work: "尚未履职",
    });
  s.points--;
  submitPapers(s);
  log(
    s,
    "中枢任命 · " + slate.map((p) => p.name + "任" + p.seat).join("、") + "。",
  );
  return "";
}

// The saved request identifies the action and a stable town, never an arbitrary
// price or reward. Recompute both the preview and the order from current state.
export function evaluate(s: Game, m: Motion) {
  const id = location(s, m),
    c = s.cities[id],
    z = s.civil;
  const invalid = (error: string) => ({ error, detail: "" });
  if (m.city && !c) return invalid("此州已不归我方");
  let error = busy(s) || (!s.points ? "本旬政令已用尽" : "");
  let detail = "";
  const cost = grainCost(m.act),
    work = construction(s, m);
  if (m.act === "开辟商路") {
    const q = proposal(s, { from: m.city, to: m.after });
    error ||= q.error;
    detail =
      q.reason ||
      "支出 " +
        fmt(q.cost) +
        " 两，贩运" +
        q.goods +
        "，预计每月商税 " +
        fmt(q.duty) +
        " 两";
  } else if (cost) {
    detail =
      "支出 " + fmt(cost) + " 两，入仓 " + fmt(cost * grainPrice) + " 石";
    error ||= grainError(s, cost);
  } else if (work) {
    const item = (work.kind === "reform" ? reforms : projects)[work.index];
    detail =
      "支出 " +
      fmt(item.cost) +
      " 两，" +
      item.days +
      " 日后完成。" +
      item.detail;
    error ||= constructionError(s, work);
  } else if (kind(m.act) >= 0) {
    const preview = plan(s, order(s, m));
    error ||= preview.error;
    if (m.act === "加固城防") {
      if (c.wall >= 100) error ||= "城防已满";
      detail =
        "支出 800 两，人口转城防军 500 人，城防 " +
        c.wall +
        " → " +
        Math.min(100, c.wall + 15);
    } else if (m.act === "安置流民") {
      detail =
        "用粮 1,000 石，安置 " +
        fmt(Math.min(1200, c.refugees)) +
        " 人，民心 +" +
        Math.min(8, 100 - c.love) +
        "，声望 +" +
        Math.min(3, 100 - s.glory);
    } else if (m.act === "开垦屯田")
      detail =
        "支出 600 两，富裕 +" +
        Math.min(5, 100 - c.wealth) +
        "，民心 +" +
        Math.min(2, 100 - c.love);
    else
      detail =
        "用粮 900 石，训练 +" +
        Math.min(9, 100 - s.drill) +
        "，军心 +" +
        Math.min(3, 100 - s.trust);
  } else if (m.act === "减半征收") {
    if (c.taxOrder !== "照常" || !c.rate || m.before !== String(c.rate))
      error ||= "该州税令已变";
    detail =
      "下月仅征一半，预计上缴 " +
      fmt(forecast(s, c).due) +
      " → " +
      fmt(forecast(s, c, c.rate, "减半").due) +
      " 两，常例税率不变";
  } else if (m.act === "试办州政" || m.act === "广施州政") {
    if (z.budget || !at(s, "宰相")) error ||= "州政已开办或宰相出缺";
    detail =
      "实行因地制宜一年，自动荐任空缺知州，月限 " +
      (m.act === "试办州政" ? "600" : "2,400") +
      " 两";
  } else if (m.act === "补任知州") {
    if (!vacant(s) || !at(s, "宰相")) error ||= "宰相出缺或已无空缺";
    detail = "由宰相补齐 " + vacant(s) + " 个知州空缺，不动现任";
  } else if (m.act === "调换知州") {
    const old = at(s, m.city);
    if (
      old?.name !== m.before ||
      !candidates(s, m.city).some((o) => o.name === m.after)
    )
      error ||= "原任或接任人选已变";
    else
      detail =
        m.before +
        " → " +
        m.after +
        "，廉洁 " +
        profile(s, m.before).honest +
        " → " +
        profile(s, m.after).honest +
        "，保留本州方针";
  } else {
    if (!z.budget || !at(s, "宰相") || m.before !== z.policy + "/" + z.budget)
      error ||= "国策或经费已变，请重新议定";
    if (m.act === "节减经费") {
      if (budgets.indexOf(z.budget) <= 1) error ||= "经费已无可减";
      detail =
        "州政月限 " +
        fmt(z.budget) +
        " → " +
        fmt(budgets[budgets.indexOf(z.budget) - 1] ?? 0) +
        " 两，施政名额减少";
    } else {
      if (m.act === z.policy) error ||= "国策已施行";
      detail =
        "国策「" +
        z.policy +
        "」改为「" +
        m.act +
        "」，原期限、经费和各州特令照旧";
    }
  }
  return { error, detail };
}
function execute(s: Game, m: Motion) {
  const no = evaluate(s, m).error;
  if (no) return no;
  const cost = grainCost(m.act),
    work = construction(s, m);
  if (m.act === "开辟商路") return openLine(s, { from: m.city, to: m.after });
  if (work) return develop(s, work);
  if (kind(m.act) >= 0) return enact(s, order(s, m));
  if (m.act === "试办州政" || m.act === "广施州政")
    return decree(s, {
      policy: "因地制宜",
      term: 360,
      budget: m.act === "试办州政" ? 600 : 2400,
      auto: true,
    });
  if (m.act === "补任知州") return recommend(s);
  if (m.act === "调换知州")
    return appoint(s, m.city, m.after, at(s, m.city)!.policy);
  if (m.act === "减半征收" || cost) {
    const id = location(s, m);
    const issue = cost
      ? buyGrain(s, cost)
      : setTax(s, id, s.cities[id].rate, "减半");
    if (!issue) s.points--;
    return issue;
  }
  const z = s.civil,
    save = m.act === "节减经费";
  return decree(s, {
    policy: save ? z.policy : m.act,
    budget: save ? budgets[budgets.indexOf(z.budget) - 1] : z.budget,
    term: z.until ? -1 : 0,
    auto: z.auto,
  });
}

function ideas(s: Game, topic: Topic, seat: string) {
  const z = s.civil,
    all = s.cities.flatMap((c, i) =>
      c.owner === s.side && (central(seat) || c.id === seat) ? [i] : [],
    );
  const result: Motion[] = [];
  for (const act of choices[topic]) {
    const motion: Motion = { act, city: "", before: "", after: "" };
    if (act === "开辟商路") {
      if (s.economy.routes.length >= capacity) continue;
      const start = central(seat) ? s.cities[s.hq].id : seat;
      const best = markets(s, start).find((r) => r.cost <= s.money);
      if (best) result.push({ ...motion, city: start, after: best.to });
      continue;
    }
    const cost = grainCost(act);
    if (cost && (!rations(s) || grainDays(s) >= (cost === 500 ? 45 : 60)))
      continue;
    if (act === "整训三军" && s.drill === 100 && s.trust === 100) continue;
    if (
      (act === "试办州政" || act === "广施州政") &&
      (z.budget || !at(s, "宰相"))
    )
      continue;
    if (act === "补任知州" && (!at(s, "宰相") || !vacant(s))) continue;
    if (["节减经费", "因地制宜", "休养生息", "充实府库"].includes(act)) {
      if (
        !z.budget ||
        !at(s, "宰相") ||
        act === z.policy ||
        (act === "节减经费" && z.budget <= 300)
      )
        continue;
      motion.before = z.policy + "/" + z.budget;
    }
    const r = reforms.findIndex((p) => p.name === act);
    if (r >= 0 && (s.reforms[r] !== 0 || (r === 2 && s.side !== 7))) continue;
    if (local.includes(act)) {
      let best = -1,
        score = -Infinity;
      const index = projects.findIndex((p) => p.name === act);
      for (const id of all) {
        const c = s.cities[id];
        let value = -Infinity;
        if (act === "安置流民" && c.refugees)
          value = Math.min(c.refugees, 1200) / 20 + 100 - c.love;
        if (act === "开垦屯田" && c.wealth < 100) value = 100 - c.wealth;
        if (
          act === "加固城防" &&
          c.wall < 100 &&
          c.pop >= 5000 &&
          frontier(s, id)
        )
          value =
            100 - c.wall + (s.invasions.some((a) => a.target === id) ? 200 : 0);
        if (
          act === "减半征收" &&
          c.taxOrder === "照常" &&
          c.rate > 0 &&
          c.love < 70
        )
          value = c.rate - c.love;
        if (index >= 0 && !localBlock(c, index))
          value = index === 2 ? 100 - c.wealth : c.pop * c.wealth;
        if (act === "调换知州") {
          const p = at(s, c.id);
          if (!p) continue;
          const o = profile(s, p.name);
          if (o.honest < 65 || o.ambition > o.loyal)
            value = 100 - o.honest + Math.max(0, o.ambition - o.loyal);
        }
        if (value > score) {
          score = value;
          best = id;
        }
      }
      if (best < 0) continue;
      const c = s.cities[best];
      motion.city = c.id;
      if (act === "减半征收") motion.before = String(c.rate);
      if (act === "调换知州") {
        motion.before = at(s, c.id)!.name;
        const top = candidates(s, c.id)
          .filter((o) => o.local && o.honest > profile(s, motion.before).honest)
          .sort((a, b) => b.honest - a.honest)[0];
        if (!top) continue;
        motion.after = top.name;
      }
    }
    result.push(motion);
  }
  return result;
}

const preferences: Act[][] = [
  [
    "广施州政",
    "补任知州",
    "劝课农桑",
    "因地制宜",
    "增储军粮",
    "开垦屯田",
    "整训三军",
  ],
  ["加固城防", "整训三军", "增储军粮", "兴办工坊", "开垦屯田", "充实府库"],
  [
    "试办州政",
    "开辟商路",
    "开设市集",
    "充实府库",
    "节减经费",
    "小额购粮",
    "整训三军",
    "开垦屯田",
  ],
  ["调换知州", "节减经费", "减半征收", "小额购粮", "疏通漕运", "整训三军"],
  ["安置流民", "兴修水利", "开放夜市", "休养生息", "增储军粮", "加固城防"],
  ["安置流民", "加固城防", "开垦屯田", "减半征收", "兴修水利"],
];
function select(s: Game, p: Post, options: Motion[], prior: Voice[]) {
  const rank = preferences[central(p.seat) ? ministries.indexOf(p.seat) : 5];
  const o = profile(s, p.name);
  const score = (m: Motion) => {
    const i = rank.indexOf(m.act);
    const specialty =
      m.act === "安置流民" || m.act === "兴修水利"
        ? o.civic
        : m.act === "调换知州"
          ? o.honest
          : grainCost(m.act)
            ? o.finance
            : o.politics;
    return (
      specialty / 4 +
      (i < 0 ? 0 : 40 - i * 4) +
      (grainCost(m.act) && grainDays(s) < 10 ? 46 : 0) +
      (m.act === "加固城防" &&
      s.invasions.some((a) => s.cities[a.target].id === m.city)
        ? 50
        : 0) -
      prior.filter((v) => same(v.motion, m)).length * 21 -
      (evaluate(s, m).error ? 55 : 0)
    );
  };
  return options.map((m) => ({ m, n: score(m) })).sort((a, b) => b.n - a.n)[0]
    ?.m;
}
function opinion(s: Game, p: Post, m: Motion): Voice {
  const c = s.cities[location(s, m)];
  let reason = "";
  switch (m.act) {
    case "开辟商路":
      reason =
        "请准商旅自" +
        m.city +
        "往" +
        m.after +
        "贩货，按月收取商税。若沿线受阻，商税也会停收。";
      break;
    case "小额购粮":
    case "增储军粮":
      reason =
        "军中日耗 " +
        fmt(rations(s)) +
        " 石，现粮约支 " +
        grainDays(s) +
        " 日。" +
        (m.act === "小额购粮"
          ? "宜少量采买，留银发饷。"
          : "请先备足行粮，免临阵断供。");
      break;
    case "整训三军":
      reason =
        "三军训练 " + s.drill + "，军心 " + s.trust + "。宜先整训，暂缓扩军。";
      break;
    case "加固城防":
      reason =
        (s.invasions.some((a) => s.cities[a.target] === c)
          ? "敌军正向" + c.name + "进发。"
          : c.name + "地处边境。") +
        "城防仅 " +
        c.wall +
        "，请调民夫修城守御。";
      break;
    case "安置流民":
      reason =
        c.name +
        "尚有流民 " +
        fmt(c.refugees) +
        " 人。愿开仓安置，使百姓复业。";
      break;
    case "减半征收":
      reason =
        c.name +
        "民心 " +
        c.love +
        "，常例上缴 " +
        c.rate +
        "%。请宽征一月，少取于民。";
      break;
    case "开垦屯田":
      reason = c.name + "富裕仅 " + c.wealth + "。宜开荒授田，厚植税源。";
      break;
    case "调换知州":
      reason =
        c.name +
        "知州" +
        m.before +
        "廉洁 " +
        profile(s, m.before).honest +
        "，宜改用清廉之士。";
      break;
    case "试办州政":
      reason = "各州尚待治理，宜从小额试办，保留库银备急。";
      break;
    case "广施州政":
      reason = "州政久悬，宜广任知州，授权各地按月兴利安民。";
      break;
    case "补任知州":
      reason = "尚有 " + vacant(s) + " 州无人主政，请择人补缺，以免积压州务。";
      break;
    case "节减经费":
      reason =
        "三军每月需饷 " +
        fmt(payroll(s) * 30) +
        " 两，州政月限 " +
        fmt(s.civil.budget) +
        " 两。宜量入为出。";
      break;
    case "兴修水利":
      reason =
        c.name + "有民 " + fmt(c.pop) + " 人，兴修水利，可长养户口、增进收成。";
      break;
    case "开设市集":
    case "兴办工坊":
      reason =
        c.name +
        "有民 " +
        fmt(c.pop) +
        " 人，富裕 " +
        c.wealth +
        "。请兴商以增常税。";
      break;
    case "休养生息":
      reason = "各州尚有流民，宜令知州以安置百姓为先。";
      break;
    case "因地制宜":
      reason = "各州民生有别，请许知州依本州急务权衡。";
      break;
    default:
      reason =
        "下月预计征税 " +
        fmt(monthlyTax(s)) +
        " 两，请以" +
        m.act +
        "增益国用。";
  }
  return { seat: p.seat, name: p.name, motion: m, reason };
}

const paperLimit = 8;
export function recordDecision(
  s: Game,
  topic: Topic,
  title: string,
  result: string,
  lines: string[],
  note: string,
) {
  const d = s.counsel;
  d.minutes.unshift({ day: s.day, topic, subject: title, result, lines, note });
  d.minutes.length = Math.min(36, d.minutes.length);
  log(s, "御批 · " + title + " · " + result);
}
function remove(s: Game, id: number) {
  const d = s.counsel;
  d.papers = d.papers.filter((p) => p.id !== id);
}
function validSubject(s: Game, p: Voice) {
  return present(s, p) && (!p.motion.city || location(s, p.motion) >= 0);
}
export function reconcile(s: Game) {
  const d = s.counsel;
  for (const p of d.papers.slice()) {
    if (validSubject(s, p)) continue;
    if (d.meeting?.source === p.id) d.meeting = null;
    remove(s, p.id);
    recordDecision(
      s,
      p.topic,
      subject(p.motion),
      "撤回",
      [
        author(p) + " · " + p.reason,
        present(s, p) ? "州城已失" : "上奏人已离任",
      ],
      p.note,
    );
  }
}
function issue(s: Game, p: Post, topic: Topic, urgent = false) {
  const d = s.counsel;
  if (!p || d.papers.some((q) => q.name === p.name && (!urgent || q.urgent)))
    return false;
  const options = ideas(s, topic, p.seat).filter(
    (m) =>
      (!urgent ||
        (topic === "粮饷筹措"
          ? !!grainCost(m.act)
          : m.act === "加固城防" &&
            s.invasions.some((a) => s.cities[a.target].id === m.city))) &&
      !d.papers.some((q) => same(q.motion, m)) &&
      !d.minutes.some(
        (r) => s.day - r.day < (urgent ? 10 : 30) && r.subject === subject(m),
      ),
  );
  const motion = select(s, p, options, []);
  if (!motion) return false;
  const paper = {
    ...opinion(s, p, motion),
    day: s.day,
    topic,
    id: d.next++,
    urgent,
    defer: 0,
    note: "",
  };
  d.papers.push(paper);
  log(
    s,
    (urgent ? "急奏" : "上奏") +
      " · " +
      author(paper) +
      "请" +
      subject(motion) +
      "。",
  );
  return true;
}
// Ordinary paperwork never interrupts time advancement. Reserve two slots for
// emergencies and rotate the five offices plus one local governor each round.
export function submitPapers(s: Game) {
  const d = s.counsel;
  reconcile(s);
  if (s.ending || d.last === s.day || !s.civil.posts.length) return;
  const cabinet = ministries.map((seat) => at(s, seat));
  if (rations(s) && grainDays(s) < 7) {
    const existing = d.papers.find((p) => grainCost(p.motion.act));
    if (existing && !existing.urgent) {
      existing.urgent = true;
      log(s, "军粮不足七日，购粮折转为急奏。");
    } else if (!existing && d.papers.length < paperLimit) {
      const p = cabinet[2] ?? cabinet[1] ?? cabinet[0];
      if (p) issue(s, p, "粮饷筹措", true);
    }
  }
  if (s.invasions.length && cabinet[1]) {
    const defense = d.papers.find(
      (p) =>
        p.motion.act === "加固城防" &&
        s.invasions.some((a) => s.cities[a.target].id === p.motion.city),
    );
    if (defense) defense.urgent = true;
    else if (d.papers.length < paperLimit)
      issue(s, cabinet[1], "边防军备", true);
  }
  if (d.last >= 0 && s.day - d.last < 10) return;
  d.last = s.day;
  const assigned = new Map(s.civil.posts.map((p) => [p.seat, p]));
  const towns = s.cities
    .filter((c) => c.owner === s.side && assigned.has(c.id))
    .sort((a, b) => a.love - b.love || b.refugees - a.refugees);
  const speakers = [
    ...cabinet,
    assigned.get(
      towns[Math.floor(d.cursor / 6) % Math.max(1, towns.length)]?.id,
    ),
  ];
  const areas: Topic[][] = [
    ["兴业理财", "整饬吏治", "粮饷筹措"],
    ["边防军备", "粮饷筹措"],
    ["粮饷筹措", "兴业理财"],
    ["整饬吏治", "安民赈济"],
    ["安民赈济", "兴业理财"],
    ["安民赈济", "兴业理财"],
  ];
  let count = 0;
  for (
    let i = 0;
    i < speakers.length && count < 2 && d.papers.length < paperLimit - 2;
    i++
  ) {
    const slot = d.cursor++ % speakers.length,
      p = speakers[slot];
    if (!p) continue;
    let preferred = areas[slot];
    if (slot === 0 && vacant(s)) preferred = ["整饬吏治", "兴业理财"];
    if (slot === 2 && grainDays(s) > 30) preferred = ["兴业理财", "粮饷筹措"];
    if (preferred.some((t) => issue(s, p, t))) count++;
  }
}

// Replies refer to a named proposal already heard, with a concrete tradeoff.
function reply(s: Game, v: Voice, heard: Voice[]) {
  const ally = heard.find((a) => same(a.motion, v.motion));
  if (ally) {
    const concerns = [
      "施政贵在有序，请先办此事，再议其余。",
      "当前全军训练 " + s.drill + "，此议还须兼顾军心。",
      "现银 " + fmt(s.money) + " 两，拨款后还得预留军饷。",
      "应将开支载入案册，留待核查。",
      "愿再听州县回报，察百姓得失。",
    ];
    return "臣附议" + ally.name + "。" + concerns[ministries.indexOf(v.seat)];
  }
  if (!heard.length) return v.reason;
  const first = heard[0];
  const contrast =
    grainCost(first.motion.act) && !grainCost(v.motion.act)
      ? "采买只能解眼前之急。"
      : first.motion.act === "广施州政" && v.motion.act === "试办州政"
        ? "若从小额试办，月限可少一千八百两。"
        : first.motion.act === "试办州政" && v.motion.act === "广施州政"
          ? "每月只办三十州，恐有州县久候。"
          : "臣另有一议。";
  return contrast + v.reason;
}
export function convene(
  s: Game,
  topic: Topic,
  seats: string[],
  source = 0,
  draft?: string,
) {
  const d = s.counsel,
    why = busy(s);
  if (why) return why;
  if (draft !== undefined && validateNote(draft)) return validateNote(draft);
  if (d.meeting) return "已有朝议，请先裁决或退朝";
  if (
    !topics.includes(topic) ||
    seats.length < 2 ||
    new Set(seats).size !== seats.length ||
    seats.some((seat) => !central(seat) || !at(s, seat))
  )
    return "请召集至少两位不同的在任大臣";
  const paper = d.papers.find((p) => p.id === source);
  if (
    source &&
    (!paper ||
      paper.defer > s.day ||
      !validSubject(s, paper) ||
      paper.topic !== topic)
  )
    return "原奏已变";
  const voices: Voice[] = [];
  if (paper)
    voices.push({
      name: paper.name,
      seat: paper.seat,
      reason: paper.reason,
      motion: { ...paper.motion },
    });
  const pool = ideas(s, topic, ministries[0]);
  for (const seat of seats) {
    if (seat === paper?.seat) continue;
    const p = at(s, seat)!;
    const m = select(s, p, pool, voices);
    if (m) {
      const v = opinion(s, p, m);
      v.reason = reply(s, v, voices);
      voices.push(v);
    }
  }
  if (voices.length < 2) return "此议题暂时没有可议之案，请另择议题";
  if (paper && draft !== undefined) paper.note = draft.trim();
  d.meeting = { id: d.next++, day: s.day, topic, source, voices };
  log(
    s,
    "召集早朝 · " +
      topic +
      "，" +
      voices.map((v) => v.name).join("、") +
      "与议。",
  );
  return "";
}
function transcript(voices: Voice[]) {
  return voices.map(
    (v) => author(v) + "请" + subject(v.motion) + "。" + v.reason,
  );
}
function validateNote(note: string) {
  return typeof note === "string" && note.length <= 100 ? "" : "批语最多一百字";
}
export function rule(
  s: Game,
  id: number,
  decision: "照准" | "驳回" | "留中",
  note = "",
) {
  const d = s.counsel,
    p = d.papers.find((p) => p.id === id);
  const why = busy(s) || validateNote(note);
  if (why) return why;
  if (!p || p.defer > s.day || d.meeting?.source === id)
    return "此折已处理、留中或正在廷议";
  if (decision === "留中") {
    p.defer = s.day + 10;
    p.note = note.trim();
    log(s, subject(p.motion) + "留中，十日后再议。");
    return "";
  }
  if (decision !== "照准" && decision !== "驳回") return "批复无效";
  const lines = transcript([p]);
  if (decision === "照准") {
    if (!validSubject(s, p)) return "原奏已变，请驳回";
    if (d.meeting?.voices.some((v) => same(v.motion, p.motion)))
      return "此案亦在早朝，请先裁决朝议";
    const detail = evaluate(s, p.motion).detail;
    const err = execute(s, p.motion);
    if (err) return err;
    lines.push(detail);
  }
  remove(s, id);
  recordDecision(s, p.topic, subject(p.motion), decision, lines, note.trim());
  reconcile(s);
  return "";
}
export function resolve(s: Game, id: number, index: number, note = "") {
  const d = s.counsel,
    t = d.meeting;
  const why = busy(s) || validateNote(note);
  if (why) return why;
  if (
    !t ||
    t.id !== id ||
    !Number.isInteger(index) ||
    index < -1 ||
    index >= t.voices.length
  )
    return "朝议已变";
  const minutes = transcript(t.voices);
  let result = "退朝未决";
  if (index >= 0) {
    const v = t.voices[index];
    if (!t.voices.every((p) => validSubject(s, p)))
      return "与议官员或州城已变，请退朝重议";
    const detail = evaluate(s, v.motion).detail;
    const err = execute(s, v.motion);
    if (err) return err;
    result = "采纳" + v.name + "之议 · " + subject(v.motion);
    minutes.push(detail);
    if (t.source) remove(s, t.source);
    for (const p of d.papers.slice())
      if (same(p.motion, v.motion)) remove(s, p.id);
  }
  d.meeting = null;
  recordDecision(s, t.topic, "早朝 · " + t.topic, result, minutes, note.trim());
  reconcile(s);
  return "";
}
export const meetingChanged = (s: Game) =>
  s.counsel.meeting?.voices.some((v) => !validSubject(s, v)) ?? false;
export function validCounsel(s: Game) {
  const d = s.counsel;
  const nat = (n: number) => Number.isSafeInteger(n) && n >= 0 && n < 1e10;
  const text = (v: string, n: number) => typeof v === "string" && v.length <= n;
  const day = (n: number) => nat(n) && n <= s.day;
  if (
    !d ||
    !nat(d.next) ||
    !d.next ||
    !nat(d.cursor) ||
    !(d.last === -1 || day(d.last)) ||
    !Array.isArray(d.papers) ||
    d.papers.length > paperLimit ||
    !Array.isArray(d.minutes) ||
    d.minutes.length > 36
  )
    return false;
  const keys = new Set<number>();
  function key(n: number) {
    if (!nat(n) || n === 0 || n >= d.next || keys.has(n)) return false;
    keys.add(n);
    return true;
  }
  function voice(v: Voice, t: Topic) {
    if (
      !v ||
      !text(v.name, 32) ||
      !text(v.seat, 32) ||
      !text(v.reason, 240) ||
      !(central(v.seat) || s.cities.some((c) => c.id === v.seat))
    )
      return false;
    const m = v.motion;
    if (
      !m ||
      !(choices[t] as readonly string[]).includes(m.act) ||
      !text(m.before, 48) ||
      !text(m.after, 32) ||
      (m.act === "开辟商路" &&
        (m.city === m.after || !s.cities.some((c) => c.id === m.after)))
    )
      return false;
    return local.includes(m.act)
      ? s.cities.some((c) => c.id === m.city)
      : m.city === "";
  }
  for (const p of d.papers) {
    if (
      !p ||
      !key(p.id) ||
      !day(p.day) ||
      !topics.includes(p.topic) ||
      !voice(p, p.topic) ||
      !nat(p.defer) ||
      p.defer > s.day + 10 ||
      typeof p.urgent !== "boolean" ||
      !text(p.note, 100)
    )
      return false;
  }
  const t = d.meeting;
  if (t !== null) {
    if (
      !t ||
      !key(t.id) ||
      !day(t.day) ||
      !topics.includes(t.topic) ||
      !nat(t.source) ||
      !Array.isArray(t.voices) ||
      t.voices.length < 2 ||
      t.voices.length > 6 ||
      !t.voices.every((v) => voice(v, t.topic)) ||
      new Set(t.voices.map((v) => v.seat)).size !== t.voices.length
    )
      return false;
    if (
      t.source &&
      !d.papers.some(
        (p) =>
          p.id === t.source &&
          p.topic === t.topic &&
          p.name === t.voices[0].name &&
          same(p.motion, t.voices[0].motion),
      )
    )
      return false;
  }
  return d.minutes.every(
    (r) =>
      r &&
      day(r.day) &&
      topics.includes(r.topic) &&
      text(r.result, 100) &&
      text(r.subject, 100) &&
      text(r.note, 100) &&
      Array.isArray(r.lines) &&
      r.lines.length <= 7 &&
      r.lines.every((l) => text(l, 400)),
  );
}
