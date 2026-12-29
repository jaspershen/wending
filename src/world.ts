import { geopolitical, grandGoal } from "./realm-cycle.ts";
import { northStart } from "./liao.ts";
import { otherBattle } from "./coalition.ts";
import { homePower, recordCommand } from "./doctrine.ts";
import {
  type Protectorate,
  patron,
  seekProtection,
  tributeTurn,
  validProtectorates,
} from "./patronage.ts";
import { charter, stationAt } from "./vassal-state.ts";
import { report } from "./game.ts";
import { warPower, related, shareOf } from "./schism-state.ts";
import { realmName, monarch } from "./foreign.ts";
import { modifiers } from "./foreign-state.ts";
import { type Game, fmt } from "./game.ts";
import { roads, seats } from "./prefectures.ts";
import { domestic, rivalFor } from "./command.ts";
import { rulerHeld } from "./captivity.ts";
import { courtSeat } from "./war.ts";

type Pair = { a: number; b: number };
type Pact = Pair & { kind: "结盟" | "停战"; since: number; until: number };
export type War = Pair & {
  kind: "交战";
  since: number;
  lostA: number;
  lostB: number;
  wonA: number;
  wonB: number;
};
type Relation = Pact | War | Protectorate;
type Action =
  | "结盟"
  | "盟满"
  | "宣战"
  | "攻克"
  | "守住"
  | "议和"
  | "吞并"
  | "称臣"
  | "纳土"
  | "脱藩"
  | "续封";
export type Dispatch = Pair & {
  day: number;
  kind: Action;
  city: number;
  detail: string;
};
export function dispatchTitle(s: Game, e: Dispatch) {
  const a = realmName(s, e.a),
    b = realmName(s, e.b),
    city = s.cities[e.city]?.name;
  switch (e.kind) {
    case "攻克":
      return a + "攻克" + b + "的" + city;
    case "守住":
      return b + "守住" + city + "，击退" + a;
    case "宣战":
      return a + "向" + b + "宣战";
    case "议和":
      return a + "与" + b + "议和";
    case "盟满":
      return a + "与" + b + "盟约期满";
    case "结盟":
      return a + "与" + b + "结盟";
    case "称臣":
      return b + "向" + a + "称臣";
    case "续封":
      return a + "续封" + b;
    case "脱藩":
      return b + "脱离" + a;
    case "纳土":
      return b + "纳土归附" + a;
    case "吞并":
      return a + "吞并" + b;
  }
}
export function newWorld(seed = 959) {
  return { seed, relations: [] as Relation[], news: [] as Dispatch[] };
}
const adjacent = seats.map((_, i) =>
  roads.flatMap(([l, r]) => (i === l ? [r] : i === r ? [l] : [])),
);
export const includesRealm = (p: Pair, id: number) => p.a === id || p.b === id;
export const other = (p: Pair, id: number) => (p.a === id ? p.b : p.a);
export const relation = (s: Game, a: number, b: number) =>
  s.world.relations.find((p) => includesRealm(p, a) && other(p, a) === b);
const npc = (s: Game, id: number) =>
  id !== s.side && id >= 0 && !domestic(id) && id < s.wars.length;
export function record(
  s: Game,
  kind: Action,
  a: number,
  b: number,
  detail: string,
  city = -1,
) {
  const news = s.world.news;
  news.unshift({ kind, a, b, detail, city, day: s.day });
  // Never discard the record of who annexed a country.
  if (news.length > 100) {
    let i = news.length - 1;
    while (i > 0 && ["吞并", "纳土"].includes(news[i].kind)) i--;
    news.splice(i, 1);
  }
}
export function pruneWorld(s: Game, owners: Set<number>) {
  s.world.relations = s.world.relations.filter(
    // An envoy can negotiate peace mid-month. Expire it on the actual date,
    // without waiting for the next monthly diplomacy turn.
    (p) =>
      (p.kind !== "停战" || p.until > s.day) &&
      owners.has(p.a) &&
      owners.has(p.b) &&
      npc(s, p.a) &&
      npc(s, p.b),
  );
}
function intact(s: Game, id: number) {
  return s.cities.some((c) => c.owner === id);
}
function borders(s: Game, a: number, b: number) {
  return roads.flatMap(([i, j]) => {
    const l = s.cities[i].owner,
      r = s.cities[j].owner;
    return l === a && r === b ? [[i, j]] : l === b && r === a ? [[j, i]] : [];
  });
}
function choosePartners(s: Game, roll: () => number, expired: Pair[]) {
  const states = [...new Set(s.cities.map((c) => c.owner))].filter(
    (id) => npc(s, id) && !rulerHeld(s, id) && (s.day >= 180 || id < 70),
  );
  const power = new Map(
    states.map((id) => [
      id,
      // For diplomatic target selection count southern garrisons or a quarter of the whole realm, whichever is larger. Battles still draw real troops.
      id === 2
        ? Math.max(
            s.cities
              .slice(0, northStart)
              .reduce((n, c) => n + (c.owner === id ? c.guards : 0), 0),
            Math.floor(
              s.cities.reduce(
                (n, c) => n + (c.owner === id ? c.guards : 0),
                0,
              ) / 4,
            ),
          )
        : s.cities.reduce((n, c) => n + (c.owner === id ? c.guards : 0), 0),
    ]),
  );
  const neighbors = new Map(states.map((id) => [id, new Set<number>()]));
  for (const [i, j] of roads) {
    const a = s.cities[i].owner,
      b = s.cities[j].owner;
    if (a !== b) {
      neighbors.get(a)?.add(b);
      neighbors.get(b)?.add(a);
    }
  }
  const count = (id: number, kind: Relation["kind"]) =>
    s.world.relations.filter((p) => p.kind === kind && includesRealm(p, id))
      .length;
  const alliances = [],
    wars = [];
  for (const a of states)
    for (const b of states) {
      if (a === b || related(s, a, b) || relation(s, a, b)) continue;
      const strength = power.get(a)!,
        enemy = power.get(b)!;
      const touch = neighbors.get(a)!.has(b);
      // Prefer a neighbor exposed on several fronts, but avoid opening a third war.
      if (
        touch &&
        !patron(s, a) &&
        (charter(s, a)?.ties?.command ?? -1) < 0 &&
        modifiers(s, a).aggression > -2 &&
        strength >= 2000 &&
        strength > enemy * 0.48 &&
        !count(a, "交战") &&
        count(b, "交战") < 2 &&
        !s.invasions.some(
          (r) => r.owner === a && s.invasions.some((t) => t.owner === b),
        )
      ) {
        const score =
          Math.min(2.6, strength / Math.max(1, enemy)) * 0.5 +
          roll() * 2 +
          geopolitical(s, a, b) +
          modifiers(s, a).aggression * 0.5 -
          modifiers(s, b).glory * 0.02 +
          (s.wars[b] ? 0.35 : 0) -
          (s.wars[a] ? 0.6 : 0);
        wars.push({ a, b, score });
      }
      if (
        a > b ||
        expired.some((p) => includesRealm(p, a) && other(p, a) === b) ||
        count(a, "结盟") ||
        count(b, "结盟")
      )
        continue;
      const common = [...neighbors.get(a)!].filter(
        (c) => neighbors.get(b)!.has(c) && power.has(c),
      );
      const danger = common.some(
        (c) =>
          (power.get(c) ?? 0) > Math.min(strength, enemy) ||
          relation(s, a, c)?.kind === "交战" ||
          relation(s, b, c)?.kind === "交战",
      );
      const againstPlayer = s.wars[a] && s.wars[b];
      if (!touch && !danger && !againstPlayer) continue;
      const score =
        roll() +
        (touch ? 0.5 : 0) -
        (modifiers(s, a).aggression + modifiers(s, b).aggression) * 0.2 +
        (danger ? 1 : 0) +
        (againstPlayer ? 0.75 : 0) +
        (grandGoal(s, a)?.way === 3 && grandGoal(s, b)?.way === 3 ? 1.5 : 0);
      alliances.push({ a, b, score, danger, againstPlayer });
    }
  const byScore = (x: { score: number }, y: { score: number }) =>
    y.score - x.score;
  const war = wars.sort(byScore)[0];
  if (
    war &&
    s.world.relations.filter((p) => p.kind === "交战" && !related(s, p.a, p.b))
      .length < 3 &&
    (!s.world.relations.some((p) => p.kind === "交战") || roll() < 0.58)
  ) {
    const { a, b } = war;
    s.world.relations.push({
      a,
      b,
      kind: "交战",
      since: s.day,
      lostA: 0,
      lostB: 0,
      wonA: 0,
      wonB: 0,
    });
    record(
      s,
      "宣战",
      a,
      b,
      s.wars[b] ? "趁对方与我军交战，集兵压境。" : "边军集结，准备攻取邻州。",
    );
  }
  const ally = alliances.sort(byScore).find(({ a, b }) => !relation(s, a, b));
  if (
    ally &&
    (!s.world.relations.some((p) => p.kind === "结盟") || roll() < 0.38)
  ) {
    const { a, b } = ally;
    s.world.relations.push({
      kind: "结盟",
      a,
      b,
      since: s.day,
      until: s.day + 180,
    });
    record(
      s,
      "结盟",
      a,
      b,
      (ally.againstPlayer
        ? "共同抗我。"
        : ally.danger
          ? "共御强邻。"
          : "边境互保。") + "盟期 180 日，可派兵援守。",
    );
  }
}
export function peace(s: Game, w: War, why: string) {
  const { a, b } = w;
  s.world.relations[s.world.relations.indexOf(w)] = {
    a,
    b,
    kind: "停战",
    since: s.day,
    until: s.day + 90,
  };
  record(
    s,
    "议和",
    a,
    b,
    why +
      "各守现境，停战 90 日。" +
      realmName(s, a) +
      "折损 " +
      fmt(w.lostA) +
      " 人，" +
      realmName(s, b) +
      "折损 " +
      fmt(w.lostB) +
      " 人。",
  );
}

// A monthly battle uses only actual, connected reserves. Surviving relief
// returns to its source. A captured town receives the surviving attackers.
function battle(
  s: Game,
  w: War,
  roll: () => number,
  blocked: Set<number>,
  staff: string[],
) {
  const edges = borders(s, w.a, w.b);
  if (!edges.length) {
    peace(s, w, "边界已断。");
    return;
  }
  const age = s.day - w.since;
  const civil = related(s, w.a, w.b);
  if (civil && age < 10) return;
  if (
    age >= (civil ? 720 : 180) ||
    (age >= (civil ? 360 : 90) && (w.lostA + w.lostB >= 12000 || roll() < 0.35))
  ) {
    peace(s, w, "战事持久，双方遣使。");
    return;
  }
  const options = [];
  for (const [l, r] of edges) {
    if (blocked.has(l) || blocked.has(r)) continue;
    for (const [i, j] of [
      [l, r],
      [r, l],
    ]) {
      const a = s.cities[i].owner,
        b = s.cities[j].owner;
      if (rulerHeld(s, a)) continue;
      const reserves: number[] = [i];
      for (const town of reserves) {
        if (reserves.length >= 7) break;
        for (const n of adjacent[town]) {
          if (
            reserves.length < 7 &&
            !reserves.includes(n) &&
            !blocked.has(n) &&
            s.cities[n].owner === a
          )
            reserves.push(n);
        }
      }
      let force = 0;
      const levies = reserves.map((city) => {
        const g = s.cities[city].guards;
        const n = Math.max(
          0,
          Math.min(
            12500 - force,
            g - 600,
            Math.floor(g * (s.wars[a] ? 0.35 : 0.52)),
          ),
        );
        force += n;
        return { city, n };
      });
      if (force < 1100) continue;
      const target = s.cities[j],
        seat = courtSeat(s, b) === j;
      const rating =
        (force / (target.guards + target.wall * 18 + 500)) *
        (0.75 + 0.5 * roll()) *
        (a === w.a ? 1.25 : 1);
      options.push({ a, b, i, j, levies, force, seat, rating });
    }
  }
  const best = options.sort((l, r) => r.rating - l.rating)[0];
  if (!best) {
    if (age >= (civil ? 180 : 60)) peace(s, w, "兵力不足，暂罢干戈。");
    return;
  }
  const { a, b, i, j, levies, force, seat } = best;
  const target = s.cities[j],
    home = target.guards;
  const protector = patron(s, b);
  const pact = [
    protector,
    s.world.relations.find((p) => p.kind === "结盟" && includesRealm(p, b)),
  ].find((p) => {
    if (!p) return false;
    const id = other(p, b);
    return (
      id !== a &&
      !["停战", "结盟", "宗藩"].includes(relation(s, id, a)?.kind ?? "") &&
      !rulerHeld(s, id)
    );
  });
  const ally = pact ? other(pact, b) : -1;
  const canHelp = ally >= 0;
  // Reinforcements can traverse friendly land, but cannot cross a siege.
  const line = [j],
    relief: { city: number; n: number }[] = [];
  let help = 0,
    foreign = 0;
  for (const city of line) {
    if (line.length > 12) break;
    for (const k of adjacent[city]) {
      const c = s.cities[k];
      if (
        blocked.has(k) ||
        line.includes(k) ||
        relief.some((u) => u.city === k)
      )
        continue;
      if (c.owner === b) line.push(k);
      else if (!canHelp || c.owner !== ally) continue;
      const n = Math.min(
        c.guards - 650,
        Math.floor(c.guards * 0.25),
        c.owner === b
          ? 3000 - help
          : (protector && pact === protector ? 4000 : 2400) - foreign,
      );
      if (n <= 0) continue;
      relief.push({ city: k, n });
      if (c.owner === b) help += n;
      else foreign += n;
    }
  }
  const leader = (id: number, town: number) => {
    const name = rivalFor(s, id, town, staff);
    if (name) staff.push(name);
    const skill = s.officers.find((o) => o.id === name)?.skill ?? 65;
    return {
      name: name || (civil && !rulerHeld(s, id) ? monarch(s, id) : "偏将"),
      power: 0.8 + skill / 350,
    };
  };
  const atk = leader(a, i),
    def = leader(b, j);
  const guard = stationAt(s, b, j);
  const garrison = home + help + foreign + (guard?.men ?? 0);
  const attack =
    homePower(s, a, j, false) *
    warPower(s, a) *
    force *
    atk.power *
    (0.82 + roll() * 0.36);
  const defense =
    homePower(s, b, j, true) *
    warPower(s, b) *
    (garrison + 2 * (guard?.men ?? 0)) *
    def.power *
    (1 + target.wall / 210 + (seat ? 0.25 : 0)) *
    (0.82 + roll() * 0.36);
  const won = attack > defense;
  recordCommand(s, a, won);
  recordCommand(s, b, !won);
  const losses = Math.min(
    force,
    Math.round(force * (won ? 0.12 : 0.29) + Math.min(force, garrison) * 0.16),
  );
  if (guard) {
    const loss = Math.min(guard.men, Math.ceil(guard.men * (won ? 0.4 : 0.08)));
    guard.men -= loss;
    const ties = charter(s, b)!.ties!;
    ties.trust = Math.min(100, ties.trust + (won ? 0 : 5));
    if (!guard.men) {
      ties.guard = null;
      ties.command = -1;
    }
    report(
      s,
      "驻" +
        target.name +
        "禁军协防" +
        (won ? "失利" : "告捷") +
        "，折损 " +
        fmt(loss) +
        " 人，余 " +
        fmt(guard.men) +
        " 人。",
    );
  }
  const homeLoss = won ? home : Math.floor(home * 0.21);
  let ownLoss = homeLoss,
    allyLoss = 0;
  // On a repulse, debit only casualties. On a win all surviving attackers stay.
  for (const u of levies) s.cities[u.city].guards -= u.n;
  if (!won) s.cities[i].guards += force - losses;
  for (const u of relief) {
    const n = Math.floor(u.n * (won ? 0.48 : 0.16));
    s.cities[u.city].guards -= n;
    if (s.cities[u.city].owner === b) ownLoss += n;
    else allyLoss += n;
  }
  if (won) {
    target.guards = force - losses;
    target.owner = a;
    target.wall = Math.max(15, Math.floor(target.wall / 2));
    target.love = Math.min(45, target.love);
    if (a === w.a) w.wonA++;
    else w.wonB++;
  } else {
    target.guards -= homeLoss;
    target.wall = Math.max(10, target.wall - 12);
  }
  if (civil) {
    shareOf(s, a)!.loss += losses;
    shareOf(s, b)!.loss += ownLoss;
  }
  w.lostA += a === w.a ? losses : ownLoss;
  w.lostB += a === w.a ? ownLoss : losses;
  otherBattle(s, a, b, won, losses, ownLoss);
  blocked.add(j);
  blocked.add(i);
  if (protector && pact === protector && foreign) {
    protector.aid += foreign;
    protector.losses += allyLoss;
    protector.trust = Math.min(100, protector.trust + 5);
  }
  const aid = foreign
    ? "。" +
      realmName(s, ally) +
      "驰援 " +
      fmt(foreign) +
      " 人，折损 " +
      fmt(allyLoss) +
      " 人"
    : "";
  record(
    s,
    won ? "攻克" : "守住",
    a,
    b,
    atk.name +
      "率 " +
      fmt(force) +
      " 人自" +
      s.cities[i].name +
      "进攻，" +
      def.name +
      "率 " +
      fmt(home + help) +
      " 人守城" +
      aid +
      "。攻方折损 " +
      fmt(losses) +
      " 人，守方本军折损 " +
      fmt(ownLoss) +
      " 人。",
    j,
  );
  if (won && !intact(s, b)) {
    record(s, "吞并", a, b, "最后一州失守，原有盟约与战事终止。", j);
    pruneWorld(s, new Set(s.cities.map((c) => c.owner)));
  }
}

export function worldTurn(s: Game) {
  const roll = () => {
    s.world.seed = (Math.imul(1664525, s.world.seed) + 1013904223) >>> 0;
    return s.world.seed / 4294967296;
  };
  const blocked = new Set([
    ...s.fronts.map((f) => f.target),
    ...s.invasions.map((r) => r.origin),
  ]);
  if (s.battle) blocked.add(s.battle.target);
  for (const w of s.conflicts) {
    const refuge = w.court.at(-1)?.escape;
    if (!w.result && refuge !== undefined && refuge >= 0) blocked.add(refuge);
  }
  const staff: string[] = [],
    expired: Pair[] = [];
  tributeTurn(s);
  for (const p of [...s.world.relations]) {
    if (p.kind !== "交战" && p.until <= s.day) {
      expired.push(p);
      s.world.relations.splice(s.world.relations.indexOf(p), 1);
      if (p.kind === "结盟")
        record(s, "盟满", p.a, p.b, "盟约到期，两国不再互援。");
    }
  }
  for (const p of [...s.world.relations]) {
    if (p.kind === "交战" && s.world.relations.includes(p))
      battle(s, p, roll, blocked, staff);
  }
  seekProtection(s);
  choosePartners(s, roll, expired);
}

export function validWorld(s: Game) {
  const world = s.world;
  const nat = (n: number) => Number.isSafeInteger(n) && n >= 0 && n < 1e10;
  if (
    !world ||
    !nat(world.seed) ||
    world.seed > 4294967295 ||
    !Array.isArray(world.relations) ||
    !Array.isArray(world.news) ||
    world.news.length > 100
  )
    return false;
  const pair = (p: Pair) =>
    p && nat(p.a) && nat(p.b) && p.a !== p.b && npc(s, p.a) && npc(s, p.b);
  const seen = new Set<string>(),
    allies = new Set<number>();
  for (const r of world.relations) {
    if (
      !pair(r) ||
      !intact(s, r.a) ||
      !intact(s, r.b) ||
      !nat(r.since) ||
      r.since > s.day
    )
      return false;
    const key = [r.a, r.b].sort().join("-");
    if (seen.has(key)) return false;
    seen.add(key);
    if (r.kind === "交战") {
      if (![r.lostA, r.lostB, r.wonA, r.wonB].every(nat)) return false;
    } else if (r.kind !== "宗藩") {
      if (
        (r.kind !== "停战" && r.kind !== "结盟") ||
        r.until !== r.since + (r.kind === "结盟" ? 180 : 90) ||
        r.until <= s.day
      )
        return false;
      if (r.kind === "结盟") {
        if (allies.has(r.a) || allies.has(r.b)) return false;
        allies.add(r.a);
        allies.add(r.b);
      }
    }
  }
  if (!validProtectorates(s)) return false;
  let day = s.day;
  for (const e of world.news) {
    if (
      !pair(e) ||
      !nat(e.day) ||
      e.day > day ||
      ![
        "宣战",
        "结盟",
        "盟满",
        "议和",
        "吞并",
        "守住",
        "攻克",
        "称臣",
        "续封",
        "脱藩",
        "纳土",
      ].includes(e.kind) ||
      typeof e.detail !== "string" ||
      e.detail.length > 240
    )
      return false;
    if (
      ["攻克", "吞并", "守住", "纳土"].includes(e.kind)
        ? !nat(e.city) || !s.cities[e.city]
        : e.city !== -1
    )
      return false;
    day = e.day;
  }
  return true;
}

export function joinWar(
  s: Game,
  a: number,
  b: number,
  reason = "应我方使节之邀，共同出兵。",
) {
  s.world.relations.push({
    kind: "交战",
    a,
    b,
    since: s.day,
    lostA: 0,
    lostB: 0,
    wonA: 0,
    wonB: 0,
  });
  record(s, "宣战", a, b, reason);
}
export function breakPact(s: Game, a: number, b: number) {
  const pact = relation(s, a, b);
  if (pact?.kind === "结盟") {
    s.world.relations.splice(s.world.relations.indexOf(pact), 1);
    record(s, "盟满", a, b, "受我方离间，两国解盟。");
  }
}
