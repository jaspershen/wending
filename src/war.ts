import { onAlliedBattle } from "./coalition.ts";
import { type Budget, validBudget } from "./war-budget.ts";
import { frontier as frontierCourt, hetao } from "./frontier.ts";
import { type Batch, registerCaptives, validBatches } from "./prisoners.ts";
import { modifiers } from "./foreign-state.ts";
import { enemyField } from "./invasions.ts";
import {
  treatyCost,
  heldBy,
  validCaptives,
  type Hostage,
} from "./captivity.ts";
import { capture, detained, domestic, rebelRealm } from "./command.ts";
export { detained };
import type { Game, Battle } from "./game.ts";
import { roads, seats } from "./prefectures.ts";

export type Terms = {
  returnAll?: boolean;
  cash: number;
  take: number[];
  give: number[];
  days: number;
};
export const whitePeace = (): Terms => ({
  cash: 0,
  take: [],
  give: [],
  days: 60,
});
export type Conflict = {
  budget?: Budget;
  court: CourtFall[];
  ruling: "" | "安置京师" | "准予归隐";
  enemy: number;
  started: number;
  partial: boolean;
  initial: number;
  ended: number;
  result: "" | "议和" | "攻灭" | "受降" | "他国吞并" | "失国";
  envoy: "" | "求和" | "投降";
  notice: boolean;
  next: number;
  terms: Terms;
  initiator: "" | "我方" | "敌方";
  wins: number;
  defeats: number;
  retreats: number;
  ours: number;
  theirs: number;
  gained: number[];
  lost: number[];
  loot: number;
  grain: number;
  spent: number;
  expense: number;
  prisoners: number;
  batches?: Batch[];
  enlisted: number;
  freed: number;
  captives: Hostage[];
  generals: {
    id: number;
    retry?: number;
    action: "转投" | "待处置" | "收编" | "释放" | "交换" | "处决" | "流放";
  }[];
};
export function begin(
  enemy: number,
  started: number,
  initial: number,
  partial = false,
): Conflict {
  return {
    court: [],
    ruling: "",
    enemy,
    started,
    initial,
    partial,
    ended: -1,
    result: "",
    envoy: "",
    notice: false,
    next: started + 30,
    terms: whitePeace(),
    initiator: "",
    wins: 0,
    defeats: 0,
    retreats: 0,
    ours: 0,
    theirs: 0,
    gained: [],
    lost: [],
    loot: 0,
    grain: 0,
    spent: 0,
    expense: 0,
    prisoners: 0,
    batches: [],
    enlisted: 0,
    freed: 0,
    captives: [],
    generals: [],
  };
}
export const ongoing = (s: Game, enemy: number) =>
  s.conflicts.find((w) => w.enemy === enemy && !w.result);
export function theater(s: Game, enemy: number) {
  const old = ongoing(s, enemy);
  if (old) return old;
  const w = begin(
    enemy,
    s.day,
    s.cities.filter((c) => c.owner === enemy).length,
  );
  s.conflicts.push(w);
  return w;
}
export const remaining = (w: Conflict) => w.prisoners - w.freed - w.enlisted;
export const pending = (w: Conflict) =>
  needsRuling(w) ||
  w.captives.some((p) => !p.method) ||
  remaining(w) > 0 ||
  w.generals.some((g) => g.action === "待处置");
export type CourtFall = {
  level?: number;
  city: number;
  day: number;
  escape: number;
  force: number;
};
export const capturedRuler = (w: Conflict) => w.court.at(-1)?.escape === -1;
export const needsRuling = (w: Conflict) =>
  capturedRuler(w) && (w.result === "攻灭" || w.result === "受降") && !w.ruling;

// A heavy town icon survives conquest. Only the current seat houses the court.
// During a campaign an escaped ruler stays in the recorded refuge.
const primary = (s: Game, i: number, enemy: number) =>
  s.cities[i].cap &&
  (frontierCourt(enemy)
    ? frontierCourt(enemy).seat === s.cities[i].id
    : seats[i][1] === enemy) &&
  (enemy !== 2 || s.cities[i].id === "临潢府");
export function courtSeat(s: Game, enemy: number) {
  if (enemy === s.side) return s.cities.findIndex((c) => c.owner === s.side);
  const w = ongoing(s, enemy);
  const refuge = w?.court.at(-1)?.escape;
  if (
    refuge !== undefined &&
    (refuge === -1 || s.cities[refuge]?.owner === enemy)
  )
    return refuge;
  let best = -1;
  for (const [i, c] of s.cities.entries()) {
    if (c.owner !== enemy) continue;
    if (primary(s, i, enemy)) return i;
    if (best < 0 || c.pop > s.cities[best].pop) best = i;
  }
  return best;
}
export function seatTitle(s: Game, i: number) {
  if (s.cities[i].owner === 2 && s.cities[i].id === "临潢府") return "上京";
  if (s.cities[i].owner === hetao) return "牙帐";
  if (domestic(s.cities[i].owner)) return "军府";
  return s.cities[i].owner === s.side || primary(s, i, s.cities[i].owner)
    ? "京师"
    : "行都";
}
export function exits(s: Game, id: number) {
  const enemy = s.cities[id].owner;
  return roads
    .flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []))
    .filter((i) => s.cities[i].owner === enemy)
    .sort((a, b) => s.cities[b].guards - s.cities[a].guards || a - b);
}
// A road can be screened by troops, but an open network needs more than a gate guard.
export function sealForce(
  s: Game,
  target: number,
  defenders: number,
  level = s.difficulty,
) {
  const roads = exits(s, target).length;
  if (!roads) return 0;
  if (!s.side || !level) return defenders;
  return (
    Math.ceil(defenders * (level === 2 ? 2 : 1.5)) +
    roads * (level === 2 ? 4000 : 2500)
  );
}
function stormCourt(s: Game, w: Conflict, b: Battle) {
  if (domestic(w.enemy) || courtSeat(s, w.enemy) !== b.target) return;
  const force = total(b.ours) + ("allied" in b ? Number(b.allied ?? 0) : 0);
  // Only troops that reached the battlefield count. A strong assault seals
  // the gates. A weaker force can still prevent escape by cutting all roads.
  const escape =
    force >= sealForce(s, b.target, b.foes, b.difficulty ?? 0)
      ? -1
      : (exits(s, b.target)[0] ?? -1);
  const fall = {
    city: b.target,
    day: s.day,
    force,
    escape,
    ...(s.side ? { level: b.difficulty ?? 0 } : {}),
  };
  w.court.push(fall);
  return fall;
}
export function courtPressure(s: Game, w: Conflict) {
  const fall = w.court.at(-1);
  const reserves =
    enemyField(s, w.enemy) +
    s.cities.reduce((n, c) => n + (c.owner === w.enemy ? c.guards : 0), 0);
  const level = s.side ? (fall?.level ?? s.difficulty) : 0;
  const limit = fall
    ? Math.floor(fall.force * (level === 2 ? 0.65 : level ? 1 : 4))
    : 0;
  const towns = s.cities.filter((c) => c.owner === w.enemy).length;
  const net = w.gained.length - w.lost.length;
  const needed = level
    ? Math.min(
        Math.max(1, w.initial - 1),
        Math.max(2, Math.ceil(w.initial * (level === 2 ? 0.5 : 0.3))),
      )
    : 0;
  const holding = level
    ? net >= needed && w.wins > w.defeats && towns <= w.initial - needed
    : true;
  return {
    reserves,
    limit,
    needed,
    net,
    holding,
    capitulate: capturedRuler(w) && reserves <= limit && holding,
  };
}

export function territory(w: Conflict, city: number, gain: boolean) {
  const add = gain ? w.gained : w.lost,
    remove = gain ? w.lost : w.gained;
  if (remove.includes(city)) remove.splice(remove.indexOf(city), 1);
  else if (!add.includes(city)) add.push(city);
}
const total = (a: number[]) => a.reduce((v, n) => v + n, 0);
export function enemyLosses(b: Battle, win: boolean) {
  const survivors = Math.min(
    b.foes,
    total(b.enemy) +
      (b.phase || b.defense || b.clash ? 0 : Math.ceil(b.foes * 0.45)),
  );
  // A rout removes soldiers from the line, but not all are casualties.
  const removed = b.foes - survivors,
    surrendered = win
      ? Math.floor(removed * ("allied" in b && b.allied ? 0.25 : 0.15))
      : 0;
  const prisoners =
    surrendered +
    (win ? (b.defense || b.clash ? Math.floor(survivors / 2) : survivors) : 0);
  return {
    loss: removed - surrendered,
    prisoners,
    returned: b.foes - (removed - surrendered) - prisoners,
  };
}
export function recordBattle(
  s: Game,
  enemy: number,
  b: Battle,
  result: string,
) {
  if (!s.wars[enemy]) return;
  const w = theater(s, enemy),
    win = result === "大捷";
  onAlliedBattle(s, enemy, b.target, win);
  w.spent += b.spent;
  w.ours += Math.max(0, b.start - total(b.ours));
  const { loss, prisoners } = enemyLosses(b, win);
  w.theirs += loss;
  registerCaptives(
    s,
    w,
    prisoners,
    b.clash ? "主力" : b.assault ? "出征军" : "守军",
    b.assault?.plan?.rank,
  );
  if (win) {
    w.wins++;
    if (b.rival) capture(s, w, b.rival);
    if (!b.defense && !b.clash) {
      territory(w, b.target, true);
      w.loot += 1500;
      w.grain += 2600;
      return stormCourt(s, w, b);
    }
  } else if (result === "败退" || b.defense) {
    w.defeats++;
    const winner = s.officers.find((o) => o.id === b.rival);
    if (winner) winner.merit++;
    if (b.defense && !b.sortie && !b.assault?.siege)
      territory(w, b.target, false);
  } else if (b.duration) w.retreats++;
}
export function leverage(s: Game, w: Conflict) {
  const cities = s.cities.filter((c) => c.owner === w.enemy);
  const net = w.gained.length - w.lost.length;
  const victory = w.wins - w.defeats;
  const margin = Math.trunc((w.theirs + w.prisoners - w.ours) / 5);
  const balance =
    (capturedRuler(w) ? 3600 : w.court.length ? 900 : 0) +
    net * 2100 +
    victory * 900 +
    Math.max(-2000, Math.min(2000, margin)) -
    w.retreats * 300;
  const ceiling = Math.min(30000, cities.length * 1500);
  const allowance = Math.max(
    -6000,
    Math.min(
      ceiling + 7000,
      balance +
        modifiers(s, w.enemy).peace +
        Math.min(w.wins || w.defeats ? 1800 : 900, (s.day - w.started) * 30) -
        900,
    ),
  );
  const territorial =
    (!s.side ||
      !(w.court.at(-1)?.level ?? s.difficulty) ||
      net >= Math.min(2, w.initial - 1)) &&
    net > 0 &&
    victory > 0 &&
    cities.length > 0 &&
    (cities.length * 3 <= w.initial ||
      (net >= 2 &&
        (!s.side ||
          (w.court.at(-1)?.level ?? s.difficulty) !== 2 ||
          cities.length * 2 <= w.initial) &&
        (w.court.length > 0 || w.gained.some((i) => primary(s, i, w.enemy))) &&
        cities.length <= Math.ceil(w.initial / 2)));
  const surrender =
    territorial || (cities.length > 0 && courtPressure(s, w).capitulate);
  return { allowance, ceiling, surrender, cities: cities.length };
}
export const price = (s: Game, i: number) =>
  s.cities[i].cap ? 6000 : 1800 + Math.floor(s.cities[i].pop / 20000) * 100;
export function border(s: Game, enemy: number, take: boolean) {
  const owner = take ? enemy : s.side,
    other = take ? s.side : enemy;
  const ids = new Set<number>();
  for (const [a, b] of roads) {
    if (s.cities[a].owner === owner && s.cities[b].owner === other) ids.add(a);
    if (s.cities[b].owner === owner && s.cities[a].owner === other) ids.add(b);
  }
  const seat = s.cities.findIndex((c) => c.owner === s.side);
  return [...ids]
    .filter(
      (i) =>
        take ||
        (i !== seat &&
          !s.legions.some((a) => a.city === i && a.banner.enemy !== enemy)),
    )
    .sort((a, b) => price(s, a) - price(s, b));
}
export function proposal(s: Game, w: Conflict): Terms {
  const { allowance, ceiling, cities } = leverage(s, w);
  const t = whitePeace();
  let cash =
    allowance < 0
      ? Math.floor(allowance / 100) * 100
      : Math.floor(allowance / 200) * 100;
  // Once several towns have changed hands, the envoy may propose a
  // border settlement in lieu of part of the indemnity.
  if (cities > 1 && cash >= 2200) {
    const town = border(s, w.enemy, true).find(
      (i) => !s.cities[i].cap && price(s, i) <= cash,
    );
    if (town !== undefined) {
      t.take.push(town);
      cash -= price(s, town);
    }
  } else if (cash <= -2400 || cash < -s.money) {
    for (const town of border(s, w.enemy, false)) {
      if (s.cities[town].cap) continue;
      t.give.push(town);
      cash = Math.min(0, cash + price(s, town));
      if (cash >= -s.money || t.give.length === 3) break;
    }
  }
  t.cash = Math.min(ceiling, cash);
  return t;
}
export function termsError(s: Game, w: Conflict, t: Terms) {
  const { allowance, ceiling, cities } = leverage(s, w);
  if (!Number.isSafeInteger(t.cash) || ![60, 90, 120].includes(t.days))
    return "请核对赔款和停战期限";
  if (t.cash < -s.money) return "我方府库不足，可调低赔款或改议割地";
  if (t.cash > ceiling) return "超出对方赔付能力";
  if (
    !Array.isArray(t.take) ||
    !Array.isArray(t.give) ||
    t.take.length >= cities
  )
    return "最后一州须通过受降或攻灭取得";
  for (const ids of [t.take, t.give]) {
    const permitted = border(s, w.enemy, ids === t.take);
    if (
      new Set(ids).size !== ids.length ||
      ids.length > 3 ||
      ids.some((i) => !permitted.includes(i))
    )
      return "只能划转双方接壤的州府，每方最多三州";
  }
  const value = (ids: number[]) => total(ids.map((i) => price(s, i)));
  if (t.returnAll !== undefined && typeof t.returnAll !== "boolean")
    return "请核对放还条款";
  if (t.returnAll && !heldBy(s, w.enemy).length) return "已无待归将领";
  const gap =
    (t.returnAll ? treatyCost(s, w.enemy) : 0) +
    t.cash +
    value(t.take) -
    value(t.give) +
    (t.days - 60) * 10 -
    allowance;
  return gap > 0
    ? "对方不接受，需再让步 " + gap.toLocaleString("en-US") + " 两或调整割地"
    : "";
}
export function validRecords(s: Game) {
  const detainedIds = new Set<number>(),
    active = new Set<number>();
  const nat = (x: number) => Number.isSafeInteger(x) && x >= 0 && x < 1e10;
  const list = (a: number[]) =>
    Array.isArray(a) &&
    new Set(a).size === a.length &&
    a.every((i) => nat(i) && s.cities[i]);
  if (!Array.isArray(s.conflicts)) return false;
  for (const w of s.conflicts) {
    if (
      !w ||
      !validBudget(s, w) ||
      !nat(w.enemy) ||
      w.enemy >= s.wars.length ||
      typeof w.notice !== "boolean" ||
      typeof w.partial !== "boolean" ||
      ![
        w.started,
        w.initial,
        w.next,
        w.wins,
        w.defeats,
        w.retreats,
        w.ours,
        w.theirs,
        w.loot,
        w.grain,
        w.spent,
        w.expense,
        w.prisoners,
        w.freed,
        w.enlisted,
      ].every(nat) ||
      w.started > s.day ||
      remaining(w) < 0 ||
      (w.batches !== undefined && !validBatches(w.batches, remaining(w))) ||
      !["", "议和", "受降", "攻灭", "他国吞并", "失国"].includes(w.result) ||
      !["", "求和", "投降"].includes(w.envoy) ||
      !["", "我方", "敌方"].includes(w.initiator) ||
      !list(w.gained) ||
      !list(w.lost) ||
      w.gained.some((i) => w.lost.includes(i)) ||
      !Array.isArray(w.generals)
    )
      return false;
    if (
      !Array.isArray(w.court) ||
      !["", "安置京师", "准予归隐"].includes(w.ruling)
    )
      return false;
    let last = w.started;
    for (const [i, f] of w.court.entries()) {
      if (
        !f ||
        !nat(f.city) ||
        !s.cities[f.city] ||
        !nat(f.day) ||
        f.day < last ||
        f.day > (w.result ? w.ended : s.day) ||
        !nat(f.force) ||
        (f.level !== undefined && ![0, 1, 2].includes(f.level)) ||
        (i > 0 && w.court[i - 1].escape !== f.city) ||
        (f.escape !== -1 &&
          (!nat(f.escape) ||
            !roads.some(
              (pair) =>
                pair.includes(f.city) &&
                pair.includes(f.escape) &&
                f.city !== f.escape,
            )))
      )
        return false;
      last = f.day;
    }
    if (
      w.court.length > w.wins ||
      (w.ruling &&
        (!capturedRuler(w) || !(w.result === "攻灭" || w.result === "受降")))
    )
      return false;
    if (w.result) {
      if (!nat(w.ended) || w.ended < w.started || w.ended > s.day || w.envoy)
        return false;
    } else {
      if (
        w.ended !== -1 ||
        active.has(w.enemy) ||
        !s.wars[w.enemy] ||
        (w.notice && !w.envoy)
      )
        return false;
      active.add(w.enemy);
    }
    const t = w.terms;
    if (
      !t ||
      (t.returnAll !== undefined && typeof t.returnAll !== "boolean") ||
      typeof t.cash !== "number" ||
      !nat(Math.abs(t.cash)) ||
      ![60, 90, 120].includes(t.days) ||
      !list(t.take) ||
      !list(t.give) ||
      t.take.length > 3 ||
      t.give.length > 3 ||
      t.take.some((i) => t.give.includes(i))
    )
      return false;
    const seen = new Set<number>();
    for (const g of w.generals) {
      if (
        !g ||
        !nat(g.id) ||
        !g.id ||
        !s.officers[g.id] ||
        seen.has(g.id) ||
        ((g.action === "处决" || g.action === "流放") &&
          (!w.result ||
            w.enemy !== rebelRealm(g.id) ||
            s.officers[g.id].hired)) ||
        !["收编", "释放", "待处置", "交换", "转投", "处决", "流放"].includes(
          g.action,
        )
      )
        return false;
      // A previously recruited officer can be taken again after switching sides.
      if (g.action === "转投") continue;
      seen.add(g.id);
      if (g.action === "待处置") {
        if (detainedIds.has(g.id) || s.officers[g.id].hired) return false;
        detainedIds.add(g.id);
      } else if (!w.result) {
        if (
          (g.action === "释放" || g.action === "交换") &&
          s.officers[g.id].hired
        )
          return false;
        if (g.action === "收编" && !s.officers[g.id].hired && s.side === 0)
          return false;
      }
    }
  }
  return validCaptives(s) && s.wars.every((war, i) => war === active.has(i));
}
