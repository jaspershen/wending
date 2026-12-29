import { relay } from "./council.ts";
import { cash as postCash, ceilingError } from "./accounts.ts";
import { type Game, log, clamp } from "./game.ts";
import { roads, seats } from "./prefectures.ts";
import { assessment } from "./finance.ts";

export const sectors = ["农业", "手工业", "商业"] as const;
type Sector = (typeof sectors)[number];
type Line = { from: string; to: string };
type Receipt = Line & { duty: number; reason: string };
type Flow = Line & { count: number; reason: string };
type Bulletin = {
  day: number;
  receipts: Receipt[];
  flows: Flow[];
  growth: number;
  workshops: number;
};
export const capacity = 6,
  grant = 300;
export function newEconomy() {
  return {
    routes: [] as Line[],
    focus: [] as { city: string; sector: Sector }[],
    free: false,
    reports: [] as Bulletin[],
  };
}
const index = new Map(seats.map(([name], i) => [name, i]));
const id = (name: string) => index.get(name) ?? -1;
const links = seats.map(() => [] as number[]);
for (const [a, b] of roads) {
  links[a].push(b);
  links[b].push(a);
}
const pair = (r: Line) => [r.from, r.to].sort().join("/");
const busy = (s: Game) =>
  s.ending || s.battle || s.event
    ? "当前不能颁令"
    : !s.points
      ? "本旬政令已用尽"
      : "";
const occupied = (s: Game) =>
  new Set([...s.invasions, ...s.fronts].map((b) => b.target));
export function industry(s: Game, i: number) {
  const c = s.cities[i],
    focus =
      c.owner === s.side
        ? s.economy.focus.find((f) => f.city === c.id)?.sector
        : undefined;
  const [market, mill, water, port] = c.works.map((n) => Number(n === -1));
  const [canal, farm, night] = s.reforms.map((n) =>
    Number(c.owner === s.side && n === -1),
  );
  const labor = Math.min(32, Math.floor(c.pop / 1800));
  const agriculture = Math.floor(c.love / 3) + labor + 20 * water + 10 * farm;
  const craft =
    Math.floor(c.wealth / 3) + Math.floor(labor * 0.7) + 30 * mill + 8 * market;
  const trade =
    Math.floor(c.wealth / 2) + 15 * market + 18 * port + 8 * canal + 8 * night;
  return {
    focus,
    scores: [agriculture, craft, trade].map((v, k) =>
      clamp(v + (sectors[k] === focus ? 20 : 0)),
    ),
  };
}
export function invest(s: Game, city: string, sector: Sector) {
  const error = busy(s);
  if (error) return error;
  if (s.cities[id(city)]?.owner !== s.side || !sectors.includes(sector))
    return "请核对州府和产业";
  if (s.money < grant) return "库银不足";
  const cap = ceilingError(s, "兴业", grant);
  if (cap) return cap;
  const old = s.economy.focus.find((f) => f.city === city);
  if (old?.sector === sector) return "该州已扶持此业";
  s.points--;
  postCash(s, "兴业", grant);
  if (old) old.sector = sector;
  else s.economy.focus.push({ city, sector });
  log(s, "拨 " + grant + " 两，扶持" + city + sector + "。");
  return "";
}
export function toggleMigration(s: Game) {
  const error = busy(s);
  if (error) return error;
  s.points--;
  s.economy.free = !s.economy.free;
  log(s, s.economy.free ? "准许百姓在相邻州府之间迁居。" : "暂停各州迁徙。");
  return "";
}
// A foreign market may be the terminus, never a transit state.
function network(s: Game, origin: number) {
  const blocked = occupied(s),
    prev = new Map<number, number>();
  const queue: number[] = [];
  if (s.cities[origin]?.owner === s.side && !blocked.has(origin)) {
    queue.push(origin);
    prev.set(origin, -1);
  }
  for (const i of queue)
    for (const j of links[i]) {
      if (prev.has(j) || blocked.has(j)) continue;
      const owner = s.cities[j].owner;
      if (s.wars[owner]) continue;
      prev.set(j, i);
      if (owner === s.side) queue.push(j);
    }
  return { blocked, prev };
}
export function quote(s: Game, r: Line, net = network(s, id(r.from))) {
  const a = id(r.from),
    b = id(r.to),
    end = s.cities[b];
  const reason =
    s.cities[a]?.owner !== s.side
      ? "起点失守"
      : !end || a === b
        ? "请另选终点"
        : s.wars[end.owner]
          ? "两国交战"
          : net.blocked.has(a) || net.blocked.has(b)
            ? "州城交战"
            : !net.prev.has(b)
              ? "沿途受阻"
              : "";
  const path: number[] = [];
  if (reason) return { path, reason, cost: 0, duty: 0, goods: "" };
  for (let i = b; i !== -1; i = net.prev.get(i)!) path.unshift(i);
  const [farm, craft, market] = industry(s, a).scores;
  const buyer = industry(s, b).scores[2];
  const steps = path.length - 1;
  const cost = 300 + 40 * steps;
  const duty = Math.max(
    10,
    Math.floor(
      (Math.max(farm, craft) + market + buyer) *
        (end.owner === s.side ? 0.55 : 0.85) *
        (s.side === 7 ? 1.5 : 1) -
        5 * steps +
        12 * path.filter((i) => relay(s, i)).length,
    ),
  );
  return { path, cost, duty, goods: farm >= craft ? "粮蔬" : "器物", reason };
}
export function markets(s: Game, from: string) {
  const net = network(s, id(from)),
    used = new Set(s.economy.routes.map(pair));
  return Array.from(net.prev.keys())
    .flatMap((i) => {
      const r = { from, to: s.cities[i].id };
      if (r.to === from || used.has(pair(r))) return [];
      return [{ ...r, ...quote(s, r, net), owner: s.cities[i].owner }];
    })
    .sort((a, b) => b.duty - a.duty || a.cost - b.cost);
}
export function proposal(s: Game, r: Line) {
  const q = quote(s, r);
  const error =
    busy(s) ||
    q.reason ||
    (s.economy.routes.some((x) => pair(x) === pair(r))
      ? "此商路已开通"
      : s.economy.routes.length >= capacity
        ? "商路已满"
        : s.money < q.cost
          ? "库银不足"
          : ceilingError(s, "兴业", q.cost));
  return { ...q, error };
}
export function openLine(s: Game, r: Line) {
  const q = proposal(s, r);
  if (q.error) return q.error;
  postCash(s, "兴业", q.cost);
  s.points--;
  s.economy.routes.push({ from: r.from, to: r.to });
  log(s, "开通" + r.from + "至" + r.to + "商路，支出 " + q.cost + " 两。");
  return "";
}
export function closeLine(s: Game, r: Line) {
  const error = busy(s);
  if (error) return error;
  const i = s.economy.routes.findIndex((x) => pair(x) === pair(r));
  if (i < 0) return "此路已撤";
  s.economy.routes.splice(i, 1);
  s.points--;
  log(s, "撤销" + r.from + "至" + r.to + "商路。");
  return "";
}
export const customs = (s: Game) =>
  s.economy.routes.reduce((n, r) => n + quote(s, r).duty, 0);
export const totalDuty = (b: Bulletin) =>
  b.receipts.reduce((n, r) => n + r.duty, 0);
export const movers = (b: Bulletin) => b.flows.reduce((n, r) => n + r.count, 0);
function flows(s: Game, active: Receipt[]): Flow[] {
  const blocked = occupied(s),
    jobs = new Set(active.flatMap((r) => (r.duty ? [r.from, r.to] : [])));
  const scores = s.cities.map((c, i) => {
    const [farm, craft, trade] = industry(s, i).scores;
    const tax = assessment(c).percent;
    return {
      tax,
      value:
        Math.floor((c.love + c.wealth) / 2 + (farm + craft + trade) / 8) -
        tax +
        (jobs.has(c.id) ? 15 : 0) -
        (blocked.has(i) ? 75 : 0),
    };
  });
  // Rank from a common snapshot. No household may move twice in a month.
  const options = s.cities
    .flatMap((c, i) => {
      if (c.owner !== s.side || c.pop <= 5000) return [];
      const best = links[i]
        .filter((j) => s.cities[j].owner === s.side && !blocked.has(j))
        .sort((a, b) => scores[b].value - scores[a].value)[0];
      if (best === undefined) return [];
      const gap = scores[best].value - scores[i].value,
        d = s.cities[best];
      if (gap < 18) return [];
      const reason = blocked.has(i)
        ? "躲避战事"
        : scores[i].tax - scores[best].tax >= 10
          ? "赋税较轻"
          : jobs.has(d.id) && !jobs.has(c.id)
            ? "商路招工"
            : d.love > c.love + 12
              ? "民心安定"
              : "产业兴旺";
      return [
        {
          from: c.id,
          to: d.id,
          count: Math.min(c.pop - 5000, Math.floor(c.pop / 50), gap * 6),
          reason,
          gap,
        },
      ];
    })
    .sort((a, b) => b.gap - a.gap);
  const used = new Set<string>(),
    result: Flow[] = [];
  for (const { from, to, count, reason } of options) {
    if (used.has(from) || used.has(to)) continue;
    used.add(from);
    used.add(to);
    result.push({ from, to, count, reason });
    if (result.length === 6) break;
  }
  return result;
}
export function settleTrade(s: Game) {
  const e = s.economy;
  if (
    !s.day ||
    s.day % 30 ||
    e.reports[0]?.day === s.day ||
    (!e.routes.length && !e.focus.length && !e.free)
  )
    return;
  const receipts = e.routes.map((r) => {
    const { duty, reason } = quote(s, r);
    return { ...r, duty, reason };
  });
  const b: Bulletin = {
    day: s.day,
    receipts,
    flows: e.free ? flows(s, receipts) : [],
    growth: 0,
    workshops: 0,
  };
  for (const f of b.flows) {
    s.cities[id(f.from)].pop -= f.count;
    s.cities[id(f.to)].pop += f.count;
  }
  for (const f of e.focus) {
    const c = s.cities[id(f.city)];
    if (c.owner !== s.side) continue;
    if (f.sector === "农业") {
      c.pop += 100;
      b.growth += 100;
    }
    if (f.sector === "手工业" && c.wealth < 100) {
      c.wealth++;
      b.workshops++;
    }
  }
  postCash(s, "商税", totalDuty(b));
  e.reports.unshift(b);
  e.reports.length = Math.min(e.reports.length, 12);
  log(
    s,
    "商贸月报 · 商税 " +
      totalDuty(b) +
      " 两，迁居 " +
      movers(b) +
      " 人，停运 " +
      receipts.filter((x) => !x.duty).length +
      " 路。",
  );
}
export function validEconomy(s: Game) {
  const e = s.economy,
    known = (r: Line) =>
      r && id(r.from) >= 0 && id(r.to) >= 0 && r.from !== r.to;
  const nat = (n: number) => Number.isSafeInteger(n) && n >= 0;
  return (
    !!e &&
    typeof e.free === "boolean" &&
    Array.isArray(e.routes) &&
    e.routes.length <= capacity &&
    e.routes.every(known) &&
    new Set(e.routes.map(pair)).size === e.routes.length &&
    Array.isArray(e.focus) &&
    e.focus.length <= seats.length &&
    e.focus.every((f) => f && id(f.city) >= 0 && sectors.includes(f.sector)) &&
    new Set(e.focus.map((f) => f.city)).size === e.focus.length &&
    Array.isArray(e.reports) &&
    e.reports.length <= 12 &&
    e.reports.every(
      (b, i) =>
        b &&
        nat(b.day) &&
        b.day > 0 &&
        b.day % 30 === 0 &&
        b.day <= (i ? e.reports[i - 1].day - 30 : s.day) &&
        nat(b.growth) &&
        nat(b.workshops) &&
        Array.isArray(b.receipts) &&
        b.receipts.length <= capacity &&
        b.receipts.every(
          (r) =>
            known(r) &&
            nat(r.duty) &&
            typeof r.reason === "string" &&
            r.reason.length <= 20,
        ) &&
        Array.isArray(b.flows) &&
        b.flows.length <= 6 &&
        b.flows.every(
          (f) =>
            known(f) &&
            nat(f.count) &&
            f.count > 0 &&
            typeof f.reason === "string" &&
            f.reason.length <= 20,
        ),
    )
  );
}
