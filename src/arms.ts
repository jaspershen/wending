import { liaoSites, northStart } from "./liao.ts";
import { frontier, hetao } from "./frontier.ts";
import type { Equipment } from "./arsenal.ts";
import { seats } from "./prefectures.ts";
import {
  type Game,
  type Battle,
  type Legion,
  battleCounts,
  fieldCounts,
  isFront,
  travel,
  sum,
} from "./game.ts";

export const branches = [
  "重装步兵",
  "轻步兵",
  "重骑兵",
  "轻骑兵",
  "弓弩兵",
  "水军",
  "工程兵",
];
export const ranks = ["皇家亲军", "中央禁军", "城防军队"];
export const advice = [
  "擅长接战和固守，重甲减慢行军",
  "山中穿行，险地机动",
  "平原突击强，山地受限，战马耗粮",
  "长途快行，迂回有利，攻城弱",
  "齐射守城，暴雨削弱射程",
  "江河舟运，渡江作战，平地较弱",
  "修路架桥，破门拆墙，野战较弱",
];
export const kits = [
  { name: "步骑均衡", row: [25, 20, 10, 10, 22, 5, 8] },
  { name: "重甲冲阵", row: [35, 5, 40, 5, 10, 0, 5] },
  { name: "轻骑奔袭", row: [5, 15, 10, 50, 15, 0, 5] },
  { name: "山地轻兵", row: [10, 50, 0, 10, 20, 0, 10] },
  { name: "江河舟师", row: [10, 15, 0, 5, 20, 40, 10] },
  { name: "攻坚破城", row: [20, 15, 0, 0, 30, 5, 30] },
  { name: "坚守强弩", row: [35, 10, 0, 5, 40, 0, 10] },
];
export function newArms() {
  return [
    [25, 10, 15, 10, 25, 5, 10],
    [...kits[0].row],
    [20, 30, 5, 5, 25, 5, 10],
  ];
}
export type Table = number[][];
export type Outfit = {
  load?: Equipment;
  table: Table;
  enemy: number;
  forage: number;
};
export const validKit = (i?: number) =>
  i === undefined || (Number.isInteger(i) && i >= 0 && i < kits.length);
export const validTable = (a: Table) =>
  Array.isArray(a) &&
  a.length === 3 &&
  a.every(
    (r) =>
      Array.isArray(r) &&
      r.length === 7 &&
      r.every((n) => Number.isInteger(n) && n >= 0 && n <= 100) &&
      sum(r) === 100,
  );
export function tableFor(s: Game, kit?: number): Table {
  return kit === undefined ? s.arms : ranks.map(() => kits[kit].row);
}
export function drill(s: Game, t: Table) {
  if (s.battle || s.event || s.ending || s.points < 1) return "当前无法颁令";
  if (!validTable(t)) return "每军各兵种比例须为整数，合计 100%";
  if (t.every((r, i) => r.every((n, j) => n === s.arms[i][j])))
    return "编制未变";
  s.arms = structuredClone(t);
  s.points--;
  return "";
}
// Largest remainders keep each rank's headcount exact, even after attrition.
export function apportion(n: number, weights: number[]) {
  const base = sum(weights);
  if (!base) return weights.map(() => 0);
  const raw = weights.map((x) => n * x);
  const parts = raw.map((x) => Math.floor(x / base));
  const order = parts
    .map((_, j) => j)
    .sort((a, b) => (raw[b] % base) - (raw[a] % base) || a - b);
  for (let j = 0, left = n - sum(parts); j < left; j++) parts[order[j]]++;
  return parts;
}
export function distribute(counts: number[], table: Table) {
  const totals = branches.map(() => 0);
  counts.forEach((n, i) => {
    const parts = apportion(n, table[i]);
    parts.forEach((x, j) => (totals[j] += x));
  });
  return totals;
}
const passes = new Set(
  "潼关 陕州 华州 凤州 兴元 秦州 代州 雄州 霸州 忻州 隰州 泽州 剑州 利州 夔州 辰州 商州 朔州".split(
    " ",
  ),
);
const rivers = new Set(
  "寿州 扬州 和州 舒州 金陵 江陵 鄂州 杭州 襄州 洪州 润州 常州 苏州 岳州 江州 复州 楚州 泰州 黄州 湖州 池州 宣州 武昌 岳阳 汉阳 荆门 潭州 虔州 嘉州 渝州 泸州 梓州 扬州 越州 明州 温州 福州 泉州 广州 淮阳".split(
    " ",
  ),
);
const mountains = new Set(
  "辽州 潞州 太原 绛州 汾州 麟州 坊州 延州 耀州 晋州 邢州 蒲州 歙州 吉州 袁州 抚州 建州 衢州 处州 郴州 韶州 连州 邵州 桂州".split(
    " ",
  ),
);
export const landNames = ["平原", "山地", "江河", "关隘"];
export function terrain(id: number) {
  const [name, side, x, y] = seats[id];
  if (id >= northStart) return liaoSites[id - northStart][4];
  if (side === hetao) {
    if (name === "贺兰口") return 3;
    if (name === "胜州故城") return 2;
  }
  if (frontier(side)) return frontier(side)!.land;
  if (passes.has(name)) return 3;
  if (rivers.has(name)) return 2;
  if (
    mountains.has(name) ||
    (x < 110 && !(x > 103 && x < 105 && y > 30 && y < 31.6)) ||
    (y < 29 && x < 119 && y > 24)
  )
    return 1;
  return 0;
}
// Regional weather uses only map coordinates and the game's five-day period.
export function sky(id: number, day: number) {
  const month = ((Math.floor(day / 30) + 6) % 12) + 1;
  const season = ["春", "夏", "秋", "冬"][Math.floor(((month + 9) % 12) / 3)];
  const [, , x, y] = seats[id];
  const band = Math.floor(day / 5);
  const roll =
    (Math.floor(x / 3) * 31 +
      Math.floor(y / 3) * 17 +
      15 +
      band * 43 +
      Math.floor(band / 7) * 23) %
    100;
  const weather =
    season === "冬" && y >= 33 && roll < 42
      ? "大雪"
      : roll < (season === "夏" ? (y < 34 ? 27 : 18) : season === "春" ? 12 : 5)
        ? "暴雨"
        : roll < 44
          ? "小雨"
          : roll < 65
            ? "阴"
            : "晴";
  return {
    season,
    weather,
    land: landNames[terrain(id)],
    until: (band + 1) * 5,
  };
}
export function doctrine(enemy: number) {
  if (enemy === hetao)
    return { name: "河套骑军", row: [13, 9, 35, 23, 15, 0, 5] };
  return enemy === 2
    ? { name: "辽骑", row: [10, 8, 33, 30, 14, 0, 5] }
    : [3, 5, 6, 9].includes(enemy)
      ? { name: "舟师", row: [15, 18, 4, 5, 22, 28, 8] }
      : [1, 4, 10].includes(enemy)
        ? { name: "山地步弩", row: [20, 35, 6, 6, 25, 0, 8] }
        : { name: "步骑", row: kits[0].row };
}
function weight(row: number[], factors: number[]) {
  return sum(row.map((v, i) => v * factors[i])) / Math.max(1, sum(row));
}
export function pace(base: number, id: number, day: number, row: number[]) {
  const land = terrain(id),
    weather = sky(id, day).weather;
  const speed = weight(row, [
    34,
    -17,
    13,
    -62,
    0,
    land === 2 ? -80 : 30,
    land === 0 ? 12 : -38,
  ]);
  const delay = weather === "大雪" ? 2 : weather === "暴雨" ? 1 : 0;
  const bridge =
    land === 2 && sum(row) > 0 && (row[5] + row[6]) * 100 >= sum(row) * 35;
  return Math.max(
    1,
    base +
      Math.round((base * speed) / 100) +
      Math.max(0, delay - (bridge ? 1 : 0)),
  );
}
export function routeDays(
  s: Game,
  a: Legion,
  id: number,
  day = s.day,
  table = tableFor(s, a.banner.kit),
) {
  return pace(travel(a.city, id), id, day, distribute(fieldCounts(a), table));
}
export function outfit(s: Game, enemy: number, kit?: number): Outfit {
  return { table: structuredClone(tableFor(s, kit)), enemy, forage: 100 };
}
export function deployed(s: Game, b: Battle) {
  if (!b.arms) return;
  const troops = distribute(battleCounts(s, b), b.arms.table);
  if (isFront(b) && b.allied)
    for (const a of s.legions) {
      if (a.wing?.joined && a.wing.main === b.banner?.id) {
        distribute(fieldCounts(a), a.wing.table ?? b.arms.table).forEach(
          (n, i) => (troops[i] += n),
        );
      }
    }
  return troops;
}
export function setForage(s: Game, b: Battle) {
  if (!b.arms) return;
  const row = deployed(s, b)!;
  b.arms.forage = forage(row);
}
export function forage(row: number[]) {
  const heavy = weight(row, [0, 0, 100, 40, 0, 0, 0]);
  return 100 + Math.max(0, Math.round((heavy - 20) * 0.6));
}
export function meal(b: Battle, n: number) {
  return Math.ceil((n * (b.arms?.forage ?? 100)) / 18500);
}
const factors = [
  [105, 91, 162, 126, 101, 58, 70],
  [95, 145, 46, 83, 110, 54, 93],
  [90, 91, 62, 72, 106, 166, 122],
  [105, 115, 52, 70, 121, 56, 134],
];
export function effects(
  id: number,
  day: number,
  row: number[],
  owner: number,
  defense = false,
) {
  const t = terrain(id),
    { weather } = sky(id, day),
    foe = doctrine(owner);
  const rain = weather === "暴雨",
    snow = weather === "大雪";
  const wet = rain ? 1 : snow ? 0.6 : weather === "小雨" ? 0.3 : 0;
  function power(r: number[], guard: boolean) {
    const front = weight(r, factors[t]);
    const protection = guard ? weight(r, [24, 5, 0, 0, 28, 0, 5]) : 0;
    const climate = weight(r, [4, 1, 25, 15, 31, t === 2 ? 4 : 12, 5]) * wet;
    return Math.max(35, front + protection - climate);
  }
  const own = power(row, defense),
    opposition = power(foe.row, !defense);
  const terrainBonus = [0, 7, 6, 13][t];
  const normal = power(kits[0].row, false);
  const attack = Math.round(
    100 + 0.7 * (own - normal) + (defense ? terrainBonus * 0.35 : 0) - wet * 6,
  );
  const pressure = Math.round(
    100 +
      0.4 * (opposition - power(kits[0].row, !defense)) +
      (defense ? 0 : terrainBonus * 0.3) -
      wet * 5,
  );
  const breach = Math.round(
    weight(row, [106, 90, 64, 54, 108, t === 2 ? 104 : 78, 248]) *
      (1 - 0.11 * wet),
  );
  const tactics = [
    0,
    weight(row, [8, 0, 35, 0, -12, 0, -10]),
    weight(row, [28, 5, 0, 0, 6, 0, 0]),
    weight(row, [0, 12, 0, 33, 0, 0, 0]),
    weight(row, [-6, 0, -10, 0, 37, 0, 0]) * (1 - wet),
    0,
  ];
  return { attack, pressure, breach, tactics, foe };
}
export function suitability(s: Game, a: Legion, id: number) {
  const day = s.day + routeDays(s, a, id);
  const e = effects(
    id,
    day,
    distribute(fieldCounts(a), tableFor(s, a.banner.kit)),
    s.cities[id].owner,
  );
  return Math.max(
    0.7,
    Math.min(1.3, (e.attack * 0.8 + e.breach * 0.2) / e.pressure),
  );
}
export function refit(s: Game, id: number, kit?: number) {
  const a = s.legions.find((a) => a.banner.id === id);
  if (
    !a ||
    a.wing ||
    a.routes.length ||
    a.retreat ||
    a.ready > s.day ||
    s.battle ||
    s.ending ||
    s.event
  )
    return "请待军团归营";
  if (!validKit(kit) || a.banner.kit === kit) return "请选择另一套编制";
  if (s.points < 1) return "本旬政令已用尽";
  if (kit === undefined) delete a.banner.kit;
  else a.banner.kit = kit;
  s.points--;
  return "";
}
