import { cash as postCash } from "./accounts.ts";
import { type Game, clamp, log, report } from "./game.ts";
import { civilOffice, profile, knownScholar } from "./civil.ts";
import { inService, inactive, remember, promotePeers } from "./careers.ts";
import { ladders, danger, type Promotion } from "./loyalty.ts";
import { forecast } from "./finance.ts";

// Rank belongs to the person. A ministry, a field command and a fief are separate appointments.
export const civilRanks = [
  "未授官",
  "承务郎",
  "著作郎",
  "谏议大夫",
  "金紫光禄大夫",
];
export const grades = ["未入品", "七品", "五品", "三品", "一品"];
export const officePay = [0, 12, 24, 42, 72];
export const titlePay = [0, 10, 18, 30, 50, 80];
export const commands = [
  {
    name: "殿前都指挥使",
    effect: "陆上野战攻势 +4%",
    pay: 40,
    attack: 4,
    guard: 0,
  },
  { name: "招讨使", effect: "攻城攻势 +8%", pay: 35, attack: 8, guard: 0 },
  { name: "防御使", effect: "守御减伤 +8%", pay: 35, attack: 0, guard: 8 },
  { name: "水军都督", effect: "水战攻势 +8%", pay: 30, attack: 8, guard: 0 },
];
type RecordEntry = {
  name: string;
  merit: number;
  office: number;
  title: number;
  loyal: number;
};
type Fief = { name: string; city: string };
export function newPatents() {
  return {
    civil: [] as RecordEntry[],
    seals: commands.map(() => ""),
    fiefs: [] as Fief[],
    last: -1,
    paid: 0,
    short: 0,
    edicts: [] as { day: number; text: string }[],
  };
}
const index = (s: Game, name: string) =>
  s.officers.findIndex((o) => o.id === name);
const record = (s: Game, name: string) =>
  s.patents.civil.find((p) => p.name === name);
function dossier(s: Game, name: string) {
  let p = record(s, name);
  if (!p) {
    // Dual-service ministers keep their loyalty and decorations in the existing military roster.
    p = {
      name,
      merit: 0,
      loyal: index(s, name) > 0 ? 0 : profile(s, name).loyal,
      office: 0,
      title: 0,
    };
    s.patents.civil.push(p);
  }
  return p;
}
export function commend(s: Game, name: string) {
  const p = dossier(s, name);
  p.merit = Math.min(1000000, p.merit + 1);
}
export function rankOf(s: Game, name: string) {
  const i = index(s, name),
    o = s.officers[i],
    p = record(s, name),
    post = civilOffice(s, name);
  const h = o?.honors ?? p;
  const office = h?.office ?? 0,
    title = h?.title ?? 0,
    seal = s.patents.seals.indexOf(name);
  const merit = p?.merit ?? 0,
    war = o?.merit ?? 0;
  const loyal = o?.loyal ?? p?.loyal ?? (post ? profile(s, name).loyal : 0);
  const active = i > 0 ? inService(s, i) : !!post;
  const city = s.patents.fiefs.find((f) => f.name === name)?.city;
  const ranks = post ? civilRanks : ladders.封官.names;
  return {
    name,
    i,
    office,
    title,
    post,
    seal,
    active,
    merit,
    war,
    total: war + merit,
    loyal,
    city,
    ranks,
    salary: active
      ? officePay[office] + titlePay[title] + (commands[seal]?.pay ?? 0)
      : 0,
  };
}
export function register(s: Game) {
  return [
    ...new Set([
      ...s.officers
        .filter((o, i) => i > 0 && o.hired && !inactive(s, i))
        .map((o) => o.id),
      ...s.civil.posts.map((p) => p.name),
    ]),
  ];
}
export function commissionBonus(s: Game, i: number, focus: number) {
  if (i <= 0 || !inService(s, i)) return { attack: 0, guard: 0 };
  const o = s.officers[i],
    seat = s.patents.seals.indexOf(o.id);
  const command = seat === [0, 0, 3, 1, 2][focus] ? commands[seat] : undefined;
  return {
    attack: o.honors.office + (command?.attack ?? 0),
    guard: command?.guard ?? 0,
  };
}
export function rent(
  s: Game,
  city: string | undefined,
  title: number,
  actual = false,
) {
  if (!city) return 0;
  const c = s.cities.find((c) => c.id === city);
  if (!c || c.owner !== s.side) return 0;
  return Math.floor(
    ((actual ? Math.max(0, c.lastTax) : forecast(s, c).due) * title) / 20,
  );
}
function note(s: Game, name: string, text: string) {
  const line = name + " · " + text;
  s.patents.edicts.unshift({ day: s.day, text: line });
  s.patents.edicts.length = Math.min(s.patents.edicts.length, 32);
  log(s, line);
  const i = index(s, name);
  if (i > 0 && !inactive(s, i)) remember(s, i, text);
}
export function loyalty(s: Game, name: string, n: number) {
  const i = index(s, name),
    p = s.officers[i] ?? (knownScholar(s, name) ? dossier(s, name) : undefined);
  if (!p) return;
  p.loyal = clamp(p.loyal + n);
  if (i > 0 && p.loyal > danger) s.officers[i].honors.warned = -1;
}
export function auditPatents(s: Game) {
  const book = s.patents;
  for (const [k, name] of book.seals.entries())
    if (name && !inService(s, index(s, name))) {
      book.seals[k] = "";
      note(s, name, "交还" + commands[k].name + "印");
    }
  book.fiefs = book.fiefs.filter((f) => {
    const i = index(s, f.name);
    const held =
      i > 0 ? s.officers[i].hired && !inactive(s, i) : !!civilOffice(s, f.name);
    if (held && s.cities.some((c) => c.id === f.city && c.owner === s.side))
      return true;
    note(s, f.name, "收回" + f.city + "食邑");
    return false;
  });
}
export type Patent =
  | Promotion
  | "降官"
  | "削爵"
  | "授印"
  | "收印"
  | "赐邑"
  | "收邑";
export function proposal(s: Game, name: string, act: Patent, target = "") {
  const r = rankOf(s, name);
  let cost = 0,
    delta = 0,
    monthly = 0,
    text = "",
    error = "";
  if (act === "封官" || act === "加爵" || act === "降官" || act === "削爵") {
    const up = act === "封官" || act === "加爵",
      office = act === "封官" || act === "降官";
    const ladder = office ? ladders.封官 : ladders.加爵;
    const pay = office ? officePay : titlePay;
    const old = r[ladder.key],
      next = old + (up ? 1 : -1);
    const rank = (office ? r.ranks : ladder.names)[next];
    text = act + " · " + (rank ?? (up ? "已至最高" : "无可降减"));
    if (!rank) error = up ? "已达最高品级" : "已无官爵可降";
    else {
      cost = up ? ladder.price : 0;
      delta = up ? ladder.gain : office ? -10 : -15;
      monthly =
        pay[next] -
        pay[old] +
        (office ? 0 : rent(s, r.city, next) - rent(s, r.city, old));
      if (up && r.total < ladder.merit[next])
        error =
          "需功绩 " +
          ladder.merit[next] +
          "，还差 " +
          (ladder.merit[next] - r.total);
      if (!office && next === 0 && r.city) text += "，并收回" + r.city + "食邑";
    }
  } else if (act === "授印") {
    const k = commands.findIndex((x) => x.name === target);
    text = "授印 · " + target;
    monthly = commands[k]?.pay ?? 0;
    if (k < 0) error = "军职无效";
    else if (s.patents.seals[k]) error = "须先收回现任官印";
    else if (r.i <= 0 || r.post) error = "须为未任文职的武将";
    else if (r.seal >= 0) error = "一人只持一印";
    else if (!r.office && s.officers[r.i].skill < 80)
      error = "需统率 80 或已有官品";
  } else if (act === "收印") {
    if (r.seal < 0) error = "尚无军印";
    text = "收印 · " + (commands[r.seal]?.name ?? "");
    monthly = -(commands[r.seal]?.pay ?? 0);
    delta = -5;
  } else if (act === "赐邑") {
    text = "赐邑 · " + target;
    monthly = rent(s, target, r.title);
    if (!r.title) error = "须先加爵";
    else if (r.city) error = "每人只领一邑";
    else if (!s.cities.some((c) => c.id === target && c.owner === s.side))
      error = "须为本朝州府";
    else if (s.patents.fiefs.some((f) => f.city === target))
      error = "此州已有封主";
  } else if (act === "收邑") {
    if (!r.city) error = "尚无食邑";
    text = "收回" + (r.city ?? "") + "食邑";
    monthly = -rent(s, r.city, r.title);
    delta = -5;
  } else error = "诏令无效";
  if (!r.active) error = "仅可封赏在职文官或未被俘的麾下将领";
  else if (s.battle || s.ending || s.event) error = "请先处理当前事务";
  else if (!s.points) error = "本旬政令已用尽";
  else if (!error && s.money < cost) error = "府库钱财不足";
  return { cost, delta, monthly, text, error };
}
export function issuePatent(s: Game, name: string, act: Patent, target = "") {
  const p = proposal(s, name, act, target);
  if (p.error) return p.error;
  const r = rankOf(s, name),
    o = s.officers[r.i],
    h = o?.honors ?? record(s, name);
  const book = s.patents;
  if (act === "封官" || act === "加爵") {
    h![ladders[act].key]++;
    if (o) {
      promotePeers(s, r.i);
      o.honors.credited = o.merit;
      o.honors.waiting = -1;
    }
  } else if (act === "降官") h!.office--;
  else if (act === "削爵") h!.title--;
  else if (act === "授印")
    book.seals[commands.findIndex((x) => x.name === target)] = name;
  else if (act === "收印") book.seals[r.seal] = "";
  else if (act === "赐邑") book.fiefs.push({ name, city: target });
  if (act === "收邑" || (act === "削爵" && !h!.title))
    book.fiefs = book.fiefs.filter((f) => f.name !== name);
  loyalty(s, name, p.delta);
  s.points--;
  postCash(s, "朝廷赏赐", p.cost);
  note(s, name, p.text + (p.delta ? "，忠诚 " + rankOf(s, name).loyal : ""));
  return "";
}
export function stipend(s: Game, actual = false) {
  let salary = 0,
    fiefs = 0;
  const recipients: string[] = [],
    holders: string[] = [];
  for (const name of register(s)) {
    const r = rankOf(s, name);
    if (!r.active) continue;
    const n = rent(s, r.city, r.title, actual);
    if (n) holders.push(name);
    if (n || r.salary) recipients.push(name);
    salary += r.salary;
    fiefs += n;
  }
  return { salary, fiefs, total: salary + fiefs, recipients, holders };
}
export function settleStipends(s: Game) {
  const book = s.patents;
  if (!s.day || s.day % 30 || book.last === s.day) return;
  auditPatents(s);
  const bill = stipend(s, true);
  book.last = s.day;
  book.paid = Math.min(s.money, bill.total);
  book.short = bill.total - book.paid;
  postCash(s, "官俸", book.paid);
  if (book.short) {
    for (const name of bill.recipients) loyalty(s, name, -3);
    report(
      s,
      "官俸与食邑少发 " + book.short + " 贯，领俸者忠诚 −3，本月缺额不再追补。",
    );
  } else for (const name of bill.holders) loyalty(s, name, 2);
}
export function validPatents(s: Game) {
  const b = s.patents,
    nat = (n: number, max = 1e9) =>
      Number.isSafeInteger(n) && n >= 0 && n <= max;
  if (
    !b ||
    !Array.isArray(b.civil) ||
    b.civil.length > 400 ||
    !Array.isArray(b.seals) ||
    b.seals.length !== commands.length ||
    !Array.isArray(b.fiefs) ||
    b.fiefs.length > s.cities.length ||
    !Array.isArray(b.edicts) ||
    b.edicts.length > 32 ||
    !b.edicts.every(
      (e) =>
        e &&
        nat(e.day, s.day) &&
        typeof e.text === "string" &&
        e.text.length > 0 &&
        e.text.length <= 120,
    ) ||
    !nat(b.paid) ||
    !nat(b.short) ||
    !(b.last === -1
      ? !b.paid && !b.short
      : nat(b.last, s.day) && b.last > 0 && b.last % 30 === 0)
  )
    return false;
  const names = new Set<string>();
  for (const p of b.civil) {
    if (
      !p ||
      !knownScholar(s, p.name) ||
      names.has(p.name) ||
      !nat(p.merit, 1e6) ||
      (!p.merit && index(s, p.name) > 0) ||
      !nat(p.office, 4) ||
      !nat(p.title, 5) ||
      !nat(p.loyal, 100) ||
      ladders.封官.merit[p.office] > p.merit ||
      ladders.加爵.merit[p.title] > p.merit ||
      (index(s, p.name) > 0 && (p.office || p.title || p.loyal))
    )
      return false;
    names.add(p.name);
  }
  const seats = new Set<string>();
  for (const name of b.seals) {
    if (name === "") continue;
    const i = index(s, name);
    if (!inService(s, i) || seats.has(name) || civilOffice(s, name))
      return false;
    seats.add(name);
  }
  const cities = new Set<string>(),
    holders = new Set(register(s));
  for (const f of b.fiefs) {
    if (
      !f ||
      !holders.delete(f.name) ||
      cities.has(f.city) ||
      !s.cities.some((c) => c.id === f.city && c.owner === s.side) ||
      !rankOf(s, f.name).title
    )
      return false;
    cities.add(f.city);
  }
  return true;
}
