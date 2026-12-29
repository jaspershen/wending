import {
  type Game,
  type Battle,
  type Front,
  type Legion,
  isFront,
  battleCounts,
  fieldCounts,
  sum,
  log,
  report,
  fmt,
  defendersLeft,
} from "./game.ts";
import { tableFor, distribute } from "./arms.ts";
import { demand, manifest, type Equipment } from "./arsenal.ts";

type Corps = Legion | Front;
type Banner = Legion["banner"];
const empty = () => [0, 0, 0, 0];
export const ranks = ["新兵", "熟练", "老兵", "精锐", "百战之师", "天下雄师"];
export const limits = [0, 10, 25, 45, 70, 100];
export const modes = ["接战补发", "驻地常补", "优先常补", "仅用随军"];
export const rank = (xp: number) =>
  limits.filter((n) => xp >= n * 100).length - 1;
type Entry = {
  day: number;
  place: string;
  chief: string;
  result: string;
  loss: number;
  gain: number;
  loot: string;
};
export type Roll = {
  born: number;
  target: number;
  title: string;
  chiefs: string[];
  taken: number;
  xp: number;
  veterans: number;
  exercise?: { left: number; size: number };
  gear: number[];
  mode: number;
  history: Entry[];
};
export function enlistRoll(day: number, target: number, chief: string): Roll {
  return {
    born: day,
    target,
    title: "",
    chiefs: chief ? [chief] : [],
    taken: 0,
    xp: 0,
    veterans: 0,
    gear: empty(),
    mode: 0,
    history: [],
  };
}
export function strength(a: Corps) {
  return "city" in a
    ? sum(fieldCounts(a))
    : sum(a.ours) + sum(a.pending.map((w) => w.unit.count));
}
// Old saves only recorded wins and battles. Materialize the estimate on first change.
export function profile(s: Game, a: Corps) {
  const k = a.banner!;
  if (k.roll) return k.roll;
  const r = enlistRoll(
    -1,
    Math.max(1000, strength(a)),
    s.officers[a.leader]?.name ?? "",
  );
  r.xp = Math.min(4500, k.battles * 200 + k.victories * 300);
  r.veterans = Math.min(9000, k.battles * 1000);
  return r;
}
export function record(s: Game, a: Corps) {
  return (a.banner!.roll ??= profile(s, a));
}
export function commander(s: Game, a: Corps, leader: number) {
  if (!a.banner || leader < 0) return;
  const r = record(s, a),
    name = s.officers[leader].name;
  if (r.chiefs.at(-1) !== name) r.chiefs = [...r.chiefs, name].slice(-30);
}
export const attackBonus = (xp: number) => xp / 100;
export function mixedXp(old: number, xp: number, n: number, incoming: number) {
  return Math.floor((old * xp + n * incoming) / Math.max(1, old + n));
}
export function recruits(s: Game, a: Corps, n: number, incoming = 0) {
  if (!a.banner || !n) return;
  const r = record(s, a),
    old = strength(a);
  if (r.exercise) {
    if (!old) delete r.exercise;
    else r.exercise.size = Math.min(r.exercise.size, old);
  }
  r.xp = mixedXp(old, r.xp, n, incoming);
  r.veterans = mixedXp(old, r.veterans, n, incoming >= 2500 ? 10000 : 0);
}
export function experience(s: Game, b: Battle) {
  if (!isFront(b) || !b.banner) return 0;
  let size = sum(b.ours),
    total = size * attackBonus(profile(s, b).xp);
  if (b.allied)
    for (const a of s.legions)
      if (a.wing?.joined && a.wing.main === b.banner.id) {
        const n = strength(a);
        size += n;
        total += n * attackBonus(profile(s, a).xp);
      }
  return total / Math.max(1, size);
}
export function needs(s: Game, a: Corps) {
  if ("city" in a)
    return demand(
      distribute(fieldCounts(a), a.wing?.table ?? tableFor(s, a.banner.kit)),
      false,
    );
  return demand(
    distribute(battleCounts(s, a), a.arms?.table ?? tableFor(s, a.banner?.kit)),
    a.defense,
  );
}
function ready(a: Legion, s: Game) {
  return !a.wing && a.ready <= s.day && !a.retreat;
}
export function supplementGear(s: Game, a: Legion, full: boolean) {
  const r = profile(s, a);
  return needs(s, a).map((n, i) =>
    Math.min(
      s.arsenal.stock[i],
      Math.max(
        0,
        (full ? n : Math.ceil((n * s.arsenal.rates[i]) / 100)) - r.gear[i],
      ),
    ),
  );
}
function moveGear(s: Game, a: Legion, delta: number[]) {
  const r = record(s, a);
  delta.forEach((n, i) => {
    r.gear[i] += n;
    s.arsenal.stock[i] -= n;
  });
  log(
    s,
    a.banner.name +
      (delta.some((n) => n > 0) ? "补发" : "缴回") +
      manifest(delta.map(Math.abs)) +
      "。",
  );
}
export function replenishGear(s: Game) {
  if (!s.arsenal.stock.some(Boolean)) return;
  const list = s.legions.filter(
    (a) => ready(a, s) && [1, 2].includes(a.banner.roll?.mode ?? 0),
  );
  list.sort(
    (a, b) =>
      b.banner.roll!.mode - a.banner.roll!.mode || a.banner.id - b.banner.id,
  );
  for (const a of list) {
    const add = supplementGear(s, a, false);
    if (add.some(Boolean)) moveGear(s, a, add);
  }
}
export function releaseGear(s: Game, k: Banner) {
  const r = k.roll;
  if (!r?.gear.some(Boolean)) return;
  r.gear.forEach((n, i) => (s.arsenal.stock[i] += n));
  log(s, k.name + "解编，" + manifest(r.gear) + "归库。");
  r.gear = empty();
}
type Settings = { title: string; target: number; mode: number };
export function regiment(
  s: Game,
  id: number,
  order: Settings | "补齐" | "缴回" | "余装",
) {
  const a = s.legions.find((x) => x.banner.id === id);
  if (!a || !ready(a, s) || s.event || s.ending || s.battle)
    return "请待军团驻定";
  if (s.points < 1) return "政令不足";
  const r = profile(s, a);
  if (typeof order === "string") {
    if (!["补齐", "缴回", "余装"].includes(order)) return "军令无效";
    const q = needs(s, a);
    const change =
      order === "补齐"
        ? supplementGear(s, a, true)
        : r.gear.map((n, i) => -Math.max(0, n - (order === "余装" ? q[i] : 0)));
    if (!change.some(Boolean)) return "没有可调拨的装备";
    moveGear(s, a, change);
    if (order === "缴回") record(s, a).mode = 3;
  } else {
    if (
      !order ||
      typeof order.title !== "string" ||
      order.title.trim().length > 12 ||
      !Number.isInteger(order.target) ||
      order.target < 1000 ||
      order.target > 10000000 ||
      !Number.isInteger(order.mode) ||
      !modes[order.mode]
    )
      return "请核对赐号、编制及补给方式";
    const title = order.title.trim();
    if (title === r.title && order.mode === r.mode && order.target === r.target)
      return "编制未变";
    Object.assign(record(s, a), {
      title,
      target: order.target,
      mode: order.mode,
    });
    log(
      s,
      a.banner.name +
        "核编 " +
        fmt(order.target) +
        " 人，" +
        modes[order.mode] +
        (title ? "，赐号「" + title + "」" : "") +
        "。",
    );
  }
  s.points--;
  return "";
}
// Stock already carried by a formation is distinct from a one-battle issue.
export function carried(s: Game, b: Battle) {
  const held = empty();
  if (isFront(b) && b.banner) {
    const add = (a: Corps) => {
      const g = a.banner?.roll?.gear;
      if (!g) return;
      needs(s, a).forEach((n, i) => (held[i] += Math.min(g[i], n)));
    };
    add(b);
    if (b.allied)
      for (const a of s.legions)
        if (a.wing?.joined && a.wing.main === b.banner.id) add(a);
  }
  return held;
}
export function fitted(
  s: Game,
  b: Battle,
  load?: Equipment,
): Equipment | undefined {
  const held = carried(s, b);
  if (!held.some(Boolean)) return load;
  const issued = held.map((n, i) => n + (load?.issued[i] ?? 0));
  return { issued, required: issued, tech: load?.tech ?? s.arsenal.tech };
}
export function settleCorps(
  s: Game,
  a: Corps,
  b: Battle,
  result: string,
  initial: number,
  issued = empty(),
) {
  const k = a.banner!,
    r = record(s, a),
    win = result === "大捷",
    wing = a !== b;
  issued.forEach((n, i) => (r.gear[i] += n));
  if (!b.duration) return;
  const left = wing ? strength(a) : sum(b.ours),
    loss = Math.max(0, initial - left);
  const wear = win ? 5 : 15;
  // Unused siege equipment stays packed on defensive missions.
  const lost = r.gear.map((n, i) =>
    b.defense && i === 2 ? 0 : Math.ceil((n * wear) / 100),
  );
  const spoils = empty();
  if (win && !wing && left) {
    const defeated = Math.max(0, b.foes - defendersLeft(b));
    spoils[0] = Math.floor(defeated / 40);
    spoils[1] = Math.floor(defeated / 50);
    spoils[3] = Math.floor(defeated / 80);
  }
  const required = needs(s, a);
  r.gear = r.gear.map((n, i) => {
    const kept = n - lost[i],
      add = Math.min(spoils[i], Math.max(0, required[i] - kept));
    s.arsenal.stock[i] += spoils[i] - add;
    return kept + add;
  });
  const old = rank(r.xp),
    before = r.xp;
  if (left) {
    const gain = win
      ? 600 + Math.min(400, b.duration * 20)
      : result === "撤军"
        ? 0
        : 200;
    const survivors = left / Math.max(1, strength(a));
    r.xp = Math.min(10000, r.xp + Math.floor(gain * survivors));
    if (gain)
      r.veterans = Math.min(
        10000,
        r.veterans + Math.ceil((10000 - r.veterans) * 0.3 * survivors),
      );
  } else if (!strength(a)) {
    delete r.exercise;
    r.xp = 0;
    r.veterans = 0;
  }
  if (win && !wing && !b.defense && !b.clash) r.taken++;
  const place = s.cities[b.target].name + (b.clash ? "城外决战" : "");
  const loot = manifest(spoils);
  r.history.unshift({
    day: s.day,
    place,
    chief: s.officers[a.leader]?.name ?? "缺位",
    result,
    loss,
    gain: r.xp - before,
    loot,
  });
  r.history.length = Math.min(r.history.length, 30);
  const up = rank(r.xp) > old;
  const text =
    k.name +
    " · " +
    place +
    result +
    (up ? "，晋为" + ranks[rank(r.xp)] : "") +
    (lost.some(Boolean) ? "，损耗" + manifest(lost) : "") +
    (loot ? "，缴获" + loot : "") +
    "。";
  (up ? report : log)(s, text);
}
export function validRoll(s: Game, k: Banner) {
  const r = k.roll;
  if (r === undefined) return true;
  const nat = (n: number, max = 1e8) =>
    Number.isSafeInteger(n) && n >= 0 && n <= max;
  const str = (v: string, max = 64) =>
    typeof v === "string" && v.length > 0 && v.length <= max;
  return (
    !!r &&
    (r.born === -1 || nat(r.born, s.day)) &&
    nat(r.target, 1e7) &&
    r.target >= 1000 &&
    typeof r.title === "string" &&
    r.title.length <= 12 &&
    nat(r.mode, 3) &&
    nat(r.taken) &&
    nat(r.xp, 10000) &&
    (r.exercise === undefined ||
      (!!r.exercise &&
        nat(r.exercise.left, 10) &&
        r.exercise.left > 0 &&
        nat(r.exercise.size, 1e8) &&
        r.exercise.size > 0)) &&
    nat(r.veterans, 10000) &&
    Array.isArray(r.chiefs) &&
    r.chiefs.length <= 30 &&
    r.chiefs.every((v) => str(v)) &&
    Array.isArray(r.gear) &&
    r.gear.length === 4 &&
    r.gear.every((n) => nat(n)) &&
    Array.isArray(r.history) &&
    r.history.length <= 30 &&
    r.history.every(
      (e, i) =>
        e &&
        nat(e.day, i ? r.history[i - 1].day : s.day) &&
        e.day >= r.born &&
        str(e.place) &&
        str(e.chief) &&
        ["大捷", "败退", "撤军"].includes(e.result) &&
        typeof e.gain === "number" &&
        nat(Math.abs(e.gain), 10000) &&
        nat(e.loss) &&
        typeof e.loot === "string" &&
        e.loot.length <= 240,
    )
  );
}
