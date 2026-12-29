import {
  realmsOfFrontier,
  oldFactions,
  isSplit,
  splitId,
  isRebel,
} from "./frontier.ts";
import type { Game } from "./game.ts";

// Two permanent slots per realm. Never reuse an ID that may have appeared in a treaty or casualty report.
export const origins = [
  1,
  2,
  3,
  4,
  5,
  6,
  9,
  10,
  ...realmsOfFrontier.map((_, i) => oldFactions + i),
];
export const branches = [
  ["晋阳府", "河东军", "刘承恭", "薛延武"],
  ["北院", "燕云军", "耶律延昭", "萧怀远"],
  ["唐宗室", "江南军", "李景修", "陆绍忠"],
  ["蜀宗室", "西川军", "孟延祐", "杜怀义"],
  ["钱氏府", "两浙军", "钱弘义", "沈绍安"],
  ["荆王府", "江陵军", "高继宣", "邓怀节"],
  ["广南府", "岭南军", "刘守信", "陈延武"],
  ["潭王府", "湖南军", "周承佑", "黄延庆"],
];
branches.push(...realmsOfFrontier.map((r) => r.branch));
export const breakawayNames = branches.flatMap((r) => r.slice(0, 2));
export const slotCount = breakawayNames.length;
export type Party = {
  id: number;
  initial: number;
  money: number;
  grain: number;
  arms: number;
  support: number;
  loss: number;
};
export type Schism = {
  origin: number;
  start: number;
  ended: number;
  result: string;
  parties: Party[];
  next: number;
  client: number;
  backed: number;
  lastMonth: number;
};
export function newSchisms() {
  return {
    wars: [] as Schism[],
    warnings: [] as { origin: number; due: number; instigated: boolean }[],
    news: [] as { day: number; origin: number; text: string }[],
    domestic: [] as {
      id: number;
      since: number;
      patron: number;
      prince: string;
      blocked: number;
    }[],
    succession: "",
    successionDay: -1,
  };
}
export function conflict(s: Game, id: number) {
  return s.schisms?.wars.find(
    (w) => w.ended === -1 && w.parties.some((p) => p.id === id),
  );
}
export function related(s: Game, a: number, b: number) {
  return a !== b && !!conflict(s, a)?.parties.some((p) => p.id === b);
}
export function shareOf(s: Game, id: number) {
  return conflict(s, id)?.parties.find((p) => p.id === id);
}
export function warPower(s: Game, id: number) {
  const p = shareOf(s, id);
  if (!p) return 1;
  return (p.money >= 80 && p.grain >= 100 ? 1 : 0.78) * (1 + p.arms * 0.003);
}
export function validSchisms(s: Game) {
  const z = s.schisms;
  const int = (v: number, lo = 0, hi = 1e10) =>
    Number.isSafeInteger(v) && v >= lo && v <= hi;
  const line = (v: string, n = 220) => typeof v === "string" && v.length <= n;
  const list = (rows: unknown[], n: number) =>
    Array.isArray(rows) &&
    rows.length <= n &&
    rows.every((r) => r && typeof r === "object");
  if (
    !Array.isArray(s.cities) ||
    !z ||
    !list(z.wars, origins.length) ||
    !list(z.warnings, origins.length) ||
    !list(z.news, 100) ||
    !list(z.domestic, s.officers.length) ||
    !line(z.succession, 12) ||
    !int(z.successionDay, -1, s.day) ||
    !Array.isArray(s.world?.relations)
  )
    return false;
  const known = new Set<number>(),
    used = new Set<number>();
  for (const w of z.wars) {
    const k = origins.indexOf(w.origin);
    if (
      k < 0 ||
      used.has(k) ||
      !int(w.start, 0, s.day) ||
      !int(w.next, 0, s.day + 30) ||
      !int(w.lastMonth, 0, s.day) ||
      !line(w.result) ||
      !(w.ended === -1
        ? w.result === ""
        : int(w.ended, w.start, s.day) && !!w.result) ||
      !list(w.parties, 3) ||
      w.parties.length < 2
    )
      return false;
    used.add(k);
    for (const [i, p] of w.parties.entries()) {
      if (
        !int(p.initial, 1, s.cities.length) ||
        p.id !== (i ? splitId(k) + i - 1 : w.origin) ||
        ![p.money, p.grain, p.loss].every((v) => int(v)) ||
        !int(p.support, 0, 100) ||
        !int(p.arms, 0, 100)
      )
        return false;
      known.add(p.id);
    }
    if (
      w.ended === -1 &&
      !s.world.relations.some(
        (r) =>
          r &&
          r.kind === "交战" &&
          [r.a, r.b].every((id) => w.parties.some((p) => p.id === id)),
      )
    )
      return false;
    if (
      ![w.backed, w.client].every(
        (id) => id === -1 || w.parties.some((p) => p.id === id),
      ) ||
      w.client === w.origin
    )
      return false;
  }
  for (const t of z.warnings) {
    const k = origins.indexOf(t.origin);
    if (
      k < 0 ||
      used.has(k) ||
      !int(t.due, 1, s.day + 10) ||
      typeof t.instigated !== "boolean"
    )
      return false;
    used.add(k);
  }
  const exists = (id: number) =>
    int(id, 0, s.wars.length - 1) && (!isSplit(id) || known.has(id));
  return (
    s.cities.every((c) => c && exists(c.owner)) &&
    s.annals.refuge.every((t) => exists(t.realm)) &&
    s.wars.every((v, id) => !v || exists(id)) &&
    s.world.relations.every((r) => r && exists(r.a) && exists(r.b)) &&
    z.news.every(
      (n) =>
        int(n.day, 0, s.day) &&
        (origins.includes(n.origin) || n.origin === 7) &&
        line(n.text) &&
        !!n.text,
    ) &&
    z.domestic.every(
      (r) =>
        int(r.id) &&
        isRebel(r.id) &&
        int(r.since, 0, s.day) &&
        (r.patron === -1 || origins.includes(r.patron)) &&
        line(r.prince, 12) &&
        int(r.blocked, 0, s.day + 90),
    ) &&
    new Set(z.domestic.map((t) => t.id)).size === z.domestic.length
  );
}
