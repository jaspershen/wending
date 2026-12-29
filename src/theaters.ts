import { permit, charge } from "./war-budget.ts";
import { forceRatings } from "./ratings.ts";
import { settleCorps } from "./service-roll.ts";
import {
  type Table,
  routeDays,
  tableFor,
  validKit,
  validTable,
  suitability,
  setForage,
} from "./arms.ts";
import {
  type Game,
  type Legion,
  type Front,
  type Battle,
  assemble,
  available,
  clamp,
  declareWar,
  defendersLeft,
  fieldCounts,
  fmt,
  isFront,
  log,
  objectives,
  postLegion,
  redirect,
  report,
  share,
  sortie,
  stagingSites,
  sum,
  travel,
} from "./game.ts";
import { autoMuster } from "./strategy.ts";
import { issue, roadTo, supplyOrder } from "./supply.ts";
import { courtSeat, ongoing } from "./war.ts";
import { enemyRelief } from "./opposition.ts";
import { seats } from "./prefectures.ts";

export const goals = ["攻灭敌国", "夺取国都", "连取三州", "守备边境"] as const;
export const tactics = ["合兵会战", "分路进击"] as const;
export const roles = ["主力", "东路", "西路", "预备"] as const;
export type Role = (typeof roles)[number];
type Slot = { key: number; role: Role };
export type Assignment = Slot & {
  kit?: number;
  leader: number;
  count: number;
  site: number;
};
export type Limits = {
  days: number;
  loss: number;
  budget: number;
  money: number;
  strategy: (typeof tactics)[number];
  wait: boolean;
  rescue: boolean;
  retreat: boolean;
};
export const standard: Limits = {
  days: 180,
  loss: 25000,
  budget: 40000,
  money: 2000,
  strategy: "合兵会战",
  wait: true,
  rescue: true,
  retreat: true,
};
export type Order = Limits & {
  enemy: number;
  name: string;
  goal: (typeof goals)[number];
  roster: Assignment[];
};
export type Theater = Limits & {
  id: number;
  name: string;
  goal: Order["goal"];
  enemy: number;
  slots: Slot[];
  since: number;
  next: number;
  state: "执行中" | "暂停" | "结束";
  reason: string;
  losses: number;
  grain: number;
  funds: number;
  wins: number;
  won: string[];
  fights: number;
  news: { day: number; text: string }[];
};
export type Wing = {
  table?: Table;
  days?: number;
  main: number;
  target: string;
  departed: number;
  stock: number;
  joined: boolean;
  initial: number;
};
export function newTheaters() {
  return { next: 1, plans: [] as Theater[] };
}
const nat = (n: number) => Number.isSafeInteger(n) && n >= 0 && n < 1e10;
const validLimits = (x: Limits) =>
  [x.days, x.loss, x.budget, x.money].every(nat) &&
  x.days <= 3600 &&
  x.loss > 0 &&
  tactics.includes(x.strategy) &&
  [x.wait, x.rescue, x.retreat].every((k) => typeof k === "boolean");
export const member = (s: Game, id: number) =>
  s.theaters.plans.find(
    (p) => p.state !== "结束" && p.slots.some((r) => r.key === id),
  );
export function unit(s: Game, id: number) {
  return (
    s.legions.find((a) => a.banner.id === id) ??
    s.fronts.find((b) => b.banner?.id === id) ??
    (s.battle &&
    isFront(s.battle) &&
    !s.battle.outcome &&
    s.battle.banner?.id === id
      ? s.battle
      : undefined)
  );
}
const count = (a: Legion) => sum(fieldCounts(a));
export function availableCorps(s: Game) {
  return s.legions.filter(
    (a) =>
      a.leader > 0 &&
      !a.wing &&
      !a.review &&
      !a.retreat &&
      a.banner.mission?.status !== "执行中" &&
      count(a) >= 1000 &&
      !member(s, a.banner.id),
  );
}
export function generals(s: Game) {
  return s.officers
    .flatMap((_, i) => (i && available(s, i) ? [i] : []))
    .sort((i, j) => s.officers[j].skill - s.officers[i].skill);
}
function notify(s: Game, p: Theater, text: string, urgent = false) {
  p.news.unshift({ day: s.day, text });
  p.news.length = Math.min(30, p.news.length);
  (urgent ? report : log)(s, p.name + " · " + text);
}
export function pause(s: Game, p: Theater, why: string) {
  if (p.state !== "执行中") return;
  p.state = "暂停";
  p.reason = why;
  notify(s, p, why + "，暂停调遣，已有军令继续执行。", true);
}
function close(s: Game, p: Theater, why: string) {
  p.state = "结束";
  p.reason = why;
  p.losses = losses(s, p);
  notify(
    s,
    p,
    why +
      "。取州 " +
      p.wins +
      "，会战 " +
      p.fights +
      " 次，折损 " +
      fmt(p.losses) +
      " 人。各军保留建制。",
    true,
  );
}
function form(s: Game, o: Order) {
  if (!s.regional || s.battle || s.event || s.ending) return "请先处理当前事务";
  if (
    !validLimits(o) ||
    !goals.includes(o.goal) ||
    !o.name.trim() ||
    o.name.trim().length > 12
  )
    return "请核对战区名称、目标与预算";
  const active = s.theaters.plans.filter((p) => p.state !== "结束");
  if (active.some((p) => p.enemy === o.enemy || p.name === o.name.trim()))
    return "同一敌国只设一个战区，战区名称须不同";
  const sites = stagingSites(s, o.enemy);
  if (!sites.length || s.side === o.enemy) return "须有接壤的敌国";
  if (o.goal === "夺取国都" && courtSeat(s, o.enemy) < 0) return "敌君已被俘";
  if (o.roster.length < 2 || o.roster.length > 4 || o.roster[0].role !== "主力")
    return "请选择二至四路军团，首路为主力";
  if (o.goal !== "守备边境" && !s.wars[o.enemy]) {
    const err = declareWar(s, o.enemy);
    if (err) return err;
  }
  const slots: Slot[] = [];
  for (const [i, r] of o.roster.entries()) {
    if (!roles.includes(r.role) || (i > 0 && r.role === "主力"))
      return "请核对各路任务";
    let key = r.key;
    if (key) {
      const a = availableCorps(s).find((a) => a.banner.id === key);
      if (!a || slots.some((x) => x.key === key) || !sites.includes(a.city))
        return "请选不同且驻于本战区边境的闲置军团";
      const denial = permit(s, o.enemy, {
        men: a.banner.enemy === o.enemy ? 0 : count(a),
      });
      if (denial) return denial;
      a.banner.enemy = o.enemy;
    } else {
      if (!sites.includes(r.site) || r.leader <= 0 || !available(s, r.leader))
        return "请选不同的可用将领和边境驻地";
      const rows = autoMuster(s, r.site, r.count);
      if (!rows.length) return "各路至少一千人，不可超出留守兵力";
      key = s.nextLegion;
      const err = assemble(
        s,
        o.enemy,
        r.site,
        r.leader,
        { name: r.role + "第" + key + "军", deputies: [], generals: [] },
        rows,
        o.goal === "守备边境",
      );
      if (err) return err;
    }
    if (r.kit !== -1 && !validKit(r.kit)) return "请核对各路兵种";
    if (r.kit === -1)
      delete s.legions.find((a) => a.banner.id === key)!.banner.kit;
    else if (r.kit !== undefined)
      s.legions.find((a) => a.banner.id === key)!.banner.kit = r.kit;
    slots.push({ key, role: r.role });
  }
  const { roster, ...params } = o;
  const p: Theater = {
    ...params,
    name: o.name.trim(),
    slots,
    id: s.theaters.next++,
    since: s.day,
    next: s.day + 10,
    state: "执行中",
    reason: "",
    wins: 0,
    fights: 0,
    losses: 0,
    grain: 0,
    funds: 0,
    won: [],
    news: [],
  };
  s.theaters.plans.unshift(p);
  const old = s.theaters.plans.filter((t) => t.state === "结束").slice(12);
  s.theaters.plans = s.theaters.plans.filter((t) => !old.includes(t));
  notify(
    s,
    p,
    s.officers[unit(s, slots[0].key)!.leader].name +
      "任大元帅，统领 " +
      slots.length +
      " 路军，奉命" +
      p.goal +
      "。",
    true,
  );
  return "";
}
// Build all columns on one copy. Even a failure in the last camp leaves the original untouched.
export function prepare(s: Game, o: Order) {
  const g = structuredClone(s),
    error = form(g, o);
  return { error, g };
}
export function establish(s: Game, o: Order) {
  const { g, error } = prepare(s, o);
  if (!error) Object.assign(s, g);
  return error;
}
export function setOrders(
  s: Game,
  id: number,
  limits: Limits,
  action: "暂停" | "执行" | "撤回" | "撤销",
) {
  const p = s.theaters.plans.find((p) => p.id === id && p.state !== "结束");
  if (!p || s.event || s.battle || s.ending) return "当前无法变更军令";
  if (action === "撤销") {
    close(s, p, "奉旨撤销，现有战斗由各军自行完成");
    return "";
  }
  if (action === "暂停") {
    pause(s, p, "奉旨暂停");
    return "";
  }
  if (action === "撤回") {
    for (const b of lines(s, p)) withdraw(s, b);
    pause(s, p, "奉旨撤回前线军团");
    return "";
  }
  if (
    !validLimits(limits) ||
    limits.money < p.funds ||
    limits.budget < p.grain ||
    limits.loss <= losses(s, p) ||
    (limits.days && p.since + limits.days <= s.day)
  )
    return "期限或限额已到，请扩大授权";
  if (!unit(s, p.slots[0].key) || unit(s, p.slots[0].key)!.leader <= 0)
    return "请先任命可用主帅";
  const { budget, money, days, loss, strategy, wait, rescue, retreat } = limits;
  Object.assign(p, {
    budget,
    money,
    days,
    loss,
    strategy,
    wait,
    rescue,
    retreat,
    state: "执行中",
    reason: "",
    next: s.day + 10,
  });
  notify(s, p, "新令已达，" + p.strategy + "。");
  return "";
}
export function marshal(s: Game, p: Theater, key: number) {
  const i = p.slots.findIndex((r) => r.key === key),
    a = unit(s, key);
  if (
    p.state === "结束" ||
    i < 1 ||
    !a ||
    a.banner?.enemy !== p.enemy ||
    a.leader <= 0 ||
    ("city" in a && a.wing)
  )
    return "该军不可接掌战区";
  const role = p.slots[i].role;
  p.slots[i] = { key: p.slots[0].key, role };
  p.slots[0] = { key, role: "主力" };
  notify(s, p, s.officers[a.leader].name + "接任大元帅。");
  return "";
}
const lines = (s: Game, p: Theater) =>
  s.fronts.filter(
    (b) =>
      b.banner?.enemy === p.enemy &&
      p.slots.some((x) => x.key === b.banner!.id),
  );
const ready = (a: Legion) =>
  !a.wing &&
  !a.retreat &&
  !a.routes.length &&
  !a.review &&
  a.leader > 0 &&
  count(a) >= 1000 &&
  a.morale >= 50;
function withdraw(s: Game, b: Front) {
  const base = s.cities
    .flatMap((c, i) => (c.owner === s.side ? [i] : []))
    .sort((a, d) => travel(a, b.target) - travel(d, b.target))[0];
  if (base !== undefined) redirect(s, b.target, base, false, false, true);
}
export function wings(s: Game, b: Front) {
  return b.banner ? s.legions.filter((a) => a.wing?.main === b.banner!.id) : [];
}
export function dispatchWing(s: Game, p: Theater, a: Legion, b: Front) {
  if (
    !b.banner ||
    a.banner.enemy !== p.enemy ||
    !b.train ||
    !ready(a) ||
    a.ready > s.day ||
    !s.legions.includes(a) ||
    !lines(s, p).includes(b) ||
    member(s, a.banner.id) !== p ||
    p.state !== "执行中"
  )
    return "请选择就绪军团和本战区战场";
  const n = count(a),
    cost = issue(n);
  if (p.grain + cost > p.budget || s.grain < cost)
    return "出征粮不足，请增加粮额或购粮";
  const denial = permit(s, p.enemy, { grain: cost }, true);
  if (denial) return denial;
  charge(s, p.enemy, { grain: cost });
  s.grain -= cost;
  p.grain += cost;
  b.spent += 200;
  a.departed = s.day;
  a.ready = s.day + routeDays(s, a, b.target);
  a.wing = {
    table: structuredClone(tableFor(s, a.banner.kit)),
    days: a.ready - s.day,
    main: b.banner.id,
    target: s.cities[b.target].id,
    departed: s.day,
    stock: cost - 200,
    initial: n,
    joined: false,
  };
  notify(
    s,
    p,
    a.banner.name +
      " " +
      fmt(n) +
      " 人驰援" +
      s.cities[b.target].name +
      "，" +
      (a.ready - s.day) +
      " 日后抵达。",
  );
  return "";
}
export function rendezvous(s: Game) {
  for (const a of s.legions) {
    const w = a.wing;
    if (!w || w.joined || a.ready > s.day) continue;
    const b = s.fronts.find((b) => b.banner?.id === w.main);
    if (!b?.train) continue;
    w.joined = true;
    b.train.stock += w.stock;
    w.stock = 0;

    b.allied = (b.allied ?? 0) + count(a);
    setForage(s, b);
    const msg =
      w.target +
      "会战 · " +
      a.banner.name +
      "抵达，" +
      (b.arrival > s.day
        ? "等待主攻军团。"
        : "合兵 " + fmt(sum(b.ours) + b.allied) + " 人。");
    const p = member(s, w.main);
    if (p) notify(s, p, msg, true);
    else report(s, msg);
  }
}
export function releaseWings(s: Game, b: Front) {
  const k = b.banner;
  if (!k) return;
  const p = member(s, k.id),
    win = b.outcome === "大捷",
    all = wings(s, b);
  const place = s.cities[b.target].name;
  let lost = b.start - sum(b.ours);
  for (const a of all) {
    const w = a.wing!;
    s.grain += w.stock;
    if (w.joined && b.combined) {
      b.jointStart = (b.jointStart ?? 0) + w.initial;
      b.jointLeft = (b.jointLeft ?? 0) + count(a);
      settleCorps(s, a, b, win ? "大捷" : b.outcome || "撤军", w.initial);
      a.banner.battles++;
      if (win) a.banner.victories++;
      a.morale = clamp(a.morale + (win ? 5 : -15), 35);
      lost += w.initial - count(a);
      if (win && a.leader > 0) s.officers[a.leader].merit++;
    }
    delete a.wing;
    if (win && w.joined && !b.clash) {
      a.city = b.target;
      a.ready = s.day;
    } else {
      const displaced = s.cities[a.city].owner !== s.side;
      if (displaced)
        a.city =
          s.cities
            .flatMap((c, i) => (c.owner === s.side ? [i] : []))
            .sort((x, y) => travel(x, b.target) - travel(y, b.target))[0] ??
          a.city;
      const distance = displaced
        ? travel(a.city, b.target)
        : Math.min(travel(a.city, b.target), s.day - w.departed);
      a.ready = s.day + Math.max(1, distance);
      a.departed = s.day;
      a.routes = a.units.map(() => ({ origin: b.target, arrival: a.ready }));
      a.retreat = true;
    }
  }
  delete b.allied;
  if (!p || k.enemy !== p.enemy) return;
  p.losses += Math.max(0, b.start - sum(b.ours));
  if (win && !b.defense && !b.clash) {
    p.wins++;
    p.won.unshift(place);
    p.won.length = Math.min(30, p.won.length);
  }
  notify(
    s,
    p,
    place +
      (b.clash
        ? "城外决战"
        : b.combined
          ? "会战"
          : b.defense
            ? "守城"
            : "之战") +
      " · " +
      (b.outcome || "撤回") +
      "，各军共损 " +
      fmt(lost) +
      " 人。",
  );
  if (
    win &&
    ((p.goal === "夺取国都" && b.tookCapital) ||
      (p.goal === "连取三州" && p.wins >= 3))
  )
    close(s, p, "目标达成");
}
export function flank(s: Game, b: Battle) {
  if (!isFront(b) || !b.allied) return;
  const units = wings(s, b).filter((a) => a.wing!.joined);
  const size = b.allied;
  const ratings = units.map((a) => forceRatings(s, a));
  const quality =
    sum(ratings.map((r) => r.size * r.quality * r.multiplier)) / size;
  const protection = sum(ratings.map((r) => r.size * r.protection)) / size;
  return {
    units,
    size,
    quality,
    protection,
    cut: Math.min(60, units.length * 25),
  };
}
export function wingDamage(s: Game, b: Front, units: Legion[], n: number) {
  if (!b.allied || !n) return;
  let left = Math.min(b.allied, n),
    total = b.allied;
  for (const a of units) {
    const old = count(a),
      take = Math.min(old, Math.round((left * old) / Math.max(1, total)));
    total -= old;
    left -= take;
    if (!take) continue;
    const pieces = share(
      a.units.map((u, home) => ({ home, count: u.count })),
      old,
      old - take,
    );
    a.units = pieces.map(({ home, count }) => {
      const u = a.units[home];
      return {
        ...u,
        count,
        personal: Math.round((u.personal * count) / u.count),
        ...(u.guests ? { guests: share(u.guests, u.count, count) } : {}),
      };
    });
    b.allied -= take;
    const p = member(s, a.banner.id);
    if (p) p.losses += take;
    const war = ongoing(s, b.banner!.enemy);
    if (war) war.ours += take;
    if (!a.units.length) {
      b.jointStart = (b.jointStart ?? 0) + a.wing!.initial;
      settleCorps(s, a, b, "败退", a.wing!.initial);
      delete a.wing;
      a.banner.battles++;
      a.review = "会战兵力耗尽，请补兵";
      a.ready = s.day;
    }
  }
}
export function losses(s: Game, p: Theater) {
  return (
    p.losses +
    sum(
      lines(s, p)
        .filter((b) => !b.outcome)
        .map((b) => Math.max(0, b.start - sum(b.ours))),
    )
  );
}
export function endWarPlan(s: Game, enemy: number, why: string) {
  for (const p of s.theaters.plans)
    if (p.enemy === enemy && p.state !== "结束")
      close(s, p, why + "，战区结束");
}
function target(s: Game, p: Theater, a: Legion, role: Role) {
  const seat = courtSeat(s, p.enemy);
  const goal = seat < 0 ? a.city : seat;
  const chief = unit(s, p.slots[0].key);
  const skill =
    chief && chief.leader >= 0 ? s.officers[chief.leader].skill : 60;
  const score = (id: number) => {
    const c = s.cities[id];
    const cost = c.guards + enemyRelief(s, id).total + c.wall * 35;
    return (
      (id === seat ? 90 : 0) -
      travel(id, goal) * (p.goal === "夺取国都" ? 6 : 2) -
      routeDays(s, a, id) * 2 +
      (suitability(s, a, id) - 1) * 15 -
      (cost * skill) / 80000 +
      (role === "东路" ? 1 : role === "西路" ? -1 : 0) *
        (seats[id][2] - seats[a.city][2]) *
        5
    );
  };
  return objectives(s, p.enemy)
    .map((i) => ({ i, score: score(i) }))
    .sort((a, b) => b.score - a.score)
    .find((x) => roadTo(s, x.i).days)?.i;
}
function attack(s: Game, p: Theater, a: Legion, id: number) {
  const cost = issue(count(a));
  if (cost + p.grain > p.budget || s.grain < cost) {
    pause(s, p, "军粮不足，请增加授权或购粮");
    return;
  }
  const name = a.banner.name;
  if (permit(s, p.enemy, { grain: cost }, true)) return;
  const err = sortie(s, a.banner.id, id);
  if (err) {
    pause(s, p, err);
    return;
  }
  const b = s.fronts.find((x) => x.target === id)!;
  p.grain += cost;
  if (
    p.funds + 480 <= p.money &&
    s.money >= 480 &&
    b.wall &&
    !permit(s, p.enemy, { silver: 480 }, true) &&
    !supplyOrder(s, id, { type: "军械", value: 1 })
  )
    p.funds += 480;
  notify(
    s,
    p,
    name +
      (b.clash ? "出阵决战于" : "攻取") +
      s.cities[id].name +
      "，拨粮 " +
      fmt(cost) +
      " 石。",
  );
  return b;
}
// Move up to threatened friendly cities, reserving the actual relief decision for the player.
function defend(s: Game, p: Theater) {
  const attacks = s.invasions.filter(
    (r) =>
      r.owner === p.enemy &&
      r.arrival > s.day &&
      s.cities[r.target].owner === s.side,
  );
  const corps = s.legions.filter(
    (a) =>
      p.slots.some((r) => r.key === a.banner.id) &&
      a.banner.enemy === p.enemy &&
      !a.wing,
  );
  for (const r of attacks) {
    if (
      corps.some(
        (a) =>
          a.city === r.target &&
          a.ready <= r.arrival &&
          !a.review &&
          a.leader > 0 &&
          count(a) >= 1000,
      )
    )
      continue;
    const eta = (a: Legion) => s.day + travel(a.city, r.target);
    const a = corps
      .filter(
        (a) =>
          ready(a) &&
          a.ready <= s.day &&
          !attacks.some((t) => a.city === t.target) &&
          eta(a) <= r.arrival,
      )
      .sort((a, b) => eta(a) - eta(b))[0];
    if (a && !postLegion(s, a.banner.id, r.target))
      notify(
        s,
        p,
        a.banner.name +
          "向" +
          s.cities[r.target].name +
          "布防，接敌时请裁定援军。",
        true,
      );
  }
}
export function runTheaters(s: Game) {
  for (const p of s.theaters.plans) {
    if (p.state === "结束") continue;
    const live = lines(s, p);
    const chief = unit(s, p.slots[0].key);
    if (!s.cities.some((c) => c.owner === p.enemy)) {
      close(s, p, "对方已失国");
      continue;
    }
    if (p.state !== "执行中") continue;
    if (permit(s, p.enemy, {}, true)) continue;
    if (p.days && s.day - p.since >= p.days) {
      pause(s, p, "期限已到，请续令");
      continue;
    }
    if (losses(s, p) >= p.loss) {
      pause(s, p, "折损已达限额，请决定是否撤军");
      continue;
    }
    if (!chief || chief.leader < 0 || chief.banner?.enemy !== p.enemy) {
      pause(s, p, "主力已改派或主将空缺，请改任大元帅");
      continue;
    }
    if (s.day >= p.next) {
      p.next = s.day + 10;
      notify(
        s,
        p,
        s.officers[chief.leader].name +
          "奏报 · " +
          live.length +
          " 路在战，取州 " +
          p.wins +
          "，折损 " +
          fmt(losses(s, p)) +
          " 人，余粮额 " +
          fmt(p.budget - p.grain) +
          " 石。",
        true,
      );
    }
    if (p.goal === "守备边境") {
      defend(s, p);
      continue;
    }
    if (!s.wars[p.enemy]) {
      close(s, p, "战事已止");
      continue;
    }
    const rows = p.slots.flatMap((r) => {
      const a = s.legions.find((x) => x.banner.id === r.key);
      return a && a.banner.enemy === p.enemy && a.ready <= s.day && ready(a)
        ? [{ a, role: r.role }]
        : [];
    });
    const vanguard = rows.filter((r) => r.role !== "预备");
    const reserve = rows.filter((r) => r.role === "预备");
    let recalled = false;
    for (const f of live) {
      const aid = wings(s, f);
      if (
        p.retreat &&
        !f.direct &&
        (f.morale < 26 ||
          sum(f.ours) * 3 < f.start ||
          (f.train?.hungry ?? 0) >= 2)
      ) {
        notify(s, p, s.cities[f.target].name + "战况不利，撤军休整。", true);
        withdraw(s, f);
        recalled = true;
        continue;
      }
      const strength = sum(f.ours) + sum(aid.map(count));
      if (
        reserve.length &&
        (f.morale < 55 ||
          strength < Math.max(0.8 * f.start, defendersLeft(f) * 1.2))
      ) {
        if (!p.rescue) {
          const text = s.cities[f.target].name + "兵力吃紧，请旨调预备军驰援。";
          if (!p.news.some((e) => e.text === text && s.day - e.day < 10))
            notify(s, p, text, true);
          continue;
        }
        const err = dispatchWing(s, p, reserve.shift()!.a, f);
        if (err) pause(s, p, err);
      }
    }
    if (recalled) {
      pause(s, p, "前线退守，请补兵整军");
      continue;
    }
    if (p.state !== "执行中") continue;
    if (!vanguard.length) {
      if (
        !live.length &&
        !p.slots.some(
          (r) =>
            r.role !== "预备" &&
            s.legions.some(
              (a) =>
                a.banner.id === r.key &&
                a.leader > 0 &&
                a.banner.enemy === p.enemy &&
                !a.review &&
                count(a) >= 1000,
            ),
        )
      )
        pause(s, p, "各路兵力不足，请补兵或改任主帅");
      continue;
    }
    if (p.strategy === "合兵会战") {
      if (live.length) {
        for (const r of vanguard) {
          const err = dispatchWing(s, p, r.a, live[0]);
          if (err) {
            pause(s, p, err);
            break;
          }
        }
        continue;
      }
      if (
        p.wait &&
        p.slots.some(
          (r) =>
            r.role !== "预备" &&
            s.legions.some(
              (a) =>
                a.banner.id === r.key &&
                !a.review &&
                count(a) >= 1000 &&
                a.leader > 0 &&
                (a.ready > s.day || a.morale < 50),
            ),
        )
      )
        continue;
      const id = target(s, p, vanguard[0].a, "主力");
      if (id === undefined) {
        pause(s, p, "缺少可通粮的目标，请疏通粮道");
        continue;
      }
      const need = sum(vanguard.map((r) => issue(count(r.a))));
      if (permit(s, p.enemy, { grain: need }, true)) continue;
      if (need > s.grain || need + p.grain > p.budget) {
        pause(s, p, "合兵需粮 " + fmt(need) + " 石，请购粮或追加粮额");
        continue;
      }
      if (!p.wait)
        vanguard.sort((x, y) => routeDays(s, x.a, id) - routeDays(s, y.a, id));
      const b = attack(s, p, vanguard[0].a, id);
      if (!b) continue;
      for (const r of vanguard.slice(1)) {
        const err = dispatchWing(s, p, r.a, b);
        if (err) {
          pause(s, p, err);
          break;
        }
        if (p.wait) b.arrival = Math.max(b.arrival, r.a.ready);
      }
    } else {
      for (const { a, role } of vanguard) {
        const id = target(s, p, a, role);
        if (id === undefined) {
          const f = lines(s, p)[0];
          if (f) {
            const err = dispatchWing(s, p, a, f);
            if (err) pause(s, p, err);
          } else pause(s, p, "没有可通粮的边城");
          break;
        }
        if (!attack(s, p, a, id)) break;
      }
    }
  }
}
export function validTheaters(s: Game) {
  const book = s.theaters;
  if (
    !book ||
    !nat(book.next) ||
    !book.next ||
    !Array.isArray(book.plans) ||
    book.plans.length > 100
  )
    return false;
  const held = new Set<number>(),
    plans = new Set<number>(),
    enemies = new Set<number>();
  for (const p of book.plans) {
    if (
      !p ||
      !validLimits(p) ||
      !nat(p.id) ||
      p.id < 1 ||
      p.id >= book.next ||
      plans.has(p.id) ||
      typeof p.name !== "string" ||
      !p.name.trim() ||
      p.name.length > 12 ||
      !goals.includes(p.goal) ||
      !["执行中", "暂停", "结束"].includes(p.state) ||
      !nat(p.enemy) ||
      p.enemy >= s.wars.length ||
      typeof p.reason !== "string" ||
      p.reason.length > 200 ||
      ![p.since, p.next, p.losses, p.wins, p.fights, p.grain, p.funds].every(
        nat,
      ) ||
      p.since > s.day ||
      p.next < p.since ||
      p.grain > p.budget ||
      p.funds > p.money ||
      !Array.isArray(p.slots) ||
      p.slots.length < 2 ||
      p.slots.length > 4 ||
      new Set(p.slots.map((r) => r?.key)).size !== p.slots.length ||
      !p.slots.every(
        (r, i) =>
          r &&
          nat(r.key) &&
          r.key > 0 &&
          r.key < s.nextLegion &&
          roles.includes(r.role) &&
          (r.role === "主力") === (i === 0),
      ) ||
      !Array.isArray(p.news) ||
      p.news.length > 30 ||
      !p.news.every(
        (e) =>
          e &&
          nat(e.day) &&
          e.day >= p.since &&
          e.day <= s.day &&
          typeof e.text === "string" &&
          e.text.length <= 300,
      ) ||
      !Array.isArray(p.won) ||
      p.won.length > Math.min(30, p.wins) ||
      !p.won.every((v) => typeof v === "string" && v.length <= 32)
    )
      return false;
    plans.add(p.id);
    if (p.state === "结束") continue;
    if (enemies.has(p.enemy)) return false;
    enemies.add(p.enemy);
    for (const r of p.slots) {
      if (held.has(r.key)) return false;
      held.add(r.key);
    }
  }
  const fronts = [
    ...s.fronts,
    ...(s.battle && isFront(s.battle) && !s.battle.outcome ? [s.battle] : []),
  ];
  for (const a of s.legions) {
    const w = a.wing;
    if (w === undefined) continue;
    if (
      !w ||
      !nat(w.main) ||
      !w.main ||
      a.routes.length ||
      a.retreat ||
      a.leader < 1 ||
      typeof w.joined !== "boolean" ||
      !nat(w.stock) ||
      !nat(w.initial) ||
      w.initial < 1000 ||
      w.initial < count(a) ||
      !nat(w.departed) ||
      w.departed !== a.departed ||
      w.joined !== a.ready <= s.day ||
      w.stock !== (w.joined ? 0 : issue(w.initial) - 200) ||
      !fronts.some(
        (b) =>
          b.banner?.id === w.main &&
          b.train &&
          s.cities[b.target].id === w.target &&
          b.banner.enemy === a.banner.enemy &&
          (w.table === undefined
            ? w.days === undefined &&
              a.ready === w.departed + travel(a.city, b.target)
            : validTable(w.table) &&
              Number.isSafeInteger(w.days) &&
              w.days! > 0 &&
              w.days! <= 2 * travel(a.city, b.target) + 2 &&
              a.ready === w.departed + w.days! &&
              (w.joined ||
                w.days === routeDays(s, a, b.target, w.departed, w.table))),
      )
    )
      return false;
  }
  return fronts.every(
    (b) =>
      (b.combined === undefined || (b.combined === true && b.duration > 0)) &&
      (b.allied ?? 0) ===
        sum(
          wings(s, b)
            .filter((a) => a.wing!.joined)
            .map(count),
        ),
  );
}
