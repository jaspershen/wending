import { registerCaptives } from "./prisoners.ts";
import { tactics as raidTactic } from "./doctrine.ts";
import {
  type Game,
  type Battle,
  type Front,
  type Contingent,
  fmt,
  travel,
  clamp,
  cityTroops,
  fieldCounts,
  sum,
  musterPlan,
  readyForRelief,
  report,
  date,
} from "./game.ts";
import { type Invasion, strengthOf, officersOf } from "./invasions.ts";
import { activeIntel, disrupted } from "./intel-state.ts";
import { terrain } from "./arms.ts";
import { cash } from "./accounts.ts";
import { theater } from "./war.ts";
import { roads } from "./prefectures.ts";

export const tactics = [
  "正面迎击",
  "设伏",
  "侧翼包抄",
  "绕后断粮",
  "声东击西",
] as const;
export type Tactic = (typeof tactics)[number];
export type Sortie = {
  tactic: Tactic;
  origins: number[];
  met: number;
  bonus: number;
  pursued: number;
};
export type MarchState = {
  food: number;
  will: number;
  initial: number;
  checked: boolean;
  rumor: number;
  cut: boolean;
  cleared: boolean;
  shifted: boolean;
  clashes: number;
};
export function newMarch(r: Invasion, seed: number, day: number): MarchState {
  const rumor =
    ((seed % 997) + 17 * r.origin + 31 * r.target + r.departed * 7) % 100;
  return {
    food: Math.max(2, 22 + r.difficulty * 3 + (rumor % 5) - (day - r.departed)),
    will: 80,
    initial: strengthOf(r),
    checked: false,
    rumor,
    cut: false,
    cleared: false,
    shifted: false,
    clashes: 0,
  };
}
export function validMarch(r: Invasion) {
  const m = r.march;
  return (
    m === undefined ||
    (!!m &&
      [m.cut, m.checked, m.cleared, m.shifted].every(
        (v) => typeof v === "boolean",
      ) &&
      [m.food, m.will, m.initial, m.rumor, m.clashes].every(
        (v) => Number.isSafeInteger(v) && v >= 0,
      ) &&
      m.food <= 40 &&
      m.will <= 100 &&
      m.rumor < 100 &&
      m.initial >= strengthOf(r) &&
      m.initial < 1e10 &&
      m.clashes <= 10)
  );
}
export function brief(s: Game, r: Invasion) {
  const m = r.march,
    n = strengthOf(r);
  const seen =
    !m ||
    m.checked ||
    m.clashes > 0 ||
    s.day >= r.arrival ||
    !!activeIntel(s, "刺探军情", r.owner);
  if (seen)
    return {
      exact: true,
      confidence: 100,
      estimate: n,
      range: fmt(n),
      leader: officersOf(r),
    };
  const confidence = Math.min(
    90,
    55 + (s.day - r.departed) * 4 + (s.cities[r.target].love >= 70 ? 6 : 0),
  );
  const decoy = m.rumor < 15 + r.difficulty * 5;
  const shift = decoy ? (m.rumor % 2 ? 48 : -38) : (m.rumor % 31) - 15;
  const estimate = Math.max(
    1000,
    Math.round((n * (100 + shift)) / 50000) * 500,
  );
  const delta = Math.ceil((estimate * (100 - confidence)) / 50000) * 500;
  return {
    exact: false,
    confidence,
    estimate,
    range: fmt(Math.max(500, estimate - delta)) + "–" + fmt(estimate + delta),
    leader: confidence >= 70 && r.leader ? "疑为" + r.leader : "主将未明",
  };
}
export function scout(s: Game, target: number) {
  const r = s.invasions.find((x) => x.target === target);
  if (!r?.march || s.ending || s.battle || s.event || brief(s, r).exact)
    return "军情已变";
  if (!s.points || s.money < 120) return "侦察需要 120 两和 1 政令";
  const old = brief(s, r).range;
  s.points--;
  cash(s, "军需", 120);
  theater(s, r.owner).expense += 120;
  r.march.checked = true;
  report(
    s,
    s.cities[target].name +
      "斥候核实，原报 " +
      old +
      " 人，实为 " +
      officersOf(r) +
      " 率 " +
      fmt(strengthOf(r)) +
      " 人，携粮约 " +
      r.march.food +
      " 日。",
  );
  return "";
}
export function clearFields(s: Game, target: number) {
  const r = s.invasions.find((x) => x.target === target),
    c = s.cities[target];
  if (
    !r?.march ||
    r.arrival <= s.day ||
    r.march.cleared ||
    s.ending ||
    s.event ||
    s.battle ||
    !s.points
  )
    return "当前不能清野";
  s.points--;
  r.march.cleared = true;
  c.love = clamp(c.love - 4);
  c.wealth = Math.max(1, c.wealth - 3);
  report(
    s,
    c.name + "已迁粮入城，民心 −4、富裕 −3。围军每日多耗一日粮，无法就地补给。",
  );
  return "";
}
// Outbound columns meet on the threatened road. Wait for the slowest detachment,
// then solve remaining distance using the enemy's ten-day approach.
export function contact(
  r: Invasion,
  day: number,
  origins: number[],
  t: Tactic,
) {
  const muster =
    day +
    Math.max(
      0,
      ...origins.map((i) => (i === r.target ? 0 : travel(i, r.target))),
    );
  const start = muster + (t === "绕后断粮" ? 2 : t === "正面迎击" ? 0 : 1);
  const span = travel(r.origin, r.target);
  const met =
    start + Math.max(1, Math.ceil(((r.arrival - start) * span) / (10 + span)));
  return { muster, met };
}
export function fieldPlan(
  s: Game,
  r: Invasion,
  t: Tactic,
  rows: Contingent[],
  key?: number,
) {
  const a =
    key === undefined ? undefined : s.legions.find((l) => l.banner.id === key);
  const plan = musterPlan(s, r.target, rows, 1000, true);
  const origins = a ? [a.city] : plan.routes.map((x) => x.origin);
  const count = a ? sum(fieldCounts(a)) : plan.total;
  const { met, muster } = contact(r, s.day, origins, t);
  const cost = Math.ceil((count * (met - s.day)) / 180);
  const error =
    !r.march ||
    r.arrival <= s.day ||
    s.ending ||
    s.battle ||
    s.event ||
    s.rescues.some((f) => f.target === r.target) ||
    !tactics.includes(t)
      ? "军情已变，无法出击"
      : key !== undefined
        ? !a ||
          rows.length ||
          !readyForRelief(s, a) ||
          a.review ||
          a.banner.mission?.status === "执行中" ||
          a.leader < 0
          ? "军团尚未就绪"
          : ""
        : plan.error;
  return {
    count,
    origins,
    muster,
    met,
    cost,
    error:
      error ||
      (t === "侧翼包抄" && new Set(origins).size < 2
        ? "包抄须从两处不同驻地出兵"
        : met >= r.arrival
          ? "来不及在城外截击，请选近营或准备守城"
          : s.grain < cost
            ? "军粮不足"
            : ""),
  };
}
export function validSortie(s: Game, b: Battle, r: Invasion, waiting: boolean) {
  const p = b.sortie;
  if (
    !p ||
    !r.march ||
    r.siege ||
    !b.defense ||
    !tactics.includes(p.tactic) ||
    !Array.isArray(p.origins) ||
    !p.origins.length ||
    !p.origins.every((i) => Number.isInteger(i) && !!s.cities[i]) ||
    !Number.isSafeInteger(p.met) ||
    p.met <= r.departed ||
    p.met >= r.arrival ||
    !Number.isSafeInteger(p.bonus) ||
    p.bonus < -18 ||
    p.bonus > 35 ||
    !Number.isSafeInteger(p.pursued) ||
    p.pursued < 0 ||
    p.pursued > Math.ceil(sum(b.enemy) / 2) ||
    (p.pursued && b.outcome !== "大捷")
  )
    return false;
  const f = b as Front;
  return (
    !f.pending?.length &&
    p.origins.length === (f.banner ? 1 : f.units?.length) &&
    p.origins[0] === f.origin &&
    (p.tactic !== "侧翼包抄" || new Set(p.origins).size >= 2) &&
    (waiting
      ? f.arrival === p.met &&
        p.met === contact(r, f.departed, p.origins, p.tactic).met &&
        p.bonus === 0 &&
        f.departed >= r.departed &&
        f.arrival >= s.day
      : p.met <= s.day && s.day < r.arrival)
  );
}
export function engage(s: Game, f: Front, r: Invasion) {
  const p = f.sortie!,
    m = r.march!,
    land = terrain(r.target);
  const skill = s.officers[f.leader].skill;
  const foe = s.officers.find((o) => o.id === r.leader)?.skill ?? 65;
  const known = brief(s, r).exact;
  const trick = skill - foe + (known ? 20 : 0) + ((m.rumor % 31) - 15);
  m.clashes++;
  let explanation = "两军正面接战";
  switch (p.tactic) {
    case "设伏": {
      const cover = land === 1 || land === 3;
      p.bonus = trick + (cover ? 25 : -10) >= 0 ? (cover ? 35 : 18) : -18;
      explanation =
        p.bonus < 0 ? "敌军识破伏兵，反攻先锋" : "伏兵齐出，敌军阵脚大乱";
      break;
    }
    case "侧翼包抄":
      p.bonus = 25;
      explanation = "两翼按时合围，压迫敌阵";
      break;
    case "绕后断粮":
      if (trick >= -10) {
        m.food = Math.max(0, m.food - 7);
        m.cut = true;
        p.bonus = 12;
        explanation = "截断粮道，焚去七日军粮";
      } else {
        p.bonus = -10;
        explanation = "敌军护粮有备，迂回受挫";
      }
      break;
    case "声东击西":
      p.bonus = trick >= 0 ? 28 : -12;
      explanation =
        p.bonus > 0 ? "佯动得手，敌军错调主力" : "敌将识破佯动，按兵待战";
      break;
  }
  if (
    !known &&
    m.rumor < 15 + r.difficulty * 5 &&
    m.rumor % 2 === 0 &&
    p.tactic === "正面迎击"
  ) {
    p.bonus = -15;
    explanation = "敌方隐匿兵力，佯退诱我前军入伏";
  }
  f.will = clamp(m.will - Math.round(p.bonus / 2), 10);
  f.notes = [
    s.cities[r.origin].name +
      "至" +
      s.cities[r.target].name +
      "途中 · " +
      p.tactic +
      "。" +
      explanation +
      "，前六刻战力 " +
      (p.bonus >= 0 ? "+" : "") +
      p.bonus +
      "%。野战无城墙掩护。",
  ];
  report(s, f.notes[0]);
}
export function pursuit(b: Battle) {
  const left = Math.ceil(sum(b.enemy) / 2);
  return {
    take: Math.min(Math.ceil(left * 0.6), Math.floor(sum(b.ours) / 5)),
    cost: Math.ceil(sum(b.ours) / 50),
  };
}
export function pursue(s: Game) {
  const b = s.battle;
  if (
    !b?.sortie ||
    !b.assault ||
    b.outcome !== "大捷" ||
    b.sortie.pursued ||
    s.ending
  )
    return "当前无法追击";
  const { take, cost } = pursuit(b);
  if (!take || s.grain < cost) return "无可追击的残军或军粮不足";
  const w = theater(s, b.assault.owner);
  s.grain -= cost;
  w.spent += cost;
  b.spent += cost;
  registerCaptives(s, w, take, "追击残军", b.assault.plan?.rank);
  b.sortie.pursued = take;
  report(s, "乘胜追击，另俘 " + fmt(take) + " 人，耗粮 " + fmt(cost) + " 石。");
  return "";
}
export function changeAxis(s: Game, r: Invasion) {
  const m = r.march;
  if (
    !m ||
    m.shifted ||
    m.clashes ||
    s.day !== r.departed + 4 ||
    s.rescues.some((f) => f.target === r.target)
  )
    return;
  const weight = (id: number) =>
    sum(cityTroops(s, id)) +
    s.legions
      .filter((a) => a.city === id && a.ready <= s.day)
      .reduce((n, a) => n + sum(fieldCounts(a)), 0);
  const other = roads
    .flatMap(([i, j]) => (i === r.origin ? [j] : j === r.origin ? [i] : []))
    .filter(
      (i) =>
        s.cities[i].owner === s.side &&
        !s.invasions.some((a) => a.target === i),
    )
    .sort((x, y) => weight(x) - weight(y))[0];
  if (
    other === undefined ||
    weight(r.target) < strengthOf(r) * 1.5 + weight(other)
  )
    return;
  const before = s.cities[r.target].name;
  m.shifted = true;
  m.cleared = false;
  r.target = other;
  if (r.plan) r.plan.tactic = raidTactic(s, r, r.plan.role);
  report(
    s,
    "敌军避开" +
      before +
      "重兵，转趋" +
      s.cities[other].name +
      "，预计" +
      date(r.arrival) +
      "抵达。",
  );
}
export function withdrawal(s: Game, r: Invasion) {
  const m = r.march!;
  if (!m.food) return "粮尽";
  if (m.will <= 20) return "士气溃散";
  if (strengthOf(r) * 2 < m.initial) return "伤亡过半";
  const f = s.rescues.find((f) => f.target === r.target);
  if (
    f &&
    !f.sortie &&
    f.arrival - s.day <= 2 &&
    f.start >= strengthOf(r) * 2 &&
    m.will < 65
  )
    return "畏惧援军";
  if (
    s.fronts.some(
      (b) =>
        b.target === r.origin && sum(b.ours) > s.cities[r.origin].guards * 2,
    )
  )
    return "回救大营";
  return "";
}
export function marchDay(s: Game, r: Invasion) {
  const m = (r.march ??= newMarch(r, s.world.seed, s.day - 1));
  const blocked = disrupted(s, r.origin) || m.cut;
  const siege = !!r.siege;
  const burn =
    1 +
    Number(!!blocked) +
    Number(siege && m.cleared) +
    Number(siege && r.plan?.tactic === "强攻");
  m.food = Math.max(0, m.food - burn);
  if (siege) {
    if (
      !blocked &&
      !m.cleared &&
      (s.day - r.siege!.since) % 5 === 0 &&
      s.cities[r.origin].guards > 3000
    )
      m.food += 2;
    m.will = Math.max(
      0,
      m.will - 2 - Number(!!blocked) - Number(m.food < 4) * 3,
    );
  }
  changeAxis(s, r);
  return withdrawal(s, r);
}
