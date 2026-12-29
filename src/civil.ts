import { clerkBonus, canServe } from "./realm-life.ts";
import { visitors as writers } from "./annals.ts";
import { administration } from "./authority.ts";
import { cash as postCash, room } from "./accounts.ts";
import { commend, auditPatents } from "./patents.ts";
import { statecraft } from "./dynasty.ts";
import { available, clamp, fmt, log, type Game } from "./game.ts";
import { captor } from "./captivity.ts";

export const ministries = ["宰相", "枢密使", "三司使", "御史中丞", "翰林学士"];
export const duties = [
  "总领州政，按国策调配经费、荐任空缺知州。",
  "主持整训，督修城防。",
  "清查商税，提高入库银两。",
  "察访贪腐，减少经费损耗。",
  "研拟治策，协助兴商、安民。",
];
export const policies = [
  "因地制宜",
  "兴商富民",
  "休养生息",
  "充实府库",
  "修城备战",
  "轻徭薄赋",
];
export const effects = [
  "优先安置流民、修复失地，再因州施策。",
  "优先提升富裕度，利于后续月税。",
  "优先安置流民、恢复人口和民心。",
  "优先清查税源，每州稽核费 3 两，只办可增收的州，免征州不追缴。",
  "优先加固城墙、整训三军。",
  "用经费补贴纳税百姓，恢复民心，不改钦定税率。",
];
export const budgets = [0, 300, 600, 1200, 2400, 3600, 6000];
export const terms = [0, 360, 1080];
export const reserve = 1000;
export const grant = 20;
export const inherited = "遵朝令";
export type Mandate = {
  policy: string;
  budget: number;
  auto: boolean;
  term: number;
};
export type Post = {
  seat: string;
  name: string;
  policy: string;
  last: number;
  work: string;
};
type Bulletin = { day: number; title: string; lines: string[] };
export function vacantCourt() {
  return {
    posts: [] as Post[],
    policy: policies[0],
    budget: 0,
    auto: false,
    until: 0,
    last: -1,
    unread: 0,
    reports: [] as Bulletin[],
  };
}
type City = Game["cities"][number];
export type Scholar = {
  name: string;
  politics: number;
  finance: number;
  civic: number;
  honest: number;
  loyal: number;
  ambition: number;
  local: boolean;
};
function portrait(
  name: string,
  politics: number,
  finance: number,
  civic: number,
  honest: number,
  loyal: number,
  ambition: number,
  local = false,
): Scholar {
  return { name, politics, finance, civic, honest, loyal, ambition, local };
}
// Scenario values, including an explicitly fictional local civil service.
// Names, not array positions, identify ministers and prefectures in saves.
export const ministers = [
  portrait("赵普", 97, 85, 86, 79, 70, 82),
  portrait("王溥", 94, 88, 83, 90, 86, 56),
  portrait("薛居正", 87, 95, 83, 87, 85, 50),
  portrait("窦仪", 91, 82, 91, 98, 88, 42),
  portrait("范质", 96, 84, 92, 93, 70, 62),
];
const visitors = [
  portrait("徐铉", 89, 81, 90, 84, 68, 58),
  portrait("欧阳炯", 88, 80, 83, 90, 73, 50),
  portrait("赞宁", 82, 91, 89, 94, 76, 37),
  portrait("李昉", 90, 85, 88, 92, 77, 51),
  portrait("扈蒙", 83, 88, 91, 84, 80, 44),
  portrait("陶谷", 91, 89, 80, 78, 70, 68),
  portrait("沈伦", 88, 97, 92, 96, 84, 48),
  portrait("吕余庆", 94, 84, 91, 95, 87, 45),
];
function admitted(s: Game, name: string) {
  if (writers.some((x) => x === name))
    return s.annals?.joined.includes(name) ?? false;
  return (
    !visitors.some((o) => o.name === name) || s.chronicle.joined.includes(name)
  );
}
const names = [
  "子衡",
  "知远",
  "文清",
  "守正",
  "仲平",
  "景和",
  "怀仁",
  "允中",
  "庭松",
  "明德",
  "宗简",
  "思齐",
  "廷玉",
  "修文",
  "承礼",
  "清河",
  "敏之",
  "弘毅",
  "子安",
  "元昭",
];
const clerks = Array.from("顾严陆孟姚秦冯周许苏何温谢段林叶贺邵").flatMap(
  (family, i) =>
    names.map((given, j) => {
      const k = 1 + i * names.length + j;
      const mark = (salt: number) =>
        (k * 73 + salt * 37 + k * k * (salt * 2 + 1)) % 101;
      return portrait(
        family + given,
        48 + (mark(1) % 42),
        45 + (mark(2) % 48),
        45 + (mark(3) % 48),
        44 + (mark(4) % 53),
        54 + (mark(5) % 41),
        20 + (mark(6) % 77),
        true,
      );
    }),
);
const pool = new Map(
  [...ministers, ...visitors, ...clerks].map((o) => [o.name, o]),
);
export const knownScholar = (s: Game, name: string) =>
  pool.has(name) && admitted(s, name);
export function profile(s: Game, name: string) {
  const p = pool.get(name)!;
  const shared = s.officers.find((o) => o.id === name);
  const entry = shared
    ? undefined
    : s.patents.civil.find((r) => r.name === name);
  const h = shared?.honors ?? entry;
  if (!h && !s.century) return p;
  const loyal = shared?.loyal ?? entry?.loyal ?? p.loyal;
  const bonus = (h?.office ?? 0) * 2 + clerkBonus(s, name);
  return {
    ...p,
    loyal,
    politics: clamp(p.politics + bonus),
    civic: clamp(p.civic + bonus),
    finance: clamp(p.finance + bonus),
    honest: clamp(p.honest + bonus),
  };
}
export const at = (s: Game, seat: string) =>
  s.civil.posts.find((p) => p.seat === seat);
export const titleOf = (seat: string) =>
  ministries.includes(seat) ? seat : seat + "知州";
export function civilOffice(s: Game, name: string) {
  const post = s.civil.posts.find((p) => p.name === name);
  return post ? titleOf(post.seat) : "";
}
const home = (s: Game, id: string) =>
  s.cities.find((c) => c.id === id && c.owner === s.side);
function free(s: Game, name: string) {
  const id = s.officers.findIndex((o) => o.id === name);
  return (
    pool.has(name) &&
    admitted(s, name) &&
    canServe(s, name) &&
    !civilOffice(s, name) &&
    !s.patents.seals.includes(name) &&
    (id === -1 || available(s, id))
  );
}
function merit(o: Scholar, seat: string) {
  const skill =
    [o.politics, o.politics, o.finance, o.honest, o.civic][
      ministries.indexOf(seat)
    ] ?? (o.civic + o.finance) / 2;
  return skill * 3 + o.politics + o.honest + o.loyal - o.ambition / 4;
}
const ranked = (seat: string) => (a: Scholar, b: Scholar) =>
  merit(b, seat) - merit(a, seat);
const localRank = [...clerks].sort(ranked(""));
export function candidates(s: Game, seat: string) {
  const used = new Set(s.civil.posts.map((p) => p.name));
  return [
    ...[...visitors, ...ministers]
      .filter((o) => free(s, o.name))
      .map((o) => profile(s, o.name)),
    ...localRank
      .filter((o) => !used.has(o.name) && canServe(s, o.name))
      .map((o) => profile(s, o.name))
      .sort(ranked(seat))
      .slice(0, 5),
  ];
}
function install(s: Game, seat: string, name: string) {
  s.civil.posts.push({
    seat,
    name,
    policy: inherited,
    last: -1,
    work: "尚未履职",
  });
}
function allowed(s: Game) {
  return s.battle || s.ending || s.event
    ? "请先处理当前事务"
    : s.points < 1
      ? "本旬政令已用尽"
      : "";
}
export function appoint(
  s: Game,
  seat: string,
  name: string,
  policy = inherited,
) {
  const why = allowed(s);
  if (why) return why;
  const central = ministries.includes(seat),
    old = at(s, seat);
  if (!central && !home(s, seat)) return "只能任命己方州府";
  if (policy !== inherited && (central || !policies.includes(policy)))
    return "方针无效";
  if (old?.name === name && old.policy === policy) return "已按此令任职";
  if (!name && !old) return "此职空缺";
  if (name && old?.name !== name && !free(s, name))
    return "人选已任职或不在麾下";
  if (old?.name !== name) {
    if (old) s.civil.posts.splice(s.civil.posts.indexOf(old), 1);
    if (name) install(s, seat, name);
  }
  if (name) at(s, seat)!.policy = policy;
  auditPatents(s);
  s.points--;
  log(
    s,
    name
      ? name +
          (name === old?.name ? "续任" : "出任") +
          titleOf(seat) +
          (central ? "" : " · " + policy)
      : "免去" + old!.name + titleOf(seat) + "一职。",
  );
  return "";
}
export function purge(s: Game) {
  if (!s.civil.posts.length) return;
  const owned = new Set(
    s.cities.filter((c) => c.owner === s.side).map((c) => c.id),
  );
  s.civil.posts = s.civil.posts.filter((p) => {
    const id = s.officers.findIndex((o) => o.id === p.name);
    if (
      (ministries.includes(p.seat) || owned.has(p.seat)) &&
      (id < 0 || (s.officers[id].hired && !captor(s, id)))
    )
      return true;
    log(s, p.name + "卸任" + titleOf(p.seat) + "。");
    return false;
  });
}
function fill(s: Game) {
  const used = new Set(s.civil.posts.map((p) => p.name)),
    seats = new Set(s.civil.posts.map((p) => p.seat));
  const options = localRank.filter(
    (o) => !used.has(o.name) && canServe(s, o.name),
  );
  let n = 0;
  for (const c of s.cities
    .filter((c) => c.owner === s.side && !seats.has(c.id))
    .sort((a, b) => a.love - b.love || b.pop - a.pop)) {
    if (!options[n]) break;
    install(s, c.id, options[n++].name);
  }
  return n;
}
export function cabinetSlate(s: Game) {
  const used = new Set<string>();
  return ministries
    .filter((m) => !at(s, m))
    .flatMap((seat) => {
      const list = candidates(s, seat).filter(
        (o) => !used.has(o.name) && canServe(s, o.name),
      );
      const preferred = ["赵普", "王溥", "薛居正", "窦仪", "范质"][
        ministries.indexOf(seat)
      ];
      const best =
        list.find((o) => o.name === preferred) ??
        list.filter((o) => !o.local).sort(ranked(seat))[0] ??
        list[0];
      if (!best) return [];
      used.add(best.name);
      return { seat, name: best.name };
    });
}
export function decree(s: Game, d: Mandate, setup = false) {
  const why = allowed(s);
  if (why) return why;
  if (
    !policies.includes(d.policy) ||
    !budgets.includes(d.budget) ||
    (!terms.includes(d.term) && !(d.term === -1 && s.civil.until > s.day)) ||
    typeof d.auto !== "boolean"
  )
    return "请核对国策、期限和经费";
  if (!setup && d.budget && !at(s, "宰相")) return "请先任命宰相";
  if (setup) {
    const slate = cabinetSlate(s);
    if (d.budget && !at(s, "宰相") && !slate.some((p) => p.seat === "宰相"))
      return "朝中暂无可任宰相的人选";
    for (const p of slate) install(s, p.seat, p.name);
  }
  const z = s.civil;
  z.policy = d.policy;
  z.budget = d.budget;
  z.auto = d.auto;
  z.until = d.budget && d.term ? (d.term === -1 ? z.until : s.day + d.term) : 0;
  const n = d.auto && d.budget ? fill(s) : 0;
  s.points--;
  log(
    s,
    d.budget
      ? "颁行「" +
          d.policy +
          "」，月限 " +
          fmt(d.budget) +
          " 两" +
          (n ? "，荐任知州 " + n + " 人。" : "。")
      : "已暂停州政委任，保留官职。",
  );
  return "";
}
export function recommend(s: Game) {
  const why = allowed(s);
  if (why) return why;
  if (!at(s, "宰相")) return "请先任命宰相";
  const n = fill(s);
  if (!n) return "暂无空缺";
  s.points--;
  log(s, "依宰相所荐，任命 " + n + " 名知州。");
  return "";
}
function notify(s: Game, title: string, lines: string[]) {
  const z = s.civil;
  z.reports.unshift({ day: s.day, title, lines });
  z.reports.length = Math.min(z.reports.length, 12);
  z.unread = Math.min(z.unread + 1, z.reports.length);
  log(s, "朝堂 · " + title + "。" + lines[0]);
}
function task(c: City, policy: string) {
  if (policy === policies[5] && c.lastTax > 0 && c.love < 100) return 5;
  if (policy === policies[4] && c.wall < 100) return 4;
  if (policy === policies[3] && c.lastTax > 0) return 3;
  if (policy === policies[1] && c.wealth < 100) return 1;
  if (policy === policies[2] || c.love < 65 || c.refugees > 1400) return 2;
  if (c.wealth < 100) return 1;
  if (c.wall < 100) return 4;
  return c.lastTax > 0 ? 3 : 2;
}
function need(c: City, policy: string) {
  switch (policy) {
    case "兴商富民":
      return 100 - c.wealth;
    case "充实府库":
      return c.lastTax / 10;
    case "修城备战":
      return 100 - c.wall;
    case "轻徭薄赋":
      return c.lastTax > 0 ? 100 - c.love : 0;
    default:
      return 100 - c.love + Math.min(c.refugees / 100, 30);
  }
}
export function governance(s: Game) {
  const z = s.civil;
  if (!z.budget || !s.day || z.last === s.day) return;
  if (s.day % 30) {
    if (z.until && s.day >= z.until) {
      notify(s, "国策期满", ["已停拨州政经费，请核定新方针。"]);
      z.budget = z.until = 0;
    }
    return;
  }
  z.last = s.day;
  purge(s);
  const chief = at(s, "宰相");
  const expires = z.until > 0 && s.day >= z.until;
  if (!chief || (s.day > z.until && z.until > 0)) {
    notify(s, "州政停办", [
      chief ? "国策期满，请续令。" : "宰相出缺，请任命后重新颁令。",
    ]);
    z.budget = z.until = 0;
    return;
  }
  const appointed = z.auto ? fill(s) : 0;
  const officers = ministries.map((m) => {
    const p = at(s, m);
    return p ? profile(s, p.name) : null;
  });
  const [pm, military, treasurer, censor, scholar] = officers;
  const seats = new Map(z.posts.map((p) => [p.seat, p]));
  const towns = s.cities.filter((c) => c.owner === s.side),
    jobs = towns
      .flatMap((c) => {
        const p = seats.get(c.id);
        if (!p) return [];
        const plan = p.policy === inherited ? z.policy : p.policy;
        return [
          {
            c,
            p,
            plan,
            priority:
              (p.last < 0 ? 2000 : (s.day - p.last) * 2) +
              need(c, plan) +
              (p.policy === inherited ? 0 : 200),
          },
        ];
      })
      .sort((a, b) => b.priority - a.priority || b.c.pop - a.c.pop);
  const bonus = statecraft(s);
  const capacity = Math.min(
    jobs.length,
    Math.floor(
      Math.max(0, Math.min(z.budget, s.money - reserve, room(s, "州政"))) /
        grant,
    ),
  );
  let income = 0,
    settled = 0,
    love = 0,
    wealth = 0,
    wall = 0,
    leak = 0,
    spent = 0,
    processed = 0,
    skipped = 0;
  const examples: string[] = [],
    concerns: string[] = [];
  const score = (
    o: Scholar | null,
    k: keyof Pick<Scholar, "politics" | "civic" | "honest" | "finance">,
  ) => (o ? Math.floor((o[k] * o.loyal) / 100) : 0);
  for (const { c, p, plan } of jobs) {
    if (processed === capacity) break;
    const o = profile(s, p.name);
    const risk =
      100 -
      o.honest +
      Math.max(0, o.ambition - o.loyal) -
      score(censor, "honest") / 2;
    const action = plan === policies[3] ? 3 : task(c, plan);
    const cost = action === 3 ? 3 : grant;
    const waste = clamp(
      Math.floor((risk * cost) / 120),
      0,
      Math.floor(cost * 0.6),
    );
    const power =
      administration(s, s.cities.indexOf(c)) *
      ((cost - waste) / cost) *
      (1 + bonus / 100) *
      (0.4 + (o.politics + o.loyal + score(pm, "politics")) / 400);
    let text = "";
    if (action === 1) {
      const n = Math.min(
        100 - c.wealth,
        Math.max(
          1,
          Math.round((power * (o.finance + score(scholar, "civic") / 3)) / 38),
        ),
      );
      c.wealth += n;
      wealth += n;
      text = "开市 · 富裕 +" + n;
    } else if (action === 3) {
      const n = Math.ceil(
        (c.lastTax * power * (o.finance + score(treasurer, "finance"))) / 850,
      );
      if (n <= cost) {
        skipped++;
        continue;
      }
      income += n;
      text = "清查税源 · 入库 " + fmt(n) + " 两";
    } else if (action === 4) {
      const n = Math.min(
        100 - c.wall,
        Math.max(
          1,
          Math.round((power * (o.politics + score(military, "politics"))) / 25),
        ),
      );
      wall += n;
      c.wall += n;
      text = "修城 · 城防 +" + n;
    } else {
      const n = Math.min(c.refugees, Math.floor(power * o.civic * 3));
      const gain = Math.min(
        100 - c.love,
        Math.max(
          1,
          Math.round(
            (power * (o.civic + score(scholar, "civic") / 3)) /
              (action === 5 ? 15 : 30),
          ),
        ),
      );
      c.refugees -= n;
      c.pop += n;
      settled += n;
      c.love += gain;
      love += gain;
      text =
        (action === 5 ? "赈恤" : "安置") + " " + fmt(n) + " 人 · 民心 +" + gain;
    }
    processed++;
    spent += cost;
    leak += waste;
    p.last = s.day;
    commend(s, p.name);
    p.work = text + (waste ? " · 损耗 " + waste + " 两" : "");
    if (examples.length < 3)
      examples.push(c.name + "知州" + o.name + " · " + p.work);
    if (waste >= 5 && concerns.length < 2)
      concerns.push(
        c.name + o.name + "经费损耗 " + waste + " 两，可考虑换任。",
      );
  }

  if (processed) for (const o of officers) if (o) commend(s, o.name);
  postCash(s, "查税", income);
  postCash(s, "州政", spent);
  const drill =
    processed && military && s.drill < 100 && score(military, "politics") >= 40
      ? 1
      : 0;
  s.drill += drill;
  const lines = [
    "拨款 " +
      fmt(spent) +
      " 两（含损耗 " +
      leak +
      "），另入库 " +
      fmt(income) +
      " 两。" +
      (appointed ? "新任知州 " + appointed + " 人。" : "") +
      (bonus ? "宗室助政，施政效力 +" + bonus + "%。" : ""),
    "安置 " +
      fmt(settled) +
      " 人，合计民心 +" +
      love +
      "、富裕 +" +
      wealth +
      "、城防 +" +
      wall +
      "，全军训练 +" +
      drill +
      "。",
    ...(processed
      ? [
          "本月履职的中枢官员和 " +
            processed +
            " 位知州各记政绩一功，可到「官职与封爵」查阅。",
        ]
      : []),
    ...examples,
    ...concerns,
  ];
  if (jobs.length < towns.length)
    lines.push("仍有 " + (towns.length - jobs.length) + " 州缺知州。");
  if (skipped) lines.push(skipped + " 州免征或稽核不足抵费，未拨款。");
  const waiting = jobs.length - processed - skipped;
  if (waiting && room(s, "州政") < grant)
    lines.push("州政年度预算不足，" + waiting + " 州轮候。可在国家财政追加。");
  else if (waiting)
    lines.push(
      (capacity * grant < Math.min(jobs.length * grant, z.budget)
        ? "府库须留一千两，"
        : "本月名额已用尽，") +
        waiting +
        " 州轮候。",
    );
  if (scholar) {
    const weakest = [...towns].sort((a, b) => a.love - b.love)[0];
    if (weakest)
      lines.push(
        scholar.name +
          "进言 · " +
          (weakest.love < 65
            ? weakest.name + "民心仅 " + weakest.love + "，宜休养生息。"
            : s.grain < 15000
              ? "军粮渐少，宜赴市集备粮。"
              : "民心尚稳，可择富裕较低的州兴商。"),
      );
  }
  if (expires) {
    z.budget = z.until = 0;
    lines.push("国策期满，已停拨，待续令。");
  }
  notify(
    s,
    chief.name +
      "奏 · " +
      z.policy +
      " · 施政 " +
      processed +
      "/" +
      towns.length +
      " 州",
    lines,
  );
}
export function validCivil(s: Game) {
  const z = s.civil;
  const nat = (x: number) => Number.isSafeInteger(x) && x >= 0;
  if (
    !z ||
    !Array.isArray(z.posts) ||
    z.posts.length > s.cities.length + 5 ||
    !policies.includes(z.policy) ||
    !budgets.includes(z.budget) ||
    typeof z.auto !== "boolean" ||
    !nat(z.until) ||
    z.until > s.day + 1080 ||
    !(z.last === -1 || (nat(z.last) && z.last % 30 === 0 && z.last <= s.day)) ||
    !Array.isArray(z.reports) ||
    z.reports.length > 12 ||
    !nat(z.unread) ||
    z.unread > z.reports.length
  )
    return false;
  if (
    !z.reports.every(
      (r) =>
        r &&
        nat(r.day) &&
        r.day <= s.day &&
        typeof r.title === "string" &&
        r.title.length < 120 &&
        Array.isArray(r.lines) &&
        r.lines.length <= 16 &&
        r.lines.every((t) => typeof t === "string" && t.length <= 200),
    )
  )
    return false;
  const seats = new Set<string>(),
    names = new Set<string>();
  for (const p of z.posts) {
    if (
      !p ||
      seats.has(p.seat) ||
      names.has(p.name) ||
      !pool.has(p.name) ||
      !admitted(s, p.name) ||
      !(p.last === -1 || (nat(p.last) && p.last <= s.day)) ||
      typeof p.work !== "string" ||
      p.work.length > 120
    )
      return false;
    const central = ministries.includes(p.seat);
    if (
      (!central && !home(s, p.seat)) ||
      (p.policy !== inherited && (central || !policies.includes(p.policy)))
    )
      return false;
    const id = s.officers.findIndex((o) => o.id === p.name);
    if (id >= 0 && (!s.officers[id].hired || captor(s, id))) return false;
    seats.add(p.seat);
    names.add(p.name);
  }
  return true;
}
