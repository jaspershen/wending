import { cash as postCash } from "./accounts.ts";
import { commissionBonus, auditPatents } from "./patents.ts";
import {
  type Game,
  type Battle,
  available,
  clamp,
  log,
  report,
  leaders,
  isFront,
  sum,
} from "./game.ts";
import { roster } from "./command.ts";
import { captor } from "./captivity.ts";
import { civilOffice } from "./civil.ts";
import { assigned } from "./regions.ts";
import { terrain, deployed } from "./arms.ts";

export const subjects = ["统军", "骑战", "水战", "攻城", "守御", "治政"];
export const natures = ["忠厚", "骁勇", "谨慎", "多谋", "好胜"];
export const natureText = [
  "同袍取胜时更易结交",
  "主攻得胜时多获历练",
  "败退时伤势较轻",
  "受教时多获历练",
  "胜时进步快，败时易生嫌隙",
];
type Entry = { day: number; text: string };
type Career = {
  id: string;
  xp: number;
  wins: number;
  losses: number;
  major: number;
  practice: number[];
  course?: { subject: number; left: number };
  injury: number;
  status: "在世" | "致仕" | "辞世";
  history: Entry[];
};
type Tie = {
  a: string;
  b: string;
  score: number;
  teacher: string;
  sworn: boolean;
  next: number;
  feast: number;
  last: string;
};
export function newCareers() {
  return { files: [] as Career[], ties: [] as Tie[] };
}
const index = (s: Game, name: string) =>
  s.officers.findIndex((o) => o.id === name);
function freshFile(id: string): Career {
  return {
    id,
    xp: 0,
    wins: 0,
    losses: 0,
    major: 0,
    practice: subjects.map(() => 0),
    injury: 0,
    status: "在世",
    history: [],
  };
}
export function file(s: Game, i: number) {
  const id = s.officers[i].id;
  return s.careers.files.find((p) => p.id === id) ?? freshFile(id);
}
function write(s: Game, i: number) {
  const p = file(s, i);
  if (!s.careers.files.includes(p)) s.careers.files.push(p);
  return p;
}
export function inactive(s: Game, i: number) {
  return (
    Array.isArray(s.careers?.files) &&
    s.careers.files.some(
      (p) => p?.id === s.officers[i]?.id && p.status !== "在世",
    )
  );
}
export function inService(s: Game, i: number) {
  return i > 0 && !!s.officers[i]?.hired && !inactive(s, i) && !captor(s, i);
}
// Scenario ages, traits and starting aptitudes use the stable roster, not array order in an imported save.
const ages = [
  32, 31, 34, 20, 37, 33, 41, 38, 49, 39, 28, 34, 40, 32, 35, 46, 36, 51, 37,
  29, 42, 35, 38, 32, 40, 26, 38, 32, 30, 40, 48, 43, 38, 37, 36, 33, 42, 52,
  43, 39, 36, 45, 42, 36, 39, 28, 44, 35, 31, 51, 26, 38, 34, 45, 27, 41, 21,
  36, 42, 32, 39, 33, 34, 29, 32, 38, 35, 43, 35, 49, 40, 37, 45, 30, 36, 42,
  36, 34, 39, 41, 44, 33,
];
export function biography(s: Game, i: number) {
  const o = s.officers[i],
    p = file(s, i),
    seed = roster.indexOf(o.id);
  const age =
    i === 0
      ? Math.floor((s.day - s.house.birth) / 360)
      : (ages[seed] ?? 32) +
        Math.floor((p.status === "辞世" ? p.history[0].day : s.day) / 360);
  const nature = [0, 0, 2, 4, 3, 1, 2, 1, 0, 4, 2, 1][seed] ?? (seed * 7) % 5;
  const level = Math.floor(p.xp / 50);
  const [command, cavalry, navy, siege, guard, politics] =
    p.practice.map(expertise);
  const stats = [
    o.skill,
    clamp(
      60 + ((seed * 17) % 31) + level + cavalry * 2 + (nature === 1 ? 6 : 0),
    ),
    clamp(
      60 + ((seed * 13) % 30) + level + siege + navy + (nature === 3 ? 8 : 0),
    ),
    clamp(
      54 + ((seed * 11) % 34) + politics * 4 + guard + (nature === 3 ? 9 : 0),
    ),
    clamp(
      62 + ((seed * 19) % 27) + command * 2 + level + (nature === 0 ? 7 : 0),
    ),
  ];
  return { age, nature, level, stats };
}
export const expertise = (xp: number) => Math.min(5, Math.floor(xp / 20));
export function remember(s: Game, i: number, text: string) {
  if (i <= 0 || !s.officers[i]) return;
  const p = write(s, i);
  p.history.unshift({ day: s.day, text });
  p.history.length = Math.min(16, p.history.length);
}
export function link(s: Game, i: number, j: number) {
  const a = s.officers[i]?.id,
    b = s.officers[j]?.id;
  return s.careers.ties.find(
    (t) => (t.a === a && t.b === b) || (t.a === b && t.b === a),
  );
}
export function contacts(s: Game, i: number) {
  const name = s.officers[i].id;
  return s.careers.ties
    .filter((t) => t.a === name || t.b === name)
    .map((t) => ({ t, j: index(s, t.a === name ? t.b : t.a) }));
}
export function relation(t?: Tie) {
  if (!t) return "初识";
  return t.score <= -20
    ? "宿怨"
    : t.score < 0
      ? "不睦"
      : t.score >= 30
        ? "知己"
        : t.score >= 12
          ? "相契"
          : "相识";
}
export function change(
  s: Game,
  i: number,
  j: number,
  delta: number,
  why: string,
) {
  let t = link(s, i, j);
  if (!t) {
    t = {
      a: s.officers[i].id,
      b: s.officers[j].id,
      score: 0,
      teacher: "",
      sworn: false,
      next: 0,
      feast: 0,
      last: "",
    };
    s.careers.ties.push(t);
  }
  t.score = clamp(t.score + delta, -60, 60);
  t.last = why;
  return t;
}
export function cohesion(s: Game, team: number[]) {
  let n = 0;
  for (const [k, i] of team.entries())
    for (const j of team.slice(k + 1)) {
      const t = link(s, i, j);
      if (!t) continue;
      n += Math.trunc(t.score / 10) + (t.teacher ? 2 : 0) + (t.sworn ? 3 : 0);
    }
  return clamp(n, -10, 10);
}
// Only ties to serving officers weigh in a prisoner's decision.
export function tiesToCourt(s: Game, i: number) {
  let weight = 0;
  for (const { j, t } of contacts(s, i)) {
    if (!inService(s, j)) continue;
    weight +=
      Math.trunc(t.score / 10) + (t.teacher ? 3 : 0) + (t.sworn ? 5 : 0);
  }
  return clamp(weight, -12, 12);
}
export function formationStaff(s: Game, b: Battle) {
  const ids = isFront(b) ? leaders(b) : [b.leader, b.deputy];
  if (isFront(b) && b.allied)
    for (const a of s.legions)
      if (a.wing?.joined && a.wing.main === b.banner?.id)
        ids.push(...leaders(a));
  return [...new Set(ids.filter((i) => i > 0))];
}
export function fieldSubject(s: Game, b: Battle) {
  if (b.defense) return 4;
  if (b.phase) return 3;
  if (terrain(b.target) === 2) return 2;
  const row = deployed(s, b);
  return row && (row[2] + row[3]) * 4 >= sum(row) ? 1 : 0;
}
export function fieldBonus(s: Game, b: Battle) {
  const ids = formationStaff(s, b),
    joint = cohesion(s, ids),
    focus = fieldSubject(s, b);
  let talent = 0,
    health = 0,
    safety = 0;
  for (const i of ids) {
    const p = file(s, i),
      r = i === b.leader ? 1 : 0.4;
    const { stats, level } = biography(s, i);
    talent +=
      r *
      (expertise(p.practice[focus]) * 2 +
        (Math.min(4, level) * (stats[1] + stats[2])) / 180);
    if (p.injury > s.day) health += r * 8;
    safety += (r * Math.min(4, level) * stats[2]) / 90;
  }
  const commission = commissionBonus(s, b.leader, focus);
  return {
    joint,
    commission,
    focus,
    attack:
      commission.attack +
      joint +
      Math.min(15, Math.floor(talent)) -
      Math.min(14, Math.round(health)),
    protection: commission.guard + Math.min(6, Math.floor(safety)),
  };
}
function gain(s: Game, i: number, subject: number, n: number, reason: string) {
  const p = write(s, i),
    o = s.officers[i],
    practiced = p.practice[subject],
    before = expertise(p.practice[subject]),
    level = Math.floor(p.xp / 50);
  p.xp = Math.min(500, p.xp + n);
  p.practice[subject] = Math.min(100, p.practice[subject] + n);
  const up = expertise(p.practice[subject]) > before;
  const promote = level < Math.floor(p.xp / 50);
  if (promote) o.skill = clamp(o.skill + 1);
  const more =
    (up
      ? "，" +
        subjects[subject] +
        "升至 " +
        expertise(p.practice[subject]) +
        " 级"
      : "") + (promote ? "，统率 " + o.skill : "");
  remember(
    s,
    i,
    reason +
      " · " +
      subjects[subject] +
      "研习 " +
      (p.practice[subject] - practiced) +
      more,
  );
  if (more && o.hired) log(s, o.name + " · " + reason + more);
}
export function afterAction(s: Game, b: Battle, win: boolean) {
  if (!b.duration) return;
  const ids = formationStaff(s, b),
    subject = fieldSubject(s, b);
  const where = s.cities[b.target].name;
  const loss = (b.start - sum(b.ours)) / Math.max(1, b.start);
  const rivals = [
    ...new Set(
      [b.rival, b.clash?.deputy ?? b.assault?.deputy]
        .map((name) => (name ? index(s, name) : -1))
        .filter((i) => i > 0 && !ids.includes(i)),
    ),
  ];
  for (const i of [...ids, ...rivals]) {
    const ours = ids.includes(i),
      won = ours === win;
    const p = write(s, i),
      { nature } = biography(s, i);
    if (won) p.wins++;
    else p.losses++;
    const leader = ours ? i === b.leader : s.officers[i].id === b.rival;
    const field = ours
      ? subject
      : subject === 3
        ? 4
        : subject === 4
          ? 0
          : subject;
    const lane = won ? (leader ? 14 : 10) : 6;
    gain(
      s,
      i,
      field,
      lane + (won && (nature === 4 || (nature === 1 && leader)) ? 3 : 0),
      where + (won ? "得胜" : "败退") + (leader ? "领军" : "参战"),
    );
    if (ours && subject === 3) {
      const secondary = fieldSubject(s, { ...b, phase: 0 });
      gain(s, i, secondary, 5, "野战接敌");
    }
    if (ours && !won && loss >= 0.3 && leader) {
      p.injury = Math.max(p.injury, s.day + (nature === 2 ? 10 : 20));
      remember(s, i, "负伤，休养 " + (p.injury - s.day) + " 日，仍可领兵");
      log(s, s.officers[i].name + "负伤，休养期间领军战力降低。");
    }
  }
  for (const squad of [ids, rivals])
    for (const [k, i] of squad.entries())
      for (const j of squad.slice(k + 1)) {
        const ok = (squad === ids) === win;
        const traits = [biography(s, i).nature, biography(s, j).nature];
        const t = change(
          s,
          i,
          j,
          ok ? (traits.includes(0) ? 10 : 8) : traits.includes(4) ? -13 : -8,
          where + (ok ? "并肩得胜" : "兵败生隙"),
        );
        if (ok && t.teacher)
          gain(
            s,
            t.teacher === s.officers[i].id ? j : i,
            fieldSubject(s, b),
            5,
            "随师出征",
          );
      }
  for (const i of ids)
    for (const j of rivals) change(s, i, j, -6, where + "两军对阵");
}
export type Edict =
  | "拜师"
  | "出师"
  | "赐宴"
  | "调解"
  | "结义"
  | "研习"
  | "致仕"
  | "复出"
  | "延医";
export const prices: Record<Edict, number> = {
  拜师: 200,
  出师: 0,
  赐宴: 300,
  调解: 400,
  结义: 500,
  研习: 0,
  致仕: 0,
  复出: 300,
  延医: 200,
};
export function feasible(s: Game, act: Edict, i: number, j = -1, subject = 0) {
  if (s.event || s.battle || s.ending) return "请先料理军情";
  if (!s.points) return "本旬政令已用尽";
  if (s.money < prices[act]) return "府库不足";
  if (i <= 0 || !s.officers[i]?.hired || captor(s, i))
    return "须为未被俘的麾下将领";
  const p = file(s, i);
  if (act === "复出")
    return p.status === "致仕" && biography(s, i).age < 75
      ? ""
      : "此人不能复出";
  if (!inService(s, i)) return "将领已离任";
  if (act === "延医") return p.injury > s.day ? "" : "当前无伤";
  if (act === "致仕")
    return !available(s, i)
      ? "须先卸任归营"
      : biography(s, i).age < 50 && p.wins + p.losses < 5
        ? "年满五十或参战五次方可致仕"
        : "";
  if (act === "研习")
    return !Number.isInteger(subject) ||
      !subjects[subject] ||
      subject === p.major
      ? "请选择另一门课业"
      : "";
  const t = link(s, i, j);
  if (act === "出师")
    return t && t.teacher === s.officers[j]?.id ? "" : "未拜此人为师";
  if (i === j || !inService(s, j)) return "请选择另一位未被俘的麾下将领";
  if (act === "拜师") {
    if (contacts(s, i).some(({ t }) => t.teacher))
      return "已有师徒之约，请先出师";
    if (contacts(s, j).some(({ t }) => t.teacher)) return "对方已有师徒之约";
    if ((t?.score ?? 0) < 0) return "请先调解嫌隙";
    if (s.officers[j].skill <= s.officers[i].skill && file(s, j).xp <= p.xp)
      return "老师须统率或历练更高";
  } else if (act === "结义") {
    if (!t || t.score < 30 || t.sworn) return "须交情达到 30，且尚未结义";
  } else if (act === "赐宴" || act === "调解") {
    if (t && s.day < t.feast) return "同一对将领每三十日可设宴或调解一次";
    if ((act === "调解") !== (t?.score ?? 0) < 0)
      return "请按交情选择设宴或调解";
  } else return "军令无效";
  return "";
}
export function edict(s: Game, act: Edict, i: number, j = -1, subject = 0) {
  const err = feasible(s, act, i, j, subject);
  if (err) return err;
  const p = write(s, i),
    name = s.officers[i].name;
  let detail = act as string;
  if (act === "研习") {
    p.major = subject;
    detail = "主修" + subjects[subject];
  } else if (act === "延医") p.injury = 0;
  else if (act === "致仕" || act === "复出") {
    p.status = act === "致仕" ? "致仕" : "在世";
    auditPatents(s);
    if (act === "致仕")
      for (const { t } of contacts(s, i)) {
        t.teacher = "";
        t.next = 0;
      }
  } else {
    const n =
      act === "赐宴"
        ? 15
        : act === "调解"
          ? 25
          : act === "拜师"
            ? 6
            : act === "结义"
              ? 10
              : 0;
    const t = change(s, i, j, n, act);
    if (act === "拜师") {
      t.teacher = s.officers[j].id;
      t.next = s.day + 10;
    }
    if (act === "出师") {
      t.teacher = "";
      t.next = 0;
    }
    if (act === "结义") {
      t.sworn = true;
      for (const a of [i, j])
        s.officers[a].loyal = clamp(s.officers[a].loyal + 3);
    }
    if (act === "调解" || act === "赐宴") t.feast = s.day + 30;
    detail = act + " · " + s.officers[j].name + "，交情 " + t.score;
    remember(
      s,
      j,
      (act === "拜师" ? "收徒" : act) + " · " + name + "，交情 " + t.score,
    );
  }
  remember(s, i, detail);
  log(s, name + " · " + detail);
  s.points--;
  postCash(s, "朝廷赏赐", prices[act]);
  return "";
}
export const tuition = 120;
export function atSchool(s: Game, i: number) {
  return (
    inService(s, i) &&
    file(s, i).injury <= s.day &&
    !s.fronts.some((a) => leaders(a).includes(i)) &&
    !s.rescues.some((a) => leaders(a).includes(i)) &&
    !s.defenses.some((a) => leaders(a).includes(i)) &&
    !s.moves.some((m) => m.officers.includes(i)) &&
    !s.legions.some(
      (a) =>
        leaders(a).includes(i) &&
        (a.ready > s.day || a.retreat || a.wing || a.routes.length > 0),
    )
  );
}
export function seminarError(s: Game, i: number, subject: number) {
  if (
    !Number.isInteger(i) ||
    !inService(s, i) ||
    !Number.isInteger(subject) ||
    !subjects[subject]
  )
    return "请选在任将领与课业";
  const p = file(s, i);
  if (p.course) return "已有课业";
  if (!atSchool(s, i)) return "待将领归营且伤愈后再授课";
  if (p.practice[subject] >= 100) return "此项专长已修满";
  if (s.event || s.ending || s.battle) return "请先料理军情";
  if (s.points < 1 || s.money < tuition)
    return "需 1 政令与 " + tuition + " 两";
  return "";
}
export function seminar(s: Game, i: number, subject: number) {
  const why = seminarError(s, i, subject);
  if (why) return why;
  s.points--;
  postCash(s, "军需", tuition);
  write(s, i).course = { subject, left: 10 };
  remember(s, i, "入武学进修" + subjects[subject] + "，限十日");
  return "";
}
export function careerDay(s: Game) {
  for (const p of s.careers.files) {
    const c = p.course;
    if (!c) continue;
    const i = index(s, p.id);
    if (!atSchool(s, i)) continue;
    if (--c.left > 0) continue;
    delete p.course;
    const old = p.xp,
      practice = p.practice[c.subject];
    gain(s, i, c.subject, 20, "武学结业");
    report(
      s,
      s.officers[i].name +
        "结业 · " +
        subjects[c.subject] +
        " +" +
        (p.practice[c.subject] - practice) +
        "，历练 +" +
        (p.xp - old) +
        "。",
    );
  }
  for (const t of s.careers.ties) {
    if (!t.teacher || t.next > s.day) continue;
    t.next = s.day + 10;
    const master = index(s, t.teacher),
      i = index(s, t.teacher === t.a ? t.b : t.a);
    if (
      !available(s, i) ||
      !available(s, master) ||
      file(s, i).injury > s.day ||
      file(s, master).injury > s.day
    )
      continue;
    const add =
      (biography(s, i).nature === 3 ? 10 : 8) +
      (biography(s, master).stats[4] >= 80 ? 2 : 0);
    gain(s, i, file(s, i).major, add, "受教于" + t.teacher);
    change(s, i, master, 3, "传授兵法");
  }
  for (const p of s.careers.files) {
    const i = index(s, p.id);
    if (p.injury === s.day) {
      p.injury = 0;
      remember(s, i, "伤愈归队");
    }
    if (p.status === "致仕" && biography(s, i).age >= 75) {
      p.status = "辞世";
      p.injury = 0;
      remember(s, i, "致仕后辞世");
      report(s, p.id + "致仕后辞世，生平留存于将录。");
    }
  }
  if (s.day % 30) return;
  for (const z of s.zones) {
    const pair = [z.chief, z.deputy].filter((i) => inService(s, i));
    for (const i of pair) {
      const p = file(s, i);
      if (p.major !== 5) continue;
      gain(s, i, 5, 6, z.name + "理政");
      if (biography(s, i).stats[3] >= 80)
        for (const id of z.cities) {
          const c = s.cities[id];
          if (c.owner === s.side) c.love = clamp(c.love + 1);
        }
    }
    if (pair.length === 2) change(s, pair[0], pair[1], 2, z.name + "共事");
  }
}
export function promotePeers(s: Game, i: number) {
  for (const { t, j } of contacts(s, i)) {
    if (
      !inService(s, j) ||
      t.sworn ||
      t.teacher ||
      biography(s, j).nature !== 4 ||
      s.officers[j].honors.credited >= s.officers[j].merit ||
      s.officers[j].merit <= s.officers[i].merit
    )
      continue;
    change(s, i, j, -10, "同僚先升，心有不平");
    s.officers[j].loyal = clamp(s.officers[j].loyal - 2);
    remember(s, j, s.officers[i].name + "先升，忠诚 −2");
    log(
      s,
      s.officers[j].name +
        "功高未赏，对" +
        s.officers[i].name +
        "先升不满，忠诚 −2。",
    );
  }
}
export function validCareers(s: Game) {
  const book = s.careers,
    ids = new Set<string>(),
    pairs = new Set<string>(),
    bound = new Set<string>();
  const num = (n: number, cap: number) =>
    Number.isSafeInteger(n) && n >= 0 && n <= cap;
  if (
    !book ||
    !Array.isArray(book.files) ||
    book.files.length >= roster.length ||
    !Array.isArray(book.ties) ||
    book.ties.length > (roster.length * (roster.length - 1)) / 2
  )
    return false;
  for (const p of book.files) {
    if (
      !p ||
      index(s, p.id) <= 0 ||
      ids.has(p.id) ||
      !num(p.major, subjects.length - 1) ||
      !num(p.xp, 500) ||
      (p.course !== undefined &&
        (!p.course ||
          !num(p.course.left, 10) ||
          !p.course.left ||
          !num(p.course.subject, subjects.length - 1))) ||
      !num(p.wins, 1e9) ||
      !num(p.losses, 1e9) ||
      !num(p.injury, s.day + 20) ||
      (p.injury && p.injury <= s.day) ||
      !["在世", "致仕", "辞世"].includes(p.status) ||
      !Array.isArray(p.history) ||
      p.history.length > 16 ||
      !p.history.every(
        (e) =>
          e &&
          num(e.day, s.day) &&
          typeof e.text === "string" &&
          e.text.length > 0 &&
          e.text.length <= 120,
      ) ||
      !Array.isArray(p.practice) ||
      p.practice.length !== subjects.length ||
      !p.practice.every((n) => num(n, 100))
    )
      return false;
    const i = index(s, p.id);
    if (
      p.status !== "在世" &&
      (!s.officers[i].hired ||
        captor(s, i) ||
        assigned(s, i) ||
        civilOffice(s, p.id) ||
        !p.history.length ||
        (p.status === "辞世" && (p.injury || biography(s, i).age < 75)))
    )
      return false;
    ids.add(p.id);
  }
  for (const t of book.ties) {
    if (
      !t ||
      index(s, t.a) <= 0 ||
      index(s, t.b) <= 0 ||
      t.a === t.b ||
      !Number.isInteger(t.score) ||
      Math.abs(t.score) > 60 ||
      typeof t.sworn !== "boolean" ||
      typeof t.last !== "string" ||
      t.last.length > 100 ||
      !num(t.feast, s.day + 30) ||
      !num(t.next, s.day + 10) ||
      typeof t.teacher !== "string"
    )
      return false;
    const key = [t.a, t.b].sort().join("|");
    if (pairs.has(key)) return false;
    pairs.add(key);
    if (t.teacher) {
      if (
        ![t.a, t.b].includes(t.teacher) ||
        inactive(s, index(s, t.a)) ||
        inactive(s, index(s, t.b)) ||
        bound.has(t.a) ||
        bound.has(t.b) ||
        t.next <= s.day
      )
        return false;
      bound.add(t.a);
      bound.add(t.b);
    } else if (t.next) return false;
  }
  return true;
}
