import { type Game, clamp, fmt } from "./game.ts";
import { court } from "./foreign-state.ts";
import { realmName } from "./foreign.ts";
import { rulerHeld } from "./captivity.ts";
import { conflict } from "./schism-state.ts";
import { charter } from "./vassal-state.ts";
import { courtSeat } from "./war.ts";
import { roads } from "./prefectures.ts";
import { relation, includesRealm, record, pruneWorld } from "./world.ts";

// a is the protector. A subject may have one protector and no subjects.
export type Protectorate = {
  kind: "宗藩";
  a: number;
  b: number;
  since: number;
  until: number;
  last: number;
  trust: number;
  paid: number;
  aid: number;
  losses: number;
};
export const treaties = (s: Game) =>
  s.world.relations.filter((r): r is Protectorate => r.kind === "宗藩");
export const patron = (s: Game, id: number) =>
  treaties(s).find((r) => r.b === id);
export const dues = (s: Game, id: number) =>
  Math.min(500, s.cities.filter((c) => c.owner === id).length * 40);
const unstable = (s: Game, id: number) =>
  !!(
    rulerHeld(s, id) ||
    court(s, id)?.crisis ||
    conflict(s, id) ||
    s.schisms.warnings.some((w) => w.origin === id)
  );
export function excuse(s: Game, p: Protectorate) {
  if (s.wars[p.a]) return "已与大宋交战";
  if (s.truce[p.a] > s.day) return "受对宋和约约束";
  if (unstable(s, p.a)) return "朝局不稳，暂不出兵";
  if (p.trust < 40) return "宗藩疏远，暂不出兵";
  return "";
}
export function warning(s: Game, id: number) {
  const p = patron(s, id);
  return p && !s.wars[id]
    ? "若攻" +
        realmName(s, id) +
        "，宗主" +
        realmName(s, p.a) +
        (excuse(s, p) || "将对宋宣战") +
        "。"
    : "";
}
export function release(s: Game, r: Protectorate, why: string) {
  const i = s.world.relations.indexOf(r);
  if (i < 0) return;
  s.world.relations.splice(i, 1, {
    kind: "停战",
    a: r.a,
    b: r.b,
    since: s.day,
    until: s.day + 90,
  });
  record(s, "脱藩", r.a, r.b, why + "，原约解除，两国停战九十日。");
}
export function submitToSong(s: Game, id: number) {
  for (const r of treaties(s))
    if (includesRealm(r, id)) release(s, r, realmName(s, id) + "归附大宋");
}
const fighting = (s: Game, id: number) =>
  s.wars[id] ||
  s.world.relations.some((r) => r.kind === "交战" && includesRealm(r, id));
const negotiating = (s: Game, id: number) =>
  s.embassy.missions.some((m) => m.realm === id || m.other === id);
const pledged = (s: Game, id: number) =>
  s.embassy.pacts.some((p) => p.realm === id && p.until > s.day);
const troops = (s: Game, id: number) =>
  s.cities.reduce((n, c) => n + (c.owner === id ? c.guards : 0), 0);
export function seekProtection(s: Game) {
  if (
    s.side !== 7 ||
    s.day % 90 !== 30 ||
    treaties(s).some((p) => p.since === s.day)
  )
    return;
  const existing = treaties(s);
  const free = (id: number) =>
    id !== s.side &&
    !unstable(s, id) &&
    !negotiating(s, id) &&
    !pledged(s, id) &&
    !patron(s, id);
  const pairs = new Map<string, { a: number; b: number; score: number }>();
  const forces = new Map<number, number>();
  for (const c of s.cities)
    forces.set(c.owner, (forces.get(c.owner) ?? 0) + c.guards);
  for (const [l, r] of roads) {
    const x = s.cities[l].owner,
      y = s.cities[r].owner;
    if (x === y || !court(s, x) || !court(s, y)) continue;
    const [a, b] = forces.get(x)! > forces.get(y)! ? [x, y] : [y, x];
    const key = a + "-" + b;
    if (
      pairs.has(key) ||
      !free(a) ||
      !free(b) ||
      s.wars[a] ||
      s.wars[b] ||
      existing.some((p) => p.a === b) ||
      existing.filter((p) => p.a === a).length >= 2
    )
      continue;
    const pair = relation(s, a, b);
    if (pair && pair.kind !== "结盟") continue;
    const strength = forces.get(a)!,
      ratio = strength / Math.max(1, forces.get(b)!);
    if (strength < 12000 || ratio < 1.35 || court(s, a)!.mandate < 45) continue;
    const score =
      Math.min(6, ratio) +
      (pair ? 2 : 0) +
      (fighting(s, b) ? 2 : 0) +
      (court(s, a)!.mandate - court(s, b)!.mandate) / 40;
    pairs.set(key, { a, b, score });
  }
  const choice = [...pairs.values()].sort((x, y) => y.score - x.score)[0];
  if (!choice) return;
  const { a, b } = choice,
    ally = relation(s, a, b);
  if (ally) s.world.relations.splice(s.world.relations.indexOf(ally), 1);
  s.world.relations.push({
    kind: "宗藩",
    a,
    b,
    since: s.day,
    until: s.day + 360,
    last: s.day,
    trust: ally ? 65 : 55,
    paid: 0,
    aid: 0,
    losses: 0,
  });
  record(
    s,
    "称臣",
    a,
    b,
    (ally ? "旧盟改订宗藩之约" : "弱邻求援，订立宗藩之约") +
      "，为期一年。次月起月贡 " +
      fmt(dues(s, b)) +
      " 贯。",
  );
}
function unite(s: Game, r: Protectorate) {
  const { a, b } = r;
  if (
    r.trust < 90 ||
    troops(s, a) < troops(s, b) * 2 ||
    [a, b].some(
      (id) =>
        unstable(s, id) ||
        fighting(s, id) ||
        negotiating(s, id) ||
        pledged(s, id) ||
        s.truce[id] > s.day,
    )
  )
    return false;
  const cities = s.cities.filter((c) => c.owner === b);
  if (
    cities.length > 10 ||
    !roads.some(
      ([i, j]) =>
        (s.cities[i].owner === a && s.cities[j].owner === b) ||
        (s.cities[i].owner === b && s.cities[j].owner === a),
    )
  )
    return false;
  const seat = courtSeat(s, b),
    men = troops(s, b);
  for (const c of cities) c.owner = a;
  record(
    s,
    "纳土",
    a,
    b,
    "岁满归附，和平移交 " +
      cities.length +
      " 州，原守军 " +
      fmt(men) +
      " 人留驻。",
    seat,
  );
  pruneWorld(s, new Set(s.cities.map((c) => c.owner)));
  return true;
}
export function tributeTurn(s: Game) {
  for (const r of treaties(s)) {
    if (s.day % 30 !== 0 || r.last >= s.day || !s.world.relations.includes(r))
      continue;
    r.last = s.day;
    const { a, b } = r,
      trouble = unstable(s, a),
      distress = unstable(s, b) || (s.wars[b] && !s.wars[a]);
    const amount = trouble || distress ? 0 : dues(s, b);
    r.paid += amount;
    // A foreign court spends its tribute locally, never in the Song treasury.
    if (amount) {
      const seat = s.cities[courtSeat(s, a)];
      if (seat && seat.wall < 100)
        seat.wall = Math.min(100, seat.wall + Math.ceil(amount / 150));
    }
    r.trust = clamp(
      r.trust +
        (trouble
          ? -15
          : distress
            ? -10
            : troops(s, a) < troops(s, b)
              ? -8
              : fighting(s, b)
                ? -1
                : 3),
    );
    if (r.trust < 25) {
      release(s, r, "宗主失势，属国自立");
      continue;
    }
    if (r.until > s.day) continue;
    if (unite(s, r)) continue;
    if (r.trust < 55) {
      release(s, r, "期满不续");
      continue;
    }
    r.until += 360;
    record(s, "续封", a, b, "约满续封一年，累计收贡 " + fmt(r.paid) + " 贯。");
  }
}
export function validProtectorates(s: Game) {
  const rows = treaties(s),
    seen = new Set<number>();
  for (const r of rows) {
    if (
      seen.has(r.b) ||
      rows.some((t) => t.a === r.b) ||
      rows.filter((t) => t.a === r.a).length > 2 ||
      !court(s, r.a) ||
      !court(s, r.b) ||
      charter(s, r.a) ||
      charter(s, r.b) ||
      ![r.last, r.until, r.trust, r.paid, r.aid, r.losses].every(
        (n) => Number.isSafeInteger(n) && n >= 0 && n < 1e10,
      ) ||
      s.side !== 7 ||
      r.since % 90 !== 30 ||
      r.last !== s.day - (s.day % 30) ||
      r.last < r.since ||
      r.until <= s.day ||
      r.until > s.day + 360 ||
      (r.until - r.since) % 360 ||
      r.trust > 100 ||
      r.losses > r.aid ||
      r.paid % 20 !== 0 ||
      r.paid > (500 * (r.last - r.since)) / 30
    )
      return false;
    seen.add(r.b);
  }
  return true;
}
