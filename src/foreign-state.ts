import { realmsOfFrontier, oldFactions } from "./frontier.ts";
import type { Game } from "./game.ts";
import { successor, unsettled } from "./annals.ts";

export const blocs = ["宗室", "文臣", "武将"] as const;
export type Bloc = (typeof blocs)[number];
export type Court = {
  id: number;
  mandate: number;
  power: number[];
  favor: number;
  generation: number;
  dynasty: number;
  since: number;
  minority: number;
  crisis: Bloc | "";
  due: number;
  cooldown: number;
  trend: string;
};
type Dispatch = { id: number; day: number; text: string };
const profiles = [
  [1, 32, 26, 42],
  [2, 36, 24, 40],
  [3, 30, 42, 28],
  [4, 33, 33, 34],
  [5, 39, 38, 23],
  [6, 43, 29, 28],
  [9, 26, 44, 30],
  [10, 31, 25, 44],
  ...realmsOfFrontier.map((_, i) => [oldFactions + i, 33, 30 + i, 37 - i]),
];
export function newForeign() {
  return {
    last: -1,
    news: [] as Dispatch[],
    courts: profiles.map(
      ([id, ...power]): Court => ({
        id,
        mandate: 65,
        power,
        favor: 0,
        generation: 0,
        dynasty: 0,
        since: 0,
        minority: 0,
        crisis: "",
        due: 0,
        cooldown: 0,
        trend: "诸臣各守其职",
      }),
    ),
  };
}
export function court(s: Game, id: number) {
  return s.foreign?.courts.find((c) => c.id === id);
}
// Country IDs stay fixed across dynasties so treaties, fronts and prisoners keep their owners.
const titles = [
  "",
  "晋魏",
  "燕蓟",
  "楚梁",
  "岷蜀",
  "越吴",
  "郢荆",
  "",
  "",
  "粤广",
  "湘潭",
];
export function title(s: Game, id: number, original: string) {
  const d = court(s, id)?.dynasty;
  return d ? "新" + titles[id][(d - 1) % 2] : original;
}
export function minor(s: Game, c: Court) {
  if (c.generation) return c.minority > s.day;
  return unsettled(s, c.id) === 18;
}
export function dominant(c: Court) {
  return blocs[c.power.indexOf(Math.max(...c.power))];
}
export function policy(s: Game, c: Court) {
  return c.crisis
    ? "朝局动荡"
    : minor(s, c)
      ? "幼主辅政"
      : c.power[2] >= 40
        ? "武将主战"
        : c.power[1] >= 40
          ? "文臣主和"
          : c.power[0] >= 40
            ? "宗室守成"
            : "君臣共治";
}
export function modifiers(s: Game, id: number) {
  const c = court(s, id);
  if (!c || s.side !== 7)
    return { aggression: 0, envoy: 0, peace: 0, glory: 0 };
  const p = policy(s, c);
  const aggression =
    p === "武将主战"
      ? 1
      : p === "朝局动荡"
        ? -2
        : ["文臣主和", "幼主辅政", "宗室守成"].includes(p)
          ? -1
          : 0;
  return {
    aggression,
    envoy: c.favor + (p === "文臣主和" ? 8 : p === "武将主战" ? -6 : 0),
    peace:
      p === "朝局动荡"
        ? 1500
        : p === "文臣主和"
          ? 600
          : p === "武将主战"
            ? -450
            : 0,
    glory:
      Math.trunc((c.mandate - 65) / 4) -
      (c.crisis ? 10 : 0) -
      (c.generation && c.since + 90 > s.day ? 8 : 0),
  };
}
const houses = [
  "",
  "刘段韩",
  "耶律萧韩",
  "李许姚",
  "孟杜罗",
  "钱沈陆",
  "高梁邓",
  "",
  "",
  "刘陈邝",
  "周黄唐",
];
realmsOfFrontier.forEach((r, i) => {
  titles[oldFactions + i] = r.titles;
  houses[oldFactions + i] = r.houses;
});
// Fictional regnal names, distinct from the recruitable officer roster.
export function prince(c: Court, newHouse = false, next = true) {
  const branch = c.dynasty + Number(newHouse);
  const surname =
    !branch && c.id === 2
      ? "耶律"
      : !branch
        ? houses[c.id][0]
        : houses[c.id].slice(-2)[(branch - 1) % 2];
  const n = c.generation + Number(next) + c.id;
  return (
    surname +
    "承景弘元绍嘉彦廷"[Math.floor(n / 8) % 8] +
    "琮珩暄煦璟昱晖瑾"[n % 8]
  );
}
export function onThrone(s: Game, id: number, founder: string) {
  const c = court(s, id);
  return c?.generation
    ? prince(c, false, false)
    : (successor(s, id)?.name ?? founder);
}
export function validForeign(s: Game) {
  const z = s.foreign,
    range = (v: number, l: number, h: number) =>
      Number.isSafeInteger(v) && v >= l && v <= h;
  const line = (v: string) =>
    typeof v === "string" && v.length > 0 && v.length <= 220;
  return (
    !!z &&
    range(z.last, -1, s.day) &&
    (z.last === -1 || z.last % 30 === 0) &&
    Array.isArray(z.courts) &&
    z.courts.length === profiles.length &&
    z.courts.every(
      (c, i) =>
        c &&
        c.id === profiles[i][0] &&
        range(c.mandate, 0, 100) &&
        range(c.favor, -25, 25) &&
        Array.isArray(c.power) &&
        c.power.length === 3 &&
        c.power.every((v) => range(v, 0, 100)) &&
        c.power.reduce((a, b) => a + b, 0) === 100 &&
        range(c.generation, 0, s.day + 1) &&
        range(c.dynasty, 0, c.generation) &&
        range(c.since, 0, s.day) &&
        (!c.generation || c.since > 0) &&
        range(c.minority, 0, c.since + 360) &&
        (!c.minority || (c.generation > 0 && c.minority === c.since + 360)) &&
        (c.crisis === ""
          ? c.due === 0
          : blocs.includes(c.crisis) &&
            range(c.due, 1, s.day + 30) &&
            dominant(c) === c.crisis) &&
        range(c.cooldown, 0, s.day + 60) &&
        line(c.trend),
    ) &&
    Array.isArray(z.news) &&
    z.news.length <= 80 &&
    z.news.every(
      (e, i) =>
        e &&
        profiles.some((p) => p[0] === e.id) &&
        range(e.day, 0, i ? z.news[i - 1].day : s.day) &&
        line(e.text),
    )
  );
}
