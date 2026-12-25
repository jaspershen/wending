import { roads, seats } from "./prefectures.ts";
export { roads };
export const factions = [
  "后周",
  "北汉",
  "辽",
  "南唐",
  "后蜀",
  "吴越",
  "荆南",
  "大宋",
  "赵氏",
  "南汉",
  "武平",
];
export const colors = [
  "#21615d",
  "#963d29",
  "#60374a",
  "#425581",
  "#8b5e20",
  "#477129",
  "#75466b",
  "#9e3323",
  "#09546b",
  "#98501f",
  "#317282",
];
// Preserve the initial balance and coordinates of the original fifteen cities.
const original = [
  [49, 51, 180000, 8500],
  [31, 49, 94000, 5100],
  [34, 29, 52000, 3800],
  [26, 15, 87000, 6100],
  [47, 16, 33000, 2800],
  [69, 12, 91000, 7200],
  [60, 32, 72000, 3600],
  [86, 29, 57000, 3300],
  [75, 52, 61000, 4100],
  [60, 70, 40000, 3200],
  [73, 82, 142000, 6800],
  [90, 71, 103000, 5700],
  [31, 85, 54000, 3400],
  [40, 69, 66000, 3100],
  [10, 61, 52000, 4700],
];
const centers = new Set(
  "开封 太原 幽州 金陵 杭州 江陵 成都 广州 朗州".split(" "),
);
const major = new Set(
  "京兆 河中 镇州 扬州 秦州 凤翔 洪州 泉州 鄂州 润州 苏州 越州 福州 潭州 桂州 成都 广州 朗州 梓州 渝州 云州".split(
    " ",
  ),
);
const links = seats.map((_, i) =>
  roads.flatMap(([a, b]) => (a === i ? [b] : b === i ? [a] : [])),
);
export function goal(side: number) {
  return side === 8 ? 12 : seats.filter(([, owner]) => owner === 0).length + 4;
}
const names =
  "赵匡胤 石守信 王审琦 赵光义 赵普 高怀德 张令铎 罗彦瓌 韩通 李重进 曹彬 潘美 李处耘 党进 杨光义 慕容延钊 韩令坤 王全斌 郭进 张永德 向拱 王彦升 赵彦徽 杨业 郭无为 耶律休哥 林仁肇 卢绛 钱俶 孟昶".split(
    " ",
  );
export const styles = ["善战", "勇进", "稳健", "奇袭", "谋略"];
export const clamp = (x: number, lo = 0, hi = 100) =>
  Math.max(lo, Math.min(x, hi));
export const fmt = (n: number) => n.toLocaleString("en-US");
export function date(d: number) {
  const m = Math.floor(d / 30) + 6;
  return (
    959 +
    Math.floor(m / 12) +
    "年" +
    ((m % 12) + 1) +
    "月" +
    ((d % 30) + 1) +
    "日"
  );
}
export const orders = ["迎击", "突击", "固守", "迂回", "齐射", "破门"];
export const modes = ["亲自指挥", "观战干预", "全权委任"];
export type Battle = {
  target: number;
  leader: number;
  deputy: number;
  defense: boolean;
  mode: number;
  phase: number;
  tick: number;
  wall: number;
  maxWall: number;
  ours: number[];
  enemy: number[];
  start: number;
  foes: number;
  morale: number;
  will: number;
  order: number[];
  auto: number[];
  line: number[];
  duration: number;
  notes: string[];
  outcome: string;
  spent: number;
};
export type Front = Battle & {
  origin: number;
  arrival: number;
  personal: number;
  stance: number;
};
export const stances = ["稳进", "强攻", "固守"];
export const SAVE_VERSION = 4;
export function fresh() {
  return {
    version: SAVE_VERSION,
    day: 0,
    side: 0,
    path: "",
    money: 12500,
    grain: 36000,
    personal: 2200,
    regular: 6800,
    drill: 65,
    glory: 52,
    trust: 58,
    fear: 28,
    points: 4,
    truce: factions.map(() => 0),
    raidOwner: -1,
    hq: 0,
    extended: false,
    wars: factions.map(() => false),
    fronts: [] as Front[],
    reports: [] as string[],
    unread: 0,
    nextRaid: 43,
    ambush: -1,
    story: 0,
    event: "",
    ending: "",
    wins: 0,
    cities: seats.map(([name, owner, lon, lat], i) => {
      const cap = centers.has(name);
      const seed = Array.from(name).reduce(
        (n, v) => n * 31 + v.charCodeAt(0),
        owner,
      );
      const [x, y, pop, guards] = original[i] ?? [
        Math.round(((lon - 100) * 100) / 24),
        Math.round(((43 - lat) * 100) / 26),
        (cap ? 95 : major.has(name) ? 50 : 12) + (seed % 24),
        (cap ? 56 : major.has(name) ? 32 : 11) + (seed % 13),
      ];
      return {
        id: name,
        name,
        x,
        y,
        owner,
        pop: original[i] ? pop : pop * 1000,
        guards: original[i] ? guards : guards * 100,
        cap,
        refugees: i === 0 ? 3200 : 600 + (i % 15) * 100,
        love: 70 - (i % 5) * 4,
        wall: cap ? 85 : 52 + (i % 4) * 6,
      };
    }),
    officers: names.map((name, i) => ({
      id: name,
      name,
      skill: [96, 90, 88, 80, 70, 91][i] || 72 + ((i * 7) % 21),
      style: i % 5,
      loyal: i === 0 ? 100 : i < 8 ? 82 - i * 3 : 28 + ((i * 7) % 28),
      hired: i < 8,
      merit: 0,
    })),
    battle: null as Battle | null,
    log: [
      "【开封】北汉边军蠢动。可先整训禁军，再取辽州。",
      "【显德六年】幼主新立，你以殿前都点检之职统军。安顿流民，稳住军心。",
    ],
  };
}
export type Game = ReturnType<typeof fresh>;
export const army = (s: Game) => s.personal + s.regular;
export const fieldArmy = (s: Game) =>
  s.fronts.reduce((n, b) => n + sum(b.ours), 0);
export const totalArmy = (s: Game) => army(s) + fieldArmy(s);
export const held = (s: Game) => s.cities.filter((c) => c.owner === s.side);
// Only a fraction of the expanded realm's revenue goes to the field army.
// Small domains retain their full output.
function supply(s: Game, divisor: number, tax: boolean) {
  const own = held(s);
  const gross =
    own.reduce((a, c) => a + c.pop * (tax ? c.love : 1), 0) / divisor;
  return Math.floor(gross / (1 + Math.max(0, own.length - 8) * 0.05));
}
export const income = (s: Game) => supply(s, 220000, true);
export const food = (s: Game) =>
  supply(s, 3200, false) - Math.ceil(totalArmy(s) / 26);
export const power = (s: Game) =>
  clamp(
    Math.round(
      s.trust * 0.4 +
        s.glory * 0.28 +
        (s.personal + s.fronts.reduce((n, f) => n + survivors(f), 0)) / 210 +
        s.officers.filter((o) => o.hired && o.loyal >= 75).length * 3,
    ),
  );
export function log(s: Game, msg: string) {
  s.log.unshift(date(s.day) + "　" + msg);
  s.log.length = Math.min(90, s.log.length);
}
export function near(s: Game, id: number) {
  return links[id].some((j) => s.cities[j].owner === s.side);
}
function attacker(s: Game, id: number) {
  if (s.raidOwner >= 0) return s.raidOwner;
  return links[id]
    .map((j) => s.cities[j].owner)
    .find((owner) => owner !== s.side && s.truce[owner] <= s.day);
}
export function reason(s: Game, id: number) {
  let c = s.cities[id];
  if (c.owner === s.side) return "己方城池";
  if (s.fronts.some((f) => f.target === id))
    return "已有军队出征，可在军务中增援";
  if (!near(s, id)) return "需先占领相邻城池";
  if (s.truce[c.owner] > s.day) return "停战期内";
  if (army(s) < 1000) return "兵力不足一千";
  if (s.grain < 1200) return "粮草不足";
  return "";
}
export function check(s: Game) {
  s.trust = clamp(s.trust);
  s.fear = clamp(s.fear);
  s.glory = clamp(s.glory);
  s.drill = clamp(s.drill, 20);
  const owners = new Set(s.cities.map((c) => c.owner));
  s.wars.forEach((war, i) => {
    if (war && (!owners.has(i) || i === s.side)) s.wars[i] = false;
  });
  if (s.cities[s.hq].owner !== s.side && owners.has(s.side)) {
    s.hq = s.cities.findIndex((c) => c.owner === s.side);
    report(s, "驻地变更，移驻" + s.cities[s.hq].name + "。");
  }
  if (!held(s).length) s.ending = "山河破碎";
  else if (s.fear >= 100) s.ending = s.side === 0 ? "奉诏解甲" : "众叛亲离";
  else if (s.extended && held(s).length === s.cities.length)
    s.ending = "天下一统";
  else if (!s.extended && s.path && held(s).length >= goal(s.side))
    s.ending =
      s.side === 0 ? "周室中兴" : s.side === 7 ? "黄袍定鼎" : "一方霸主";
  if (s.ending) s.event = "";
}
export function canContinue(s: Game) {
  return (
    ["周室中兴", "黄袍定鼎", "一方霸主"].includes(s.ending) &&
    held(s).length < s.cities.length
  );
}
export function continueCampaign(s: Game) {
  if (!canContinue(s)) return "无法继续征战";
  s.ending = "";
  s.extended = true;
  log(s, "诸军奉命继续征战，目标一统天下。");
  return "";
}
export function losses(s: Game, n: number) {
  const p = Math.min(
    s.personal,
    Math.round((n * s.personal) / Math.max(1, army(s))),
  );
  s.personal -= p;
  s.regular = Math.max(0, s.regular - (n - p));
}
export function advance(s: Game, days: number) {
  for (let i = 0; i < days && !s.event && !s.ending && !s.battle; i++) {
    const prior = s.reports[0];
    s.day++;
    s.money += income(s);
    s.grain += food(s);
    if (s.grain < 0) {
      s.grain = 0;
      losses(s, Math.ceil(army(s) * 0.012));
      s.trust--;
      if (s.day % 5 === 0) log(s, "断粮，士卒逃散。请购粮或屯田。");
    }
    if (s.day % 10 === 0) {
      s.points = 4;
      s.cities.forEach((c) => {
        if (c.owner !== s.side) {
          if (!s.fronts.some((b) => s.cities[b.target] === c))
            c.guards = Math.min(9500, c.guards + 65);
        } else {
          c.refugees += 100;
          c.pop += Math.floor(c.love * 2);
          c.wall = clamp(c.wall + 1);
        }
      });
    }
    march(s);
    if (s.day % 30 === 0) {
      s.fear -= 2;
      log(
        s,
        "月报 · 领有 " +
          held(s).length +
          " 城，统兵 " +
          fmt(totalArmy(s)) +
          "，每日军粮净增 " +
          food(s) +
          " 石。",
      );
    }
    check(s);
    if (s.ending) break;
    if (!s.path && s.day >= 180) s.event = "陈桥驿变";
    else if (s.story < 3 && s.day >= [10, 65, 125][s.story])
      s.event = ["河朔流民", "禁中密诏", "诸将夜宴"][s.story++];
    else if (s.day >= s.nextRaid) {
      s.nextRaid = s.day + 50;
      const border = roads
        .flatMap(([a, b]) => [
          [a, b],
          [b, a],
        ])
        .filter(
          ([a, b]) =>
            s.cities[a].owner === s.side &&
            s.cities[b].owner !== s.side &&
            s.truce[s.cities[b].owner] <= s.day,
        );
      border.sort(
        ([a, u], [b, v]) =>
          Number(s.wars[s.cities[v].owner]) -
            Number(s.wars[s.cities[u].owner]) ||
          s.cities[a].guards - s.cities[b].guards,
      );
      if (border.length) {
        s.ambush = border[0][0];
        s.raidOwner = s.cities[border[0][1]].owner;
        s.wars[s.raidOwner] = true;
        s.event = "边关急报";
      }
    }
    if (prior !== s.reports[0]) break;
  }
}
export const policies = [
  ["安置流民", "耗粮 1,000 石，安置至多 1,200 人，民心 +8，声望 +3"],
  ["开垦屯田", "耗钱 600 贯，收粮 4,500 石，民心 +2"],
  ["加征赋税", "钱财 +2,000 贯，民心 −12，猜忌 +4"],
  ["征募乡勇", "耗钱 900 贯，征 800 人入亲军，训练 −4，猜忌 +3"],
  ["整训禁军", "耗粮 900 石，训练 +9，军心 +3"],
  ["修筑城防", "耗钱 800 贯，城防 +15，驻军 +500，人口 −500"],
];
export function govern(s: Game, id: number, k: number) {
  const c = s.cities[id];
  if (c.owner !== s.side) return "此地不归你管辖";
  if (!s.points) return "本旬政令已用尽，推进到下旬恢复";
  const cost = [0, 600, 0, 900, 0, 800][k],
    grain = [1000, 0, 0, 0, 900, 0][k];
  if (cost > s.money || grain > s.grain) return "钱粮不足";
  if (k === 0 && !c.refugees) return "城中已无流民";
  if (k === 2 && c.love < 20) return "民心过低，无法征收";
  if ((k === 3 || k === 5) && c.pop < 5000) return "人丁不足";
  if (k === 4 && s.drill === 100 && s.trust === 100) return "训练和军心已满";
  s.money -= cost;
  s.grain -= grain;
  s.points--;
  if (k === 0) {
    const n = Math.min(1200, c.refugees);
    c.pop += n;
    c.refugees -= n;
    c.love += 8;
    s.glory += 3;
  }
  if (k === 1) {
    s.grain += 4500;
    c.love += 2;
  }
  if (k === 2) {
    s.money += 2000;
    c.love -= 12;
    s.fear += 4;
  }
  if (k === 3) {
    s.personal += 800;
    c.pop -= 800;
    s.drill -= 4;
    s.fear += 3;
  }
  if (k === 4) {
    s.drill += 9;
    s.trust += 3;
  }
  if (k === 5) {
    c.wall = clamp(c.wall + 15);
    c.guards += 500;
    c.pop -= 500;
  }
  c.love = clamp(c.love);
  log(s, c.name + " · " + policies[k][0]);
  check(s);
  return "";
}
export function council(s: Game, kind: string, i = 0) {
  const o = s.officers[i],
    price =
      kind === "和谈"
        ? 1800
        : kind === "上表"
          ? 1200
          : kind === "赏赐"
            ? 600
            : 1500;
  if (!s.points) return "本旬政令已用尽";
  if (s.money < price) return "府库钱财不足";
  if (kind === "和谈") {
    if (
      i === s.side ||
      !factions[i] ||
      s.truce[i] > s.day ||
      !s.cities.some((c) => c.owner === i)
    )
      return "无法议和";
    for (const b of [...s.fronts])
      if (s.cities[b.target].owner === i) recall(s, b, "双方议和");
    s.wars[i] = false;
    s.truce[i] = s.day + 60;
    log(s, "与" + factions[i] + "停战六十日。");
  }
  if (kind === "上表") {
    s.fear -= 14;
    s.glory += 2;
    log(s, s.side ? "抚慰诸将，猜忌消退。" : "上表述职，朝廷释疑。");
  }
  if (kind === "赏赐") {
    o.loyal = clamp(o.loyal + 12);
    s.trust += 2;
    log(s, "赏赐" + o.name + "，军心振奋。");
  }
  if (kind === "招揽") {
    if (s.glory < o.skill - 28) return "声望不足";
    o.hired = true;
    o.loyal = 65;
    log(s, o.name + "来投，愿听调遣。");
  }
  s.money -= price;
  s.points--;
  check(s);
  return "";
}
export function choose(s: Game, i: number) {
  const event = s.event;
  if (
    !events[event] ||
    !Number.isInteger(i) ||
    i < 0 ||
    i + 1 >= events[event].length
  )
    return "无此选项";
  if (event === "诸将夜宴" && i === 0 && s.money < 1500) return "府库钱财不足";
  if (event === "河朔流民" && i === 0 && s.grain < 2000) return "粮草不足";
  if (event === "边关急报") {
    if (i === 0 && army(s) < 1000) return "可用兵力不足一千";
    if (i === 1 && s.money < 1800) return "府库钱财不足";
  }
  if (event === "陈桥驿变") {
    const follow = power(s);
    if (i === 1 && follow < 68) return "军权不足";
    s.path = ["效忠后周", "黄袍加身", "拥兵自立"][i];
    if (i !== 0) {
      for (const b of [...s.fronts]) recall(s, b, "陈桥易帜，诸军回朝");
      s.side = i === 1 ? 7 : 8;
      s.cities.forEach((c, j) => {
        if (c.owner === 0 && (i === 1 || [0, 1, 13].includes(j)))
          c.owner = s.side;
      });
      s.regular = Math.floor(s.regular * (i === 1 ? follow / 100 : 0.35));
      s.officers.forEach((o) => {
        if (o.loyal < 60) o.hired = false;
      });
      s.fear = 20;
    } else {
      s.fear = 0;
      s.regular += 2500;
      s.glory += 12;
    }
    log(
      s,
      "陈桥风云 · " + s.path + "。归附兵马 " + fmt(totalArmy(s)) + " 人。",
    );
  } else if (event === "边关急报") {
    const c = s.cities[s.ambush];
    if (i === 0 && army(s) >= 1000) {
      s.event = "";
      start(s, s.ambush, 0, army(s), 0, true);
      return "";
    }
    if (i === 1 && s.money >= 1800) {
      s.money -= 1800;
      log(s, c.name + "募兵固守，敌军退却。");
    } else {
      c.owner = attacker(s, s.ambush) ?? c.owner;
      s.fear += 12;
      log(s, "放弃" + c.name + "，朝野震动。");
    }
  } else {
    if (event === "河朔流民") {
      if (!i) {
        s.grain -= 2000;
        s.glory += 8;
        s.trust += 4;
      } else {
        s.personal += 600;
        s.fear += 5;
      }
    }
    if (event === "禁中密诏") {
      if (!i) {
        s.regular = Math.max(0, s.regular - 1000);
        s.fear -= 18;
      } else {
        s.trust += 9;
        s.fear += 12;
      }
    }
    if (event === "诸将夜宴") {
      if (!i) {
        s.money -= 1500;
        s.officers.forEach((o) => {
          if (o.hired) o.loyal = clamp(o.loyal + 10);
        });
      } else {
        s.fear -= 8;
      }
    }
    log(s, event + " · " + events[event][i + 1].split("｜")[0]);
  }
  s.event = "";
  check(s);
  return "";
}
export const events: Record<string, string[]> = {
  河朔流民: [
    "渡口涌来六百户流民，营外粥棚已经见底。赵普请你定夺。",
    "开仓赈济｜粮草 −2,000，声望 +8，军心 +4",
    "招为亲兵｜亲军 +600，猜忌 +5",
  ],
  禁中密诏: [
    "宫中来使催你交还一千禁军。石守信握着刀柄，一言不发。",
    "奉诏交兵｜禁军至多 −1,000，猜忌 −18",
    "以战事推辞｜军心 +9，猜忌 +12",
  ],
  诸将夜宴: [
    "更鼓三响，部下齐聚帐前，想听你对朝局的看法。",
    "设宴犒军｜钱财 −1,500，麾下忠诚 +10",
    "闭门谢客｜猜忌 −8",
  ],
  陈桥驿变: [
    "陈桥驿外鼓声大作。诸将捧来黄袍，帐外火光映红半边天。你要把这支军队带往何处？",
    "护送幼主，效忠后周｜禁军 +2,500，猜忌清零",
    "接受拥立，建立大宋｜需军权 68，禁军按军权比例归附",
    "拥兵自立｜仅保有开封、洛阳、襄州中所辖诸城与 35% 禁军",
  ],
  边关急报: [
    "",
    "亲率援军｜即时迎战，至少需要一千兵马",
    "增募守军｜花费 1,800 贯解围",
    "弃城保兵｜失去该城，猜忌 +12",
  ],
};
export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
function split(n: number) {
  return [
    Math.floor(n * 0.27),
    n - 2 * Math.floor(n * 0.27),
    Math.floor(n * 0.27),
  ];
}
export function start(
  s: Game,
  id: number,
  leader: number,
  count: number,
  mode: number,
  defense = false,
  deputy = -1,
) {
  if (
    s.battle ||
    !s.cities[id] ||
    !Number.isInteger(count) ||
    count < 1000 ||
    count > army(s) ||
    ![0, 1, 2, 3].includes(mode)
  )
    return "无法发兵";
  if (!available(s, leader) || (mode === 3 && leader === 0))
    return "请选择空闲的领军将领";
  if (
    deputy !== -1 &&
    (deputy === 0 || leader === deputy || !available(s, deputy))
  )
    return "副将不可用";
  if (defense && (mode === 3 || s.cities[id].owner !== s.side))
    return "无法驰援";
  const c = s.cities[id],
    foes = defense ? Math.min(9200, 3400 + s.day * 8) : c.guards;
  if (!defense) {
    if (reason(s, id) || count < 1000 || count > army(s)) return "无法发兵";
    if (!s.wars[c.owner]) declareWar(s, c.owner);
    s.grain -= 1200;
  }
  const wall = Math.ceil(c.wall * 16);
  const battle: Battle = {
    target: id,
    deputy,
    leader,
    defense,
    mode,
    phase: 0,
    tick: 0,
    wall,
    maxWall: wall,
    ours: split(count),
    enemy: split(defense ? foes : Math.floor(foes * 0.55)),
    start: count,
    foes,
    morale: clamp(
      Math.round(45 + s.trust * 0.45 + s.officers[leader].loyal * 0.12),
    ),
    will: 80,
    order: [0, 0, 0],
    auto: [0, 0, 0],
    line: [0, 0, 0],
    duration: 0,
    notes: [
      defense
        ? "援军抵达，依托城防迎敌。"
        : "敌军出城列阵，先破野战，再攻城门。",
    ],
    outcome: "",
    spent: defense ? 0 : 1200,
  };
  if (mode === 3) {
    const origin = baseFor(s, id);
    const before = s.personal;
    losses(s, count);
    const front: Front = {
      ...battle,
      mode: 2,
      origin,
      arrival: s.day + travel(s, origin),
      personal: before - s.personal,
      stance: 0,
    };
    s.fronts.push(front);
    log(
      s,
      describe(s, front) +
        "自" +
        s.cities[origin].name +
        "出发，领兵 " +
        fmt(count) +
        "。",
    );
    return "";
  }
  s.battle = battle;
  log(
    s,
    s.officers[leader].name + (defense ? "驰援" : "领军征讨") + c.name + "。",
  );
  return "";
}
function note(b: Battle, msg: string) {
  b.notes.unshift("第" + b.duration + "刻 · " + msg);
  b.notes.length = Math.min(12, b.notes.length);
}
export function finish(s: Game, result: string, b: Battle = s.battle!) {
  if (b.outcome) return;
  const c = s.cities[b.target],
    o = s.officers[b.leader],
    win = result === "大捷";
  b.outcome = result;
  const front = s.fronts.find((f) => f === b);
  if (front) release(s, front);
  else losses(s, b.start - sum(b.ours));
  if (win) {
    s.wins++;
    s.glory += 8;
    s.trust += 5;
    s.fear += s.side === 0 ? 7 : 2;
    o.merit++;
    if (b.deputy >= 0) s.officers[b.deputy].merit++;
    o.loyal = clamp(o.loyal + 3);
    o.skill = clamp(o.skill + 1);
    if (!b.defense) {
      c.owner = s.side;
      c.guards = 500;
      c.wall = Math.max(15, Math.floor(c.wall / 2));
      c.love = 45;
      c.refugees += 900;
      s.money += 1500;
      s.grain += 2600;
    }
  } else {
    s.glory -= 4;
    s.fear += 9;
    s.trust -= 6;
    o.loyal = clamp(o.loyal - 5);
    if (b.defense) {
      c.owner = attacker(s, b.target) ?? c.owner;
      c.guards = Math.max(1000, sum(b.enemy));
    } else {
      c.guards = Math.max(
        600,
        sum(b.enemy) + (b.phase ? 0 : Math.ceil(b.foes * 0.45)),
      );
      if (b.phase) c.wall = Math.max(12, Math.ceil(b.wall / 16));
    }
  }
  (front ? report : log)(
    s,
    c.name +
      "之战 · " +
      o.name +
      " " +
      result +
      (front ? "，余 " + fmt(sum(b.ours)) + " 人归营" : "") +
      "，损兵 " +
      fmt(b.start - sum(b.ours)) +
      "，耗粮 " +
      fmt(b.spent) +
      "。",
  );
  check(s);
}
export function tick(s: Game, b: Battle = s.battle!) {
  if (!b || b.outcome) return;
  const o = s.officers[b.leader],
    c = s.cities[b.target];
  b.tick++;
  b.duration++;
  const ration = Math.ceil(sum(b.ours) / 185);
  if (s.grain < ration) {
    b.morale -= 7;
    if (b.morale > 0) note(b, "军中缺粮，士气大跌。");
  }
  b.spent += Math.min(ration, s.grain);
  s.grain = Math.max(0, s.grain - ration);
  const closed = b.phase && b.wall > 0;
  const a = [...b.ours],
    e = [...b.enemy];
  for (let i = 0; i < 3; i++) {
    let j = e[i] ? i : e.indexOf(Math.max(...e));
    const ai = closed
      ? i === 1 || o.style === 1
        ? 5
        : 4
      : o.style === 1
        ? 1
        : o.style === 2 && b.tick % 4 === 0
          ? 2
          : o.style === 4
            ? 4
            : i === 1
              ? 1
              : 3;
    b.auto[i] = ai;
    const tactic = "stance" in b ? b.stance : 0;
    const k =
      tactic === 2
        ? 2
        : tactic === 1
          ? closed
            ? 5
            : 1
          : b.mode === 2 || (b.mode === 1 && b.order[i] === 0)
            ? ai
            : b.order[i];
    const strength =
      (0.47 +
        s.drill / 180 +
        o.skill / 390 +
        (b.deputy >= 0 ? s.officers[b.deputy].skill / 1000 : 0)) *
      (0.62 + b.morale / 200) *
      (0.75 + o.loyal / 400);
    const attack = [
      1,
      1.43,
      0.58,
      i === 1 ? 0.75 : 1.3,
      closed ? 1.45 : 0.93,
      closed ? 1.2 : 0.51,
    ][k];
    const risk = [1, 1.48, 0.48, 1.14, 0.87, 1.1][k];
    const wave = 1 + Math.sin(b.tick * 12.3 + i * 5.6) * 0.16;
    let hit = a[i] * 0.052 * strength * attack * wave;
    if (closed) {
      b.wall = Math.max(0, b.wall - Math.ceil(hit * (k === 5 ? 1.12 : 0.13)));
      hit *= k === 4 ? 0.42 : 0.12;
    }
    b.enemy[j] = Math.max(0, b.enemy[j] - Math.ceil(hit));
    const pressure = e[i] + sum(e) * 0.045;
    const hurt =
      (pressure *
        0.058 *
        (0.68 + b.will / 210) *
        risk *
        (closed ? 1.6 : 1) *
        (b.defense ? 1 - c.wall / 220 : 1)) /
      wave;
    b.ours[i] = Math.max(0, a[i] - Math.ceil(hurt));
    b.line[i] = clamp(
      b.line[i] + (k === 2 ? 3 : 10) + Math.round((a[i] - e[i]) / 500),
      0,
      100,
    );
  }
  if (closed && !b.wall) {
    b.order = b.order.map((k) => (k === 5 ? 1 : k));
    note(b, "城门已破，冲车队转为突击！");
  }
  b.morale -= Math.ceil(((sum(a) - sum(b.ours)) * 88) / b.start);
  b.will -= Math.ceil(((sum(e) - sum(b.enemy)) * 100) / b.foes);
  if (b.tick % 6 === 0)
    note(
      b,
      closed
        ? "城头箭雨，冲车逼近城门。"
        : sum(a) > sum(e)
          ? "我军步步推进，敌阵渐乱。"
          : "敌众我寡，注意保存兵力。",
    );
  if (b.morale <= 0 || sum(b.ours) < b.start * 0.18 || b.duration >= 110) {
    finish(s, "败退", b);
    return;
  }
  if (sum(b.enemy) === 0 || b.will <= 0 || sum(b.enemy) < b.foes * 0.055) {
    if (b.phase || b.defense) {
      finish(s, "大捷", b);
      return;
    }
    b.phase = 1;
    b.tick = 0;
    b.will = 70;
    b.enemy = split(Math.ceil(b.foes * 0.45));
    b.order = [4, 5, 4];
    b.line = [0, 0, 0];
    note(b, "野战告捷！弓手掩护，冲车破门。");
  }
}
export function closeBattle(s: Game) {
  const b = s.battle!;
  if (!b.outcome) return;
  s.battle = null;
  advance(s, 3 + Math.ceil(b.duration / 5));
}
export function available(s: Game, i: number) {
  return (
    !!s.officers[i]?.hired &&
    !s.fronts.some((f) => f.leader === i || f.deputy === i)
  );
}
export function declareWar(s: Game, i: number) {
  if (i === s.side || !factions[i] || !s.cities.some((c) => c.owner === i))
    return "无此敌国";
  if (s.wars[i]) return "已在交战";
  if (s.truce[i] > s.day) return "停战期内";
  s.wars[i] = true;
  log(s, "向" + factions[i] + "宣战，两国交兵。");
  return "";
}
function report(s: Game, text: string) {
  log(s, text);
  s.reports.unshift(s.log[0]);
  s.reports.length = Math.min(60, s.reports.length);
  s.unread = Math.min(s.reports.length, s.unread + 1);
}
export function relocate(s: Game, id: number) {
  if (s.cities[id]?.owner !== s.side) return "只能坐镇己方城池";
  if (id === s.hq) return "已在此地坐镇";
  if (!s.points) return "本旬政令已用尽";
  s.points--;
  s.hq = id;
  log(s, "移驻" + s.cities[id].name + "，就近督战。");
  return "";
}
export function baseFor(s: Game, target: number) {
  const options = links[target].filter((i) => s.cities[i].owner === s.side);
  return options.includes(s.hq)
    ? s.hq
    : (options.sort(
        (a, b) =>
          travel(s, a) - travel(s, b) ||
          s.cities[b].guards - s.cities[a].guards,
      )[0] ?? -1);
}
export function travel(s: Game, origin: number) {
  const a = seats[s.hq],
    b = seats[origin];
  return 1 + Math.min(4, Math.ceil(Math.hypot(a[2] - b[2], a[3] - b[3]) / 3));
}
function describe(s: Game, b: Front) {
  return "【" + s.cities[b.target].name + "】" + s.officers[b.leader].name;
}
export function stage(s: Game, b: Front) {
  return b.arrival > s.day
    ? "行军 · " + (b.arrival - s.day) + " 日"
    : !b.phase
      ? "野战"
      : b.wall
        ? "攻城"
        : "巷战";
}
// Front reserves are separate from the idle roster. Return only surviving
// troops, preserving the proportion of personal guards in the contingent.
function survivors(b: Front) {
  return Math.round((sum(b.ours) * b.personal) / b.start);
}
function release(s: Game, b: Front) {
  const n = survivors(b);
  s.personal += n;
  s.regular += sum(b.ours) - n;
  s.fronts.splice(s.fronts.indexOf(b), 1);
}
function recall(s: Game, b: Front, why: string) {
  const c = s.cities[b.target];
  if (b.duration && c.owner !== s.side) {
    c.guards = Math.max(
      600,
      sum(b.enemy) + (b.phase ? 0 : Math.ceil(b.foes * 0.45)),
    );
    if (b.phase) c.wall = Math.max(12, Math.ceil(b.wall / 16));
  }
  release(s, b);
  report(
    s,
    describe(s, b) + " · " + why + "，余部 " + fmt(sum(b.ours)) + " 人归营。",
  );
}
export function command(
  s: Game,
  target: number,
  action: "撤军" | "增援" | "换将" | "方略",
  value = 0,
) {
  const b = s.fronts.find((f) => f.target === target);
  if (!b || !Number.isSafeInteger(value)) return "军情已变";
  const title = describe(s, b);
  if (action === "撤军") recall(s, b, "奉令撤军");
  if (action === "增援") {
    if (value < 1 || value > army(s)) return "可调兵力不足";
    if (s.grain < 300) return "增援需粮 300 石";
    const before = s.personal;
    losses(s, value);
    b.personal += before - s.personal;
    b.start += value;
    const add = split(value);
    b.ours = b.ours.map((n, i) => n + add[i]);
    b.morale = clamp(
      b.morale + Math.min(8, Math.round((50 * value) / b.start)),
    );
    b.spent += 300;
    s.grain -= 300;
    log(s, title + "获援军 " + fmt(value) + " 人。");
  }
  if (action === "换将") {
    if (value <= 0 || !available(s, value)) return "请选择空闲将领";
    b.leader = value;
    log(s, title + "交印，由" + s.officers[value].name + "接掌军队。");
  }
  if (action === "方略") {
    if (!stances[value]) return "方略无效";
    b.stance = value;
    log(s, title + "改行" + stances[value] + "。");
  }
  return "";
}
function march(s: Game) {
  for (const b of [...s.fronts]) {
    if (s.ending) break;
    const title = describe(s, b);
    if (s.cities[b.origin].owner !== s.side) {
      const alt = baseFor(s, b.target);
      if (alt < 0) {
        recall(s, b, "粮道中断");
        continue;
      }
      b.origin = alt;
      report(s, title + "改由" + s.cities[alt].name + "补给。");
    }
    if (s.day < b.arrival) continue;
    if (s.day === b.arrival) {
      report(s, title + "已抵达，敌军 " + fmt(b.foes) + " 人，次日交战。");
      continue;
    }
    const phase = b.phase,
      wall = b.wall;
    if (links[b.target].includes(s.hq)) b.morale = clamp(b.morale + 2);
    for (let n = 0; n < 2 && !b.outcome && b.phase === phase; n++) tick(s, b);
    if (b.outcome) continue;
    const event =
      phase !== b.phase
        ? "野战告捷，开始攻城"
        : phase && wall && !b.wall
          ? "城门已破"
          : b.morale < 30
            ? "士气低落，请速决断"
            : (s.day - b.arrival) % 4 === 0
              ? stage(s, b) + "战报"
              : "";
    if (event)
      report(
        s,
        title +
          " · " +
          event +
          "，余 " +
          fmt(sum(b.ours)) +
          " 人，士气 " +
          b.morale +
          "。",
      );
  }
}

export function valid(obj: unknown): obj is Game {
  if (!obj || typeof obj !== "object") return false;
  const s = obj as Game;
  function matches(template: any, x: any): boolean {
    if (typeof template === "number")
      return Number.isSafeInteger(x) && Math.abs(x) < 1e10;
    if (Array.isArray(template))
      return (
        Array.isArray(x) &&
        x.length === template.length &&
        template.every((t, i) => matches(t, x[i]))
      );
    if (template && typeof template === "object")
      return (
        !!x && Object.keys(template).every((k) => matches(template[k], x[k]))
      );
    return typeof template === typeof x;
  }
  const { battle, log, fronts, reports, ...base } = fresh();
  if (
    !matches(base, s) ||
    s.version !== SAVE_VERSION ||
    ![0, 7, 8].includes(s.side) ||
    s.day < 0 ||
    (s.raidOwner !== -1 && !factions[s.raidOwner]) ||
    s.points < 0 ||
    s.points > 4 ||
    s.cities.some(
      (c, i) =>
        c.id !== base.cities[i].id ||
        c.name !== seats[i][0] ||
        !factions[c.owner],
    ) ||
    s.officers.some(
      (o, i) =>
        o.id !== base.officers[i].id ||
        o.name !== base.officers[i].name ||
        !styles[o.style],
    ) ||
    (s.ambush !== -1 && !s.cities[s.ambush]) ||
    !Array.isArray(s.log) ||
    !s.log.every((x) => typeof x === "string") ||
    (s.event && !Object.hasOwn(events, s.event)) ||
    (s.event === "边关急报" && !s.cities[s.ambush])
  )
    return false;
  if (
    s.points < 0 ||
    s.grain < 0 ||
    s.money < 0 ||
    s.personal < 0 ||
    s.regular < 0 ||
    s.story < 0 ||
    s.story > 3 ||
    s.side < 0 ||
    !s.officers[0].hired ||
    s.cities.some((c) => c.guards < 0 || c.pop < 0 || c.refugees < 0) ||
    (!held(s).length && !s.ending)
  )
    return false;
  if (
    !s.cities[s.hq] ||
    (!s.ending && s.cities[s.hq].owner !== s.side) ||
    !Array.isArray(s.reports) ||
    s.reports.length > 60 ||
    !s.reports.every((r) => typeof r === "string") ||
    s.unread < 0 ||
    s.unread > s.reports.length ||
    !Array.isArray(s.fronts) ||
    s.wars.some((w, i) => w && (s.side === i || s.truce[i] > s.day))
  )
    return false;
  if (s.battle === null && !s.fronts.length) return true;
  const sample = fresh();
  start(sample, 4, 0, 5000, 1);
  const { notes, ...bt } = sample.battle!;
  const used = new Set<number>(),
    targets = new Set<number>();
  function validBattle(b: Battle) {
    if (!matches(bt, b) || !s.cities[b.target] || targets.has(b.target))
      return false;
    targets.add(b.target);
    for (const officer of b.deputy === -1 ? [b.leader] : [b.leader, b.deputy]) {
      if (!s.officers[officer]?.hired || used.has(officer)) return false;
      used.add(officer);
    }
    return (
      b.deputy !== 0 &&
      [0, 1, 2].includes(b.mode) &&
      [0, 1].includes(b.phase) &&
      b.start >= 1000 &&
      b.foes > 0 &&
      b.duration >= 0 &&
      [...b.order, ...b.auto].every((k) => k >= 0 && k < orders.length) &&
      [...b.ours, ...b.enemy].every((n) => n >= 0) &&
      sum(b.ours) <= b.start &&
      Array.isArray(b.notes) &&
      b.notes.every((x) => typeof x === "string")
    );
  }
  if (s.battle !== null && !validBattle(s.battle)) return false;
  return s.fronts.every(
    (f) =>
      validBattle(f) &&
      matches({ stance: 0, personal: 0, origin: 0, arrival: 0 }, f) &&
      f.mode === 2 &&
      !f.defense &&
      !f.outcome &&
      f.leader !== 0 &&
      f.personal >= 0 &&
      f.personal <= f.start &&
      !!stances[f.stance] &&
      !!s.cities[f.origin] &&
      links[f.target].includes(f.origin) &&
      f.arrival >= 0 &&
      s.wars[s.cities[f.target].owner],
  );
}
