import { slotCount } from "./schism-state.ts";
import type { Game } from "./game.ts";
import { district, depot, type Zone } from "./regions.ts";

export type March = {
  zone: number;
  lord: string;
  control: number;
  tension: number;
  treasury: number;
  retained: number;
  tax: boolean;
  civil: boolean;
  split: boolean;
  ready: number;
  muster: number;
  expiry: number;
};
export const strategies = [
  "未定国策",
  "先安内后攘外",
  "先南后北",
  "先北后南",
  "休养生息",
  "全面扩张",
] as const;
export const measures = [
  "杯酒释兵权",
  "调任入京",
  "分割军区",
  "收回财权",
  "抽调精兵",
  "派遣文官",
  "武力削藩",
  "抚慰藩镇",
  "征调城防军",
] as const;
export type Measure = (typeof measures)[number];
export function newAuthority() {
  return {
    enabled: false,
    since: 0,
    policy: 0,
    next: 0,
    marches: [] as March[],
    news: [] as { day: number; text: string }[],
    luoyang: 0,
    crisis: false,
  };
}
export const clampMark = (n: number) => Math.max(0, Math.min(100, n));
export function authority(s: Game) {
  // One breakaway realm per officer other than the sovereign, appended after the historical courts.
  const rebelBase = s.wars.length - slotCount - s.officers.length + 1;
  return s.authority.enabled
    ? clampMark(
        100 -
          25 * s.wars.slice(rebelBase, -slotCount).filter(Boolean).length -
          Math.round(
            s.authority.marches.reduce(
              (n, m) => n + (100 - m.control) * 0.3,
              0,
            ),
          ),
      )
    : 100;
}
export const standing = (v: number) =>
  ["藩镇割据", "皇权薄弱", "初步集权", "中央集权", "皇权稳固"][
    Math.max(0, Math.ceil(v / 20) - 1)
  ];
export const lordZone = (s: Game, m: March) =>
  s.zones.find((z) => z.id === m.zone);
export function marchFor(s: Game, i: number) {
  if (
    !s.authority.enabled ||
    !s.authority.marches.length ||
    i < 0 ||
    s.cities[i]?.owner !== s.side
  )
    return;
  const id = district(i, s)?.id;
  return s.authority.marches.find((m) => m.zone === id);
}
export function lord(s: Game, m: March) {
  const z = lordZone(s, m);
  return z && s.officers[z.chief]?.id === m.lord
    ? s.officers[z.chief]
    : undefined;
}
export function compliance(s: Game, m: March) {
  return clampMark(
    Math.round(
      (m.control + (lord(s, m)?.loyal ?? 0)) / 2 +
        (authority(s) - 50) / 5 -
        m.tension / 4 +
        (s.authority.policy === 1 ? 6 : 0),
    ),
  );
}
export function musterState(s: Game, m: March) {
  if (m.expiry > s.day) return m.muster > s.day ? "待集结" : "奉调";
  const score = compliance(s, m);
  return score >= 65 ? "听调" : score < 35 ? "拒命" : "迟调";
}
export function withheld(s: Game, i: number) {
  const m = marchFor(s, i);
  if (!m) return "";
  const status = musterState(s, m);
  return status === "听调" || status === "奉调"
    ? ""
    : status === "待集结"
      ? "尚需 " + (m.muster - s.day) + " 日集结"
      : status === "拒命"
        ? "藩镇拒命，须先安抚"
        : "请先在朝堂征调藩兵";
}
export function remitRate(s: Game, m: March) {
  return m.tax
    ? 100
    : Math.min(100, 45 + Math.floor(m.control * 0.45 + authority(s) * 0.1));
}
export function remit(s: Game, i: number, due: number) {
  const m = marchFor(s, i);
  return m ? Math.floor((due * remitRate(s, m)) / 100) : due;
}
export function administration(s: Game, i: number) {
  if (!s.authority.enabled) return 1;
  const m = marchFor(s, i);
  return (
    (90 +
      authority(s) / 10 -
      (m && !m.civil ? (100 - m.control) * 0.25 : 0) +
      (s.authority.policy === 4 ? 12 : 0)) /
    100
  );
}
export function strategyBonus(s: Game, enemy: number) {
  const p = s.authority.policy;
  return p === 5
    ? 0.04
    : (p === 2 && [3, 4, 5, 6, 9, 10].includes(enemy)) ||
        (p === 3 && [1, 2].includes(enemy))
      ? 0.08
      : 0;
}
export function rebellionRisk(s: Game, m: March) {
  const z = lordZone(s, m),
    base = z ? depot(s, z.hub) : -1;
  if (
    !z ||
    !lord(s, m) ||
    base < 0 ||
    base === s.cities.findIndex((c) => c.owner === s.side) ||
    s.cities[base].guards < 2000
  )
    return 0;
  return Math.min(
    85,
    Math.max(
      0,
      Math.round(
        m.tension * 0.65 +
          48 -
          (lord(s, m)?.loyal ?? 0) * 0.6 -
          m.control * 0.35 -
          authority(s) * 0.14 -
          (s.authority.policy === 1 ? 6 : 0),
      ),
    ),
  );
}
export function sealError(s: Game, zones: Zone[]) {
  for (const m of s.authority.marches) {
    const old = lordZone(s, m),
      z = zones.find((z) => z.id === m.zone);
    if (
      !old ||
      !z ||
      old.chief !== z.chief ||
      old.hub !== z.hub ||
      old.cities.length !== z.cities.length ||
      old.cities.some((i) => !z.cities.includes(i))
    )
      return m.lord + "仍掌节钺，请先到朝堂削藩或分割军区";
  }
  return "";
}
export function validAuthority(s: Game) {
  const a = s.authority;
  const int = (n: number, max: number) =>
    Number.isSafeInteger(n) && n >= 0 && n <= max;
  if (
    !a ||
    typeof a.enabled !== "boolean" ||
    typeof a.crisis !== "boolean" ||
    !int(a.policy, 5) ||
    !int(a.luoyang, 3) ||
    !int(a.since, s.day) ||
    !int(a.next, s.day + 30) ||
    !Array.isArray(a.marches) ||
    a.marches.length > 4 ||
    !Array.isArray(a.news) ||
    a.news.length > 40
  )
    return false;
  if (!a.enabled)
    return (
      !a.marches.length &&
      !a.policy &&
      !a.news.length &&
      !a.crisis &&
      !a.luoyang &&
      !a.since &&
      !a.next
    );
  if (s.side !== 7 || !s.regional || a.since < s.startDay) return false;
  const seen = new Set<number>();
  return (
    a.news.every(
      (n) =>
        n &&
        int(n.day, s.day) &&
        n.day >= a.since &&
        typeof n.text === "string" &&
        n.text.length < 500,
    ) &&
    a.marches.every((m) => {
      if (!m || !int(m.zone, 1e9) || seen.has(m.zone) || !lord(s, m))
        return false;
      seen.add(m.zone);
      return (
        int(m.control, 99) &&
        int(m.tension, 100) &&
        int(m.ready, s.day + 10) &&
        int(m.treasury, 1e12) &&
        int(m.retained, 1e12) &&
        int(m.muster, s.day + 5) &&
        int(m.expiry, s.day + 25) &&
        (!m.expiry ? !m.muster : m.expiry === m.muster + 20) &&
        [m.civil, m.tax, m.split].every((b) => typeof b === "boolean")
      );
    })
  );
}
