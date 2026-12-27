import { cash as postCash, ceilingError } from "./accounts.ts";
import type { Game } from "./game.ts";
type City = Game["cities"][number];
// Save order is stable. 0 = not started, positive = days remaining, -1 = complete.
export const reforms = [
  {
    name: "疏通漕运",
    cost: 1500,
    days: 20,
    detail: "各州货物运销更便捷，全国各州税基增加 30%。",
  },
  {
    name: "劝课农桑",
    cost: 1000,
    days: 10,
    detail: "各州税基增加 20%，已修水利的州再增加 25%。",
  },
  {
    name: "开放夜市",
    cost: 1200,
    days: 20,
    detail: "建宋后可推行。全国各州税基增加 40%，设有市集的州再增加 40%。",
  },
] as const;
export const projects = [
  {
    name: "开设市集",
    cost: 200,
    days: 10,
    detail: "税基增加 70%。人口多、富裕度高的州收益更高。",
  },
  {
    name: "兴办工坊",
    cost: 300,
    days: 20,
    detail: "税基增加 80%。本州有市集再增加 40%，可与港口贸易配合。",
  },
  {
    name: "兴修水利",
    cost: 160,
    days: 20,
    detail: "税基增加 35%，每旬额外增加 180 人，每月富裕度再加 1，最高 100。",
  },
  {
    name: "开埠通商",
    cost: 420,
    days: 30,
    detail: "仅限港口州。税基增加 140%，本州有工坊再增加 80%。",
  },
] as const;
const ports = new Set(
  "登州 莱州 密州 海州 通州·淮 杭州 秀州 明州 台州 温州 福州 泉州 漳州 潮州 广州 廉州 琼州".split(
    " ",
  ),
);
export const isPort = (c: City) => ports.has(c.id);
export const hasWater = (c: City, ahead = 0) =>
  c.works[2] !== 0 && c.works[2] <= ahead;
export const vacantWorks = () => projects.map(() => 0);
export const vacantReforms = () => reforms.map(() => 0);
export function validWorks(c: City) {
  return (
    c.works.every((n, i) => n >= -1 && n <= projects[i].days) &&
    c.works.filter((n) => n > 0).length <= 1 &&
    (!c.works[3] || isPort(c))
  );
}
export function validReforms(s: Game) {
  return (
    s.reforms.every((n, i) => n >= -1 && n <= reforms[i].days) &&
    (!s.reforms[2] || s.side === 7)
  );
}
export function bonus(c: City, policy: readonly number[], ahead = 0) {
  const ready = (n: number) => n !== 0 && n <= ahead;
  const [market, workshop, water, port] = c.works.map(ready);
  const [canal, farming, night] = policy.map(ready);
  return (
    (market ? 70 : 0) +
    (workshop ? 80 : 0) +
    (market && workshop ? 40 : 0) +
    (water ? 35 : 0) +
    (port ? 140 : 0) +
    (port && workshop ? 80 : 0) +
    (canal ? 30 : 0) +
    (farming ? 20 : 0) +
    (farming && water ? 25 : 0) +
    (night ? 40 : 0) +
    (night && market ? 40 : 0)
  );
}
export type Construction =
  | { kind: "reform"; index: number }
  | { kind: "local"; index: number; ids: number[] };
export function localBlock(c: City, index: number) {
  if (index === 3 && !isPort(c)) return "非港口州";
  if (c.works[index] === -1) return "已建成";
  const busy = c.works.findIndex((n) => n > 0);
  return busy < 0 ? "" : projects[busy].name + "余 " + c.works[busy] + " 日";
}
export function constructionError(s: Game, order: Construction) {
  const { kind, index } = order;
  if (s.event || s.ending || s.battle) return "请先处理当前事务";
  if (!Number.isInteger(index)) return "无此工程";
  let cost = 0;
  if (kind === "reform") {
    if (!reforms[index]) return "无此新政";
    if (index === 2 && s.side !== 7) return "建宋后解锁";
    if (s.reforms[index]) return "已下令推行";
    cost = reforms[index].cost;
  } else {
    if (kind !== "local" || !projects[index]) return "无此工程";
    const ids = order.ids;
    if (!Array.isArray(ids) || !ids.length) return "请选择要建设的州城";
    if (ids.length !== new Set(ids).size) return "州城不可重复";
    for (const id of ids) {
      const c = s.cities[id];
      if (!Number.isInteger(id) || !c || c.owner !== s.side)
        return "只能在己方州城兴建";
      const reason = localBlock(c, index);
      if (reason) return c.name + " · " + reason;
    }
    cost = ids.length * projects[index].cost;
  }
  if (s.points < 1) return "本旬政令已用尽";
  if (s.money < cost) return "库钱不足";
  return ceilingError(s, "兴业", cost);
}

export function build(s: Game, order: Construction) {
  const error = constructionError(s, order);
  if (error) return error;
  const { index } = order;
  s.points--;
  if (order.kind === "reform") {
    s.reforms[index] = reforms[index].days;
    postCash(s, "兴业", reforms[index].cost);
  } else {
    for (const id of order.ids)
      s.cities[id].works[index] = projects[index].days;
    postCash(s, "兴业", projects[index].cost * order.ids.length);
  }
  return "";
}
// Unfinished projects pause when a prefecture is lost. Completed buildings stay there.
export function progress(s: Game) {
  const done: string[] = [];
  for (const [i, n] of s.reforms.entries()) {
    if (n <= 0) continue;
    s.reforms[i] = n === 1 ? -1 : n - 1;
    if (n === 1) done.push(reforms[i].name + "已施行");
  }
  const names = projects.map(() => [] as string[]);
  for (const c of s.cities) {
    if (c.owner !== s.side) continue;
    const i = c.works.findIndex((n) => n > 0);
    if (i === -1) continue;
    if (--c.works[i] === 0) {
      c.works[i] = -1;
      names[i].push(c.name);
    }
  }
  names.forEach((row, i) => {
    if (row.length)
      done.push(
        row.slice(0, 3).join("、") +
          (row.length > 3 ? "等 " + row.length + " 州" : "") +
          " · " +
          projects[i].name +
          "竣工",
      );
  });
  return done;
}
