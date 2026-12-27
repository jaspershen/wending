import { cash as postCash } from "./accounts.ts";
import {
  type Game,
  clamp,
  sum,
  pendingCount,
  fieldCounts,
  log,
  report,
  fmt,
} from "./game.ts";
import {
  commands,
  register,
  rankOf,
  issuePatent,
  proposal,
  loyalty,
} from "./patents.ts";
import { ministries, appoint, knownScholar } from "./civil.ts";
import { assigned } from "./regions.ts";
import { nativeRealm, roster } from "./command.ts";
import { contacts, link, change, inService, remember } from "./careers.ts";

export const parties = [
  "开国功臣",
  "中枢文臣",
  "禁军将领",
  "地方实力派",
  "皇室宗亲",
  "外戚姻亲",
  "归附旧臣",
];
export const aims = [
  "论功行赏，保全旧部",
  "量入为出，节制军费",
  "集中兵力，速战立功",
  "就近设防，保境安民",
  "守卫京师，巩固宗室",
  "争取军职，维护亲旧",
  "任人唯才，厚待归附",
];
export const powerful = 55;
type Tenure = { name: string; seat: string; months: number };
type Charge = {
  day: number;
  accuser: string;
  target: string;
  source: number;
  side: number;
  fact: string;
  reason: string;
  score: number;
  relation: number;
  due: number;
  notified: boolean;
};
export function newPolitics() {
  return {
    monitors: [] as { name: string; until: number }[],
    favor: parties.map(() => 0),
    terms: [] as Tenure[],
    petition: null as Charge | null,
    last: -1,
    heard: -1,
    called: -1,
    reviewed: -1,
    history: [] as { day: number; text: string }[],
  };
}
export function influence(s: Game, side: number, n: number) {
  const f = s.politics.favor;
  f[side] = clamp(f[side] + n, -20, 20);
}
export function archive(s: Game, text: string, broadcast = false) {
  const h = s.politics.history;
  h.unshift({ day: s.day, text });
  h.length = Math.min(h.length, 32);
  if (broadcast) report(s, text);
  else log(s, text);
}
function affiliation(name: string, post: string, local: boolean, seal: number) {
  if (name === "赵光义") return 4;
  if (name === "高怀德") return 5;
  if (nativeRealm(name) > 0) return 6;
  if (local) return 3;
  if (post || name === "赵普" || name === "范质") return 1;
  if (seal >= 0 || name === "石守信" || name === "王审琦") return 2;
  return 0;
}
export function courtier(s: Game, name: string) {
  const r = rankOf(s, name),
    i = r.i,
    z = i > 0 ? assigned(s, i) : undefined;
  const central = ministries.includes(r.post);
  const side = affiliation(name, r.post, !!z || (!!r.post && !central), r.seal);
  const allies =
    i > 0
      ? contacts(s, i).filter(
          ({ t, j }) =>
            inService(s, j) && (t.sworn || t.teacher || t.score >= 20),
        )
      : [];
  const front =
    i > 0
      ? [...s.fronts, ...s.defenses, ...s.rescues].find((x) => x.leader === i)
      : undefined;
  const corps = i > 0 ? s.legions.find((x) => x.leader === i) : undefined;
  const forces = front
    ? sum(front.ours) + pendingCount(front)
    : corps
      ? sum(fieldCounts(corps))
      : z?.chief === i
        ? sum(
            z.cities.map((k) =>
              s.cities[k].owner === s.side ? s.cities[k].guards : 0,
            ),
          )
        : 0;
  const station = z
    ? z.name + (z.chief === i ? "主将" : "副将")
    : front || corps
      ? "领军主将"
      : "";
  const seat = r.post || commands[r.seal]?.name || station;
  const months =
    s.politics.terms.find((x) => x.name === name && x.seat === seat)?.months ??
    0;
  const official = central ? (r.post === "宰相" ? 28 : 20) : r.post ? 4 : 0;
  const military =
    (r.seal >= 0 ? 18 : 0) +
    (station ? 8 : 0) +
    Math.min(26, Math.floor(forces / 4000));
  const network = Math.min(15, allies.length * 5);
  const rank = 4 * r.office + 3 * r.title + (r.city ? 4 : 0);
  const seniority = Math.min(18, months * 3);
  const until = s.politics.monitors.find((x) => x.name === name)?.until ?? 0;
  const weight = clamp(
    8 +
      rank +
      network +
      official +
      military +
      seniority -
      (until > s.day ? 18 : 0),
  );
  return {
    ...r,
    side,
    allies,
    forces,
    station,
    seat,
    months,
    official,
    military,
    rank,
    network,
    seniority,
    weight,
    until,
  };
}
export type Courtier = ReturnType<typeof courtier>;
export function alignments(s: Game) {
  const people = register(s)
    .map((n) => courtier(s, n))
    .filter((p) => p.active)
    .sort((a, b) => b.weight - a.weight || b.total - a.total);
  const groups = parties
    .map((label, side) => {
      const members = people.filter((p) => p.side === side),
        favor = s.politics.favor[side];
      const raw = sum(
        members.slice(0, 3).map((p, i) => Math.round(p.weight / (i + 1))),
      );
      return {
        side,
        label,
        members,
        favor,
        weight: members.length ? clamp(raw + favor, 1) : 0,
      };
    })
    .sort((a, b) => b.weight - a.weight);
  return { people, groups };
}
// A petition describes a political risk, never a finding of guilt. Keep the facts
// at filing time so subsequent appointments and reloading cannot rewrite evidence.
function charges(s: Game, target: Courtier, people: Courtier[]) {
  const against = people.filter((p) => p.side !== target.side);
  function relation(p: Courtier) {
    return link(s, p.i, target.i)?.score ?? 0;
  }
  function motive(p: Courtier) {
    return (
      p.weight +
      (p.post === "御史中丞" ? 45 : 0) +
      (p.side === 1 && target.military > 0 ? 16 : 0) -
      relation(p) * 3 +
      (p.loyal < 55 ? 12 : 0)
    );
  }
  const source = against.sort((a, b) => motive(b) - motive(a))[0];
  if (!source) return null;
  const score = target.weight;
  const reason =
    target.network >= 10
      ? "朋党相援"
      : target.military >= 18
        ? "兵权过重"
        : target.rank >= 15
          ? "恩赏过厚"
          : target.months >= 3
            ? "久居要职"
            : "结党争权";
  const fact = [
    target.seat || "未掌要职",
    "连续任职 " + target.months + " 月",
    "所辖兵力 " + fmt(target.forces),
    "亲近同僚 " + target.allies.length + " 人",
    "官爵分 " + target.rank,
  ].join(" · ");
  return {
    day: s.day,
    accuser: source.name,
    target: target.name,
    source: source.side,
    side: target.side,
    fact,
    reason,
    score,
    relation: relation(source),
    due: 0,
    notified: false,
  };
}
export function finding(q: Charge) {
  return q.score >= powerful
    ? "确有权力集中之势，尚不能据此定罪。"
    : "权势未达警戒线，结党指控证据不足。";
}
function openCase(s: Game, q: Charge, manual: boolean) {
  s.politics.petition = q;
  s.politics.reviewed = s.day;
  archive(
    s,
    (manual ? "奉旨察议" : "弹劾") +
      " · " +
      q.accuser +
      "奏称" +
      q.target +
      q.reason +
      "，请裁定。",
    !manual,
  );
}
export function availableCase(s: Game, q: Charge) {
  return rankOf(s, q.target).active && rankOf(s, q.accuser).active;
}
export function politicsDay(s: Game) {
  const p = s.politics,
    q = p.petition;
  p.monitors = p.monitors.filter(
    (m) => m.until > s.day && rankOf(s, m.name).active,
  );
  if (q) {
    if (!availableCase(s, q) || s.day >= q.day + 30) {
      archive(
        s,
        q.accuser +
          "弹劾" +
          q.target +
          "，" +
          (!availableCase(s, q) ? "当事人离任或被俘" : "三十日未决") +
          "，存案不罚。",
      );
      p.petition = null;
    } else if (q.due && s.day >= q.due && !q.notified) {
      q.notified = true;
      archive(s, q.target + "案查毕。" + finding(q), true);
    }
  }
  if (!s.day || s.day % 30 || p.last === s.day) return;
  p.last = s.day;
  p.favor = p.favor.map((v) => v - Math.sign(v));
  const { people } = alignments(s);
  p.terms = people
    .filter((x) => x.seat)
    .map((x) => ({
      name: x.name,
      seat: x.seat,
      months: Math.min(1200, x.months + 1),
    }));
  if (p.petition || (p.reviewed >= 0 && s.day - p.reviewed < 60)) return;
  const fresh = alignments(s).people;
  for (const person of fresh) {
    if (person.until > s.day) continue;
    if (
      person.weight < powerful &&
      !(person.i > 0 && contacts(s, person.i).some((x) => x.t.score <= -20))
    )
      continue;
    const accusation = charges(s, person, fresh);
    if (
      accusation &&
      (person.weight >= powerful || accusation.relation <= -20)
    ) {
      openCase(s, accusation, false);
      break;
    }
  }
}
export function summon(s: Game, name: string, inspect: boolean) {
  const p = s.politics,
    r = courtier(s, name);
  if (s.event || s.ending || s.battle) return "请先处置当前事务";
  if (!s.points) return "本旬政令已用尽";
  if (!r.active) return "此人不在朝";
  if (inspect) {
    if (p.petition) return "尚有未决弹章";
    if (r.until > s.day) return "此人尚在监察期内";
    if (p.reviewed >= 0 && s.day - p.reviewed < 30)
      return "两次察议须间隔三十日";
    const q = charges(s, r, alignments(s).people);
    if (!q) return "暂无其他派系可陈异议";
    openCase(s, q, true);
  } else {
    if (p.called >= 0 && s.day - p.called < 30)
      return "每三十日只可单独召见一人";
    p.called = s.day;
    loyalty(s, name, 5);
    influence(s, r.side, 6);
    archive(
      s,
      "单独召见" + name + "，忠诚 +5，" + parties[r.side] + "声势 +6。",
    );
  }
  s.points--;
  return "";
}
export type Verdict =
  | "监察"
  | "昭雪"
  | "查证"
  | "调和"
  | "驳回"
  | "申饬"
  | "收印"
  | "降官"
  | "削爵"
  | "罢职"
  | "存案";
export function hearing(s: Game, action: Verdict) {
  const q = s.politics.petition;
  if (!q) return "无待审弹章";
  if (s.battle || s.event || s.ending) return "请先处置当前事务";
  if (action === "存案") return "";
  if (!availableCase(s, q)) return "当事人已离任或被俘，请存案";
  if (!s.points) return "本旬政令已用尽";
  if (action === "查证")
    return q.due
      ? "已奉旨查证"
      : s.day + 5 >= q.day + 30
        ? "余期不足五日"
        : s.money < 300
          ? "府库不足"
          : "";
  if (action === "监察" || action === "昭雪") {
    if (!q.notified) return "须先完成查证";
    if ((action === "监察") !== q.score >= powerful) return "与查证结果不符";
    return "";
  }
  if (action === "调和") return s.money < 500 ? "府库不足" : "";
  if (action === "收印" || action === "降官" || action === "削爵")
    return proposal(s, q.target, action).error;
  if (action === "罢职")
    return s.civil.posts.some((p) => p.name === q.target) ? "" : "未任文职";
  return action === "申饬" || action === "驳回" ? "" : "诏令无效";
}
export function adjudicate(s: Game, day: number, action: Verdict) {
  const p = s.politics,
    q = p.petition;
  if (!q || q.day !== day) return "此案已结或已更换";
  const error = hearing(s, action);
  if (error) return error;
  if (action === "查证") {
    s.points--;
    postCash(s, "朝廷赏赐", 300);
    q.due = s.day + 5;
    archive(s, "奉旨查证" + q.target + "案，五日后呈报。");
    return "";
  }
  let result = action as string;
  const a = rankOf(s, q.accuser),
    b = rankOf(s, q.target);
  if (action !== "存案") {
    if (action === "罢职") {
      const seat = s.civil.posts.find((x) => x.name === q.target)!.seat;
      const err = appoint(s, seat, "");
      if (err) return err;
      loyalty(s, q.target, -10);
      result += " · " + b.post;
    } else if (action === "收印" || action === "降官" || action === "削爵") {
      const err = issuePatent(s, q.target, action);
      if (err) return err;
    } else s.points--;
    if (action === "监察") {
      p.monitors.push({ name: q.target, until: s.day + 90 });
      influence(s, q.side, -5);
      loyalty(s, q.target, -3);
      result += "九十日，权势 −18";
    } else if (action === "昭雪") {
      loyalty(s, q.target, 5);
      influence(s, q.source, -5);
      s.glory = clamp(s.glory + 1);
      result += "，声望 +1";
    } else if (action === "调和") {
      postCash(s, "朝廷赏赐", 500);
      loyalty(s, q.target, 2);
      loyalty(s, q.accuser, 2);
      influence(s, q.source, -2);
      influence(s, q.side, -2);
    } else if (action === "驳回") {
      loyalty(s, q.target, 3);
      loyalty(s, q.accuser, -3);
      influence(s, q.side, 4);
      influence(s, q.source, -4);
    } else {
      if (action === "申饬") loyalty(s, q.target, -6);
      loyalty(s, q.accuser, 2);
      influence(s, q.source, 4);
      influence(s, q.side, -8);
      if (q.score < powerful) {
        s.glory = clamp(s.glory - 3);
        result += "，证据不足，声望 −3";
      }
    }
    if (a.i > 0 && b.i > 0 && action !== "监察" && action !== "昭雪")
      change(s, a.i, b.i, action === "调和" ? 15 : -6, "弹章 · " + action);
    for (const r of [a, b])
      if (r.i > 0)
        remember(s, r.i, q.accuser + "弹劾" + q.target + " · " + result);
  }
  p.petition = null;
  archive(s, q.accuser + "弹劾" + q.target + " · " + result + "，结案。");
  return "";
}
export function validPolitics(s: Game) {
  const p = s.politics;
  const num = (n: number, max: number, min = 0) =>
    Number.isSafeInteger(n) && n >= min && n <= max;
  const text = (v: string) =>
    typeof v === "string" && v.length > 0 && v.length <= 180;
  const person = (name: string) =>
    roster.indexOf(name) > 0 || knownScholar(s, name);
  if (
    !p ||
    ![p.last, p.called, p.heard, p.reviewed].every((d) => num(d, s.day, -1)) ||
    (p.last !== -1 && (!p.last || p.last % 30)) ||
    !Array.isArray(p.favor) ||
    p.favor.length !== parties.length ||
    !p.favor.every((n) => num(n, 20, -20)) ||
    !Array.isArray(p.terms) ||
    p.terms.length > 450 ||
    !Array.isArray(p.history) ||
    p.history.length > 32 ||
    !p.history.every((e) => e && num(e.day, s.day) && text(e.text))
  )
    return false;
  if (
    !Array.isArray(p.monitors) ||
    p.monitors.length > 3 ||
    !p.monitors.every(
      (x) => x && person(x.name) && num(x.until, s.day + 90, s.day + 1),
    ) ||
    new Set(p.monitors.map((x) => x.name)).size !== p.monitors.length
  )
    return false;
  const names = new Set<string>();
  for (const t of p.terms) {
    if (
      !t ||
      !person(t.name) ||
      names.has(t.name) ||
      !text(t.seat) ||
      !num(t.months, 1200, 1)
    )
      return false;
    names.add(t.name);
  }
  const q = p.petition;
  return (
    q === null ||
    (!!q &&
      q.day === p.reviewed &&
      num(q.day, s.day) &&
      s.day < q.day + 30 &&
      person(q.accuser) &&
      person(q.target) &&
      q.accuser !== q.target &&
      num(q.source, 6) &&
      num(q.side, 6) &&
      q.source !== q.side &&
      text(q.fact) &&
      text(q.reason) &&
      num(q.score, 100) &&
      num(q.relation, 60, -60) &&
      num(q.due, q.day + 29) &&
      (!q.due || (q.due >= q.day + 5 && q.due <= s.day + 5)) &&
      q.notified === !!(q.due && q.due <= s.day))
  );
}
