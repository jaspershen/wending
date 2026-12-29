import { commandPressure } from "./opposition.ts";
import {
  closeBattle,
  type Game,
  type Battle,
  type Front,
  links,
  fmt,
  report,
  clamp,
  sum,
  fieldCounts,
  travel,
  objectives,
  sortie,
  declareWar,
  isFront,
} from "./game.ts";
import { type Invasion, strengthOf, withdrawEnemy } from "./invasions.ts";
import {
  enabled,
  staffFor,
  schools,
  deployed,
  planOrders,
  rankOf,
} from "./doctrine.ts";
import { rivalFor, service } from "./command.ts";
import { general, rivalStaff } from "./ratings.ts";
import { bond } from "./embassy.ts";
import { realmName } from "./foreign.ts";
import { member } from "./theaters.ts";
import { issue } from "./supply.ts";

// A levy belongs to exactly one ledger: home, mustered, moving to battle,
// or invading. The same columns retain their places of origin throughout.
export type Host = Pick<
  Invasion,
  "owner" | "origin" | "target" | "leader" | "deputy" | "columns"
> & {
  since: number;
  will: number;
};
export const titleOf = (owner: number) =>
  schools.find((x) => x.id === owner)?.name ?? "野战军";
export const encounters = (s: Game) =>
  [...s.fronts, ...(s.battle && !s.battle.outcome ? [s.battle] : [])].filter(
    (b) => b.clash,
  );
export const engagedHost = (s: Game, id: number) =>
  encounters(s).find((b) => b.clash?.owner === id);
export function enemyCamps(s: Game) {
  return s.rivals.flatMap((v) => (v.host ? [v.host] : []));
}
export function freeHost(s: Game, id: number) {
  const v = staffFor(s, id);
  return (
    enabled(s) &&
    !!v &&
    !v.host &&
    v.ready <= s.day &&
    !deployed(s, id) &&
    !engagedHost(s, id)
  );
}
function enemyOfficer(s: Game, name: string) {
  return name ? s.officers.findIndex((o) => o.id === name) : -1;
}
function staffValid(s: Game, h: Host) {
  return [h.leader, h.deputy].every(
    (n) =>
      !n ||
      (typeof n === "string" &&
        enemyOfficer(s, n) > 0 &&
        service(s, enemyOfficer(s, n)) === h.owner),
  );
}
function border(s: Game, base: number) {
  return links[base].find((t) => s.cities[t].owner === s.side);
}
export function forecast(s: Game, id: number, base: number) {
  const v = staffFor(s, id);
  if (v?.host) {
    // A formed host can only intercept along its own, unblocked roads.
    const seen = new Set([v.host.origin]);
    for (const i of seen) {
      if (i === base) return v.host;
      for (const j of links[i])
        if (s.cities[j].owner === id && !s.fronts.some((f) => f.target === j))
          seen.add(j);
    }
    return;
  }
  if (!freeHost(s, id) || s.cities[base]?.owner !== id || s.truce[id] > s.day)
    return;
  const target = border(s, base);
  if (target === undefined) return;
  const blocked = new Set(s.fronts.map((f) => f.target));
  const queue = [base],
    seen = new Set(queue),
    columns: Host["columns"] = [];
  let total = 0;
  const hard = s.difficulty === 2,
    cap = hard ? 90000 : 65000;
  for (const city of queue) {
    if (blocked.has(city)) continue;
    const c = s.cities[city];
    const n = Math.min(
      cap - total,
      c.guards - 600,
      Math.floor(c.guards * (hard ? 0.72 : 0.59)),
    );
    if (n > 0) {
      columns.push({ city, count: n });
      total += n;
    }
    if (total >= cap) break;
    for (const j of links[city])
      if (!seen.has(j) && s.cities[j].owner === id) {
        queue.push(j);
        seen.add(j);
      }
  }
  if (total < 1000) return;
  const leader = rivalFor(s, id, base),
    deputy = leader ? rivalFor(s, id, base, [leader]) : "";
  const i = enemyOfficer(s, leader);
  const will = clamp(
    Math.round(
      62 +
        (i > 0 ? general(s, i).inspiration : 68) / 5 +
        (deputy ? 3 : 0) +
        rankOf(v!.xp) * 2,
    ),
  );
  return {
    owner: id,
    origin: base,
    target,
    leader,
    deputy,
    columns,
    will,
    since: s.day,
  };
}
function commit(s: Game, h: Host) {
  for (const col of h.columns) s.cities[col.city].guards -= col.count;
}
export function mobilizeRival(s: Game, enemy: number, site: number) {
  if (!enabled(s)) return;
  // A peacetime camp prompts one nearby court to muster, never declares war.
  const ids =
    enemy >= 0
      ? [enemy]
      : s.rivals
          .map((v) => v.id)
          .filter((id) => !bond(s, id) && s.truce[id] <= s.day);
  const borders = ids
    .flatMap((id) =>
      objectives(s, id).map((base) => ({ id, base, d: travel(site, base) })),
    )
    .sort(
      (a, b) =>
        Number(s.wars[b.id]) - Number(s.wars[a.id]) ||
        a.d - b.d ||
        a.base - b.base,
    );
  for (const { id, base } of borders) {
    const v = staffFor(s, id);
    if (!v || v.host) continue;
    const h = forecast(s, id, base);
    if (!h) continue;
    commit(s, h);
    v.host = h;
    report(
      s,
      realmName(s, id) +
        titleOf(id) +
        "在" +
        s.cities[base].name +
        "集结，" +
        (h.leader || "偏将") +
        "统兵 " +
        fmt(strengthOf(h)) +
        " 人。可在军务中邀战。",
    );
    return;
  }
}
export function meet(s: Game, b: Front) {
  if (!b.banner) return;
  const id = s.cities[b.target].owner,
    v = staffFor(s, id);
  if (!v) return;
  const h = forecast(s, id, b.target);
  if (!h) return;
  if (v.host) delete v.host;
  else commit(s, h);
  b.clash = h;
  b.rival = h.leader;
  b.foes = strengthOf(h);
  b.will = h.will;
  b.wall = b.maxWall = 0;
  const line =
    titleOf(id) +
    "由" +
    (h.leader || "偏将") +
    "统领，" +
    fmt(b.foes) +
    " 人在" +
    s.cities[b.target].name +
    "城外迎战。此战不夺城。";
  b.notes = [line];
  report(s, b.banner.name + " · " + line);
}
export function settleHost(s: Game, b: Battle, win: boolean) {
  const h = b.clash!,
    left = sum(b.enemy);
  const v = staffFor(s, h.owner);
  if (win) {
    if (v) v.ready = Math.max(v.ready, s.day + 30);
    withdrawEnemy(s, h, Math.ceil(left / 2));
    return;
  }
  if (
    left < 1000 ||
    !v ||
    s.cities[h.origin].owner !== h.owner ||
    border(s, h.origin) === undefined
  ) {
    withdrawEnemy(s, h, left);
    return;
  }
  const n = strengthOf(h);
  let prior = 0,
    used = 0;
  const columns = h.columns.flatMap((c) => {
    prior += c.count;
    const count = Math.round((prior * left) / n) - used;
    used += count;
    return count ? [{ city: c.city, count }] : [];
  });
  v.host = {
    ...h,
    columns,
    will: clamp(b.will, 35),
    target: border(s, h.origin)!,
    since: s.day,
  };
}
export function reconcileCamps(s: Game) {
  for (const v of s.rivals) {
    const h = v.host;
    if (!h) continue;
    if (
      s.cities[h.origin].owner !== v.id ||
      s.cities[h.target].owner !== s.side ||
      !staffValid(s, h) ||
      (!s.wars[v.id] &&
        (s.day - h.since >= 30 || bond(s, v.id) || s.truce[v.id] > s.day))
    ) {
      delete v.host;
      withdrawEnemy(s, h);
    }
  }
}
export function counterattack(s: Game) {
  if (
    s.ending ||
    s.event ||
    s.battle ||
    s.invasions.length ||
    s.defenses.length ||
    s.league.members.length ||
    s.nextRaid <= s.day + 10
  )
    return;
  for (const v of s.rivals) {
    const h = v.host;
    if (
      !h ||
      !s.wars[v.id] ||
      s.day < h.since + 10 ||
      s.cities[h.origin].owner !== v.id ||
      s.cities[h.target].owner !== s.side ||
      !staffValid(s, h)
    )
      continue;
    delete v.host;
    const { owner, origin, target, leader, deputy, columns } = h;
    const r: Invasion = {
      owner,
      origin,
      target,
      leader,
      deputy,
      columns,
      departed: s.day,
      arrival: s.day + 10,
      difficulty: s.difficulty,
    };
    planOrders(s, [r]);
    return { r, will: h.will };
  }
}
export function challenge(s: Game, owner: number, key: number, mode: number) {
  const host = staffFor(s, owner)?.host,
    a = s.legions.find((x) => x.banner.id === key);
  if (
    !host ||
    !a ||
    a.leader < 0 ||
    a.wing ||
    a.retreat ||
    a.review ||
    member(s, key) ||
    a.banner.mission?.status === "执行中" ||
    s.event ||
    s.battle ||
    s.ending ||
    a.ready > s.day ||
    !objectives(s, owner).includes(host.origin) ||
    ![0, 1, 2, 3].includes(mode) ||
    (a.leader === 0 && mode === 3)
  )
    return "请选择已就绪的军团";
  const size = sum(fieldCounts(a));
  if (size < 1000 || s.grain < Math.max(1200, issue(size)))
    return "须至少一千人，且备足出征粮";
  if (!s.wars[owner]) {
    if (bond(s, owner)) return "已有盟约，请先处理外交关系";
    const err = declareWar(s, owner);
    if (err) return err;
  }
  return sortie(s, key, host.origin, mode);
}
export function validHosts(s: Game) {
  const used = new Set<string>(),
    owners = new Set<number>();
  const verify = (h: Host, done: boolean) => {
    if (
      !h ||
      !staffFor(s, h.owner) ||
      !Number.isInteger(h.origin) ||
      !Number.isInteger(h.target) ||
      !links[h.origin]?.includes(h.target) ||
      !Number.isSafeInteger(h.since) ||
      h.since < 0 ||
      h.since > s.day ||
      !Number.isInteger(h.will) ||
      h.will < 0 ||
      h.will > 100 ||
      !Array.isArray(h.columns) ||
      !h.columns.length ||
      !h.columns.every(
        (c) =>
          c &&
          Number.isInteger(c.city) &&
          s.cities[c.city] &&
          Number.isSafeInteger(c.count) &&
          c.count > 0,
      ) ||
      new Set(h.columns.map((c) => c.city)).size !== h.columns.length ||
      strengthOf(h) < 1000 ||
      strengthOf(h) > 90000 ||
      (!h.leader && h.deputy)
    )
      return false;
    if (!done) {
      if (owners.has(h.owner) || !staffValid(s, h)) return false;
      owners.add(h.owner);
    }
    for (const n of [h.leader, h.deputy]) {
      if (typeof n !== "string" || (n && enemyOfficer(s, n) <= 0)) return false;
      if (!done && n) {
        if (used.has(n)) return false;
        used.add(n);
      }
    }
    return true;
  };
  for (const v of s.rivals)
    if (
      v.host !== undefined &&
      (!verify(v.host, false) ||
        v.host.owner !== v.id ||
        s.cities[v.host.origin].owner !== v.id ||
        s.cities[v.host.target].owner !== s.side)
    )
      return false;
  const fronts = [
    ...s.fronts,
    ...s.rescues,
    ...s.defenses,
    ...(s.battle ? [s.battle] : []),
  ];
  for (const b of fronts)
    if (
      (b.duelOrder !== undefined &&
        (!b.clash || !plans.includes(b.duelOrder))) ||
      (b.clash !== undefined &&
        (!verify(b.clash, !!b.outcome) ||
          !isFront(b) ||
          b.defense ||
          !b.banner ||
          b.banner.enemy !== b.clash.owner ||
          b.phase ||
          b.wall ||
          b.maxWall ||
          b.rival !== b.clash.leader ||
          b.foes !== strengthOf(b.clash) ||
          sum(b.enemy) > b.foes ||
          b.train?.siege ||
          b.train?.gear))
    )
      return false;
  for (const b of fronts)
    if (!b.outcome && !b.clash && used.has(b.rival)) return false;
  return ![
    ...s.invasions,
    ...fronts.flatMap((b) => (!b.outcome && b.assault ? [b.assault] : [])),
  ].some(
    (r) =>
      used.has(r.leader) ||
      used.has(r.deputy) ||
      (owners.has(r.owner) && r.plan && r.plan.rank >= 0),
  );
}

export const plans = ["稳步接战", "抢占先机", "以逸待劳"] as const;
export type DuelOrder = (typeof plans)[number];
export function momentum(b: Battle) {
  if (b.clash && b.duelOrder === "抢占先机" && b.duration <= 4)
    return { deal: 1.24, take: 1.2 };
  if (b.clash && b.duelOrder === "以逸待劳")
    return b.duration <= 4
      ? { deal: 0.62, take: 0.76 }
      : { deal: 1.12, take: 1 };
  return { deal: 1, take: 1 };
}
export function setDuelOrder(s: Game, target: number, p: DuelOrder) {
  const b = s.battle ?? s.fronts.find((f) => f.target === target);
  if (
    !b?.clash ||
    b.target !== target ||
    b.outcome ||
    b.duration ||
    !plans.includes(p)
  )
    return "接战后不能更改决战方略";
  b.duelOrder = p;
  return "";
}

export function assaultAfterDuel(s: Game) {
  const b = s.battle;
  if (!b?.clash || b.outcome !== "大捷" || !isFront(b) || !b.banner || s.ending)
    return "当前不能继续进军";
  const id = b.banner.id,
    target = b.target;
  const copy = structuredClone(s);
  closeBattle(copy);
  if (copy.event || copy.battle || copy.ending)
    return "另有急务，请先回到舆图处理";
  const err = sortie(copy, id, target, 0);
  if (err) return err;
  Object.assign(s, copy);
  return "";
}
export function fieldEstimate(s: Game, h: Host) {
  const cmd = rivalStaff(s, h.leader, h.deputy);
  return Math.round(
    strengthOf(h) *
      commandPressure(s.difficulty, cmd.attack) *
      (0.68 + h.will / 210),
  );
}
