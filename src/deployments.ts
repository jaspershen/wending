import { activeColumns } from "./coalition.ts";
import { monarch } from "./foreign.ts";
import { enemyCamps, encounters, titleOf } from "./encounter.ts";
import { realmName } from "./foreign.ts";
import { brief } from "./maneuvers.ts";
import { corpsName, strengthOf } from "./invasions.ts";
import {
  addUnit,
  fieldCounts,
  battleCounts,
  cityTroops,
  isFront,
  leaders,
  raidRoute,
  raidStrength,
  stage,
  station,
  sum,
  type Game,
  type Move,
} from "./game.ts";
import { depot, district } from "./regions.ts";
import { rivalFor } from "./command.ts";

export type March = {
  path?: number[];
  origin: number;
  departed: number;
  arrival: number;
};
export type Deployment = {
  allied?: boolean;
  corpsId?: number;
  estimate?: string;
  source?: string;
  meet?: { origin: number; fraction: number };
  owner: number;
  target: number;
  name: string;
  commander: string;
  status: string;
  count: number;
  counts?: number[];
  route?: March;
  ready?: number;
  kind: "驻军" | "军团" | "调动" | "来袭";
};
export function progress(day: number, route: March) {
  return Math.max(
    0,
    Math.min(
      1,
      (day - route.departed) / Math.max(1, route.arrival - route.departed),
    ),
  );
}

// Read the simulation's formations, never estimates based on the original levy.
// Split a multi-camp order before assembly; once together, it travels as one.
export function deployments(s: Game) {
  const result: Deployment[] = [];
  const names = (ids: number[]) =>
    ids
      .filter((i) => i >= 0)
      .map((i) => s.officers[i].name)
      .join("、");
  const fronts = [
    ...s.fronts,
    ...s.defenses,
    ...s.rescues,
    ...(s.battle && isFront(s.battle) && !s.battle.outcome ? [s.battle] : []),
  ];
  for (const [target, c] of s.cities.entries()) {
    const own = c.owner === s.side;
    const f = fronts.find((b) => !b.clash && b.target === target);
    const counts = cityTroops(s, target);
    const count = sum(counts);
    if (!count && !f) continue;
    const z = district(target, s);
    result.push({
      kind: "驻军",
      target,
      owner: c.owner,
      count,
      counts: own ? counts : undefined,
      name: own
        ? depot(s, target) === target
          ? z.name + "大营"
          : c.name + "前哨"
        : realmName(s, c.owner) + " · " + c.name + "守军",
      commander: own ? names([z.chief, z.deputy]) : (f?.rival ?? ""),
      status: f ? (s.day >= f.arrival ? "迎战" : "备战") : "驻防",
    });
  }
  type Order = Pick<
    Deployment,
    "kind" | "target" | "name" | "commander" | "status" | "ready" | "corpsId"
  >;
  function add(order: Order, counts: number[], route?: March) {
    result.push({ ...order, owner: s.side, counts, count: sum(counts), route });
  }
  for (const p of s.embassy.pacts) {
    const d = p.ties?.guard;
    if (!d) continue;
    const moving = d.arrival > s.day;
    add(
      {
        kind: moving ? "调动" : "驻军",
        name: realmName(s, p.realm) + " · 驻外禁军",
        commander: "",
        target: d.seat,
        status: moving ? "赴援" : "协防",
      },
      [0, d.men, 0],
      moving
        ? { origin: d.origin, departed: d.departed, arrival: d.arrival }
        : undefined,
    );
  }
  function columns(
    order: Order,
    units: Move["units"],
    routes: Move["routes"],
    departed: number,
    waiting: string,
  ) {
    const groups = new Map<string, { counts: number[]; route?: March }>();
    units.forEach((u, i) => {
      const r = routes.length === 1 ? routes[0] : routes[i];
      const traveling = r && r.arrival > s.day;
      const key = traveling ? r.origin + "/" + r.arrival : "here";
      let group = groups.get(key);
      if (!group) {
        group = {
          counts: [0, 0, 0],
          route: traveling ? { ...r, departed } : undefined,
        };
        groups.set(key, group);
      }
      addUnit(group.counts, u);
    });
    for (const { counts, route } of groups.values())
      add(route ? order : { ...order, status: waiting }, counts, route);
  }
  for (const f of fronts) {
    const order = {
      kind: "军团" as const,
      target: f.target,
      ...(s.fronts.includes(f) && f.banner ? { corpsId: f.banner.id } : {}),
      name: f.banner?.name ?? (f.defense ? "援军" : "出征军"),
      commander: names(leaders(f)),
      status: f.sortie
        ? f.sortie.tactic
        : f.pending.length
          ? "先锋"
          : f.routes.length
            ? "会师"
            : "出征",
    };
    if (f.sortie && s.day < f.arrival) {
      const r = s.invasions.find((x) => x.target === f.target)!;
      const p = f.sortie;
      const meet = { origin: r.origin, fraction: (r.arrival - f.arrival) / 10 };
      const groups = new Map<number, number[]>();
      f.units.forEach((u, j) => {
        const id = f.banner ? f.origin : p.origins[j],
          counts = groups.get(id) ?? [0, 0, 0];
        addUnit(counts, u);
        groups.set(id, counts);
      });
      for (const [origin, counts] of groups) {
        add(order, counts, {
          origin,
          departed: f.departed,
          arrival: f.arrival,
        });
        result[result.length - 1].meet = meet;
      }
      continue;
    }
    if (s.day >= f.arrival)
      add({ ...order, status: stage(s, f) }, battleCounts(s, f));
    else
      columns(
        order,
        f.units,
        f.routes.length ? f.routes : [{ origin: f.origin, arrival: f.arrival }],
        f.departed,
        "待会师",
      );
    if (f.pending.length)
      columns(
        { ...order, status: "后军" },
        f.pending.map((w) => w.unit),
        f.pending.map((w) => ({
          origin: w.origin,
          arrival: w.arrival - f.ahead,
        })),
        f.departed - f.ahead,
        "待参战",
      );
  }
  for (const a of s.legions) {
    if (a.wing) {
      const w = a.wing;
      add(
        {
          kind: "军团",
          name: a.banner.name,
          corpsId: a.banner.id,
          commander: names(leaders(a)),
          target: s.cities.findIndex((c) => c.id === w.target),
          status: w.joined ? "会战" : "合围",
          ready: a.ready,
        },
        fieldCounts(a),
        w.joined
          ? undefined
          : { origin: a.city, arrival: a.ready, departed: w.departed },
      );
      continue;
    }
    columns(
      {
        kind: "军团",
        name: a.banner.name,
        corpsId: a.banner.id,
        commander: names(leaders(a)),
        target: a.city,
        status: a.retreat ? "撤军" : "集结",
        ready: a.ready,
      },
      a.units,
      a.routes,
      a.departed,
      a.ready <= s.day ? "待命" : a.routes.length ? "待会师" : "休整",
    );
  }
  for (const m of s.moves) {
    const resting = m.kind === "休整";
    columns(
      {
        kind: "调动",
        name: m.kind + "部队",
        commander: names(m.officers),
        target: station(s, m.target),
        status: m.kind,
        ready: resting ? m.arrival : undefined,
      },
      m.units,
      resting
        ? []
        : m.routes.length
          ? m.routes
          : [{ origin: m.origin, arrival: m.arrival }],
      m.departed,
      resting ? "休整" : "待会师",
    );
  }
  for (const h of enemyCamps(s))
    result.push({
      kind: "军团",
      owner: h.owner,
      name: titleOf(h.owner),
      target: h.origin,
      commander: [h.leader, h.deputy].filter(Boolean).join("、") || "偏将",
      count: strengthOf(h),
      status: "列阵 · 士气 " + h.will,
    });
  for (const b of encounters(s)) {
    const h = b.clash!;
    result.push({
      kind: "军团",
      owner: h.owner,
      name: titleOf(h.owner),
      target: b.target,
      commander: [h.leader, h.deputy].filter(Boolean).join("、") || "偏将",
      count: sum(b.enemy),
      status: "决战 · 士气 " + b.will,
    });
  }
  for (const a of s.invasions) {
    const intel = brief(s, a);
    result.push({
      owner: a.owner,
      target: a.target,
      kind: "来袭",
      name: realmName(s, a.owner) + corpsName(s, a),
      count: strengthOf(a),
      commander: intel.leader,
      estimate: intel.exact ? undefined : intel.range,
      status: a.siege ? "围城" : a.arrival > s.day ? "进军中" : "抵达",
      ...(a.arrival > s.day
        ? {
            route: {
              origin: a.origin,
              departed: a.departed,
              arrival: a.arrival,
            },
          }
        : {}),
    });
  }
  // Imminent attacks from pre-mobilization saves retain their forecast.
  const remaining = s.nextRaid - s.day;
  if (!s.invasions.length && remaining > 0 && remaining <= 10 && !s.ending) {
    const raid = raidRoute(s, s.nextRaid);
    if (raid)
      result.push({
        kind: "来袭",
        owner: raid.owner,
        target: raid.target,
        name: realmName(s, raid.owner) + "来军",
        commander: rivalFor(s, raid.owner, raid.target),
        status: "预计来袭",
        count: raidStrength(s.nextRaid, s.difficulty),
        route: {
          origin: raid.origin,
          departed: s.nextRaid - 10,
          arrival: s.nextRaid,
        },
      });
  }
  for (const j of activeColumns(s))
    for (const u of j.units)
      if (u.n > u.loss)
        result.push({
          allied: true,
          owner: j.ally,
          target: j.target,
          kind: "军团",
          name: realmName(s, j.ally) + "盟军",
          commander: j.us ? s.officers[0].name : monarch(s, j.ally),
          count: u.n - u.loss,
          status: j.status === "行军" ? "赴约" : "协防",
          route:
            j.status === "行军"
              ? {
                  origin: u.source,
                  path: u.path,
                  departed: j.start,
                  arrival: j.arrive,
                }
              : undefined,
        });
  return result;
}
