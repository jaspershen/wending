import type { Game } from "./game.ts";

export type BorderOrder = {
  hub: number;
  enemy: number;
  priority: number;
  level: number;
  keep: number;
  cap: number;
  aid: boolean;
  cross: boolean;
  tactic: number;
};
type Observation = { city: number; enemy: number; day: number; men: number };
export const clans = ["京师勋贵", "江南士族", "河东将门", "蜀中大姓"];
export const reforms = ["方田均税", "募役新法", "太学取士", "整饬边镇"];
export const ways = ["休养生息", "备战自守", "开疆拓土", "合纵制衡"];
export const troubles = [
  "豪强兼并",
  "冗官积弊",
  "宗室争储",
  "大旱饥荒",
  "边镇离心",
];
export type Prospect = {
  name: string;
  born: number;
  family: number;
  military: boolean;
  training: number;
  last: number;
  life: number;
  service: number;
};
export type Annals = { day: number; owners: number[]; caption: string };
export type Century = {
  since: number;
  orders: BorderOrder[];
  agents: number[];
  agentsPaid: { city: number; day: number }[];
  reports: Observation[];
  responses: string[];
  directive: {
    enemy: number;
    guard: number;
    cap: number;
    floor: number;
    until: number;
    attack: boolean;
    last: number;
  } | null;
  drafts: number[];
  migration: number;
  births: number;
  arrivals: number;
  losses: number;
  growth: number;
  goals: { id: number; way: number; target: number; since: number }[];
  works: { city: number; k: number; due: number }[];
  people: Prospect[];
  elders: {
    name: string;
    born: number;
    ill: number;
    retired: number;
    death: number;
  }[];
  houses: { power: number; favor: number; married: boolean; last: number }[];
  culture: number;
  fatigue: number;
  land: number;
  palace: number;
  policy: number[];
  project: { id: number; due: number } | null;
  crisis: { kind: number; due: number; city: number } | null;
  history: Annals[];
  log: { day: number; text: string }[];
};
export const cap100 = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
export function note(s: Game, text: string) {
  const a = s.century!.log;
  a.unshift({ day: s.day, text });
  a.length = Math.min(a.length, 50);
}
export function recordBorders(s: Game) {
  const x = s.century;
  if (!x) return;
  const owners = s.cities.map((c) => c.owner),
    prev = x.history.at(-1);
  if (prev && prev.owners.every((v, i) => v === owners[i])) return;
  const changes = owners.flatMap((v, i) =>
    prev && prev.owners[i] !== v ? [s.cities[i].name] : [],
  );
  const caption = prev
    ? changes.slice(0, 3).join("、") +
      (changes.length > 3 ? "等 " + changes.length + " 地" : "") +
      "易主"
    : "初录疆域";
  x.history.push({ day: s.day, owners, caption });
  if (x.history.length > 60) x.history.splice(1, 1);
}
export function beginCentury(s: Game) {
  if (s.century) return "新政已启";
  if (!s.regional || !s.side || s.battle || s.event || s.ending)
    return "请先完成建国与当前事务";
  s.century = {
    since: s.day,
    orders: [],
    agents: [],
    agentsPaid: [],
    reports: [],
    responses: [],
    directive: null,
    drafts: s.cities.map(() => 0),
    migration: 1,
    births: 0,
    arrivals: 0,
    losses: 0,
    growth: 0,
    goals: [],
    works: [],
    people: [],
    elders: [],
    houses: clans.map((_, i) => ({
      power: 40 - i * 4,
      favor: 55,
      married: false,
      last: -1,
    })),
    culture: 30,
    fatigue: 0,
    land: 20,
    palace: 15,
    policy: reforms.map(() => 0),
    project: null,
    crisis: null,
    history: [],
    log: [],
  };
  recordBorders(s);
  note(s, "新政启用。边防只报不动，未奉诏不得越境。");
  return "";
}
export const enacted = (s: Game, k: number) => s.century?.policy[k] === 1;
export const edictActive = (s: Game) => {
  const d = s.century?.directive;
  return d && d.until > s.day ? d : null;
};
const nat = (n: number, max = 1e9) =>
  Number.isSafeInteger(n) && n >= 0 && n <= max;
export function validCentury(s: Game) {
  const x = s.century;
  if (x === undefined) return true;
  const city = (n: number) => nat(n, s.cities.length - 1),
    id = (n: number) => nat(n, s.wars.length - 1);
  const day = (n: number) => nat(n, s.day),
    pct = (n: number) => nat(n, 100),
    bool = (b: boolean) => typeof b === "boolean";
  const str = (t: string) =>
    typeof t === "string" && t.length > 0 && t.length < 240;
  const list = <T>(
    a: T[],
    n: number,
    test: (r: T) => boolean,
    unique?: (r: T) => unknown,
  ) =>
    Array.isArray(a) &&
    a.length <= n &&
    a.every(test) &&
    (!unique || new Set(a.map(unique)).size === a.length);
  if (!x || !day(x.since)) return false;
  const d = x.directive,
    p = x.project,
    e = x.crisis;
  return (
    list(
      x.orders,
      s.cities.length,
      (o) =>
        !!o &&
        city(o.hub) &&
        (o.enemy === -1 || id(o.enemy)) &&
        (o.priority === -1 || city(o.priority)) &&
        nat(o.level, 2) &&
        nat(o.keep, 1000000) &&
        nat(o.cap, 1000000) &&
        bool(o.aid) &&
        bool(o.cross) &&
        nat(o.tactic, 2),
      (o) => o.hub,
    ) &&
    list(x.agents, 5, city, (i) => i) &&
    list(
      x.agentsPaid,
      5,
      (a) => !!a && x.agents.includes(a.city) && day(a.day),
      (a) => a.city,
    ) &&
    x.agentsPaid.length === x.agents.length &&
    list(
      x.reports,
      s.cities.length,
      (r) => !!r && city(r.city) && id(r.enemy) && day(r.day) && nat(r.men),
      (r) => r.city,
    ) &&
    list(x.responses, 80, str, (k) => k) &&
    (!d
      ? d === null
      : id(d.enemy) &&
        (id(d.guard) || d.guard === -1) &&
        nat(d.cap, 1e7) &&
        nat(d.floor, 1e8) &&
        nat(d.until, s.day + 1080) &&
        bool(d.attack) &&
        day(d.last)) &&
    list(x.drafts, s.cities.length, (n) => nat(n)) &&
    x.drafts.length === s.cities.length &&
    nat(x.migration, 2) &&
    [x.births, x.arrivals, x.losses].every((n) => nat(n)) &&
    Number.isSafeInteger(x.growth) &&
    list(
      x.goals,
      s.wars.length,
      (g) =>
        !!g &&
        id(g.id) &&
        nat(g.way, 3) &&
        (g.target === -1 || id(g.target)) &&
        day(g.since),
      (g) => g.id,
    ) &&
    list(
      x.works,
      4 * s.cities.length,
      (w) => !!w && city(w.city) && nat(w.k, 3) && nat(w.due, s.day + 90),
      (w) => w.city + "/" + w.k,
    ) &&
    list(
      x.people,
      120,
      (r) =>
        !!r &&
        str(r.name) &&
        Number.isSafeInteger(r.born) &&
        r.born >= x.since - 7200 &&
        r.born <= s.day &&
        nat(r.family, 3) &&
        bool(r.military) &&
        pct(r.training) &&
        (r.last === -1 || day(r.last)) &&
        nat(r.life, 90) &&
        r.life >= 60 &&
        (r.service === -1 || city(r.service)),
      (r) => r.name,
    ) &&
    list(
      x.elders,
      600,
      (r) =>
        !!r &&
        str(r.name) &&
        Number.isSafeInteger(r.born) &&
        r.born >= x.since - 360 * 70 &&
        r.born <= s.day &&
        nat(r.ill, s.day + 90) &&
        nat(r.retired, s.day) &&
        nat(r.death, s.day),
      (r) => r.name,
    ) &&
    list(
      x.houses,
      4,
      (h) =>
        !!h &&
        pct(h.power) &&
        pct(h.favor) &&
        bool(h.married) &&
        (h.last === -1 || day(h.last)),
    ) &&
    x.houses.length === 4 &&
    [x.culture, x.fatigue, x.land, x.palace].every(pct) &&
    list(x.policy, 4, (n) => nat(n, 2)) &&
    x.policy.length === 4 &&
    (p === null || (!!p && nat(p.id, 3) && nat(p.due, s.day + 180))) &&
    (e === null ||
      (!!e && nat(e.kind, 4) && city(e.city) && nat(e.due, s.day + 90))) &&
    list(
      x.history,
      60,
      (h) =>
        !!h &&
        day(h.day) &&
        str(h.caption) &&
        list(h.owners, s.cities.length, id) &&
        h.owners.length === s.cities.length,
    ) &&
    x.history.length > 0 &&
    list(x.log, 50, (m) => !!m && day(m.day) && str(m.text))
  );
}
