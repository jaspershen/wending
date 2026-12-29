import { type Game, date, log } from "./game.ts";
import { record } from "./annals.ts";
import { ministers } from "./deliberation.ts";

type Edict = { day: number; name: string; by: string };
type Petition = { day: number; reason: string };
export function calendar(side = 0, day = 0) {
  return {
    edicts: [] as Edict[],
    start: side ? Math.min(180, day) : -1,
    petition: null as Petition | null,
    review: day,
    sovereign: "",
  };
}
const year = (day: number) => 959 + Math.floor((day + 180) / 360);
function ordinal(n: number): string {
  const han = "零一二三四五六七八九";
  if (n === 1) return "元";
  if (n < 10) return han[n];
  if (n < 100)
    return (
      (n >= 20 ? han[Math.floor(n / 10)] : "") +
      "十" +
      (n % 10 ? han[n % 10] : "")
    );
  return String(n);
}
export function reign(s: Game, d = s.day) {
  for (let i = s.calendar.edicts.length - 1; i >= 0; i--) {
    const e = s.calendar.edicts[i];
    if (e.day <= d) return e.name + ordinal(year(d) - year(e.day) + 1) + "年";
  }
  const start = s.calendar.start;
  if (start < 0 || d < start) return "显德" + ordinal(year(d) - 953) + "年";
  return (
    (s.side === 8 ? "开泰" : "建隆") + ordinal(year(d) - year(start) + 1) + "年"
  );
}
export function dual(s: Game, d = s.day) {
  return date(d) + " · " + reign(s, d);
}
const pool = [
  ["乾德", "修德安民，整饬朝纲。"],
  ["开宝", "广开财源，充实府库。"],
  ["靖边", "平息边患，安定军民。"],
  ["永宁", "息兵休养，使民得安。"],
  ["咸熙", "百业俱兴，天下和乐。"],
  ["天佑", "祈愿风调雨顺，五谷丰登。"],
  ["绍统", "承续大统，安抚群臣。"],
  ["承平", "与民休息，巩固新政。"],
  ["广济", "开仓恤贫，救济四方。"],
  ["景明", "广开言路，明察吏治。"],
  ["兴武", "整训诸军，重振武备。"],
  ["雍和", "和睦邻邦，通商互市。"],
];
export function proposals(s: Game) {
  const used = new Set([
    "建隆",
    "开泰",
    "显德",
    ...s.calendar.edicts.map((x) => x.name),
  ]);
  const offset =
    (s.calendar.edicts.length * 3 + (s.wars.some(Boolean) ? 2 : 0)) %
    pool.length;
  const candidates = [...pool.slice(offset), ...pool.slice(0, offset)].filter(
    ([name]) => !used.has(name),
  );
  // Later reigns also need three distinct names after the curated list runs out.
  fallback: for (const prefix of [
    "",
    "天",
    "大",
    "至",
    "景",
    "绍",
    "永",
    "安",
    "隆",
    "庆",
    "兴",
    "承",
    "和",
    "圣",
    "嘉",
    "显",
    "顺",
    "熙",
    "广",
    "开",
    "正",
    "崇",
    "建",
    "乾",
    "泰",
    "宣",
    "德",
  ]) {
    for (const a of "隆景承兴明永安和嘉顺宣建泰广绍开咸弘德天")
      for (const b of "昌熙平宁祐和庆泰兴治康定丰明盛瑞顺元德安") {
        if (candidates.length >= 3) break fallback;
        const name = prefix + a + b;
        if (
          a !== b &&
          a !== prefix &&
          !used.has(name) &&
          !candidates.some((c) => c[0] === name)
        )
          candidates.push([name, "愿新政顺遂，国泰民安。"]);
      }
  }
  const cabinet = ministers(s);
  return candidates.slice(0, 3).map(([name, reason], i) => ({
    name,
    reason,
    by: cabinet[i]
      ? cabinet[i].seat + " " + cabinet[i].name
      : ["中书省参议", "翰林院参议", "礼部参议"][i],
  }));
}
export function petitionDay(s: Game) {
  if (!s.side || s.ending || s.calendar.start < 0) return;
  const c = s.calendar;
  const ruler = s.officers[0].name;
  const accession =
    (c.sovereign && c.sovereign !== ruler) ||
    (s.house.since > c.review && s.house.since >= s.day - 1 && s.house.gen > 1);
  c.sovereign = ruler;
  if (c.petition || s.day <= c.review) return;
  const reason = accession
    ? "新君即位"
    : s.day === c.start + 30
      ? "立国满月"
      : (s.day + 180) % 360 === 0 && s.day - c.review >= 90
        ? "岁首布新"
        : "";
  if (!reason) return;
  c.petition = { day: s.day, reason };
  log(s, reason + "，群臣请议改元。可至朝堂裁定或沿用旧号。");
}
const legal = (name: string) =>
  typeof name === "string" &&
  /^[\u3400-\u4dbf\u4e00-\u9fff]{1,4}$/.test(name) &&
  !name.includes("年");
export function adjudicate(s: Game, choice: string | null) {
  const c = s.calendar;
  if (!s.side || c.start < 0 || s.event || s.battle || s.ending)
    return "当前不能改元";
  if (choice === null) {
    if (!c.petition) return "暂无改元奏请";
    log(s, "批复群臣，仍用旧年号。");
  } else {
    const name = choice.trim();
    if (!legal(name)) return "请填写一至四个汉字，无需加“年”";
    if (
      ["显德", s.side === 8 ? "开泰" : "建隆"].includes(name) ||
      c.edicts.some((x) => x.name === name)
    )
      return "此年号已经用过";
    if (c.edicts.at(-1)?.day === s.day) return "今日已改元";
    const by = proposals(s).find((x) => x.name === name)?.by ?? "御定";
    const old = reign(s);
    c.edicts.push({ day: s.day, name, by });
    const line =
      old +
      "，" +
      (by === "御定" ? by : "采纳" + by + "所议") +
      "，即日改元" +
      name +
      "，以今年为元年。";
    record(s, "朝政", line);
    log(s, line);
  }
  c.petition = null;
  c.review = s.day;
  return "";
}
export function validCalendar(s: Game) {
  const c = s.calendar;
  const day = (d: number) => Number.isInteger(d) && d >= 0 && d <= s.day;
  return (
    !!c &&
    (s.side ? day(c.start) : c.start === -1) &&
    day(c.review) &&
    typeof c.sovereign === "string" &&
    c.sovereign.length <= 40 &&
    Array.isArray(c.edicts) &&
    c.edicts.length <= s.day + 1 &&
    c.edicts.every(
      (e, i) =>
        e &&
        s.side &&
        day(e.day) &&
        e.day >= c.start &&
        e.day <= c.review &&
        (!i || e.day > c.edicts[i - 1].day) &&
        legal(e.name) &&
        !["显德", s.side === 8 ? "开泰" : "建隆"].includes(e.name) &&
        typeof e.by === "string" &&
        e.by.length > 0 &&
        e.by.length <= 40,
    ) &&
    new Set(c.edicts.map((e) => e.name)).size === c.edicts.length &&
    (c.petition === null ||
      !!(
        c.petition &&
        s.side &&
        day(c.petition.day) &&
        c.petition.day > c.review &&
        ["新君即位", "立国满月", "岁首布新"].includes(c.petition.reason)
      ))
  );
}
