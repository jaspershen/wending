import { worksDone } from "./realm-cycle.ts";
import { allowsPassage } from "./coalition.ts";
import { built } from "./statecraft.ts";
import { freightLoss } from "./council.ts";
import { permit, charge } from "./war-budget.ts";
import { cash as postCash } from "./accounts.ts";
import { meal } from "./arms.ts";
import {
  capital,
  fmt,
  links,
  log,
  pendingCount,
  rations,
  report,
  sum,
  travel,
  type Front,
  type Game,
} from "./game.ts";
import { bases } from "./regions.ts";
import { disrupted } from "./intel-state.ts";
import { theater } from "./war.ts";

type Convoy = {
  path: number[];
  days: number;
  left: number;
  load: number;
  local: boolean;
};
export type Train = {
  lure?: boolean;
  stock: number;
  auto: boolean;
  convoy: Convoy | null;
  siege: number;
  held: number;
  gear: number;
  hungry: number;
  blocked: boolean;
};
export const gearNames = ["轻装", "投石车", "盾车"];
export const gearCost = [0, 480, 360];
export const siegeOrders = [0, 3, 6, 9];
export const issue = (n: number) =>
  200 + Math.max(1000, 14 * Math.ceil(n / 185));
export const strengthAtFront = (b: Front) => sum(b.ours) + pendingCount(b);
export const demand = (b: Front) =>
  2 * meal(b, strengthAtFront(b) + (b.allied ?? 0));
export function provision(n: number): Train {
  return {
    stock: issue(n) - 200,
    auto: true,
    convoy: null,
    siege: 0,
    held: 0,
    gear: 0,
    hungry: 0,
    blocked: false,
  };
}
const closed = (s: Game, i: number) =>
  (s.cities[i].owner !== s.side && !allowsPassage(s, s.cities[i].owner)) ||
  s.invasions.some((r) => r.target === i);
const title = (s: Game, b: Front) =>
  (b.banner?.name ?? s.officers[b.leader].name) +
  " · " +
  s.cities[b.target].name +
  " · ";
// Multi-source shortest travel time. Only the last road may enter hostile territory.
export function roadTo(s: Game, target: number, local = false) {
  const starts = local ? bases(s) : [capital(s)];
  const dist = s.cities.map(() => Infinity),
    prev = s.cities.map(() => -1);
  const queue = new Set<number>();
  for (const i of starts)
    if (i >= 0 && !closed(s, i)) {
      queue.add(i);
      dist[i] = 0;
    }
  while (queue.size) {
    let i = -1;
    for (const j of queue) if (i < 0 || dist[j] < dist[i]) i = j;
    if (i === target) break;
    queue.delete(i);
    for (const j of links[i]) {
      const d = dist[i] + travel(i, j);
      if (d >= dist[j] || (j !== target && closed(s, j))) continue;
      prev[j] = i;
      dist[j] = d;
      queue.add(j);
    }
  }
  const path: number[] = [];
  if (prev[target] >= 0)
    for (let i = target; i >= 0; i = prev[i]) path.unshift(i);
  return { path, days: path.length ? dist[target] : 0 };
}
export function freight(s: Game, b: Front, load: number, local = false) {
  const route = roadTo(s, b.target, local);
  const waste = Math.ceil(
    (load *
      Math.max(
        0,
        freightLoss(s, route.path, route.days) -
          route.path.filter(
            (i) =>
              built(s, i, 0) ||
              built(s, i, 2) ||
              worksDone(s, i, 0) ||
              worksDone(s, i, 2),
          ).length *
            3,
      )) /
      100,
  );
  const cost = local ? Math.ceil(load / 5) : 0;
  const error =
    !b.train || b.train.convoy
      ? "已有运粮队在途"
      : !route.days
        ? "粮道不通"
        : !Number.isSafeInteger(load) || load < 1 || load > 100000
          ? "请调运 1 至 100,000 石"
          : s.grain < load + waste
            ? "国粮不足"
            : s.money < cost
              ? "库银不足"
              : "";
  return { ...route, waste, cost, error };
}
function send(s: Game, b: Front, load: number, local: boolean, auto = false) {
  const { path, days, cost, waste, error } = freight(s, b, load, local);
  if (error) return error;
  const enemy = s.cities[b.target].owner,
    order = { grain: load + waste, silver: cost };
  const denial = permit(s, enemy, order, auto);
  if (denial) return denial;
  charge(s, enemy, order);
  s.grain -= load + waste;
  postCash(s, "军需", cost);
  b.spent += waste;
  if (cost) theater(s, s.cities[b.target].owner).expense += cost;
  b.train!.convoy = { path, days, left: days, load, local };
  log(
    s,
    title(s, b) +
      "运粮 " +
      fmt(load) +
      " 石，转运耗 " +
      fmt(waste) +
      " 石，" +
      days +
      " 日后送达。",
  );
  return "";
}
export type SupplyOrder =
  | { type: "围点打援" }
  | { type: "运粮"; load: number; local: boolean }
  | { type: "军械" | "围城"; value: number }
  | { type: "自动" };
export function supplyOrder(s: Game, target: number, order: SupplyOrder) {
  const b = s.fronts.find((x) => x.target === target),
    t = b?.train;
  if (!b || !t || s.event || s.battle || s.ending)
    return "军情已变，请先处理当前事务";
  if (b.clash && ["围城", "军械", "围点打援"].includes(order.type))
    return "军团决战不攻城";
  switch (order.type) {
    case "自动":
      t.auto = !t.auto;
      return "";
    case "运粮":
      if (typeof order.local !== "boolean") return "请选择转运方式";
      return send(s, b, order.load, order.local);
    case "围点打援":
      if (b.duration || (!t.lure && t.siege < 3))
        return "须先下令围城，再部署伏兵";
      t.lure = !t.lure;
      return "";
    case "围城":
      if (
        b.duration ||
        !siegeOrders.includes(order.value) ||
        (order.value > 0 && order.value <= t.held)
      )
        return "请在接战前选择更长围期或立即进攻";
      t.siege = order.value;
      if (!t.siege) delete t.lure;
      log(
        s,
        title(s, b) +
          (t.siege ? "围城共 " + t.siege + " 日后进攻。" : "按原令进攻。"),
      );
      return "";
    case "军械": {
      const cost = gearCost[order.value];
      if (t.gear || !Number.isInteger(order.value) || !cost || !b.wall)
        return "当前无法增配军械";
      if (s.money < cost) return "库银不足";
      const enemy = s.cities[b.target].owner;
      const denial = permit(s, enemy, { silver: cost });
      if (denial) return denial;
      charge(s, enemy, { silver: cost });
      t.gear = order.value;
      postCash(s, "军需", cost);
      theater(s, s.cities[b.target].owner).expense += cost;
      log(
        s,
        title(s, b) +
          "随军工匠制成" +
          gearNames[t.gear] +
          "，支出 " +
          cost +
          " 两。",
      );
      return "";
    }
  }
}
// Stores were drawn once on departure. Only actual consumption enters the war ledger.
export function returnStores(s: Game, b: Front) {
  const t = b.train;
  if (!t) return;
  const balance = t.stock + (t.convoy?.load ?? 0);
  s.grain += balance;
  t.stock = 0;
  t.convoy = null;
  if (balance)
    log(s, title(s, b) + "余粮及在途粮 " + fmt(balance) + " 石归仓。");
}
export function feed(s: Game, b: Front, n: number) {
  const t = b.train!;
  const paid = Math.min(n, t.stock);
  t.stock -= paid;
  b.spent += paid;
  if (paid === n) {
    t.hungry = 0;
    return true;
  }
  t.hungry++;
  if (t.hungry === 1)
    report(s, title(s, b) + "军中断粮，士气下跌，战力降低，请速运粮或撤军。");
  return false;
}
export function supplyDay(s: Game, b: Front) {
  const t = b.train;
  if (!t) return;
  const v = t.convoy;
  if (v) {
    if (v.path.slice(0, -1).some((i) => closed(s, i))) {
      s.grain += v.load;
      t.convoy = null;
      report(
        s,
        title(s, b) +
          "粮道受阻，运粮队折返，" +
          fmt(v.load) +
          " 石归仓，转运损耗不退。",
      );
    } else if (--v.left === 0) {
      t.stock += v.load;
      t.convoy = null;
      (t.hungry || !t.auto ? report : log)(
        s,
        title(s, b) +
          "运粮队送达 " +
          fmt(v.load) +
          " 石，营粮 " +
          fmt(t.stock) +
          " 石。",
      );
      if (t.stock >= meal(b, sum(b.ours) + (b.allied ?? 0))) t.hungry = 0;
    }
  }
  if (t.convoy || !t.auto) return;
  const { days } = roadTo(s, b.target);
  if (!days) {
    if (!t.blocked) report(s, title(s, b) + "京仓粮道中断，可改从军区急运。");
    t.blocked = true;
    return;
  }
  if (t.blocked) log(s, title(s, b) + "京仓粮道恢复。");
  t.blocked = false;
  const daily = demand(b);
  if (t.stock > daily * (days + 2 - Math.max(0, b.arrival - s.day))) return;
  const load = Math.min(
    100000,
    Math.max(
      0,
      Math.floor(
        ((s.grain - 3 * rations(s)) * 100) / (100 + Math.min(20, 2 * days)),
      ),
    ),
    daily * Math.max(6, days + 2),
  );
  if (load >= daily) send(s, b, load, false, true);
}
export const besieging = (b: Front) =>
  !!b.train && b.train.siege > b.train.held && !b.duration;
export const siegeCut = (b: Front) => Math.min(75, (b.train?.held ?? 0) * 8);
export function blockade(s: Game, b: Front) {
  if (!besieging(b)) return false;
  const t = b.train!;
  if (
    sum(b.ours) + (b.allied ?? 0) < Math.ceil(b.foes / 2) ||
    t.stock < demand(b)
  ) {
    t.siege = 0;
    delete t.lure;
    report(s, title(s, b) + "兵力不足守军一半或围粮不足，解围转攻。");
    return false;
  }
  feed(s, b, demand(b));
  t.held++;
  const cut = disrupted(s, b.target);
  b.will = Math.max(10, b.will - (cut ? 7 : 4));
  b.wall = Math.max(1, b.wall - Math.ceil(b.maxWall * (cut ? 0.05 : 0.03)));
  if (!besieging(b))
    report(
      s,
      title(s, b) +
        "围满 " +
        t.held +
        " 日，城门余 " +
        b.wall +
        "，敌援减 " +
        siegeCut(b) +
        "%，次日进攻。",
    );
  return true;
}
export function validTrain(s: Game, b: Front) {
  const t = b.train;
  // Campaigns already in progress at the V35 boundary finish under their original rules.
  if (t === undefined) return true;
  const nat = (n: number, max = 100000000) =>
    Number.isSafeInteger(n) && n >= 0 && n <= max;
  if (
    !t ||
    b.defense ||
    !s.regional ||
    !nat(t.stock) ||
    typeof t.auto !== "boolean" ||
    typeof t.blocked !== "boolean" ||
    !nat(t.hungry, 110) ||
    !nat(t.gear, 2) ||
    (t.lure !== undefined &&
      (typeof t.lure !== "boolean" || (t.lure && t.siege < 3))) ||
    !siegeOrders.includes(t.siege) ||
    !nat(t.held, 9) ||
    (t.siege && t.held > t.siege) ||
    (b.duration && t.held < t.siege) ||
    (b.outcome && (t.stock || t.convoy))
  )
    return false;
  const v = t.convoy;
  if (v === null) return true;
  if (
    !v ||
    !nat(v.load, 100000) ||
    !v.load ||
    typeof v.local !== "boolean" ||
    !nat(v.left, v.days) ||
    !v.left ||
    !Array.isArray(v.path) ||
    v.path.length < 2 ||
    v.path.length > s.cities.length ||
    v.path.at(-1) !== b.target ||
    new Set(v.path).size !== v.path.length
  )
    return false;
  let d = 0;
  for (const [j, id] of v.path.entries()) {
    if (
      !nat(id, s.cities.length - 1) ||
      (j && !links[v.path[j - 1]].includes(id))
    )
      return false;
    if (j) d += travel(v.path[j - 1], id);
  }
  return d === v.days;
}
