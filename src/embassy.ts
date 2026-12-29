import { envoyBonus } from "./coalition.ts";
import { type Invitation, validCalls } from "./invitations.ts";
import { patron, release, submitToSong } from "./patronage.ts";
import { charter, newTies, validTies, type Ties } from "./vassal-state.ts";
import { clientDay, withdraw } from "./vassals.ts";
import { realmName } from "./foreign.ts";
import { modifiers } from "./foreign-state.ts";
import { record as inscribe } from "./annals.ts";
import { cash as postCash } from "./accounts.ts";
import {
  capital,
  clamp,
  date,
  declareWar,
  factions,
  fmt,
  log,
  roads,
  totalArmy,
  travel,
  type Game,
} from "./game.ts";
import { prestige, rulerHeld } from "./captivity.ts";
import { courtSeat } from "./war.ts";
import { domestic } from "./command.ts";
import { joinWar, breakPact, relation } from "./world.ts";

export const mandates = [
  "缔结同盟",
  "联合出兵",
  "招为附庸",
  "威逼纳款",
  "离间盟国",
  "策反附庸",
] as const;
type Kind = (typeof mandates)[number];
export type Request = {
  kind: Kind;
  realm: number;
  other: number;
  gift: boolean;
};
type Envoy = Request & {
  sent: number;
  due: number;
  chance: number;
  roll: number;
};
export type Bond = {
  ties?: Ties;
  realm: number;
  kind: "盟友" | "附庸";
  since: number;
  until: number;
};
type Receipt = { day: number; text: string };
export function newEmbassy() {
  return {
    ...({} as { calls?: Invitation[] }),
    pacts: [] as Bond[],
    missions: [] as Envoy[],
    news: [] as Receipt[],
    unread: 0,
    paidOn: -1,
    received: 0,
  };
}
export const bond = (s: Game, i: number) =>
  s.embassy.pacts.find((p) => p.realm === i && p.until > s.day);
const state = (s: Game, i: number) =>
  Number.isInteger(i) &&
  i >= 0 &&
  !domestic(i) &&
  i < s.wars.length &&
  i !== s.side &&
  s.cities.some((c) => c.owner === i);
export function courts(s: Game) {
  return factions.flatMap((_, i) => (state(s, i) ? [i] : []));
}
const adjacent = (s: Game, i: number, j: number) =>
  roads.some(([a, b]) => {
    const x = s.cities[a].owner,
      y = s.cities[b].owner;
    return (x === i && y === j) || (x === j && y === i);
  });
export function partners(s: Game, i: number, kind: Kind) {
  if (kind === "策反附庸") {
    const p = patron(s, i);
    return p ? [p.a] : [];
  }
  if (kind === "联合出兵")
    return courts(s).filter(
      (j) => s.wars[j] && i !== j && adjacent(s, i, j) && !relation(s, i, j),
    );
  if (kind === "离间盟国")
    return courts(s).filter(
      (j) => i !== j && relation(s, i, j)?.kind === "结盟",
    );
  return [-1];
}
export const tribute = (s: Game, i: number) =>
  Math.floor(
    (Math.min(500, 40 * s.cities.filter((c) => c.owner === i).length) *
      (charter(s, i)?.ties?.rate ?? 100)) /
      100,
  );
export function expectedTribute(s: Game) {
  const next = s.day + 30 - (s.day % 30);
  return s.embassy.pacts.reduce(
    (n, p) =>
      n + (p.kind === "附庸" && p.until >= next ? tribute(s, p.realm) : 0),
    0,
  );
}
function obstacles(s: Game, r: Request) {
  const { realm: i, kind, other } = r,
    p = bond(s, i);
  if (!state(s, i) || rulerHeld(s, i)) return "对方朝廷已不在位";
  if (
    !mandates.includes(kind) ||
    typeof r.gift !== "boolean" ||
    !Number.isInteger(other)
  )
    return "国书有误";
  if (kind === "策反附庸")
    return patron(s, i)?.a === other ? "" : "该国已无此宗主";
  if (kind === "招为附庸" && patron(s, i))
    return "须先派使节策反附庸，解除原约";
  if (kind === "离间盟国")
    return partners(s, i, kind).includes(other)
      ? ""
      : "该国没有可离间的列国盟约";
  if (s.wars[i]) return "双方正交战，请先议和";
  if (kind === "联合出兵") {
    if (!p) return "须先结盟或收为附庸";
    if (!partners(s, i, kind).includes(other))
      return "需有与该国接壤的我方敌国，且两国之间没有盟约、停战或交战";
    return "";
  }
  if (other !== -1) return "国书有误";
  if (kind === "缔结同盟" && p) return "已有盟约或附庸之约";
  if (kind === "招为附庸" && p?.kind === "附庸") return "已向我朝称臣";
  if (
    kind === "威逼纳款" &&
    (s.truce[i] > s.day || p || !adjacent(s, i, s.side))
  )
    return "只能向没有条约的相邻国家施压";
  return "";
}
export function proposal(s: Game, r: Request) {
  const i = r.realm,
    k = r.kind,
    p = bond(s, i);
  const seat = state(s, i) ? courtSeat(s, i) : -1;
  const days =
    seat < 0 || capital(s) < 0 ? 0 : clamp(travel(capital(s), seat) + 2, 3, 18);
  const fee =
    ([400, 300, 600, 100, 550, 800][mandates.indexOf(k)] ?? 0) +
    (r.gift ? 600 : 0);
  const force = s.cities.reduce(
    (n, c) => n + (c.owner === i ? c.guards : 0),
    0,
  );
  const ratio = totalArmy(s) / Math.max(1, force);
  const edge = clamp(Math.round(Math.log2(Math.max(0.1, ratio)) * 9), -25, 28);
  const base =
    k === "策反附庸"
      ? 55 - Math.floor((patron(s, i)?.trust ?? 100) * 0.65)
      : k === "缔结同盟"
        ? 57
        : k === "联合出兵"
          ? 61
          : k === "招为附庸"
            ? 16
            : k === "威逼纳款"
              ? 29
              : 38;
  const backing = (k === "招为附庸" && p ? 16 : 0) + (r.gift ? 18 : 0);
  const chance =
    k === "联合出兵" && p?.kind === "附庸"
      ? 100
      : clamp(
          base +
            edge +
            modifiers(s, i).envoy +
            envoyBonus(s) +
            Math.round((s.glory - prestige(s, i)) * 0.5) +
            backing,
          5,
          95,
        );
  const z = s.embassy;
  const error =
    obstacles(s, r) ||
    (s.battle || s.event || s.ending
      ? "请先处理当前事务"
      : !days
        ? "暂无可达朝廷"
        : z.missions.some((m) => m.realm === i)
          ? "已有使节赴该国"
          : z.missions.length >= 2
            ? "两路使节均已出发"
            : s.points < 1
              ? "本旬政令已用尽"
              : s.money < fee
                ? "库银不足"
                : "");
  return { chance, fee, days, force, error };
}
export const subject = (s: Game, r: Request) =>
  realmName(s, r.realm) +
  " · " +
  r.kind +
  (r.other >= 0 ? " · " + realmName(s, r.other) : "");
export function sendEnvoy(s: Game, r: Request, random = Math.random) {
  const q = proposal(s, r);
  if (q.error) return q.error;
  const roll = Math.floor(random() * 100);
  if (!Number.isInteger(roll) || roll < 0 || roll >= 100)
    return "请重新拟定国书";
  postCash(s, "外交军情", q.fee);
  s.points--;
  s.embassy.missions.push({
    ...r,
    sent: s.day,
    due: s.day + q.days,
    chance: q.chance,
    roll,
  });
  log(
    s,
    "遣使 · " +
      subject(s, r) +
      "，支出 " +
      fmt(q.fee) +
      " 两，预计" +
      date(s.day + q.days) +
      "回报。",
  );
  return "";
}
export function record(s: Game, text: string) {
  inscribe(s, "列国", text);
  const z = s.embassy;
  z.news.unshift({ day: s.day, text });
  z.news.length = Math.min(40, z.news.length);
  z.unread = Math.min(z.news.length, z.unread + 1);
  log(s, "使节 · " + text);
}
function resolve(s: Game, r: Envoy) {
  const { kind: k, realm: i } = r;
  const invalid = obstacles(s, r);
  if (invalid) return "局势已变，撤回国书。" + invalid + "，使费不退。";
  if (r.roll >= r.chance) {
    if (k === "威逼纳款") {
      s.glory = clamp(s.glory - 5);
      declareWar(s, i);
      return "拒绝纳款，双方开战，声望 −5。";
    }
    if (k === "离间盟国" || k === "策反附庸") {
      s.glory = clamp(s.glory - 3);
      return (
        "密议泄露，" + (k === "策反附庸" ? "策反" : "离间") + "失败，声望 −3。"
      );
    }
    return "对方拒绝国书。";
  }
  if (k === "策反附庸") {
    release(s, patron(s, i)!, "我朝遣使策反成功");
    return "已解除宗藩之约，原两国停战九十日。与我朝无战事时可另行招抚。";
  }
  if (k === "联合出兵") {
    joinWar(s, i, r.other);
    return "应约参战。下月起由两国自行调兵交锋，所取州城归攻方。";
  }
  if (k === "离间盟国") {
    breakPact(s, i, r.other);
    return "两国解除盟约，不再依约互援。";
  }
  if (k === "威逼纳款") {
    postCash(s, "外交收入", 900);
    s.truce[i] = s.day + 90;
    return "缴纳 900 两，互不侵犯 90 日。";
  }
  const client = k === "招为附庸";
  signPact(s, i, client);
  return client
    ? "称臣 360 日，次月起按所辖州数纳贡。"
    : "同盟 180 日，互不侵犯，可邀其共同出兵。";
}
export function signPact(s: Game, i: number, client: boolean) {
  const term = client ? 360 : 180;
  if (client) submitToSong(s, i);
  s.truce[i] = Math.max(s.day + term, s.truce[i]);
  const z = s.embassy;
  z.pacts = z.pacts.filter((p) => p.realm !== i);
  z.pacts.push({
    realm: i,
    kind: client ? "附庸" : "盟友",
    ...(client ? { ties: newTies() } : {}),
    since: s.day,
    until: s.day + term,
  });
}
export function prunePacts(s: Game) {
  s.embassy.pacts = s.embassy.pacts.filter((p) => {
    const guard = p.ties?.guard;
    if (guard && s.cities[guard.seat].owner !== p.realm)
      withdraw(s, p, "驻地失守");
    if (!state(s, p.realm)) {
      record(s, realmName(s, p.realm) + "已失国，旧约终止。");
      return false;
    }
    return true;
  });
}
export function embassyTurn(s: Game) {
  const z = s.embassy;
  prunePacts(s);
  // Settle the previous month before admitting new clients. An agreement
  // ending on a tax day includes that final payment.
  if (s.day > 0 && s.day % 30 === 0 && z.paidOn !== s.day) {
    z.received = 0;
    z.paidOn = s.day;
    for (const p of z.pacts)
      if (p.kind === "附庸" && p.since < s.day && p.until >= s.day) {
        const n = tribute(s, p.realm);
        postCash(s, "朝贡", n);
        z.received += n;
        (p.ties ??= newTies()).paid += n;
        log(s, realmName(s, p.realm) + "进贡 " + fmt(n) + " 两。");
      }
  }
  for (const p of z.pacts) {
    if (p.until <= s.day) {
      withdraw(s, p, "约期届满");
      record(s, realmName(s, p.realm) + " · " + p.kind + "之约期满。");
    } else clientDay(s, p);
  }
  z.pacts = z.pacts.filter((p) => p.until > s.day);
  for (const r of z.missions)
    if (r.due <= s.day) record(s, subject(s, r) + " · " + resolve(s, r));
  z.missions = z.missions.filter((r) => r.due > s.day);
}
export function validEmbassy(s: Game) {
  const z = s.embassy,
    nat = (n: number) => Number.isSafeInteger(n) && n >= 0;
  const foreign = (i: number) =>
    nat(i) && !domestic(i) && i < s.wars.length && i !== s.side;
  const unique = (list: { realm: number }[]) =>
    new Set(list.map((r) => r.realm)).size === list.length;
  return (
    !!z &&
    validCalls(s) &&
    Array.isArray(z.pacts) &&
    z.pacts.length < s.wars.length &&
    z.pacts.every(
      (p) =>
        p &&
        foreign(p.realm) &&
        state(s, p.realm) &&
        !s.wars[p.realm] &&
        nat(p.since) &&
        p.since <= s.day &&
        ["盟友", "附庸"].includes(p.kind) &&
        (p.ties === undefined ||
          (p.kind === "附庸" && validTies(s, p.ties, p.since, p.realm))) &&
        p.until ===
          p.since +
            (p.kind === "盟友" ? 180 : 360 * (1 + (p.ties?.renewals ?? 0))) &&
        p.until > s.day &&
        s.truce[p.realm] >= p.until,
    ) &&
    unique(z.pacts) &&
    Array.isArray(z.missions) &&
    z.missions.length <= 2 &&
    z.missions.every(
      (r) =>
        r &&
        foreign(r.realm) &&
        mandates.includes(r.kind) &&
        typeof r.gift === "boolean" &&
        (r.kind === "联合出兵" || r.kind === "离间盟国" || r.kind === "策反附庸"
          ? foreign(r.other) && r.other !== r.realm
          : r.other === -1) &&
        nat(r.sent) &&
        r.sent <= s.day &&
        nat(r.due) &&
        r.due > s.day &&
        r.due >= r.sent + 3 &&
        r.due <= r.sent + 18 &&
        nat(r.roll) &&
        r.roll < 100 &&
        nat(r.chance) &&
        r.chance <= 100 &&
        r.chance > 0,
    ) &&
    unique(z.missions) &&
    Array.isArray(z.news) &&
    z.news.length <= 40 &&
    nat(z.unread) &&
    z.unread <= z.news.length &&
    z.news.every(
      (r, i) =>
        r &&
        nat(r.day) &&
        r.day <= (i ? z.news[i - 1].day : s.day) &&
        typeof r.text === "string" &&
        r.text.length > 0 &&
        r.text.length <= 240,
    ) &&
    nat(z.received) &&
    z.received <= 625 * s.wars.length &&
    (z.paidOn === -1
      ? z.received === 0
      : nat(z.paidOn) &&
        z.paidOn > 0 &&
        z.paidOn <= s.day &&
        z.paidOn % 30 === 0)
  );
}
