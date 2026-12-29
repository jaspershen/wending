import { enemyPower } from "./doctrine.ts";
import { disrupted } from "./intel-state.ts";
import type { Game, Battle } from "./game.ts";
import { courtSeat, exits } from "./war.ts";

export const difficulties = [
  {
    name: "休闲",
    share: 0,
    limit: 0,
    raid: 1,
    pressure: 1,
    breach: 1,
    frontage: Infinity,
    description: "各城独守，普通进攻一路，反宋联盟最多两路。",
  },
  {
    name: "标准",
    share: 0.4,
    limit: 6000,
    raid: 2,
    pressure: 1.9,
    breach: 0.66,
    frontage: 6500,
    description:
      "普通进攻最多两路，反宋联盟最多三路。敌国可集结主力决战，攻城时邻州分兵来援。",
  },
  {
    name: "困难",
    share: 0.5,
    limit: 10000,
    raid: 3,
    pressure: 2.35,
    breach: 0.48,
    frontage: 5000,
    description:
      "普通进攻最多三路，反宋联盟最多四路。敌军动员更多州兵决战，守军反击更强。",
  },
] as const;
export const normalDifficulty = 1;
export function validDifficulty(level: number) {
  return Number.isInteger(level) && level >= 0 && level < difficulties.length;
}
// Only unengaged neighbors can lend soldiers. Re-evaluate at first contact,
// so a second front can intercept the rescue before the assault begins.
export function enemyRelief(
  s: Game,
  target: number,
  level = s.difficulty,
  cut = 0,
) {
  const rule = difficulties[level];
  const sources: { city: number; count: number }[] = [];
  const owner = s.cities[target].owner;
  let total = 0;
  if (rule.limit && owner !== s.side) {
    for (const city of exits(s, target)) {
      if (
        s.fronts.some((f) => f.target === city) ||
        (s.battle?.target === city && !s.battle.outcome)
      )
        continue;
      const guards = s.cities[city].guards;
      const count = Math.min(
        Math.floor(guards * rule.share),
        guards - 800,
        rule.limit - total,
      );
      if (count <= 0) continue;
      sources.push({ city, count });
      total += count;
      if (total === rule.limit) break;
    }
  }
  if (total && cut) {
    let seen = 0;
    total = 0;
    for (const r of sources) {
      seen += r.count;
      const kept = Math.floor((seen * (100 - cut)) / 100);
      r.count = kept - total;
      total = kept;
    }
  }
  if (total && disrupted(s, target)) {
    total = 0;
    let carry = 0;
    for (const r of sources) {
      const odd = (r.count + carry) % 2;
      r.count = Math.floor((r.count + carry) / 2);
      carry = odd;
      total += r.count;
    }
    return { total, sources: sources.filter((r) => r.count > 0) };
  }
  return { total, sources: sources.filter((r) => r.count > 0) };
}
export function commandPressure(level: number, skill: number) {
  return difficulties[level].pressure * (1 + (skill - 80) / (level ? 80 : 320));
}
export function opposition(s: Game, b: Battle, skill: number) {
  const level = b.difficulty ?? 0;
  const rules = difficulties[level];
  const seat =
    !b.defense && b.target === courtSeat(s, s.cities[b.target].owner);

  return {
    pressure:
      (!b.defense && disrupted(s, b.target) ? 0.8 : 1) *
      commandPressure(level, skill) *
      enemyPower(s, b) *
      (level && seat && !b.clash ? 1.25 : 1),
    breach: rules.breach,
    frontage: rules.frontage,
  };
}
