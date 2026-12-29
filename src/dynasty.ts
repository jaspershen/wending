import { successionFavor } from "./council.ts";
import { record as inscribe } from "./annals.ts";
import { cash as postCash } from "./accounts.ts";
import { inactive } from "./careers.ts";
import { type Game, clamp, log, date, imperialCommand } from "./game.ts";
import { honors } from "./loyalty.ts";
import { captor } from "./captivity.ts";

export const studies = ["政务", "兵法", "经义"] as const;
export const tuition = 300,
  lessons = 6;
type Prince = {
  name: string;
  birth: number;
  grades: number[];
  course: number;
  due: number;
};
type Reign = {
  name: string;
  start: number;
  end: number;
  age: number;
  reason: "传位" | "寿终" | "宫变";
  heir: string;
  merit: number;
  named: boolean;
};
export const year = 360;
const titles = "元允宗仲士承善汝崇景良友季同世";
function childName(gen: number, second: boolean) {
  if (gen === 1) return second ? "赵德芳" : "赵德昭";
  const n = gen - 2;
  return (
    "赵" +
    titles[n % titles.length] +
    (second ? "澄翊明谦睿景允丰" : "衡昭简弘宸安宁和")[
      Math.floor(n / titles.length) % 8
    ]
  );
}
const child = (gen: number, birth: number, second: boolean): Prince => ({
  name: childName(gen, second),
  birth,
  grades: [0, 0, 0],
  course: -1,
  due: 0,
});
export function newHouse() {
  return {
    gen: 1,
    birth: -32 * year,
    since: 0,
    health: 100,
    care: -1,
    politics: 0,
    heir: "",
    children: [child(1, -8 * year, false), child(1, -year, true)],
    history: [] as Reign[],
    news: [] as string[],
    unread: 0,
  };
}
export const age = (s: Game, birth = s.house.birth) =>
  Math.floor((s.day - birth) / year);
export const completed = (p: Prince) => p.grades.reduce((n, v) => n + v, 0);
export const chosen = (s: Game) =>
  s.house.children.find((p) => p.name === s.house.heir);
export const rank = (s: Game) =>
  s.side === 7 ? "太子" : s.side === 8 ? "世子" : "家嗣";
export function traits(s: Game, p: Prince) {
  const base =
    s.house.children[0]?.name === p.name ? [73, 65, 64] : [62, 78, 65];
  return base.map((n, i) => Math.min(100, n + p.grades[i] * 6));
}
export function statecraft(s: Game) {
  const p = chosen(s);
  return (
    Math.floor(s.house.politics / 10) +
    (p && completed(p) > 0 && age(s, p.birth) >= 8
      ? Math.floor((traits(s, p)[0] - 50) / 6)
      : 0)
  );
}
export function rulerBio(s: Game) {
  const h = s.house,
    last = h.history.at(-1);
  return last
    ? last.name +
        "之子，" +
        date(h.since) +
        (last.reason === "传位" ? "受禅" : "继位") +
        "。本局第 " +
        h.gen +
        " 代，治政 " +
        h.politics +
        "，统率 " +
        s.officers[0].skill +
        "。"
    : "";
}
function announce(s: Game, text: string) {
  const h = s.house;
  h.news.unshift(date(s.day) + " · " + text);
  h.news.length = Math.min(30, h.news.length);
  h.unread = Math.min(h.news.length, h.unread + 1);
  log(s, "宗室 · " + text);
}
const busy = (s: Game) =>
  s.event || s.battle || s.ending
    ? "请先处理当前事务"
    : !s.points
      ? "本旬政令已用尽"
      : "";
export function teach(s: Game, name: string, k: number) {
  const p = s.house.children.find((v) => v.name === name);
  const why = busy(s);
  if (why) return why;
  if (!p || !Number.isInteger(k) || !studies[k]) return "请核对人选和课程";
  if (p.due) return "仍在修习";
  if (completed(p) >= lessons || traits(s, p)[k] >= 100) return "此课已修毕";
  if (s.money < tuition) return "库银不足";
  postCash(s, "朝廷赏赐", tuition);
  s.points--;
  p.course = k;
  p.due = s.day + 30;
  log(s, "为" + name + "延师修习" + studies[k] + "，用银 " + tuition + " 两。");
  return "";
}
export function designate(s: Game, name: string) {
  const h = s.house,
    why = busy(s);
  if (why) return why;
  if (!h.children.some((p) => p.name === name) || h.heir === name)
    return "请另选子嗣";
  const change = !!h.heir;
  if (change) s.glory = clamp(s.glory - 5);
  h.heir = name;
  inscribe(
    s,
    "朝政",
    (change ? "改立" : "册立") + name + "为" + rank(s) + "。",
  );
  s.points--;
  log(
    s,
    (change ? "改立" : "册立") +
      name +
      "为" +
      rank(s) +
      (change ? "，声望 −5" : "") +
      "。",
  );
  return "";
}
export function treat(s: Game) {
  const h = s.house,
    why = busy(s);
  if (why) return why;
  if (h.health >= 100) return "身体康健";
  if (h.care >= 0 && s.day < h.care + year) return "一年内已调养";
  if (s.money < 1000) return "库银不足";
  h.health = clamp(h.health + 4);
  h.care = s.day;
  postCash(s, "朝廷赏赐", 1000);
  s.points--;
  log(s, "延医调养，体力恢复至 " + h.health + "。");
  return "";
}
export function handoverError(s: Game) {
  const p = chosen(s);
  return (
    busy(s) ||
    (!s.path
      ? "陈桥抉择后方可传位"
      : !p
        ? "请先确立" + rank(s)
        : age(s, p.birth) < 8
          ? "须年满八岁"
          : !completed(p)
            ? "须先修完一课"
            : s.house.children.some((c) => c.due)
              ? "请待子嗣结课"
              : imperialCommand(s)
                ? "请先卸下军令并回朝"
                : "")
  );
}
export function forecastHeir(s: Game, p: Prince) {
  const [politics, skill, virtue] = traits(s, p);
  const minor = age(s, p.birth) < 16,
    unnamed = !s.house.heir;
  const support =
    successionFavor(s, p.name) +
    (s.policies?.rule.gen === s.house.gen
      ? Math.floor(s.policies.rule.bond / 20)
      : 0) +
    Math.floor((virtue - 65) / 5) -
    (minor ? 3 : 0) -
    (unnamed ? 5 : 0);
  const glory = clamp(
    Math.round(s.glory * 0.65 + virtue * 0.35) -
      (minor ? 6 : 0) -
      (unnamed ? 10 : 0),
  );
  return { politics, skill: skill - (minor ? 15 : 0), support, minor, glory };
}
function births(s: Game, notify: boolean) {
  const h = s.house;
  for (const years of [20, 24]) {
    const second = years === 24;
    if (h.children.length !== Number(second) || age(s) < years) continue;
    const p = child(h.gen, h.birth + years * year, second);
    h.children.push(p);
    if (notify) announce(s, p.name + "诞生，可在宗室安排教养。");
  }
}
function succeed(s: Game, reason: Reign["reason"]) {
  const h = s.house,
    p = chosen(s) ?? h.children[0],
    r = s.officers[0];
  const effect = forecastHeir(s, p);
  if (s.side === 7 && (reason === "宫变" || (!h.heir && reason === "寿终"))) {
    const pretender = h.children.find((x) => x !== p && age(s, x.birth) >= 16);
    if (pretender) {
      s.schisms.succession = pretender.name;
      s.schisms.successionDay = s.day;
    }
  }
  const last: Reign = {
    name: r.name,
    start: h.since,
    end: s.day,
    age: age(s),
    reason,
    heir: p.name,
    merit: r.merit,
    named: !!h.heir,
  };
  inscribe(
    s,
    "朝政",
    last.name +
      reason +
      "，" +
      p.name +
      "继位。" +
      (effect.minor ? "幼主由群臣辅政。" : ""),
  );
  h.history.push(last);
  if (h.history.length > 40) h.history.shift();
  // Slot zero is the sovereign command. Preserve all existing orders and the roster ID.
  r.name = p.name;
  r.merit = 0;
  r.honors = honors();
  r.skill = effect.skill;
  r.style = effect.politics >= effect.skill ? 4 : 0;
  s.glory = effect.glory;
  for (const [i, o] of s.officers.entries())
    if (i && o.hired && !inactive(s, i) && !captor(s, i))
      o.loyal = clamp(o.loyal + effect.support);
  h.gen++;
  h.since = s.day;
  h.birth = p.birth;
  h.health = 100;
  h.care = -1;
  h.politics = effect.politics;
  if (s.courtBook) {
    s.courtBook.ward = "";
    s.courtBook.palace = 0;
    s.courtBook.audience = -1;
  }
  h.children = [];
  h.heir = "";
  births(s, false);
  announce(
    s,
    last.name +
      reason +
      "，" +
      (last.named ? "" : "未立储，长子") +
      p.name +
      "继位。" +
      (effect.minor ? "幼主由群臣辅政。" : "") +
      "声望 " +
      s.glory +
      "，在职将领忠诚 " +
      (effect.support >= 0 ? "+" : "") +
      effect.support +
      "。" +
      (imperialCommand(s) ? "原军令由新主接掌。" : ""),
  );
}
export function palaceSuccession(s: Game) {
  const h = s.house;
  if (!h.children.length) return;
  h.heir =
    h.children.find((p) => p.name !== (h.heir || h.children[0].name))?.name ??
    h.children[0].name;
  succeed(s, "宫变");
}
export function abdicate(s: Game, expected: string) {
  const why = handoverError(s);
  if (why) return why;
  if (expected !== s.house.heir) return "继承人有变，请重新核准";
  s.points--;
  succeed(s, "传位");
  return "";
}
export function houseTurn(s: Game) {
  const h = s.house;
  for (const p of h.children)
    if (p.due && p.due <= s.day) {
      p.grades[p.course]++;
      announce(
        s,
        p.name +
          "修毕" +
          studies[p.course] +
          "，" +
          ["治政", "统率", "德望"][p.course] +
          "升至 " +
          traits(s, p)[p.course] +
          "。",
      );
      p.due = 0;
      p.course = -1;
    }
  if (h.gen > 1) {
    births(s, true);
    if (s.day - h.birth === 16 * year) {
      s.officers[0].skill = clamp(s.officers[0].skill + 15);
      announce(s, s.officers[0].name + "年满十六，结束辅政，恢复亲领统率。");
    }
  }
  if (!s.path || s.day % 90 || age(s) < 45) return;
  const previous = h.health;
  h.health = Math.max(
    0,
    h.health -
      (age(s) >= 65 ? 3 : age(s) >= 55 ? 2 : 1) -
      Number(!!imperialCommand(s)),
  );
  if (!h.health) succeed(s, "寿终");
  else if ([60, 30, 10, 4].some((n) => previous > n && h.health <= n))
    announce(
      s,
      "体力降至 " +
        h.health +
        "。" +
        (h.heir ? "请核对传位安排。" : "请尽快确立" + rank(s) + "。"),
    );
}
export function validHouse(s: Game) {
  const h = s.house,
    integer = Number.isSafeInteger;
  const range = (n: number, lo: number, hi: number) =>
    integer(n) && n >= lo && n <= hi;
  if (
    !h ||
    !range(h.gen, 1, 1e8) ||
    !range(h.birth, -32 * year, s.day) ||
    !range(h.since, 0, s.day) ||
    !range(h.health, 1, 100) ||
    !range(h.care, -1, s.day) ||
    !range(h.politics, 0, 100) ||
    !Array.isArray(h.children) ||
    !Array.isArray(h.history) ||
    h.history.length !== Math.min(40, h.gen - 1) ||
    !Array.isArray(h.news) ||
    h.news.length > 30 ||
    !range(h.unread, 0, h.news.length) ||
    !h.news.every((t) => typeof t === "string" && t.length <= 300)
  )
    return false;
  if (h.gen === 1) {
    if (
      h.birth !== -32 * year ||
      h.since !== s.startDay ||
      h.politics !== 0 ||
      s.officers[0].name !== "赵匡胤"
    )
      return false;
  } else if (
    !s.path ||
    h.birth > h.since ||
    h.history.at(-1)?.heir !== s.officers[0].name ||
    h.history.at(-1)?.end !== h.since
  )
    return false;
  const expected =
    h.gen === 1 ? 2 : Number(age(s) >= 20) + Number(age(s) >= 24);
  if (
    h.children.length !== expected ||
    !h.children.every(
      (p, i) =>
        p &&
        p.name === childName(h.gen, i === 1) &&
        p.birth ===
          (h.gen === 1
            ? (i ? -1 : -8) * year
            : h.birth + (i ? 24 : 20) * year) &&
        Array.isArray(p.grades) &&
        p.grades.length === 3 &&
        p.grades.every((n) => range(n, 0, lessons)) &&
        completed(p) <= lessons &&
        (p.due === 0
          ? p.course === -1
          : range(p.due, s.day + 1, s.day + 30) &&
            range(p.course, 0, 2) &&
            completed(p) < lessons),
    )
  )
    return false;
  if (h.heir !== "" && !chosen(s)) return false;
  return h.history.every((v, i) => {
    const gen = h.gen - h.history.length + i;
    return (
      v &&
      range(v.start, 0, s.day) &&
      range(v.end, v.start, s.day) &&
      range(v.age, 0, 1e8) &&
      typeof v.named === "boolean" &&
      ["寿终", "传位", "宫变"].includes(v.reason) &&
      [childName(gen, false), childName(gen, true)].includes(v.heir) &&
      (i
        ? v.name === h.history[i - 1].heir && v.start === h.history[i - 1].end
        : gen === 1
          ? v.name === "赵匡胤" && v.start === s.startDay
          : [childName(gen - 1, false), childName(gen - 1, true)].includes(
              v.name,
            )) &&
      range(v.merit, 0, 1e10)
    );
  });
}
