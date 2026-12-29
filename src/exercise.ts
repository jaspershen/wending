import { type Game, type Legion, report, fmt } from "./game.ts";
import { cash } from "./accounts.ts";
import {
  profile,
  record,
  strength,
  attackBonus,
  rank,
  ranks,
} from "./service-roll.ts";

export const exerciseCap = 4500;
export function drilling(s: Game, a: Legion) {
  return (
    a.ready <= s.day &&
    !a.retreat &&
    !a.wing &&
    !a.routes.length &&
    a.leader >= 0 &&
    strength(a) > 0
  );
}
export function exercisePlan(s: Game, a: Legion) {
  const r = profile(s, a),
    size = strength(a),
    k = Math.ceil(size / 1000),
    money = 50 + 8 * k,
    grain = 15 * k;
  const error =
    s.battle || s.ending || s.event
      ? "请先料理军情"
      : r.exercise
        ? "已在操练"
        : !drilling(s, a)
          ? "须由主将率军驻定"
          : r.xp >= exerciseCap
            ? "操练已达上限，须实战精进"
            : !s.points || s.money < money || s.grain < grain
              ? "政令、钱粮不足"
              : "";
  return {
    money,
    grain,
    size,
    error,
    gain: Math.min(400, Math.max(0, exerciseCap - r.xp)),
  };
}
export function exercise(s: Game, key: number) {
  const a = s.legions.find((a) => a.banner.id === key);
  if (!a) return "军团未驻营";
  const { money, grain, size, error } = exercisePlan(s, a);
  if (error) return error;
  s.points--;
  cash(s, "军需", money);
  s.grain -= grain;
  record(s, a).exercise = { size, left: 10 };
  return "";
}
export function exerciseDay(s: Game) {
  for (const a of s.legions) {
    const r = a.banner.roll,
      t = r?.exercise;
    if (!t || !r || !drilling(s, a)) continue;
    const n = strength(a);
    t.size = Math.min(t.size, n);
    if (--t.left > 0) continue;
    delete r.exercise;
    const old = r.xp;
    if (old < exerciseCap)
      r.xp = Math.min(exerciseCap, old + Math.floor((400 * t.size) / n));
    report(
      s,
      a.banner.name +
        " · " +
        fmt(t.size) +
        " 人操练完毕，经验 +" +
        attackBonus(r.xp - old) +
        "，" +
        ranks[rank(r.xp)] +
        "，进攻 +" +
        attackBonus(r.xp) +
        "%。",
    );
  }
}
