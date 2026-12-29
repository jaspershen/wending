import { grandGoal } from "./realm-cycle.ts";
import { brief } from "./maneuvers.ts";
import {
  type Game,
  clamp,
  fmt,
  log,
  report,
  raidStrength,
  date,
} from "./game.ts";
import { court, modifiers } from "./foreign-state.ts";
import { realmName } from "./foreign.ts";
import { rulerHeld } from "./captivity.ts";
import { conflict } from "./schism-state.ts";
import { relation, joinWar } from "./world.ts";
import { domestic } from "./command.ts";
import { roads } from "./prefectures.ts";
import { ongoing } from "./war.ts";
import { mobilize, type Invasion, strengthOf } from "./invasions.ts";
import { cash } from "./accounts.ts";
import { record } from "./annals.ts";

type Member = {
  id: number;
  will: number;
  wins: number;
  spoils: number;
  loss: number;
  sent: number;
  idle: number;
};
type News = { day: number; text: string };
export function newLeague() {
  return {
    threat: 0,
    last: -1,
    cooldown: 0,
    formed: -1,
    next: -1,
    waves: 0,
    members: [] as Member[],
    envoys: [] as { id: number; until: number }[],
    news: [] as News[],
  };
}
export function changeThreat(
  s: Game,
  id: number,
  delta: number,
  reason: string,
) {
  if (s.side !== 7 || domestic(id) || s.side === id) return;
  const z = s.league,
    before = z.threat;
  z.threat = clamp(before + delta);
  if (delta > 0) z.last = s.day;
  if (before !== z.threat)
    note(
      s,
      reason +
        "，威胁 " +
        (delta > 0 ? "+" : "") +
        (z.threat - before) +
        "，现为 " +
        z.threat +
        "。",
      false,
    );
}
function note(s: Game, text: string, urgent = true) {
  const history = s.league.news;
  history.unshift({ day: s.day, text });
  history.length = Math.min(48, history.length);
  if (urgent) {
    record(s, "列国", text);
    report(s, "合纵连横 · " + text);
  } else log(s, "合纵连横 · " + text);
}
export const threshold = 60;
export const member = (s: Game, id: number) =>
  s.league.members.find((m) => m.id === id);
export const participants = (s: Game) =>
  s.foreign.courts.filter((c) => s.cities.some((t) => t.owner === c.id));
const adjacent = (s: Game, id: number, other: number) =>
  roads.some(([i, j]) => {
    const a = s.cities[i].owner,
      b = s.cities[j].owner;
    return (a === id && b === other) || (b === id && a === other);
  });
function obstacle(s: Game, id: number) {
  if (!s.cities.some((c) => c.owner === id)) return "失国";
  if (s.truce[id] > s.day) return "与宋有约";
  if (rulerHeld(s, id)) return "国主被俘";
  if (conflict(s, id) || court(s, id)?.crisis) return "内乱";
  if (!adjacent(s, id, s.side)) return "不接壤";
  return "";
}
export function position(s: Game, id: number) {
  const c = court(s, id)!;
  const will = clamp(
    55 +
      10 * modifiers(s, id).aggression +
      (grandGoal(s, id)?.way === 3 ? 14 : 0) +
      (s.wars[id] ? 10 : 0) -
      c.favor +
      Math.floor((s.league.threat - threshold) / 3),
  );
  return {
    will,
    reason:
      obstacle(s, id) || (c.favor >= 15 ? "亲宋" : will < 40 ? "无意参盟" : ""),
  };
}
// A captured prefecture counts for more than a field victory.
function spoils(s: Game, id: number) {
  const w = ongoing(s, id);
  return w ? w.defeats + 2 * w.lost.length : 0;
}
function rollCall(s: Game) {
  const z = s.league;
  if (
    z.threat < threshold ||
    s.day < z.cooldown ||
    s.invasions.length ||
    s.battle ||
    s.defenses.length
  )
    return;
  const candidates = participants(s)
    .map(({ id }) => ({
      id,
      ...position(s, id),
      army: s.cities.reduce((n, c) => n + (c.owner === id ? c.guards : 0), 0),
    }))
    .filter((c) => !c.reason && c.army >= 2000)
    .sort((a, b) => b.will - a.will || b.army - a.army);
  const list: Member[] = [];
  for (const { id, will } of candidates) {
    if (list.some((m) => relation(s, id, m.id)?.kind === "交战")) continue;
    const w = ongoing(s, id);
    list.push({
      id,
      will,
      wins: w?.wins ?? 0,
      spoils: spoils(s, id),
      loss: w?.theirs ?? 0,
      sent: 0,
      idle: 0,
    });
    if (list.length === s.difficulty + 2) break;
  }
  if (list.length < 2) return;
  z.formed = s.day;
  z.next = s.day + 20;
  z.members = list;
  z.waves = 0;
  note(
    s,
    realmName(s, list[0].id) +
      "主盟，" +
      list
        .slice(1)
        .map((m) => realmName(s, m.id))
        .join("、") +
      "响应。预计" +
      date(z.next) +
      "出兵。可在「外交 → 合纵连横」拆盟。",
  );
}
function disband(s: Game, why: string) {
  const z = s.league;
  const atWar = z.members.some((m) => s.wars[m.id]);
  z.members = [];
  z.formed = z.next = -1;
  z.cooldown = s.day + 120;
  z.waves = 0;
  note(
    s,
    why +
      "，反宋联盟瓦解。" +
      (atWar ? "在途军团和各国战事仍须分别处置。" : ""),
  );
}
function leave(s: Game, id: number, why: string, offer = false) {
  const z = s.league;
  if (!member(s, id)) return;
  const w = ongoing(s, id);
  if (offer && w && !w.envoy) {
    w.envoy = "求和";
    w.notice = true;
  }
  const text = realmName(s, id) + why + (offer && w ? "，已遣使议和" : "");
  if (z.members[0].id === id || z.members.length === 2) {
    disband(s, text);
    return;
  }
  z.members = z.members.filter((m) => m.id !== id);
  note(s, text + "，退出联盟。");
}
export function reviewLeague(s: Game) {
  const z = s.league;
  for (const m of [...z.members]) {
    if (!z.members.length) return;
    const id = m.id,
      why = obstacle(s, id);
    if (why) {
      leave(s, id, "因" + why + "退盟");
      continue;
    }
    if (
      z.members.some(
        (n) => n.id !== id && relation(s, id, n.id)?.kind === "交战",
      )
    ) {
      leave(s, id, "与盟国交战");
      continue;
    }
    const w = ongoing(s, id);
    if (!w) continue;
    const defeats = w.wins - m.wins,
      loss = w.theirs - m.loss;
    if (defeats >= 2 || loss >= 12000) {
      leave(s, id, defeats >= 2 ? "连遭败绩" : "伤亡惨重", true);
    }
  }
}
export function routes(s: Game, commit = false) {
  const z = s.league;
  const ids = z.members
    .filter((m, i) => i === 0 || m.will >= 40)
    .map((m) => m.id);
  if (!ids.length || z.waves >= 3) return [];
  const arrival = Math.max(s.day, z.next) + 10;
  return mobilize(
    s,
    arrival,
    Math.floor(raidStrength(arrival, s.difficulty) * 1.35),
    { ids, commit },
  );
}
function dispute(s: Game, m: Member) {
  const leader = s.league.members[0];
  const a = m.id,
    b = leader.id;
  const turn =
    (m.will <= 15 || (ongoing(s, b)?.theirs ?? 0) - leader.loss >= 6000) &&
    adjacent(s, a, b) &&
    !relation(s, a, b) &&
    !conflict(s, a) &&
    !conflict(s, b) &&
    !s.invasions.some((r) => r.owner === a || r.owner === b);
  leave(s, a, "因争功与盟主决裂", true);
  if (turn) {
    joinWar(s, a, b, "联军争功，反戈相向。");
    note(s, realmName(s, a) + "反戈进攻" + realmName(s, b) + "。");
  }
}
export function leagueDay(s: Game, send: (orders: Invasion[]) => void) {
  if (s.side !== 7 || !s.regional || s.ending) return;
  const z = s.league;
  z.envoys = z.envoys.filter((e) => e.until > s.day);
  if (
    s.day % 30 === 0 &&
    z.threat &&
    s.day - z.last >= 30 &&
    !s.wars.some((w, i) => w && !domestic(i))
  )
    changeThreat(s, -1, -4, "休养生息");
  reviewLeague(s);
  if (!z.members.length) {
    rollCall(s);
    return;
  }
  if (s.day - z.formed >= 180) {
    disband(s, "盟期届满");
    return;
  }
  if (
    z.waves >= 3 ||
    s.day < z.next ||
    s.invasions.length ||
    s.battle ||
    s.defenses.length ||
    s.event
  )
    return;
  const lead = z.members[0],
    wins = spoils(s, lead.id) - lead.spoils;
  if (z.waves) {
    for (const m of z.members.slice(1)) {
      const success = spoils(s, m.id) - m.spoils;
      if (wins > success) {
        m.will = clamp(m.will - 25);
        if (m.will < 25) dispute(s, m);
        else
          note(s, realmName(s, m.id) + "不满盟主独占战功，战意 −25。", false);
        if (!z.members.length) return;
      }
    }
  }
  const orders = routes(s, true);
  for (const m of z.members) {
    const r = orders.find((r) => r.owner === m.id);
    if (r) m.sent += strengthOf(r);
    else {
      m.idle++;
      note(
        s,
        realmName(s, m.id) +
          (m.will < 40 ? "战意不足，按兵不动。" : "未能集兵，本轮未出。"),
        false,
      );
    }
  }
  z.waves++;
  z.next = s.day + 60;
  if (orders.length) {
    send(orders);
    note(
      s,
      "第 " +
        z.waves +
        " 轮联军出兵，" +
        orders
          .map((r) => realmName(s, r.owner) + "攻" + s.cities[r.target].name)
          .join("、") +
        "，估计共 " +
        fmt(orders.reduce((n, r) => n + brief(s, r).estimate, 0)) +
        " 人。",
    );
  } else disband(s, "诸军失期");
}
export const moves = ["援助修好", "重金劝退", "离间诸侯", "撕毁和约"] as const;
export type Tactic = (typeof moves)[number];
export function quote(s: Game, id: number, kind: Tactic) {
  const z = s.league,
    m = member(s, id),
    head = m && z.members[0] === m,
    c = court(s, id);
  const fee =
    kind === "援助修好"
      ? 800
      : kind === "重金劝退"
        ? 1200 + 20 * (m?.will ?? 0) + (head ? 1200 : 0)
        : kind === "离间诸侯"
          ? 600
          : 0;
  const cooldown = z.envoys.find((e) => e.id === id)?.until ?? 0;
  let reason = "";
  if (
    s.side !== 7 ||
    !s.regional ||
    !c ||
    !moves.includes(kind) ||
    !s.cities.some((c) => c.owner === id) ||
    rulerHeld(s, id)
  )
    reason = "无可接洽的朝廷";
  else if (s.event || s.ending || s.battle) reason = "请先处理当前事务";
  else if (kind === "撕毁和约") {
    if (s.truce[id] <= s.day || s.embassy.pacts.some((p) => p.realm === id))
      reason = "仅可撕毁普通停战约";
  } else if (cooldown > s.day)
    reason = "尚需 " + (cooldown - s.day) + " 日可再遣使";
  else if (kind === "援助修好") {
    if (m || s.wars[id] || c.favor >= 25)
      reason = "须选未参盟、未交战且好感未满的国家";
  } else if (!m) reason = "该国未参盟";
  else if (head && kind === "离间诸侯") reason = "请选择盟主以外的成员";
  reason ||= !s.points ? "本旬政令已用尽" : s.money < fee ? "库银不足" : "";
  const detail =
    kind === "撕毁和约"
      ? "停战立即失效，威胁 +20，声望 −8，对宋好感 −15。"
      : kind === "援助修好"
        ? "对宋好感 +18，最高 25。达到 15 不参加新会盟。"
        : kind === "重金劝退"
          ? (head ? "盟主退出，联盟瓦解。" : "该国退出联盟。") +
            (s.wars[id] ? "已交战，需另行议和。" : "双方停战九十日。")
          : "战意 −30，低于 40 按兵不动，低于 25 退盟，有机会反戈。";
  return { fee, reason, detail };
}
export function counter(s: Game, id: number, kind: Tactic) {
  const { reason, fee } = quote(s, id, kind);
  if (reason) return reason;
  const z = s.league,
    c = court(s, id)!;
  cash(s, "外交军情", fee);
  s.points--;
  if (kind === "撕毁和约") {
    s.truce[id] = s.day;
    c.favor = clamp(c.favor - 15, -25, 25);
    s.glory = clamp(s.glory - 8);
    changeThreat(s, id, 20, "撕毁对" + realmName(s, id) + "停战约");
  } else {
    z.envoys = z.envoys.filter((e) => e.until > s.day);
    z.envoys.push({ id, until: s.day + 30 });
    if (kind === "援助修好") c.favor = clamp(c.favor + 18, -25, 25);
    else if (kind === "重金劝退") {
      if (!s.wars[id]) s.truce[id] = s.day + 90;
      leave(s, id, "接受重金", true);
    } else {
      const m = member(s, id)!;
      m.will = clamp(m.will - 30);
      if (m.will < 25) dispute(s, m);
    }
  }
  note(
    s,
    "对" +
      realmName(s, id) +
      "施行「" +
      kind +
      "」，支出 " +
      fmt(fee) +
      " 两。",
    false,
  );
  return "";
}

export function validLeague(s: Game) {
  const z = s.league;
  const n = (x: number, min = 0, max = 1e10) =>
    Number.isSafeInteger(x) && x >= min && x <= max;
  const unique = (rows: { id: number }[]) =>
    Array.isArray(rows) &&
    rows.length <= 8 &&
    rows.every((r) => r && n(r.id) && !!court(s, r.id)) &&
    new Set(rows.map((r) => r.id)).size === rows.length;
  if (
    !z ||
    !n(z.threat, 0, 100) ||
    !n(z.last, -1, s.day) ||
    !n(z.cooldown, 0, s.day + 120) ||
    !n(z.waves, 0, 3) ||
    !unique(z.members) ||
    !unique(z.envoys) ||
    !z.envoys.every((e) => n(e.until, 0, s.day + 30)) ||
    !Array.isArray(z.news) ||
    z.news.length > 48 ||
    !z.news.every(
      (e, i) =>
        e &&
        n(e.day, 0, i ? z.news[i - 1].day : s.day) &&
        typeof e.text === "string" &&
        e.text.length > 0 &&
        e.text.length <= 240,
    )
  )
    return false;
  if (!z.members.length) return z.formed === -1 && z.next === -1 && !z.waves;
  return (
    s.side === 7 &&
    s.regional &&
    z.members.length >= 2 &&
    z.members.length <= 4 &&
    n(z.formed, 0, s.day) &&
    z.cooldown <= z.formed &&
    (z.waves === 0
      ? z.next === z.formed + 20
      : n(z.next, z.formed + 20 + 60 * z.waves, s.day + 60)) &&
    z.members.every(
      (m) =>
        n(m.will, 0, 100) &&
        n(m.sent, 0, 40000 * z.waves) &&
        n(m.idle, 0, z.waves) &&
        n(m.loss) &&
        n(m.wins) &&
        n(m.spoils),
    )
  );
}
