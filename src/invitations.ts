import { type Game, clamp, declareWar } from "./game.ts";
import { type War, relation, other, includesRealm } from "./world.ts";
import { bond, record, signPact } from "./embassy.ts";
import { domestic } from "./command.ts";
import { court } from "./foreign-state.ts";
import { realmName } from "./foreign.ts";
import { rulerHeld } from "./captivity.ts";
import { related } from "./schism-state.ts";
import { member } from "./league.ts";
import { patron } from "./patronage.ts";
import { border } from "./war.ts";

const answers = ["入盟", "参战", "谢绝"] as const;
type Answer = (typeof answers)[number];
export type Invitation = {
  realm: number;
  enemy: number;
  partner: number;
  since: number;
  day: number;
  aid: boolean;
  status: Answer | "待复" | "过期" | "撤回";
};
export const replyDays = 20;
export const invitedBy = (s: Game, p: Invitation) =>
  realmName(s, p.realm) + (p.partner < 0 ? "" : "、" + realmName(s, p.partner));
export const callTitle = (s: Game, p: Invitation) =>
  invitedBy(s, p) + (p.aid ? "求援" : p.partner >= 0 ? "联名邀盟" : "邀盟");
const negotiating = (s: Game, id: number) =>
  s.embassy.missions.some((m) => m.realm === id || m.other === id);
const eligible = (s: Game, i: number) =>
  !!court(s, i) &&
  !s.wars[i] &&
  !member(s, i) &&
  !rulerHeld(s, i) &&
  !patron(s, i) &&
  !negotiating(s, i) &&
  s.cities.some((c) => c.owner === i);
function cosigner(s: Game, id: number, enemy: number) {
  const tie = relation(s, id, enemy);
  return (
    eligible(s, id) &&
    !bond(s, id) &&
    (!tie || tie.kind === "交战") &&
    !related(s, id, enemy)
  );
}
// A letter names a particular war and set of signatories. Never substitute
// a later war or add another state after the emperor has seen the terms.
function terms(s: Game, p: Invitation) {
  const { realm, enemy, partner } = p;
  const w = relation(s, realm, enemy);
  if (
    !s.regional ||
    s.side !== 7 ||
    w?.kind !== "交战" ||
    w.since !== p.since ||
    related(s, realm, enemy) ||
    !eligible(s, realm) ||
    !court(s, enemy) ||
    rulerHeld(s, enemy) ||
    bond(s, enemy) ||
    s.truce[enemy] > s.day ||
    negotiating(s, enemy) ||
    !s.cities.some((c) => c.owner === enemy)
  )
    return;
  const existing = bond(s, realm);
  if (p.aid ? existing?.kind !== "盟友" || s.wars[enemy] : !!existing) return;
  if (!s.wars[enemy] && !border(s, enemy, true).length) return;
  if (
    partner >= 0 &&
    (relation(s, realm, partner)?.kind !== "结盟" ||
      !cosigner(s, partner, enemy))
  )
    return;
  return w;
}
export function invitation(s: Game) {
  const p = s.embassy.calls?.[0];
  if (p?.status !== "待复" || s.day >= p.day + replyDays) return;
  const w = terms(s, p);
  if (w) return { p, w };
}
export function reviewCalls(s: Game) {
  const p = s.embassy.calls?.[0];
  if (p?.status !== "待复" || invitation(s)) return;
  p.status = s.day >= p.day + replyDays ? "过期" : "撤回";
  record(
    s,
    callTitle(s, p) +
      (p.status === "过期"
        ? "逾期未复，使者已归国。"
        : "因战局或条约变动，国书已撤回。"),
  );
}
function losses(w: War, id: number) {
  return id === w.a ? w.lostA : w.lostB;
}
export function sendCalls(s: Game) {
  const calls = s.embassy.calls ?? [];
  if (
    s.side !== 7 ||
    !s.regional ||
    s.ending ||
    s.day % 30 !== 5 ||
    (calls.length && s.day - calls[0].day < 60)
  )
    return;
  // Compare requests without consuming a random roll from the world battle simulation.
  const strength = (i: number) =>
    s.cities.reduce((n, c) => n + (c.owner === i ? c.guards : 0), 0);
  const options: { p: Invitation; score: number }[] = [];
  for (const w of s.world.relations) {
    if (
      w.kind !== "交战" ||
      calls.some(
        (p) =>
          p.since === w.since &&
          includesRealm(w, p.realm) &&
          includesRealm(w, p.enemy),
      )
    )
      continue;
    for (const realm of [w.b, w.a]) {
      const enemy = other(w, realm);
      const p: Invitation = {
        realm,
        enemy,
        partner: -1,
        since: w.since,
        day: s.day,
        aid: !!bond(s, realm),
        status: "待复",
      };
      if (!terms(s, p)) continue;
      const favor = court(s, realm)!.favor;
      if (!p.aid && favor < -10) continue;
      if (!p.aid) {
        const alliance = s.world.relations.find(
          (r) => r.kind === "结盟" && includesRealm(r, realm),
        );
        if (alliance) {
          const id = other(alliance, realm);
          if (cosigner(s, id, enemy) && (court(s, id)?.favor ?? 0) >= 0)
            p.partner = id;
        }
      }
      const score =
        (realm === w.b ? 16 : 0) +
        (p.aid ? 20 : 0) +
        (s.wars[enemy] ? 25 : 0) +
        favor +
        Math.min(20, Math.floor(losses(w, realm) / 500)) +
        (strength(enemy) > strength(realm) ? 12 : 0);
      options.push({ p, score });
    }
  }
  const best = options.sort((a, b) => b.score - a.score)[0];
  if (!best) return;
  const p = best.p;
  s.embassy.calls = calls;
  calls.unshift(p);
  calls.length = Math.min(8, calls.length);
  record(
    s,
    callTitle(s, p) +
      "，请我朝共同对付" +
      realmName(s, p.enemy) +
      "。请在二十日内答复。",
  );
}
export function answerCall(s: Game, day: number, answer: Answer) {
  const live = invitation(s);
  if (!live || live.p.day !== day || !answers.includes(answer))
    return "国书已失效，请重新核对战局";
  if (s.ending || s.battle || s.event) return "请先处理当前事务";
  const { p } = live;
  if (answer === "入盟" && p.aid) return "双方已是盟友";
  if (answer === "参战" && s.wars[p.enemy]) return "双方已在交战";
  if (answer !== "谢绝" && !s.points) return "需一道政令";
  if (answer === "参战") {
    const err = declareWar(s, p.enemy);
    if (err) return err;
  }
  const signers = p.partner < 0 ? [p.realm] : [p.realm, p.partner];
  for (const id of signers) {
    const c = court(s, id)!;
    c.favor = clamp(
      c.favor + (answer === "谢绝" ? -2 : answer === "参战" ? 8 : 4),
      -25,
      25,
    );
    if (answer !== "谢绝" && !p.aid) signPact(s, id, false);
  }
  if (answer !== "谢绝") s.points--;
  p.status = answer;
  const text =
    answer === "谢绝"
      ? "婉拒来使，原约不变。"
      : (p.aid ? "维持原盟期" : "缔盟一百八十日") +
        (answer === "参战"
          ? "，已向" + realmName(s, p.enemy) + "宣战，候旨调兵。"
          : "，未另行宣战。");
  record(s, callTitle(s, p) + " · " + text);
  return "";
}
export function validCalls(s: Game) {
  const calls = s.embassy.calls;
  if (calls === undefined) return true;
  const id = (i: number) =>
    Number.isSafeInteger(i) &&
    i >= 0 &&
    i < s.wars.length &&
    i !== s.side &&
    !domestic(i);
  return (
    Array.isArray(calls) &&
    calls.length <= 8 &&
    calls.every(
      (p, k) =>
        p &&
        s.side === 7 &&
        id(p.realm) &&
        id(p.enemy) &&
        p.realm !== p.enemy &&
        (p.partner === -1 ||
          (!p.aid &&
            id(p.partner) &&
            p.partner !== p.realm &&
            p.partner !== p.enemy)) &&
        typeof p.aid === "boolean" &&
        Number.isSafeInteger(p.since) &&
        p.since >= 0 &&
        Number.isSafeInteger(p.day) &&
        p.day >= p.since &&
        p.day <= s.day &&
        (!k || p.day <= calls[k - 1].day - 60) &&
        [...answers, "撤回", "过期", "待复"].includes(p.status) &&
        !(p.aid && p.status === "入盟") &&
        (p.status !== "待复" || (!k && s.day < p.day + replyDays)),
    )
  );
}
