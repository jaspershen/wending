import { frontierBias } from "./realm-cycle.ts";
import { exposed, strategicPressure } from "./council.ts";
import { engagedHost } from "./encounter.ts";
import { type Plan, threatScore, planOrders, validPlan } from "./doctrine.ts";
import { modifiers } from "./foreign-state.ts";
import { type MarchState, validMarch, validSortie } from "./maneuvers.ts";
import { type Siege, validSiege } from "./blockade.ts";
import { relation } from "./world.ts";
import type { Game, Battle } from "./game.ts";
import { roads, seats } from "./prefectures.ts";
import { rivalFor, service } from "./command.ts";
import { validDifficulty } from "./opposition.ts";
import { depot } from "./regions.ts";

export type Invasion = {
  plan?: Plan;
  siege?: Siege;
  march?: MarchState;
  owner: number;
  origin: number;
  target: number;
  departed: number;
  arrival: number;
  difficulty: number;
  leader: string;
  deputy: string;
  columns: { city: number; count: number }[];
};

export const strengthOf = (a: Pick<Invasion, "columns">) =>
  a.columns.reduce((n, c) => n + c.count, 0);
export const corpsName = (s: Game, a: Invasion) =>
  s.cities[a.origin].name + "行营";
export const officersOf = (a: Invasion) =>
  [a.leader || "偏将", a.deputy].filter(Boolean).join("、");
export function incoming(s: Game) {
  return s.invasions.find(
    (r) =>
      r.target === s.ambush && r.owner === s.raidOwner && r.arrival <= s.day,
  );
}
export function enemyField(s: Game, owner: number) {
  const b = s.battle,
    h = s.rivals.find((v) => v.id === owner)?.host,
    field = engagedHost(s, owner);
  return (
    (h ? strengthOf(h) : 0) +
    (field ? field.enemy.reduce((n, c) => n + c, 0) : 0) +
    s.invasions
      .filter((a) => a.owner === owner)
      .reduce((n, a) => n + strengthOf(a), 0) +
    s.defenses
      .filter((f) => f.assault?.owner === owner)
      .reduce((n, f) => n + f.foes, 0) +
    (b?.sortie && b.outcome === "大捷" && b.assault?.owner === owner
      ? Math.ceil(b.enemy.reduce((n, k) => n + k, 0) / 2) - b.sortie.pursued
      : 0) +
    (b &&
    (!b.outcome || (b.sortie && b.outcome !== "大捷")) &&
    b.assault?.owner === owner
      ? b.enemy.reduce((n, k) => n + k, 0)
      : 0)
  );
}
const adjacent = seats.map((_, i) =>
  roads.flatMap(([u, v]) => (u === i ? [v] : v === i ? [u] : [])),
);

// Muster only from connected friendly towns. A besieged town can neither
// send troops nor serve as a road for another column.
export function mobilize(
  s: Game,
  arrival: number,
  limit: number,
  league?: { ids: number[]; commit: boolean },
) {
  const besieged = new Set(s.fronts.map((b) => b.target));
  if (s.battle && !s.battle.defense && !s.battle.outcome)
    besieged.add(s.battle.target);
  const borders = s.cities.flatMap((c, origin) => {
    if (
      (s.day < 180 && c.owner >= 70) ||
      c.owner === s.side ||
      s.truce[c.owner] > s.day ||
      besieged.has(origin)
    )
      return [];
    return adjacent[origin]
      .filter((t) => s.cities[t].owner === s.side)
      .map((target) => {
        const h = s.cities[depot(s, target)] ?? s.cities[target];
        const score =
          h.guards +
          h.imperial * 3 +
          h.royal * 5 +
          s.cities[target].wall * 40 +
          (target === s.hq ? 8000 : 0) -
          c.guards;
        return {
          owner: c.owner,
          origin,
          target,
          score:
            threatScore(s, c.owner, target, score) -
            exposed(s, target) -
            frontierBias(s, c.owner, target),
        };
      });
  });
  const pressure = new Map(
    [...new Set(borders.map((x) => x.owner))].map((id) => [
      id,
      strategicPressure(s, id),
    ]),
  );
  const joint =
    s.difficulty === 2 ||
    (s.difficulty === 1 &&
      (arrival >= 90 ||
        new Set(borders.filter((b) => s.wars[b.owner]).map((b) => b.owner))
          .size >= 2));
  const max = league
    ? league.ids.length
    : s.difficulty === 0
      ? 1
      : s.difficulty === 2
        ? 3
        : 2;
  const result: Invasion[] = [];
  for (let i = 0; i < max; i++) {
    const partners = new Set(result.map((r) => r.owner));
    const eligible = borders.filter(
      (b) =>
        (league
          ? b.owner === league.ids[i] && !partners.has(b.owner)
          : !i || joint || partners.has(b.owner)) &&
        ![...partners].some(
          (id) => relation(s, id, b.owner)?.kind === "交战",
        ) &&
        !result.some((a) => a.target === b.target || a.origin === b.origin),
    );
    const rank = (owner: number) =>
      (s.authority.crisis && !i && owner === 1 ? 12 : 0) +
      (joint && i === 1 && !partners.has(owner) ? 4 : 0) +
      (s.wars[owner] ? 2 : 0) +
      (pressure.get(owner) ?? 0) +
      modifiers(s, owner).aggression +
      (joint &&
      i === 1 &&
      [...partners].some((id) =>
        ["结盟", "宗藩"].includes(relation(s, id, owner)?.kind ?? ""),
      )
        ? 2
        : 0) +
      (i === 2 && owner === result[0]?.owner ? 1 : 0);
    // Favor a second axis far from the first, so one district cannot
    // cover every approach. Active enemies still have priority.
    const exposure = (b: (typeof borders)[number]) =>
      b.score -
      (i
        ? Math.min(
            ...result.map((r) =>
              Math.hypot(
                seats[r.target][2] - seats[b.target][2],
                seats[r.target][3] - seats[b.target][3],
              ),
            ),
          ) * 2600
        : 0);
    eligible.sort(
      (a, b) =>
        rank(b.owner) - rank(a.owner) ||
        exposure(a) - exposure(b) ||
        a.target - b.target,
    );
    let formed = false;
    for (const { owner, origin, target } of eligible) {
      const queue = [origin],
        seen = new Set(queue);
      const columns: Invasion["columns"] = [];
      let need = limit;
      for (const city of queue) {
        const c = s.cities[city];
        const count = Math.min(
          need,
          c.guards - 600,
          Math.floor(c.guards * 0.65),
        );
        if (count > 0) {
          columns.push({ city, count });
          need -= count;
        }
        if (!need) break;
        for (const j of adjacent[city])
          if (!seen.has(j) && s.cities[j].owner === owner && !besieged.has(j)) {
            seen.add(j);
            queue.push(j);
          }
      }
      if (limit - need < 1000) continue;
      if (!league || league.commit)
        for (const u of columns) s.cities[u.city].guards -= u.count;
      const leader = rivalFor(
        s,
        owner,
        origin,
        result.map((r) => r.leader),
      );
      result.push({
        owner,
        origin,
        target,
        leader,
        deputy: "",
        columns,
        departed: s.day,
        arrival,
        difficulty: s.difficulty,
      });
      formed = true;
      break;
    }
    if (!formed && !league) break;
  }
  // Fill commands before assigning available deputies.
  for (const a of result)
    if (a.leader)
      a.deputy = rivalFor(
        s,
        a.owner,
        a.origin,
        result.flatMap((r) => [r.leader, r.deputy]),
      );
  planOrders(s, result);
  return result;
}

// Survivors go home proportionally. If the original base has fallen, find
// a remaining friendly post, including the garrison ledger of a siege.
export function withdrawEnemy(
  s: Game,
  a: Pick<Invasion, "owner" | "columns">,
  left = strengthOf(a),
) {
  const friendly = s.cities.flatMap((c, i) => (c.owner === a.owner ? [i] : []));
  if (!friendly.length) return;
  const total = strengthOf(a);
  let allocated = 0,
    weight = 0;
  for (const u of a.columns) {
    weight += u.count;
    const count = Math.round((left * weight) / total) - allocated;
    allocated += count;
    if (!count) continue;
    const town = s.cities[u.city].owner === a.owner ? u.city : friendly[0];
    s.cities[town].guards += count;
    const fight = s.fronts.find((f) => f.target === town);
    if (fight && !fight.clash) {
      const reserve = (n: number) => (fight.phase ? 0 : Math.ceil(n * 0.45));
      fight.enemy[1] +=
        count + reserve(fight.foes) - reserve(fight.foes + count);
      fight.foes += count;
    }
  }
}
export function validInvasions(s: Game) {
  const used = new Set<string>(),
    dest = new Set<number>();
  for (const b of [
    ...s.fronts,
    ...(s.battle && !s.battle.outcome && !s.battle.assault ? [s.battle] : []),
  ])
    if (b.rival) used.add(b.rival);
  function verify(r: Invasion, b?: Battle) {
    if (
      !r ||
      !validSiege(s, r) ||
      !Number.isInteger(r.owner) ||
      r.owner === s.side ||
      (!b?.outcome && !s.wars[r.owner]) ||
      !Number.isInteger(r.origin) ||
      !adjacent[r.origin]?.includes(r.target) ||
      !validDifficulty(r.difficulty) ||
      !Number.isSafeInteger(r.departed) ||
      !Number.isSafeInteger(r.arrival) ||
      r.departed < 0 ||
      r.departed > s.day ||
      r.arrival - r.departed !== 10 ||
      dest.has(r.target) ||
      !Array.isArray(r.columns) ||
      !r.columns.length ||
      new Set(r.columns.map((c) => c?.city)).size !== r.columns.length ||
      !r.columns.every(
        (c) =>
          c &&
          Number.isInteger(c.city) &&
          s.cities[c.city] &&
          Number.isSafeInteger(c.count) &&
          c.count > 0 &&
          c.count < 1e10,
      ) ||
      strengthOf(r) < 1000 ||
      !validMarch(r) ||
      !validPlan(s, r) ||
      typeof r.leader !== "string" ||
      typeof r.deputy !== "string" ||
      (!r.leader && r.deputy)
    )
      return false;
    if (
      b &&
      (!b.defense ||
        b.target !== r.target ||
        b.rival !== r.leader ||
        b.foes !== strengthOf(r) ||
        b.difficulty !== r.difficulty ||
        (b.sortie ? !validSortie(s, b, r, false) : r.arrival > s.day))
    )
      return false;
    if (!b?.outcome) {
      if (
        s.cities[r.target].owner !== s.side ||
        s.cities[r.origin].owner !== r.owner
      )
        return false;
      for (const name of [r.leader, r.deputy])
        if (name) {
          const id = s.officers.findIndex((o) => o.id === name);
          if (id <= 0 || used.has(name) || service(s, id) !== r.owner)
            return false;
          used.add(name);
        }
    }
    dest.add(r.target);
    return true;
  }
  if (s.invasions.length && s.event === "边关急报" && !incoming(s))
    return false;
  if (s.defenses.length && s.battle && !s.battle.assault) return false;
  if (s.invasions.length + s.defenses.length + Number(!!s.battle?.assault) > 4)
    return false;
  for (const a of s.invasions) if (!verify(a)) return false;
  for (const b of s.defenses)
    if (!b?.assault || b.duration || b.outcome || !verify(b.assault, b))
      return false;
  if (
    s.battle?.assault &&
    (!verify(s.battle.assault, s.battle) ||
      s.battle.assault.owner !== s.raidOwner)
  )
    return false;
  if (s.defenses.length && !s.battle?.assault && !incoming(s) && !s.ending)
    return false;
  return true;
}
