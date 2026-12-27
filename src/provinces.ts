import { record as inscribe } from "./annals.ts";
import {
  type Game,
  available,
  capital,
  divideMarch,
  guardSlots,
  report,
  revoltPlan,
  riseAgainstCourt,
  leaders,
  fmt,
  recruitPlan,
  recruit,
  relocate,
  imperialCommand,
  log,
} from "./game.ts";
import { unemployed } from "./command.ts";
import { cash, ceilingError } from "./accounts.ts";
import { depot, district } from "./regions.ts";
import { inactive } from "./careers.ts";
import {
  authority,
  clampMark,
  compliance,
  lord,
  lordZone,
  measures,
  musterState,
  rebellionRisk,
  strategies,
  type March,
  type Measure,
} from "./authority.ts";

// Scenario appointments are tied to seats, not to editable district names.
const seats = [
  ["潞州", "李筠", 30, 35],
  ["寿州", "李重进", 35, 40],
  ["徐州", "石守信", 85, 90],
  ["大名", "王彦超", 70, 75],
] as const;
export function writ(s: Game, text: string) {
  const news = s.authority.news;
  inscribe(s, "朝政", text);
  news.unshift({ day: s.day, text });
  news.length = Math.min(news.length, 40);
  report(s, text);
}
function busy(s: Game, i: number) {
  return (
    inactive(s, i) ||
    [...s.rescues, ...s.defenses, ...s.fronts, ...s.legions].some((b) =>
      leaders(b).includes(i),
    ) ||
    s.moves.some((m) => m.officers.includes(i))
  );
}
export function nominations(s: Game, opening = false) {
  const selected = new Set<number>(),
    rows = [];
  if (!s.regional || s.side !== 7 || s.authority.enabled) return [];
  for (const [town, name, control, loyal] of seats) {
    const city = s.cities.findIndex(
      (c) => c.name === town && c.owner === s.side,
    );
    if (city < 0) continue;
    const z = district(city, s);
    if (!z || selected.has(z.id) || z.cities.includes(capital(s))) continue;
    const preferred = s.officers.findIndex((o) => o.id === name);
    const invite =
      preferred > 0 &&
      unemployed(s, preferred) &&
      s.officers[preferred].honors.departures === 0 &&
      !s.officers[preferred].merit;
    const chief =
      z.chief > 0
        ? z.chief
        : opening || invite || available(s, preferred)
          ? preferred
          : -1;
    if (chief < 1 || busy(s, chief)) continue;
    selected.add(z.id);
    rows.push({ z, chief, control, loyal });
  }
  return rows;
}
export function establish(s: Game, opening = false) {
  if (s.event || s.ending || s.battle) return "请先处理当前事务";
  const rows = nominations(s, opening);
  if (!rows.length) return "没有可设藩镇的军区，请先任命主将";
  const a = s.authority;
  a.enabled = true;
  a.since = s.day;
  for (const { z, chief, control, loyal } of rows) {
    const o = s.officers[chief];
    if (opening || !o.hired) {
      o.hired = true;
      o.loyal = loyal;
    }
    z.chief = chief;
    a.marches.push({
      zone: z.id,
      lord: o.id,
      control,
      tension: 0,
      treasury: 0,
      retained: 0,
      civil: false,
      tax: false,
      split: false,
      ready: 0,
      muster: 0,
      expiry: 0,
    });
  }
  if (!opening)
    writ(
      s,
      "诸镇受节，现有军队、钱粮与原任将领忠诚照旧。下月起按藩镇实缴入库。",
    );
  return "";
}
export function reconcileMarches(s: Game) {
  const a = s.authority;
  if (!a.enabled) return;
  a.marches = a.marches.filter((m) => {
    const z = lordZone(s, m);
    if (z && lord(s, m) && !z.cities.includes(capital(s))) return true;
    writ(s, m.lord + "已不掌原镇，节钺收回，余州改由朝廷直辖。");
    return false;
  });
}
export function policyCost(s: Game, p: number) {
  const line = p === 4 ? "州政" : p === 1 ? "朝廷赏赐" : "军需";
  const cost = [0, 300, 500, 500, 400, 900][p] ?? 0;
  const error =
    cost > s.money ? "府库不足" : p === 4 ? ceilingError(s, "州政", cost) : "";
  return { line, cost, error } as const;
}
export function decidePolicy(s: Game, p: number) {
  const a = s.authority;
  if (
    !a.enabled ||
    s.event ||
    s.battle ||
    s.ending ||
    !Number.isInteger(p) ||
    p < 1 ||
    !strategies[p] ||
    p === a.policy
  )
    return "国策不可用";
  if (a.next > s.day) return "国策施行未满三十日";
  if (!s.points) return "本旬政令已用尽";
  const bill = policyCost(s, p);
  if (bill.error) return bill.error;
  cash(s, bill.line, bill.cost);
  s.points--;
  a.policy = p;
  a.next = s.day + 30;
  writ(s, "御前定策 · " + strategies[p] + "，三十日后可改议。");
  return "";
}
export function capitalDebate(s: Game, west: boolean) {
  const a = s.authority;
  if (!a.enabled || a.luoyang !== 1 || s.event || s.battle || s.ending)
    return "当前无西巡之议";
  if (west) {
    const city = s.cities.findIndex(
      (c) => c.name === "洛阳" && c.owner === s.side,
    );
    if (city < 0 || imperialCommand(s)) return "洛阳须在我手，御驾须已回朝";
    if (s.hq !== city) {
      const error = relocate(s, city);
      if (error) return error;
    }
  } else s.glory = clampMark(s.glory + 3);
  a.luoyang = west ? 2 : 3;
  writ(
    s,
    west
      ? "御驾西巡，移驻洛阳。京师及禁军大营仍在开封。"
      : "暂缓西巡，安定人心，声望 +3。",
  );
  return "";
}
export function partition(s: Game, m: March) {
  const z = lordZone(s, m)!,
    base = depot(s, z.hub);
  const cities = z.cities.filter(
    (i) => s.cities[i].owner === s.side && i !== base && i !== z.hub,
  );
  return cities.slice(0, Math.ceil(cities.length / 2));
}
export function proposal(s: Game, m: March, action: Measure) {
  const z = lordZone(s, m)!,
    o = lord(s, m)!,
    base = depot(s, z.hub);
  const troops = s.cities[base]?.guards ?? 0,
    score = compliance(s, m),
    p = s.authority.policy;
  let control = 0,
    tension = 0,
    loyal = 0,
    cost = 0,
    detail = "",
    error = "",
    release = false;
  let account: "朝廷赏赐" | "州政" | "募兵" = "朝廷赏赐";
  const count = Math.min(1000, Math.floor(troops / 5));
  switch (action) {
    case "杯酒释兵权":
      cost = 1800;
      release = true;
      loyal = 8;
      detail = "赐宅赐金，交印归朝，军区直辖。";
      if (score < 50) error = "服从度须达 50";
      break;
    case "调任入京":
      release = true;
      loyal = -6;
      detail =
        z.deputy > 0
          ? "卸任主将，归京待命，由副将接管。"
          : "卸任主将，归京待命，须另任军区主将。";
      if (score < 70) error = "服从度须达 70";
      break;
    case "分割军区": {
      const towns = partition(s, m);
      control = 22;
      tension = 23;
      loyal = -10;
      cost = 450;
      account = "州政";
      detail = towns.length
        ? "划出" +
          towns.map((i) => s.cities[i].name).join("、") +
          "，另设直辖军区，分驻 " +
          fmt(Math.floor(troops / 3)) +
          " 人。"
        : "无可划出的州";
      if (!towns.length || m.split) error = "本镇无法再分";
      break;
    }
    case "收回财权":
      control = 16;
      tension = 20;
      loyal = -8;
      detail = "下月起州税全额解京，旧存留用。";
      if (m.tax) error = "财权已收回";
      break;
    case "抽调精兵": {
      const order = { tier: 1, area: base, count },
        plan = recruitPlan(s, order);
      account = "募兵";
      cost = plan.cost;
      control = 10;
      tension = 12;
      loyal = -5;
      detail = "选拔 " + fmt(count) + " 名城防军入禁军，占本旬选拔名额。";
      if (!count) error = "兵源不足";
      else if (guardSlots(s).room < count) error = "请先在军务调高禁军编制";
      else if (score < 65 && musterState(s, m) !== "奉调") error = "须先奉调";
      else error = plan.error;
      break;
    }
    case "派遣文官":
      account = "州政";
      cost = 600;
      control = 18;
      tension = 6;
      loyal = -2;
      detail = "常驻监司，解除藩镇对知州施政的限制。";
      if (m.civil) error = "已驻监司";
      break;
    case "武力削藩":
      detail =
        "逼其交印。" +
        m.lord +
        "将据" +
        (s.cities[base]?.name ?? "本镇") +
        "起兵，预计带走 " +
        fmt(revoltPlan(s, z.chief)?.force ?? 0) +
        " 人。其余藩镇戒备 +20。";
      if (!revoltPlan(s, z.chief)) error = "城防军须满两千且不在京师";
      break;
    case "抚慰藩镇":
      cost = 500;
      loyal = 12;
      tension = -25;
      control = 4;
      detail = "赐帛安军，缓和诸将不满。";
      break;
    case "征调城防军":
      detail = "五日后奉调，二十日内可在军务中调兵。";
      if (musterState(s, m) !== "迟调")
        error = score < 35 ? "拒命，请先安抚" : "无需重复征调";
      break;
  }
  if (!error && action !== "征调城防军" && m.ready > s.day)
    error = "距下次处置还有 " + (m.ready - s.day) + " 日";
  if (!error && busy(s, z.chief)) error = "主将正在执行军令或无法理事";
  if (!error && (s.event || s.battle || s.ending || !s.points))
    error = "请先处理当前事务或等待政令";
  if (!error && cost > s.money) error = "府库不足";
  if (!error && account !== "朝廷赏赐") error = ceilingError(s, account, cost);
  if (p === 1 && tension > 0) tension = Math.max(0, tension - 5);
  if (m.control + control >= 100) release = true;
  return {
    cost,
    control,
    tension,
    loyal: clampMark(o.loyal + loyal) - o.loyal,
    release,
    account,
    detail,
    error,
    base,
    count,
  };
}
function agitate(s: Game, except: March, amount: number) {
  for (const x of s.authority.marches)
    if (x !== except) x.tension = clampMark(x.tension + amount);
}
function uprising(s: Game, m: March) {
  const z = lordZone(s, m);
  if (!z || !lord(s, m) || busy(s, z.chief) || !riseAgainstCourt(s, z.chief))
    return false;
  s.authority.crisis = true;
  writ(s, m.lord + "举兵抗命。速至朝堂平叛，北汉或将乘隙进兵。");
  return true;
}
export function decreeMarch(s: Game, zone: number, action: Measure) {
  const a = s.authority,
    m = a.marches.find((v) => v.zone === zone);
  if (!m || !lord(s, m) || !measures.includes(action))
    return "藩镇已变，请重新核对";
  const p = proposal(s, m, action);
  if (p.error) return p.error;
  const z = lordZone(s, m)!,
    o = lord(s, m)!;
  if (action === "武力削藩") {
    if (!uprising(s, m)) return "当前无法讨伐";
    agitate(s, m, 20);
    s.points--;
    return "";
  }
  if (action === "分割军区") {
    const err = divideMarch(s, z, partition(s, m));
    if (err) return err;
    m.split = true;
  }
  if (action === "抽调精兵") {
    const err = recruit(s, { tier: 1, area: p.base, count: p.count });
    if (err) return err;
  } else {
    cash(s, p.account, p.cost);
    s.points--;
  }
  if (action === "征调城防军") {
    m.muster = s.day + 5;
    m.expiry = m.muster + 20;
  } else m.ready = s.day + 10;
  if (action === "派遣文官") m.civil = true;
  if (action === "收回财权") m.tax = true;
  if (p.tension >= 12) agitate(s, m, 6);
  m.control += p.control;
  m.tension = clampMark(m.tension + p.tension);
  o.loyal += p.loyal;
  if (p.release) {
    if (action === "杯酒释兵权" || action === "调任入京") {
      z.chief = z.deputy;
      z.deputy = -1;
    }
    a.marches = a.marches.filter((x) => x !== m);
  }
  writ(
    s,
    m.lord +
      " · " +
      action +
      "，" +
      (p.release
        ? "本镇改归直辖。"
        : action === "征调城防军"
          ? p.detail
          : "控制 " +
            m.control +
            "，戒备 " +
            m.tension +
            "，忠诚 " +
            o.loyal +
            "。") +
      "集权 " +
      authority(s) +
      "%。",
  );
  return "";
}
export function authorityDay(s: Game, random: () => number) {
  const a = s.authority;
  if (!a.enabled) return;
  reconcileMarches(s);
  for (const m of a.marches) {
    if (m.muster === s.day)
      writ(s, m.lord + "奉调，二十日内可调动该镇城防军。");
    if (m.expiry === s.day) {
      m.expiry = m.muster = 0;
      log(s, m.lord + "征调令期满，已出发部队照常执行军令。");
    }
  }
  const elapsed = s.day - a.since;
  if (
    elapsed === 90 &&
    s.house.gen === 1 &&
    s.cities.some((c) => c.name === "洛阳" && c.owner === s.side)
  ) {
    a.luoyang = 1;
    writ(s, "迁都洛阳之议 · 群臣请先议西巡，前往「削藩与集权」裁定。");
  }
  if (!elapsed || elapsed % 30) return;
  if (a.policy === 5) s.trust = clampMark(s.trust - 2);
  const restless = a.marches.filter((m) => rebellionRisk(s, m) > 0);
  const joint = restless.filter((m) => m.tension >= 30);
  let first = false;
  for (const m of restless) {
    if (!a.marches.includes(m)) continue;
    const risk = rebellionRisk(s, m);
    if (elapsed < 60) {
      writ(s, m.lord + "拥兵观望。三十日后查验，当前起兵风险 " + risk + "%。");
      continue;
    }
    if ((first && joint.includes(m)) || random() * 100 < risk) {
      if (uprising(s, m) && joint.includes(m)) first = true;
    }
  }
  if (joint.filter((m) => !a.marches.includes(m)).length > 1)
    writ(s, "诸镇相互声援，请核对平叛军务。");
  for (const m of a.marches) m.tension = clampMark(m.tension - 5);
}
