import {
  type Front,
  type Game,
  sum,
  fmt,
  report,
  defendersLeft,
  stage,
  isAid,
  moveCount,
  pendingCount,
} from "./game.ts";
import { demand } from "./supply.ts";

export type Rules = {
  interval: number;
  loss: number;
  spirit: number;
  days: number;
};
export type Watch = { rules: Rules; last: number; flags: number };
export const standard: Rules = { interval: 5, loss: 30, spirit: 35, days: 2 };
export const choices = {
  interval: [0, 3, 5, 10],
  loss: [10, 20, 30, 40, 50],
  spirit: [20, 30, 35, 40, 50],
  days: [1, 2, 3, 5],
};
const types = ["告急", "定报", "军令", "结报"] as const;
type Entry = {
  day: number;
  city: string;
  kind: (typeof types)[number];
  unit: string;
  text: string;
};
export function newDesk() {
  return { defaults: null as Rules | null, entries: [] as Entry[], unread: 0 };
}
const nat = (v: number) => Number.isSafeInteger(v) && v >= 0;
const validRules = (r: Rules) =>
  !!r &&
  (Object.keys(choices) as (keyof Rules)[]).every((k) =>
    choices[k].includes(r[k]),
  );
export function validWatch(s: Game, b: Front) {
  const w = b.watch;
  return (
    w === undefined ||
    (!!w &&
      !b.defense &&
      !b.outcome &&
      validRules(w.rules) &&
      nat(w.flags) &&
      w.flags < 8 &&
      nat(w.last) &&
      w.last >= b.departed &&
      w.last <= s.day)
  );
}
export function validDesk(s: Game) {
  const d = s.desk;
  return (
    !!d &&
    (d.defaults === null || validRules(d.defaults)) &&
    Array.isArray(d.entries) &&
    d.entries.length <= 60 &&
    nat(d.unread) &&
    d.unread <= d.entries.length &&
    d.entries.every(
      (e, i) =>
        e &&
        nat(e.day) &&
        e.day <= (i ? d.entries[i - 1].day : s.day) &&
        s.cities.some((c) => c.id === e.city) &&
        types.includes(e.kind) &&
        [e.unit, e.text].every(
          (t) => typeof t === "string" && t.length > 0 && t.length <= 300,
        ),
    )
  );
}
export function observe(s: Game, b: Front, rules = b.watch?.rules ?? standard) {
  const initial =
    b.start +
    (b.jointStart ?? 0) +
    sum(
      s.legions
        .filter((a) => a.wing?.joined && a.wing.main === b.banner?.id)
        .map((a) => a.wing!.initial),
    );
  const troops = sum(b.ours) + (b.allied ?? 0),
    lost = Math.max(0, initial - troops),
    percent = Math.floor((100 * lost) / Math.max(1, initial));
  const food = b.train
    ? Math.floor(b.train.stock / Math.max(1, demand(b)))
    : null;
  const incoming = s.moves.filter((m) => isAid(m) && m.target === b.target);
  const pending = pendingCount(b),
    aid = sum(incoming.map(moveCount));
  const flags =
    (percent >= rules.loss ? 1 : 0) |
    (b.morale <= rules.spirit ? 2 : 0) |
    (food !== null && food <= rules.days ? 4 : 0);
  const alarms = [
    percent >= rules.loss ? "折损 " + percent + "%" : "",
    b.morale <= rules.spirit ? "士气 " + b.morale : "",
    food !== null && food <= rules.days
      ? b.train?.stock
        ? "营粮约 " + food + " 日"
        : "营粮已空"
      : "",
  ];
  const status =
    stage(s, b) +
    "，我军 " +
    fmt(troops) +
    "，折损 " +
    fmt(lost) +
    "，士气 " +
    b.morale +
    "，敌军 " +
    fmt(defendersLeft(b)) +
    (food === null ? "" : "，营粮约 " + food + " 日") +
    (aid + pending ? "，另有 " + fmt(aid + pending) + " 人未到" : "");
  return { troops, lost, percent, food, pending, aid, flags, alarms, status };
}
export function recordDesk(
  s: Game,
  b: Front,
  kind: Entry["kind"],
  text: string,
) {
  const d = s.desk;
  d.entries.unshift({
    day: s.day,
    city: s.cities[b.target].id,
    kind,
    unit: (b.banner?.name ?? "行营") + " · " + s.officers[b.leader].name,
    text,
  });
  d.entries.length = Math.min(60, d.entries.length);
  if (kind !== "军令") d.unread = Math.min(d.entries.length, d.unread + 1);
}
export function beginWatch(s: Game, b: Front, rules: Rules | null) {
  if (!rules) {
    delete b.watch;
    return;
  }
  b.watch = { rules: { ...rules }, last: s.day, flags: 0 };
}
// Applying a general edict also changes the default for later expeditions.
// A single-front override ends when this campaign leaves the field.
export function configure(s: Game, target: number | null, rules: Rules | null) {
  if (s.battle || s.event || s.ending) return "请先处理当前事务";
  if (rules !== null && !validRules(rules)) return "请核对督战条件";
  if (target === null) {
    s.desk.defaults = rules && { ...rules };
    for (const b of s.fronts) beginWatch(s, b, rules);
  } else {
    const b = s.fronts.find((f) => f.target === target);
    if (!b) return "该战事已结束";
    beginWatch(s, b, rules);
  }
  return "";
}
export function inspectFronts(s: Game) {
  for (const b of s.fronts) {
    const w = b.watch;
    if (!w || b.outcome) continue;
    const p = observe(s, b),
      raised = p.flags & ~w.flags;
    w.flags = p.flags;
    const due = w.rules.interval > 0 && s.day - w.last >= w.rules.interval;
    if (!raised && !due) continue;
    const kind = raised ? "告急" : "定报";
    const issue = p.alarms.filter((_, i) => raised & (1 << i)).join("、");
    const text = (issue ? issue + "。" : "") + p.status + "。";
    recordDesk(s, b, kind, text);
    report(
      s,
      "督战" +
        kind +
        " · " +
        s.cities[b.target].name +
        " · " +
        (issue || p.status) +
        "。",
    );
    w.last = s.day;
  }
}
export function endWatch(s: Game, b: Front) {
  if (!b.watch) return;
  const q = observe(s, b);
  recordDesk(
    s,
    b,
    "结报",
    (b.outcome || "撤离战场") +
      " · 历时 " +
      (s.day - b.departed) +
      " 日，折损 " +
      fmt(q.lost) +
      " 人，余部 " +
      fmt(q.troops + q.pending) +
      " 人，耗粮 " +
      fmt(b.spent) +
      " 石。",
  );
  delete b.watch;
}
