import {
  songStaff,
  realmsOfFrontier,
  oldOfficers,
  frontierId,
  frontierSlots,
  isRebel,
  rebelId,
} from "./frontier.ts";
import { branches } from "./schism-state.ts";
import { forbidden } from "./annals.ts";
import { activeIntel } from "./intel-state.ts";
import { defectorRealm } from "./captivity.ts";
import type { Conflict } from "./war.ts";
import type { Game } from "./game.ts";
import { foreignDistrict, originalRegions } from "./regions.ts";

const courts = [
  "柴宗训",
  "刘钧",
  "耶律璟",
  "李璟",
  "孟昶",
  "钱俶",
  "高保融",
  "赵匡胤",
  "赵匡胤",
  "刘鋹",
  "周行逢",
];
export const historical = [
  "赵匡胤 范质 韩通 李重进 石守信 王审琦 赵光义 赵普 高怀德 张令铎 罗彦瓌 曹彬 潘美 李处耘 党进 杨光义 慕容延钊 韩令坤 王全斌 郭进 张永德 向拱 王彦升 赵彦徽 李筠 王彦超",
  "杨业 郭无为",
  "萧思温 耶律休哥",
  "林仁肇 卢绛",
  "王昭远 赵崇韬",
  "沈承礼 孙承祐",
  "梁延嗣 孙光宪",
  "赵普 石守信 赵光义 " + songStaff.join(" "),
  "赵普 石守信 赵光义",
  "潘崇彻 龚澄枢",
  "张文表 李观象",
];

// Stable roster IDs are shared by biographies, orders and the prisoner ledger.
// The two alternate player courts share retainers with Zhou, never clones.
for (const [i, r] of realmsOfFrontier.entries())
  historical[frontierId(i)] = r.staff.join(" ");
const natives = historical.map((row) => row.split(" "));
export const additions =
  "范质 萧思温 王昭远 赵崇韬 沈承礼 孙承祐 梁延嗣 孙光宪 潘崇彻 龚澄枢 张文表 李观象".split(
    " ",
  );
const names =
  "赵匡胤 石守信 王审琦 赵光义 赵普 高怀德 张令铎 罗彦瓌 韩通 李重进 曹彬 潘美 李处耘 党进 杨光义 慕容延钊 韩令坤 王全斌 郭进 张永德 向拱 王彦升 赵彦徽 杨业 郭无为 耶律休哥 林仁肇 卢绛 钱俶 孟昶".split(
    " ",
  );

// Append-only roster. Reserve a stable faction ID for each possible breakaway
// so simultaneous rebellions and old war records never change names.
export const roster = [
  ...names,
  ...additions,
  "李筠",
  "王彦超",
  ...realmsOfFrontier.slice(0, 7).flatMap((r) => r.staff),
  ...songStaff,
  ...realmsOfFrontier.slice(7).flatMap((r) => r.staff),
];
export const rebelBase = courts.length;
export const rebelLeaders = roster.slice(1, oldOfficers);
export const rebelRealm = rebelId;
export const splitBase = rebelBase + rebelLeaders.length;
export const domestic = isRebel;
export const sovereigns = [
  ...courts,
  ...rebelLeaders,
  ...branches.slice(0, 8).flatMap((r) => r.slice(2)),
  ...frontierSlots(
    realmsOfFrontier.map((r) => r.ruler),
    roster.slice(oldOfficers),
    branches.slice(8).flatMap((r) => r.slice(2)),
  ),
];
export const detained = (s: Game, id: number) =>
  s.conflicts.some((w) =>
    w.generals.some((g) => g.id === id && g.action === "待处置"),
  );
// A released officer sits out this war. A recruit who leaves during the
// Chenqiao succession likewise cannot be taken twice in the same ledger.
export const onParole = (s: Game, id: number) =>
  !s.officers[id]?.hired &&
  s.conflicts.some(
    (w) =>
      !w.result &&
      w.generals.some(
        (g) => g.id === id && g.action !== "待处置" && g.action !== "转投",
      ),
  );
export function nativeRealm(name: string) {
  return natives.findIndex((row) => row?.includes(name));
}
export function service(s: Game, id: number) {
  const o = s.officers[id];
  if (!o || forbidden(s, id) || detained(s, id) || onParole(s, id)) return -1;
  if (o.hired) return s.side;
  const home =
    defectorRealm(s, id) ??
    s.annals?.refuge.find((r) => r.name === o.id)?.realm ??
    nativeRealm(o.id);
  return home !== s.side && s.cities.some((c) => c.owner === home) ? home : -1;
}
export function unemployed(s: Game, id: number) {
  const o = s.officers[id];
  // Keep the old roster indices for saves where a sovereign already served
  // as a general. New campaigns handle sovereigns only through court events.
  return (
    !!o &&
    !o.hired &&
    !courts.includes(o.id) &&
    !forbidden(s, id) &&
    !detained(s, id) &&
    !onParole(s, id) &&
    service(s, id) < 0
  );
}
function ready(s: Game, enemy: number) {
  if (enemy === s.side) return [];
  // Keep native order stable, including on old saves. Turncoats can be
  // fielded immediately, even when their former country is still at war.
  const arrivals = s.officers
    .flatMap((o, id) =>
      (defectorRealm(s, id) ??
        s.annals?.refuge.find((x) => x.name === o.id)?.realm) === enemy
        ? [id]
        : [],
    )
    .sort((a, b) => s.officers[b].skill - s.officers[a].skill);
  const home = (natives[enemy] ?? [])
    .map((name) => s.officers.findIndex((o) => o.id === name))
    .filter(
      (i) =>
        i > 0 &&
        nativeRealm(s.officers[i].id) === enemy &&
        defectorRealm(s, i) === undefined &&
        !s.annals?.refuge.some((x) => x.name === s.officers[i].id),
    );
  return [...arrivals, ...home].filter(
    (i) =>
      !s.officers[i].hired &&
      !forbidden(s, i) &&
      !detained(s, i) &&
      !onParole(s, i),
  );
}
// Foreign staffs use their own original districts, independent of the
// player's redistricting. Fill one chief per surviving area before deputies.
export function foreignStaff(s: Game, enemy: number) {
  const zones = originalRegions(s).filter((z) =>
    z.cities.some((i) => s.cities[i].owner === enemy),
  );
  return ready(s, enemy)
    .filter((i) => !activeIntel(s, "反间计", enemy, s.officers[i].id))
    .slice(0, zones.length * 2)
    .map((id, i) => ({
      id,
      zone: zones[i % zones.length],
      role: i < zones.length ? "主将" : "副将",
    }));
}
export function rivalFor(
  s: Game,
  enemy: number,
  target: number,
  reserved: string[] = [],
) {
  const busy = new Set(s.fronts.map((b) => b.rival));
  if (s.battle && !s.battle.outcome) busy.add(s.battle.rival);
  for (const name of reserved) busy.add(name);
  for (const v of s.rivals)
    if (v.host) {
      busy.add(v.host.leader);
      busy.add(v.host.deputy);
    }
  for (const b of [...s.fronts, s.battle])
    if (b?.clash && !b.outcome) busy.add(b.clash.deputy);
  for (const r of [
    ...s.invasions,
    ...s.defenses.map((f) => f.assault),
    s.battle?.assault,
  ]) {
    if (r) {
      busy.add(r.leader);
      busy.add(r.deputy);
    }
  }
  const local = foreignDistrict(s, target);
  const posts = foreignStaff(s, enemy);
  const choices = [
    ...posts.filter((p) => p.zone === local).map((p) => p.id),
    ...ready(s, enemy),
  ];
  const id = choices.find(
    (i) =>
      !busy.has(s.officers[i].id) &&
      !activeIntel(s, "反间计", enemy, s.officers[i].id),
  );
  return id === undefined ? "" : s.officers[id].id;
}
export function enemyLabel(s: Game, name: string) {
  const o = s.officers.find((o) => o.id === name);
  return o
    ? (defectorRealm(s, s.officers.indexOf(o)) !== undefined ? "旧将" : "") +
        o.name +
        " · 统率 " +
        o.skill
    : "偏将领兵";
}
export function capture(s: Game, w: Conflict, name?: string) {
  for (const id of ready(s, w.enemy)) {
    // The founding commander stays with the breakaway army until it falls.
    if (
      name !== undefined &&
      (s.officers[id].id !== name || w.enemy === rebelRealm(id))
    )
      continue;
    if (!w.generals.some((g) => g.id === id && g.action !== "转投"))
      w.generals.push({ id, action: "待处置" });
  }
}
