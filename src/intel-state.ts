import type { Game } from "./game.ts";

export const operations = [
  "刺探军情",
  "破坏粮道",
  "反间计",
  "策反敌将",
] as const;
export type Operation = (typeof operations)[number];
export type Target = { kind: Operation; enemy: number; target: string };
export type Order = Target & {
  sent: number;
  due: number;
  chance: number;
  roll: number;
};
type Dispatch = Target & {
  day: number;
  outcome: "得手" | "失手" | "撤回";
  detail: string;
};
export const slots = 3,
  duration = 30;
export const personal = (kind: Operation) =>
  kind === "反间计" || kind === "策反敌将";
export function newIntel() {
  return {
    orders: [] as Order[],
    reports: [] as Dispatch[],
    unread: 0,
    effects: [] as (Target & { until: number })[],
    alerts: [] as { enemy: number; until: number }[],
  };
}
export function activeIntel(
  s: Game,
  kind: Operation,
  enemy: number,
  target?: string,
) {
  return s.intel.effects.find(
    (x) =>
      x.enemy === enemy &&
      x.kind === kind &&
      (target === undefined || target === x.target) &&
      x.until > s.day,
  );
}
export function disrupted(s: Game, i: number) {
  const c = s.cities[i];
  return c && s.wars[c.owner] && activeIntel(s, "破坏粮道", c.owner, c.id);
}
export function validIntel(s: Game) {
  const z = s.intel;
  const nat = (n: number) => Number.isSafeInteger(n) && n >= 0;
  const foreign = (n: number) => nat(n) && n < s.wars.length;
  const subject = (r: Target) =>
    r &&
    operations.includes(r.kind) &&
    foreign(r.enemy) &&
    (personal(r.kind)
      ? s.officers.some((o, i) => i > 0 && o.id === r.target)
      : s.cities.some((c) => c.id === r.target));
  const unique = (a: Target[]) =>
    new Set(
      a.map(
        (r) =>
          r.enemy + "/" + (personal(r.kind) ? "将" : r.kind) + "/" + r.target,
      ),
    ).size === a.length;
  const expiry = (x: { enemy: number; until: number }) =>
    x &&
    foreign(x.enemy) &&
    nat(x.until) &&
    x.until > s.day &&
    x.until <= s.day + duration;
  return (
    !!z &&
    Array.isArray(z.orders) &&
    z.orders.length <= slots &&
    z.orders.every(
      (r) =>
        subject(r) &&
        nat(r.sent) &&
        r.sent <= s.day &&
        nat(r.due) &&
        r.due > s.day &&
        r.due <= r.sent + 60 &&
        nat(r.chance) &&
        r.chance >= 5 &&
        r.chance <= 95 &&
        nat(r.roll) &&
        r.roll < 100,
    ) &&
    unique(z.orders) &&
    Array.isArray(z.effects) &&
    z.effects.length <= duration * slots &&
    z.effects.every((x) => subject(x) && expiry(x) && x.kind !== "策反敌将") &&
    unique(z.effects) &&
    Array.isArray(z.alerts) &&
    z.alerts.length <= s.wars.length &&
    z.alerts.every(expiry) &&
    new Set(z.alerts.map((a) => a.enemy)).size === z.alerts.length &&
    Array.isArray(z.reports) &&
    z.reports.length <= 30 &&
    nat(z.unread) &&
    z.unread <= z.reports.length &&
    z.reports.every(
      (r) =>
        subject(r) &&
        nat(r.day) &&
        r.day <= s.day &&
        ["得手", "失手", "撤回"].includes(r.outcome) &&
        typeof r.detail === "string" &&
        r.detail.length <= 1000,
    )
  );
}
