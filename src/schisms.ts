import { splitId } from "./frontier.ts";
import { submitToSong } from "./patronage.ts";
import { recall } from "./vassals.ts";
import { newTies } from "./vassal-state.ts";
import {
  type Game,
  report,
  log,
  roads,
  fmt,
  clamp,
  stagingSites,
  musterPlan,
  staffError,
  check,
  riseAgainstCourt,
  revoltPlan,
} from "./game.ts";
import {
  type Schism,
  type Party,
  conflict,
  origins,
  related,
} from "./schism-state.ts";
import { court } from "./foreign-state.ts";
import { domestic, foreignStaff, nativeRealm } from "./command.ts";
import { realmName } from "./foreign.ts";
import { rulerHeld } from "./captivity.ts";
import { courtSeat } from "./war.ts";
import { record } from "./annals.ts";
import { cash } from "./accounts.ts";
import { relation, joinWar, peace } from "./world.ts";
import { autoMuster, commissionMission } from "./strategy.ts";

export const provinces = (s: Game, id: number) =>
  s.cities.flatMap((c, i) => (c.owner === id ? [i] : []));
export const survivors = (s: Game, w: Schism) =>
  w.parties.filter((p) => provinces(s, p.id).length);
function news(s: Game, origin: number, text: string, urgent = false) {
  const list = s.schisms.news;
  list.unshift({ day: s.day, origin, text });
  list.length = Math.min(100, list.length);
  record(s, origin === 7 ? "征战" : "列国", text);
  if (urgent) report(s, text + " 详见「外交 → 内战与干涉」。");
  else log(s, text);
}
function neighbors(i: number) {
  return roads.flatMap(([a, b]) => (i === a ? [b] : i === b ? [a] : []));
}
// An existing front, marching column or court of refuge must keep its original owner.
function division(s: Game, id: number) {
  const seat = courtSeat(s, id),
    all = provinces(s, id);
  if (seat < 0 || all.length < 3) return [];
  const locked = new Set([
    seat,
    ...s.fronts.map((f) => f.target),
    ...s.invasions.flatMap((r) => [r.origin, ...r.columns.map((u) => u.city)]),
  ]);
  if (s.battle) locked.add(s.battle.target);
  for (const b of [...s.defenses, s.battle])
    if (b?.assault) {
      locked.add(b.assault.origin);
      for (const u of b.assault.columns) locked.add(u.city);
    }
  const free = all.filter((i) => !locked.has(i) && s.cities[i].guards > 0);
  const distance = new Map([[seat, 0]]);
  for (const [i, d] of distance)
    for (const j of neighbors(i))
      if (s.cities[j].owner === id && !distance.has(j)) distance.set(j, d + 1);
  const count = all.length >= 12 && free.length >= 5 ? 2 : 1;
  const groups: number[][] = [];
  for (let k = 0; k < count; k++) {
    const score = (i: number) =>
      (distance.get(i) ?? 0) * 5 +
      (100 - s.cities[i].love) +
      (neighbors(i).some((j) => s.cities[j].owner === s.side) ? 15 : 0);
    const seed = free
      .filter((i) => neighbors(i).some((j) => s.cities[j].owner === id))
      .sort((i, j) => score(j) - score(i))[0];
    if (seed === undefined) break;
    const group = [seed];
    const quota = Math.max(1, Math.floor(all.length / (count === 2 ? 4 : 3)));
    for (const i of group)
      for (const j of neighbors(i)) {
        if (group.length >= quota) break;
        if (free.includes(j) && !group.includes(j)) group.push(j);
      }
    for (const i of group) free.splice(free.indexOf(i), 1);
    groups.push(group);
  }
  return groups;
}
const used = (s: Game, id: number) =>
  s.schisms.wars.some((w) => w.origin === id) ||
  s.schisms.warnings.some((w) => w.origin === id);
export function scheduleSplit(s: Game, id: number, instigated = false) {
  if (
    s.side !== 7 ||
    !origins.includes(id) ||
    used(s, id) ||
    !division(s, id).length
  )
    return false;
  s.schisms.warnings.push({ origin: id, due: s.day + 10, instigated });
  news(
    s,
    id,
    realmName(s, id) +
      "诸镇拒奉朝命，十日后或将举兵。" +
      (instigated ? "我朝已遣密使联络宗室。" : ""),
    true,
  );
  return true;
}
function divide(s: Game, origin: number, instigated: boolean) {
  const groups = division(s, origin);
  if (!groups.length) {
    news(s, origin, realmName(s, origin) + "局势已变，各镇未能起兵。");
    return;
  }
  const reserved = new Set([
    ...s.fronts.map((b) => b.rival),
    s.battle?.rival,
    ...s.invasions.flatMap((r) => [r.leader, r.deputy]),
    ...s.defenses.flatMap((d) => [
      d.rival,
      d.assault?.leader,
      d.assault?.deputy,
    ]),
    s.battle?.assault?.leader,
    s.battle?.assault?.deputy,
  ]);
  const officers = foreignStaff(s, origin)
    .map((f) => f.id)
    .filter((i) => {
      const o = s.officers[i];
      return (
        !reserved.has(o.id) &&
        nativeRealm(o.id) === origin &&
        o.honors.employer < 0
      );
    })
    .reverse();
  const ids = [origin];
  groups.forEach((towns, k) => {
    const id = splitId(origins.indexOf(origin)) + k;
    ids.push(id);
    for (const i of towns) s.cities[i].owner = id;
    const general = officers[k];
    if (general !== undefined) {
      const name = s.officers[general].id;
      s.annals.refuge = s.annals.refuge.filter((x) => x.name !== name);
      s.annals.refuge.push({ name, realm: id });
    }
  });
  const parties = ids.map((id, i): Party => {
    const n = provinces(s, id).length;
    return {
      id,
      initial: n,
      money: 200 + 35 * n,
      grain: 300 + 45 * n,
      arms: 0,
      support: i === 1 && instigated ? 25 : 0,
      loss: 0,
    };
  });
  const w: Schism = {
    origin,
    parties,
    start: s.day,
    ended: -1,
    result: "",
    next: 0,
    client: -1,
    backed: instigated ? ids[1] : -1,
    lastMonth: s.day,
  };
  s.schisms.wars.push(w);
  for (const [i, a] of ids.entries())
    for (const b of ids.slice(i + 1)) {
      if (
        roads.some(
          ([x, y]) =>
            [a, b].includes(s.cities[x].owner) &&
            [a, b].includes(s.cities[y].owner) &&
            s.cities[x].owner !== s.cities[y].owner,
        )
      )
        joinWar(s, a, b, "同室操戈，各镇争夺正统。");
    }
  news(
    s,
    origin,
    realmName(s, origin) +
      "内战爆发。" +
      parties
        .map(
          (p) => realmName(s, p.id) + "据" + provinces(s, p.id).length + "州",
        )
        .join("，") +
      "。",
    true,
  );
}
export function reconcileSplits(s: Game) {
  for (const w of s.schisms.wars) {
    if (w.ended !== -1) continue;
    const live = survivors(s, w);
    if (
      live.length > 1 &&
      s.world.relations.some(
        (r) =>
          r.kind === "交战" &&
          related(s, r.a, r.b) &&
          w.parties.some((p) => p.id === r.a),
      )
    )
      continue;
    close(
      s,
      w,
      live.length > 1
        ? "分治停战"
        : live.length
          ? realmName(s, live[0].id) + "独存"
          : "各方覆亡",
    );
  }
}
function close(s: Game, w: Schism, result: string) {
  w.ended = s.day;
  w.result = result;
  const p = survivors(s, w).find((p) => p.id === w.client);
  if (p && p.support >= 60 && !s.wars[p.id] && !rulerHeld(s, p.id)) {
    const pact = s.embassy.pacts.find(
      (x) => x.realm === p.id && x.kind === "附庸",
    );
    if (pact && pact.until > s.day) {
      w.result += "，" + realmName(s, p.id) + "已称臣，原附庸之约照旧";
    } else {
      if (pact) recall(s, pact);
      s.embassy.pacts = s.embassy.pacts.filter((x) => x.realm !== p.id);
      submitToSong(s, p.id);
      s.embassy.pacts.push({
        realm: p.id,
        kind: "附庸",
        ties: newTies(),
        since: s.day,
        until: s.day + 360,
      });
      s.truce[p.id] = Math.max(s.truce[p.id], s.day + 360);
      w.result += "，" + realmName(s, p.id) + "奉宋为宗主 360 日";
    }
  } else if (w.client >= 0) w.result += "，扶立未成";
  const summary = w.parties
    .map(
      (t) =>
        realmName(s, t.id) +
        " " +
        t.initial +
        "→" +
        provinces(s, t.id).length +
        " 州，损 " +
        fmt(t.loss) +
        " 人",
    )
    .join("。");
  news(
    s,
    w.origin,
    realmName(s, w.origin) +
      "内战历时 " +
      (s.day - w.start) +
      " 日，" +
      w.result +
      "。" +
      summary +
      "。",
    true,
  );
}
function maintain(s: Game, w: Schism) {
  if (w.lastMonth === s.day) return;
  w.lastMonth = s.day;
  for (const p of survivors(s, w)) {
    const towns = provinces(s, p.id).map((i) => s.cities[i]);
    const troops = towns.reduce((n, c) => n + c.guards, 0);
    const revenue = towns.reduce(
      (n, c) => n + Math.floor((c.pop * c.wealth) / 120000),
      0,
    );
    p.money = Math.max(0, p.money + revenue - 60 - Math.ceil(troops / 400));
    p.grain = Math.max(
      0,
      p.grain + towns.length * 15 - 70 - Math.ceil(troops / 300),
    );
    p.arms = Math.max(0, p.arms - 5);
  }
}
export function schismDay(s: Game) {
  if (s.side !== 7 || s.ending) return;
  const z = s.schisms;
  for (const warning of z.warnings.filter((r) => r.due <= s.day))
    divide(s, warning.origin, warning.instigated);
  z.warnings = z.warnings.filter((r) => r.due > s.day);
  if (s.day % 30 === 0) {
    for (const w of z.wars) if (w.ended === -1) maintain(s, w);
    for (const c of s.foreign.courts)
      if (c.mandate <= 32 && !c.crisis) scheduleSplit(s, c.id);
  }
  homeFront(s);
}
export const operations = [
  {
    name: "策动割据",
    cost: 1200,
    grain: 0,
    detail: "联络宗室，十日后据州起兵。宗室对宋支持度 25。",
  },
  {
    name: "秘密资助",
    cost: 500,
    grain: 800,
    detail: "送交钱粮，军备 +40，支持度 +35。",
  },
  {
    name: "扶立称臣",
    cost: 900,
    grain: 0,
    detail:
      "支持度 +30。若停战时仍据州、国主自由、支持度达 60 且未与宋交战，成为附庸一年。",
  },
  {
    name: "主持和谈",
    cost: 750,
    grain: 0,
    detail: "所有内战方各守现境，互相停战 90 日。对宋战事另议。",
  },
  {
    name: "派军干涉",
    cost: 0,
    grain: 0,
    detail: "按军务规则正式参战，委任军团夺取敌方行都。占领州归宋，每旬奏报。",
  },
  { name: "截断外援", cost: 300, grain: 0, detail: "阻止邻国接济叛军九十日。" },
];
export type Order = {
  kind: number;
  id: number;
  enemy?: number;
  site?: number;
  leader?: number;
  troops?: number;
};
export function options(s: Game, id: number) {
  const w = conflict(s, id);
  return w
    ? survivors(s, w).filter(
        (p) => p.id !== id && relation(s, p.id, id)?.kind === "交战",
      )
    : [];
}
export function corps(s: Game, o: Order) {
  const site = o.site ?? -1,
    leader = o.leader ?? -1,
    enemy = o.enemy ?? -1;
  const staff = {
    name: "援" + realmName(s, o.id) + "第" + s.nextLegion + "军",
    deputies: [],
    generals: [],
  };
  const rows =
    stagingSites(s, enemy).includes(site) &&
    [5000, 10000, 20000, 30000].includes(o.troops ?? 0)
      ? autoMuster(s, site, o.troops!)
      : [];
  return { site, enemy, staff, leader, rows };
}
export function objection(s: Game, o: Order) {
  const { kind: k, id } = o,
    plan = operations[k];
  if (s.side !== 7 || !Number.isInteger(k) || !plan || !provinces(s, id).length)
    return "局势已变";
  if (s.ending || s.battle || s.event) return "请先处理当前事务";
  if (!s.points) return "本旬政令已用尽";
  if (s.money < plan.cost || s.grain < plan.grain) return "钱粮不足";
  if (k === 5) {
    const r = s.schisms.domestic.find((r) => r.id === id);
    return !r || !s.wars[id] || r.patron < 0
      ? "暂无外援"
      : r.blocked > s.day
        ? "已阻断外援"
        : "";
  }
  if (k === 0) {
    const c = court(s, id);
    if (!c || used(s, id)) return "该国已有变局";
    if (c.mandate > 65 && !c.crisis) return "君威高于 65，地方尚服";
    if (s.truce[id] > s.day || s.embassy.missions.some((m) => m.realm === id))
      return "条约或在途使节尚在";
    return division(s, id).length ? "" : "须有三州及可起兵的驻军";
  }
  const w = conflict(s, id);
  if (!w) return "内战已结束";
  const p = w.parties.find((p) => p.id === id)!;
  if (k === 3) {
    if (s.glory < 45) return "声望不足 45";
    if (survivors(s, w).some((r) => s.wars[r.id]))
      return "须先结束我朝与各方的战事";
    return s.day - w.start < 60 &&
      Math.max(...w.parties.map((p) => p.support)) < 60
      ? "需交战六十日或一方支持度达 60"
      : "";
  }
  if (s.wars[id] || rulerHeld(s, id)) return "不可援助交战国或国主在押的一方";
  if (w.backed >= 0 && w.backed !== id && provinces(s, w.backed).length)
    return "已支持其他一方";
  if (k === 4) {
    const { site, enemy, leader, staff, rows } = corps(s, o);
    if (!options(s, id).some((p) => p.id === enemy)) return "请选择敌对方";
    if (s.truce[enemy] > s.day) return "与目标国尚在停战";
    if (courtSeat(s, enemy) < 0) return "目标国主已被俘";
    if (!stagingSites(s, enemy).includes(site)) return "需有接壤的集结州";
    if (leader <= 0) return "请选择主将";
    return (
      staffError(s, leader, staff) ||
      (!rows.length ? "可调兵力不足" : musterPlan(s, site, rows).error)
    );
  }
  if (w.next > s.day) return "距下次资助还有 " + (w.next - s.day) + " 日";
  if (k === 2) {
    if (w.client !== -1) return "已有扶立之约";
    if (id === w.origin) return "只可扶立割据一方";
    if (p.support < 30) return "支持度不足 30";
    if (
      s.embassy.missions.some((m) => m.realm === id) ||
      s.embassy.pacts.some((x) => x.realm === id)
    )
      return "请先处理现有使节或条约";
  }
  return "";
}
export function intervene(s: Game, o: Order) {
  const error = objection(s, o);
  if (error) return error;
  const { kind: k, id } = o,
    plan = operations[k];
  let origin = id,
    detail = plan.name + " · " + realmName(s, id);
  if (k === 0) {
    if (!scheduleSplit(s, id, true)) return "局势已变";
  } else if (k === 5) {
    s.schisms.domestic.find((t) => t.id === id)!.blocked = s.day + 90;
    origin = 7;
  } else {
    const w = conflict(s, id)!,
      p = w.parties.find((p) => p.id === id)!;
    origin = w.origin;
    if (k === 3) {
      for (const r of [...s.world.relations])
        if (
          r.kind === "交战" &&
          related(s, r.a, r.b) &&
          w.parties.some((x) => x.id === r.a)
        )
          peace(s, r, "宋廷调停。");
      const parties = survivors(s, w);
      for (const [i, a] of parties.entries())
        for (const b of parties.slice(i + 1)) {
          const r = relation(s, a.id, b.id);
          if (!r)
            s.world.relations.push({
              kind: "停战",
              a: a.id,
              b: b.id,
              since: s.day,
              until: s.day + 90,
            });
          else if (r.kind === "停战") {
            r.since = s.day;
            r.until = s.day + 90;
          }
        }
      close(s, w, "宋廷调停，各守现境");
    } else {
      if (k === 4) {
        const { site, enemy, leader, staff, rows } = corps(s, o);
        const why = commissionMission(s, enemy, site, leader, staff, rows, {
          goal: "夺都",
          days: 180,
          interval: 10,
        });
        if (why) return why;
        detail +=
          "，" +
          s.officers[leader].name +
          "领兵 " +
          fmt(o.troops!) +
          " 人攻" +
          realmName(s, enemy);
      } else {
        w.next = s.day + 30;
        p.money += plan.cost;
        p.grain += plan.grain;
        if (k === 1) p.arms = clamp(p.arms + 40);
        else w.client = id;
      }
      p.support = clamp(p.support + (k === 1 ? 35 : 30));
      w.backed = id;
    }
  }
  s.points--;
  cash(s, "外交军情", plan.cost);
  s.grain -= plan.grain;
  news(s, origin, detail + "。");
  return "";
}

// Local pretenders use the existing revolt code, including its army and capital safeguards.
function homeFront(s: Game) {
  const z = s.schisms;
  z.domestic = z.domestic.filter((r) => s.wars[r.id]);
  if (z.succession && s.day > z.successionDay) {
    const claimant = z.succession;
    z.succession = "";
    z.successionDay = -1;
    const i = s.officers.findIndex(
      (o, i) => o.loyal < 55 && !!revoltPlan(s, i),
    );
    if (i > 0 && riseAgainstCourt(s, i)) {
      const id = s.wars.findIndex(
        (v, k) => v && domestic(k) && s.officers[i].honors.employer === k,
      );
      if (id >= 0) {
        z.domestic.push({
          id,
          since: s.day,
          patron: -1,
          prince: claimant,
          blocked: 0,
        });
        news(
          s,
          7,
          s.officers[i].name + "拥立" + claimant + "，据地起兵。",
          true,
        );
        check(s);
      }
    }
  }
  for (const [id, v] of s.wars.entries()) {
    if (!v || !domestic(id)) continue;
    let r = z.domestic.find((t) => t.id === id);
    if (!r) {
      r = { id, since: s.day, patron: -1, prince: "", blocked: 0 };
      z.domestic.push(r);
    }
    const towns = provinces(s, id);
    const donor = towns
      .flatMap((i) => neighbors(i))
      .find((i) => {
        const t = s.cities[i];
        return (
          origins.includes(t.owner) &&
          s.truce[t.owner] <= s.day &&
          !rulerHeld(s, t.owner) &&
          t.guards > 1800 &&
          !s.fronts.some((f) => f.target === i) &&
          (s.wars[t.owner] || t.owner === 1)
        );
      });
    if (donor === undefined) {
      r.patron = -1;
      continue;
    }
    const from = s.cities[donor];
    if (r.patron !== from.owner) {
      r.patron = from.owner;
      news(
        s,
        7,
        realmName(s, r.patron) +
          "拟从" +
          from.name +
          "接济" +
          realmName(s, id) +
          "，可截断外援。",
        true,
      );
    }
    if (s.day % 30 || s.day - r.since < 10 || r.blocked > s.day) continue;
    const n = Math.min(600, Math.floor(from.guards * 0.12));
    from.guards -= n;
    s.cities[towns[0]].guards += n;
    news(
      s,
      7,
      from.name + "调兵 " + fmt(n) + " 人接济" + realmName(s, id) + "。",
    );
  }
}
