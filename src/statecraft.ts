import { roadDelay, bonusAt } from "./realm-cycle.ts";
import {
  type Game,
  clamp,
  log,
  report,
  travel,
  imperialCommand,
  held,
  capital,
} from "./game.ts";
import { cash, ceilingError } from "./accounts.ts";
import { terrain } from "./arms.ts";
import { at, appoint, profile, ministries } from "./civil.ts";
import { courtier, influence, parties } from "./politics.ts";
import { loyalty } from "./patents.ts";
import { completed, age } from "./dynasty.ts";
import { record } from "./annals.ts";
import { pendingTowns } from "./recovery.ts";
import { designs } from "./arsenal.ts";

export const projects = [
  {
    name: "官道驿站",
    silver: 900,
    days: 18,
    desc: "本州出发的直接进攻快一日，粮队沿线减损。",
  },
  {
    name: "关城营垒",
    silver: 1500,
    days: 30,
    desc: "增城防 15，守御增 8%，山地、关隘增 16%。",
  },
  {
    name: "渡口水寨",
    silver: 1300,
    days: 24,
    desc: "临河州专建。对岸进攻及本地防守增 12%，粮队沿线减损。",
  },
  {
    name: "市坊民居",
    silver: 1100,
    days: 20,
    desc: "富裕度增 8，民心增 6，每月人口增加 120 人，利于移民。",
  },
  {
    name: "常平义仓",
    silver: 1200,
    days: 24,
    desc: "每月收粮 240 石，灾年可就地赈济。",
  },
];
export const advances = [
  { name: "神臂强弩", i: 1, n: 1000, desc: "战斗伤害增加 8%。" },
  { name: "重甲方阵", i: 0, n: 1000, desc: "本土守御增加 12%。" },
  { name: "攻城砲车", i: 2, n: 10, desc: "破城效率增加 25%。" },
  { name: "骑递军令", i: 3, n: 500, desc: "直属出征快一日，平原作战增加 6%。" },
];
export const routines = ["御前听政", "校阅禁军", "内苑静养", "家宴授业"];
export const emergencies = ["河患", "仓廪亏空", "地方抗税", "边镇军心不稳"];
export const matters = [
  {
    act: "修堤安置",
    local: "征发民夫",
    silver: 2400,
    grain: 2200,
    risk: "水毁城防 15，民心下降",
  },
  {
    act: "开仓调粮",
    local: "向豪商借粮",
    silver: 900,
    grain: 4800,
    risk: "国粮流失 5,000 石，民心下降",
  },
  {
    act: "拨银减免",
    local: "乡绅代缴",
    silver: 3000,
    grain: 800,
    risk: "停征一月，富裕度受损",
  },
  {
    act: "犒军安边",
    local: "节度使筹饷",
    silver: 2000,
    grain: 1600,
    risk: "军心下降 12，声望受损",
  },
];
export function reliefCost(s: Game, e: Empire) {
  const row = matters[e.event];
  return {
    ...row,
    grain: built(s, e.city, 4) ? Math.ceil(row.grain * 0.4) : row.grain,
  };
}
type Site = { city: number; k: number; due: number };
type Move = { from: number; to: number; n: number; due: number };
type Case = {
  name: string;
  seat: string;
  loss: number;
  side: number;
  day: number;
};
type Rule = {
  gen: number;
  admin: number;
  martial: number;
  bond: number;
  last: number;
};
type Empire = {
  start: number;
  next: number;
  event: number;
  city: number;
  resolved: number;
  failed: number;
  record: number;
  due: number;
};
export type Statecraft = {
  sites: Site[];
  moves: Move[];
  tech: number[];
  lab: { k: number; due: number } | null;
  rule: Rule;
  inspections: boolean;
  cases: Case[];
  empire: Empire | null;
  notes: { day: number; text: string }[];
};
const ruler = (s: Game): Rule => ({
  gen: s.house.gen,
  admin: 0,
  martial: 0,
  bond: 0,
  last: -30,
});
export function courtLife(s: Game) {
  return s.policies?.rule.gen === s.house.gen ? s.policies.rule : ruler(s);
}
export function policies(s: Game): Statecraft {
  return (s.policies ??= {
    sites: [],
    moves: [],
    tech: [],
    lab: null,
    rule: ruler(s),
    inspections: false,
    cases: [],
    empire: null,
    notes: [],
  });
}
export function chronicle(s: Game, text: string, urgent = false) {
  const list = policies(s).notes;
  list.unshift({ day: s.day, text });
  list.length = Math.min(list.length, 40);
  (urgent ? report : log)(s, "国策 · " + text);
}
function issue(
  s: Game,
  price: number,
  grain: number,
  account: "兴业" | "州政" | "军需" | "赈济杂支" | "朝廷赏赐",
) {
  if (s.ending || s.event || s.battle || !s.points)
    return "需要一道政令，请先处理当前事务";
  if (s.money < price || s.grain < grain) return "库银或粮草不足";
  if (account === "兴业" || account === "州政") {
    const error = ceilingError(s, account, price);
    if (error) return error;
  }
  s.points--;
  cash(s, account, price);
  s.grain -= grain;
  return "";
}
const home = (s: Game, i: number) =>
  Number.isSafeInteger(i) && s.cities[i]?.owner === s.side;
export const site = (s: Game, i: number, k: number) =>
  s.policies?.sites.find((a) => a.city === i && a.k === k);
export const built = (s: Game, i: number, k: number) =>
  site(s, i, k)?.due === 0;
export function buildSite(s: Game, city: number, k: number) {
  const p = projects[k];
  if (!Number.isInteger(k) || !p || !home(s, city) || site(s, city, k))
    return "州府或项目不可用";
  if (k === 2 && terrain(city) !== 2) return "须在江河州府兴建";
  if (
    s.policies?.sites.some((x) => x.city === city && x.due) ||
    s.century?.works.some((w) => w.city === city && w.due > s.day)
  )
    return "本州另有工程在建";
  const error = issue(s, p.silver, 0, "兴业");
  if (error) return error;
  policies(s).sites.push({ city, k, due: s.day + p.days });
  chronicle(s, s.cities[city].name + "开工兴建" + p.name + "。");
  return "";
}
export function relocate(s: Game, from: number, to: number, n: number) {
  if (
    !home(s, from) ||
    !home(s, to) ||
    from === to ||
    ![1000, 3000, 5000].includes(n) ||
    s.cities[from].pop - n < 5000
  )
    return "须选两座不同的己方州城，原州至少留下五千人";
  if ((s.policies?.moves.length ?? 0) >= 6) return "已有六队在途";
  const err = issue(s, n / 5, n / 2, "州政");
  if (err) return err;
  s.cities[from].pop -= n;
  policies(s).moves.push({ from, to, n, due: s.day + travel(from, to) + 3 });
  chronicle(
    s,
    s.cities[from].name + "迁民 " + n + " 人往" + s.cities[to].name + "。",
  );
  return "";
}
export function studyAdvance(s: Game, k: number) {
  const p = advances[k];
  if (
    !p ||
    !Number.isInteger(k) ||
    s.policies?.lab ||
    s.policies?.tech.includes(k)
  )
    return "项目不可重复，或已有军改在研";
  if (!s.arsenal.tech[p.i] || s.arsenal.stock[p.i] < p.n)
    return "须先在军器监完成初研，备齐未配发的" + designs[p.i].name;
  const err = issue(s, 2000, 0, "军需");
  if (err) return err;
  s.arsenal.stock[p.i] -= p.n;
  policies(s).lab = { k, due: s.day + 45 };
  chronicle(s, p.name + "试制开始，四十五日后推广。");
  return "";
}
export const reformDone = (s: Game, k: number) =>
  !!s.policies?.tech.includes(k);
export function marchDays(s: Game, from: number, to: number, days: number) {
  days = Math.max(1, days + roadDelay(s, from, to));
  if (!s.policies) return days;
  return Math.max(
    1,
    days -
      Number(built(s, from, 0)) -
      Number(reformDone(s, 3)) -
      Number(terrain(to) === 2 && built(s, from, 2)),
  );
}
export function militaryBonus(
  s: Game,
  city: number,
  defense: boolean,
  leader: number,
  origin = -1,
) {
  const bonus = bonusAt(s, city, defense);
  if (!s.policies) return bonus;
  const t = terrain(city);
  return (
    bonus +
    (reformDone(s, 0) ? 8 : 0) +
    (reformDone(s, 1) && defense ? 12 : 0) +
    (reformDone(s, 3) && t === 0 ? 6 : 0) +
    (defense && built(s, city, 1) ? ([1, 3].includes(t) ? 16 : 8) : 0) +
    ((defense && built(s, city, 2)) || (t === 2 && built(s, origin, 2))
      ? 12
      : 0) +
    (leader === 0 ? courtLife(s).martial : 0)
  );
}
export function palace(s: Game, k: number, child: string) {
  if (
    !Number.isInteger(k) ||
    !routines[k] ||
    imperialCommand(s) ||
    s.day - courtLife(s).last < 30
  )
    return "御驾在外或三十日内已安排起居";
  const h = s.house,
    p = h.children.find((c) => c.name === child),
    r = courtLife(s);
  if (k === 3 && (!p || p.due || completed(p) >= 6 || age(s, p.birth) < 5))
    return "须选年满五岁、未在上课且未修满六课的皇子";
  if (k < 2 && h.health <= 5) return "龙体欠安，请先静养";
  if (
    (k === 0 && r.admin >= 10) ||
    (k === 1 && r.martial >= 15) ||
    (k === 2 && h.health >= 100)
  )
    return "已达上限";
  const err = issue(s, [200, 500, 600, 400][k], 0, "朝廷赏赐");
  if (err) return err;
  policies(s).rule = r;
  r.last = s.day;
  if (k === 0) {
    h.health -= 2;
    r.admin += 2;
  }
  if (k === 1) {
    h.health -= 3;
    r.martial += 3;
    s.drill = clamp(s.drill + 2, 20);
  }
  if (k === 2) h.health = clamp(h.health + 5);
  if (k === 3 && p) {
    p.grades[0]++;
    r.bond = clamp(r.bond + 10);
    h.health = clamp(h.health + 1);
    influence(s, 4, 2);
  }
  chronicle(
    s,
    s.officers[0].name +
      " · " +
      routines[k] +
      (k === 3 ? "，亲授" + child + "治政" : "") +
      "。",
  );
  return "";
}
export function inspectProvinces(s: Game) {
  const err = issue(s, 0, 0, "州政");
  if (err) return err;
  const b = policies(s);
  b.inspections = !b.inspections;
  chronicle(
    s,
    b.inspections ? "御史巡按地方，按月稽查州税。" : "停止巡按，旧案仍待审理。",
  );
  return "";
}
export function officials(s: Game) {
  return s.civil.posts
    .flatMap((p) => {
      if (ministries.includes(p.seat)) return [];
      const i = s.cities.findIndex(
        (c) => c.id === p.seat && c.owner === s.side,
      );
      if (i < 0) return [];
      const o = profile(s, p.name),
        side = courtier(s, p.name).side;
      const risk = clamp(
        100 -
          o.honest +
          Math.max(0, s.politics.favor[side]) -
          Math.floor(courtLife(s).admin / 2),
      );
      return [{ ...p, side, i, risk }];
    })
    .sort((a, b) => b.risk - a.risk);
}
export function tryCase(s: Game, name: string, day: number, dismiss: boolean) {
  const b = s.policies,
    c = b?.cases.find((x) => x.name === name && x.day === day);
  if (!c || !b) return "案件已结";
  const still = at(s, c.seat)?.name === name;
  const err =
    dismiss && still ? appoint(s, c.seat, "") : issue(s, 0, 0, "州政");
  if (err) return err;
  const money = dismiss ? c.loss : Math.floor(c.loss / 3);
  cash(s, "查税", money);
  influence(s, c.side, dismiss ? -4 : 2);
  loyalty(s, name, dismiss ? -6 : 3);
  if (dismiss) s.glory = clamp(s.glory + 1);
  b.cases.splice(b.cases.indexOf(c), 1);
  chronicle(
    s,
    c.seat +
      name +
      "案 · " +
      (dismiss ? "追缴严办" : "从宽问责") +
      "，追回 " +
      money +
      " 两。",
  );
  return "";
}
function auditMonth(s: Game, b: Statecraft) {
  if (b.cases.length >= 6) return;
  const suspect = officials(s).find(
    (p) =>
      !b.cases.some((c) => c.name === p.name) &&
      p.risk >= 15 &&
      s.cities[p.i].lastTax > 0 &&
      (Math.floor(s.day / 30) + p.i) % 3 === 0,
  );
  if (!suspect) return;
  const { name, seat, side, i, risk } = suspect,
    loss = Math.min(
      Math.max(0, s.money),
      Math.ceil((s.cities[i].lastTax * risk) / (b.inspections ? 300 : 100)),
    );
  if (loss <= 0) return;
  cash(s, "赈济杂支", loss);
  if (!b.inspections) {
    chronicle(s, seat + "州账亏空 " + loss + " 两，宜开启巡按。");
    return;
  }
  b.cases.push({ name, seat, side, loss, day: s.day });
  chronicle(
    s,
    parties[side] +
      " · " +
      seat +
      "知州" +
      name +
      "账缺 " +
      loss +
      " 两，候旨审理。",
    true,
  );
}
export function startEmpire(s: Game) {
  if (
    !["四海安宁", "天下一统"].includes(s.ending) ||
    held(s).length !== s.cities.length ||
    pendingTowns(s).length
  )
    return "须先完成统一与新州治理";
  s.extended = true;
  s.ending = "";
  s.recovery.peace = true;
  policies(s).empire = {
    start: s.day,
    next: s.day + 90,
    event: -1,
    city: -1,
    resolved: 0,
    failed: 0,
    record: 0,
    due: 0,
  };
  chronicle(
    s,
    "开盛世考课。每季一考，连续八季民心、钱粮达标且如期平事即可达成盛世。",
  );
  return "";
}
export function orderScore(s: Game) {
  const land = held(s);
  const love = Math.floor(
    land.reduce((v, c) => v + c.love, 0) / Math.max(1, land.length),
  );
  return {
    love,
    ok:
      land.length === s.cities.length &&
      love >= 65 &&
      (!s.century ||
        Math.max(s.century.land, s.century.palace, s.century.fatigue) < 70) &&
      s.money >= 5000 &&
      s.grain >= 10000,
  };
}
export function respond(s: Game, local: boolean) {
  const e = s.policies?.empire;
  if (!e || e.event < 0) return "暂无待决季事";
  const cost = reliefCost(s, e);
  const err = issue(
    s,
    local ? 300 : cost.silver,
    local ? 0 : cost.grain,
    "赈济杂支",
  );
  if (err) return err;
  const c = s.cities[e.city],
    achieved = e.record === 8;
  c.love = clamp(c.love + (local ? -6 : 5));
  c.wealth = clamp(c.wealth + (local ? -2 : 1), 1);
  if (local) influence(s, 3, 3);
  else {
    s.glory = clamp(s.glory + 1);
    if (e.event === 0) c.wall = clamp(c.wall + 8);
    if (e.event === 1) c.wealth = clamp(c.wealth + 4, 1);
    if (e.event === 2) c.love = clamp(c.love + 6);
    if (e.event === 3) s.trust = clamp(s.trust + 5);
  }
  e.resolved++;
  e.record = e.record === 8 ? 8 : orderScore(s).ok ? e.record + 1 : 0;
  chronicle(
    s,
    c.name + emergencies[e.event] + "已平，连续达标 " + e.record + " 季。",
  );
  e.event = -1;
  e.due = 0;
  if (e.record === 8 && !achieved)
    record(s, "朝政", "四海承平，连续八季考课优等，开太平盛世。");
  return "";
}
export function policyDay(s: Game) {
  const b =
    s.policies ??
    (s.day % 30 === 0 && s.civil.posts.some((p) => !ministries.includes(p.seat))
      ? policies(s)
      : undefined);
  if (!b) return;
  if (b.rule.gen !== s.house.gen) b.rule = ruler(s);
  if (b.lab && s.day >= b.lab.due) {
    b.tech.push(b.lab.k);
    chronicle(s, advances[b.lab.k].name + "军改已推行全军。", true);
    b.lab = null;
  }
  for (const x of b.sites) {
    const c = s.cities[x.city];
    if (x.due && x.due <= s.day && home(s, x.city)) {
      x.due = 0;
      if (x.k === 1) c.wall = clamp(c.wall + 15);
      if (x.k === 3) {
        c.wealth = clamp(c.wealth + 8, 1);
        c.love = clamp(c.love + 6);
      }
      chronicle(s, c.name + projects[x.k].name + "竣工。");
    }
    if (!x.due && s.day % 30 === 0 && home(s, x.city)) {
      if (x.k === 3) c.pop += 120;
      if (x.k === 4) s.grain += 240;
    }
  }

  b.moves = b.moves.filter((m) => {
    if (m.due > s.day) return true;
    const dest = home(s, m.to) ? m.to : home(s, m.from) ? m.from : capital(s);
    if (dest >= 0) {
      const c = s.cities[dest];
      c.pop += m.n;
      c.love = clamp(c.love + (built(s, dest, 3) ? 3 : -2));
      chronicle(
        s,
        (dest !== m.to ? "原定州失守，转安置于" : "移民抵达") +
          c.name +
          "，安置 " +
          m.n +
          " 人。",
      );
    }
    return false;
  });
  if (s.day % 30 === 0) auditMonth(s, b);
  const e = b.empire;
  if (!e) return;
  if (e.event >= 0 && s.day >= e.due) {
    const c = s.cities[e.city];
    c.love = clamp(c.love - 15);
    c.wealth = clamp(c.wealth - 8, 1);
    if (e.event === 0) c.wall = clamp(c.wall - 15, 1);
    if (e.event === 1) s.grain = Math.max(0, s.grain - 5000);
    if (e.event === 2) c.taxOrder = "免征";
    if (e.event === 3) s.trust = clamp(s.trust - 12);
    s.glory = clamp(s.glory - 5);
    e.failed++;
    if (e.record < 8) e.record = 0;
    e.event = -1;
    e.due = 0;
    chronicle(s, c.name + "季事失期，民心与声望受损。", true);
  }
  if (s.day >= e.next && e.event < 0) {
    const towns = s.cities
      .map((_, i) => i)
      .filter((i) => home(s, i))
      .sort((a, b) => s.cities[a].love - s.cities[b].love);
    if (!towns.length) return;
    e.event = (e.resolved + e.failed) % emergencies.length;
    e.city = towns[(e.failed + e.resolved) % Math.min(12, towns.length)];
    e.next = s.day + 90;
    e.due = s.day + 30;
    chronicle(
      s,
      s.cities[e.city].name +
        "上报" +
        emergencies[e.event] +
        "，三十日内请裁。",
      true,
    );
  }
}

export const nat = (n: number, max = 1e9) =>
  Number.isSafeInteger(n) && n >= 0 && n <= max;
export function validPolicies(s: Game) {
  const b = s.policies;
  if (b === undefined) return true;
  if (!b) return false;
  const id = (i: number) => nat(i, s.cities.length - 1);
  const r = b.rule,
    e = b.empire;
  return (
    !!r &&
    nat(r.gen, s.house.gen) &&
    r.gen > 0 &&
    nat(r.admin, 10) &&
    nat(r.martial, 15) &&
    nat(r.bond, 100) &&
    (r.last === -30 || nat(r.last, s.day)) &&
    Array.isArray(b.sites) &&
    b.sites.length <= s.cities.length * projects.length &&
    b.sites.every(
      (x) =>
        x &&
        id(x.city) &&
        nat(x.k, projects.length - 1) &&
        nat(x.due, s.day + projects[x.k].days) &&
        (x.due === 0 || x.due > s.day),
    ) &&
    new Set(b.sites.map((x) => x.city + ":" + x.k)).size === b.sites.length &&
    new Set(b.sites.filter((x) => x.due).map((x) => x.city)).size ===
      b.sites.filter((x) => x.due).length &&
    Array.isArray(b.moves) &&
    b.moves.length <= 6 &&
    b.moves.every(
      (m) =>
        m &&
        id(m.from) &&
        id(m.to) &&
        m.to !== m.from &&
        [1000, 3000, 5000].includes(m.n) &&
        nat(m.due, s.day + travel(m.from, m.to) + 3) &&
        m.due > s.day,
    ) &&
    Array.isArray(b.tech) &&
    new Set(b.tech).size === b.tech.length &&
    b.tech.every((k) => nat(k, 3)) &&
    (b.lab === null ||
      (!!b.lab &&
        nat(b.lab.k, 3) &&
        !b.tech.includes(b.lab.k) &&
        nat(b.lab.due, s.day + 45) &&
        b.lab.due > s.day)) &&
    typeof b.inspections === "boolean" &&
    Array.isArray(b.cases) &&
    b.cases.length <= 6 &&
    b.cases.every(
      (c) =>
        c &&
        typeof c.name === "string" &&
        c.name.length > 0 &&
        c.name.length < 40 &&
        s.cities.some((x) => x.id === c.seat) &&
        nat(c.loss, 1e6) &&
        nat(c.day, s.day) &&
        nat(c.side, parties.length - 1),
    ) &&
    new Set(b.cases.map((c) => c.name)).size === b.cases.length &&
    Array.isArray(b.notes) &&
    b.notes.length <= 40 &&
    b.notes.every(
      (n) =>
        n &&
        nat(n.day, s.day) &&
        typeof n.text === "string" &&
        n.text.length <= 300,
    ) &&
    (e === null ||
      (!!e &&
        nat(e.start, s.day) &&
        nat(e.next, s.day + 90) &&
        nat(e.record, 8) &&
        nat(e.resolved) &&
        nat(e.failed) &&
        e.record <= e.resolved &&
        (e.city === -1 || id(e.city)) &&
        (e.event === -1
          ? e.due === 0
          : nat(e.event, 3) &&
            id(e.city) &&
            nat(e.due, s.day + 30) &&
            e.due > s.day)))
  );
}
