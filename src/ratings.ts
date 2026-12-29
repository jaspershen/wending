import { type Invasion, strengthOf } from "./invasions.ts";
import { doctrine, effects } from "./arms.ts";
import { commandPressure } from "./opposition.ts";
import {
  type Battle,
  type CommandStaff,
  type Game,
  type Legion,
  battleCounts,
  fieldCounts,
  isFront,
  clamp,
  combatRating,
  sum,
} from "./game.ts";
import { biography, cohesion, expertise, file } from "./careers.ts";
import { attackBonus, profile } from "./service-roll.ts";

// Scenario age modifies performance, never the permanent attributes in a save.
export function general(s: Game, i: number) {
  const o = s.officers[i],
    p = file(s, i);
  const {
    age,
    stats: [command, might, wit, , charm],
  } = biography(s, i);
  const youth = Math.max(0, 25 - age),
    senior = Math.max(0, age - 50);
  const vigor = clamp(
    Math.round(5 - Math.max(0, age - 35) * 0.55 - senior * 0.6 - youth * 1.6),
    -30,
    5,
  );
  const experience = clamp(
    Math.round(
      (Math.min(age, 45) - 30) * 0.4 - Math.max(0, age - 60) * 0.7 - youth,
    ),
    -18,
    6,
  );
  const injury = p.injury > s.day ? 8 : 0;
  const martial = Math.floor(
    p.practice.slice(0, 5).reduce((x, y) => x + y, 0) / 20,
  );
  const attack = clamp(
    Math.round(
      0.48 * command +
        0.37 * might +
        0.15 * wit +
        [2, 6, -5, 4, 0][o.style] +
        vigor +
        Math.min(8, martial) -
        injury,
    ),
  );
  const defense = clamp(
    Math.round(
      0.5 * command +
        0.35 * wit +
        0.15 * charm +
        [1, -5, 6, 0, 4][o.style] +
        experience +
        Math.min(8, martial) +
        expertise(p.practice[4]) -
        injury,
    ),
  );
  const inspiration = clamp(
    Math.round(0.3 * command + 0.3 * charm + 0.4 * o.loyal - injury),
  );
  return {
    age,
    command,
    attack,
    defense,
    inspiration,
    loyal: o.loyal,
    vigor,
    martial: Math.min(8, martial),
    experience,
    injury,
  };
}
export type StaffPlan = CommandStaff & { leader: number };
type Force = Legion | Battle;
export function staffOf(a: Force): StaffPlan {
  const f = "city" in a || isFront(a) ? a : undefined;
  const deputies =
    f?.banner?.deputies ??
    (f && "reliefDeputies" in f ? f.reliefDeputies : undefined) ??
    (a.deputy >= 0 ? [a.deputy] : []);
  return {
    leader: a.leader,
    deputies,
    generals: f?.support.filter((i) => !deputies.includes(i)) ?? [],
  };
}
export function commandRatings(s: Game, staff: StaffPlan) {
  const { leader, deputies, generals } = staff;
  if (leader < 0)
    return { attack: 0, defense: 0, inspiration: 0, loyal: 0, help: 0 };
  const chief = general(s, leader);
  let help = 0,
    cover = 0,
    spirit = 0;
  for (const [k, i] of [...deputies, ...generals].entries()) {
    const g = general(s, i);
    const weight = k >= deputies.length ? 0.2 : k === 0 ? 1 : 0.5;
    help += (weight * g.attack) / 1000;
    cover += (weight * g.defense) / 16;
    spirit += (weight * g.inspiration) / 18;
  }
  return {
    attack: chief.attack,
    defense: clamp(Math.round(chief.defense + Math.min(12, cover))),
    inspiration: clamp(
      Math.round(
        chief.inspiration +
          Math.min(10, spirit) +
          cohesion(s, [leader, ...deputies, ...generals]),
      ),
    ),
    loyal: chief.loyal,
    help: Math.min(0.23, help),
  };
}
export function readiness(
  s: Game,
  staff: StaffPlan,
  counts: number[],
  morale?: number,
  xp = 0,
) {
  const size = sum(counts),
    quality = combatRating(counts) / 100;
  const cmd = commandRatings(s, staff);
  const spirit = Math.round(
    clamp(
      36 +
        s.trust * 0.37 +
        cmd.inspiration * 0.24 +
        Math.max(0, quality - 1) * 2,
    ),
  );
  const current = clamp(morale ?? spirit);
  const veteran = attackBonus(xp);
  const multiplier =
    staff.leader < 0
      ? 0
      : (0.47 + s.drill / 180 + cmd.attack / 390 + cmd.help) *
        (0.62 + current / 200) *
        (0.75 + cmd.loyal / 400);
  const protection = Math.round((cmd.defense - 75) * 0.4);
  const power = Math.round(size * quality * multiplier * (1 + veteran / 100));
  return {
    size,
    quality,
    cmd,
    spirit,
    current,
    veteran,
    multiplier,
    protection,
    power,
  };
}
export function forceRatings(s: Game, a: Force, staff = staffOf(a)) {
  const field = "city" in a;
  return readiness(
    s,
    staff,
    field ? fieldCounts(a) : battleCounts(s, a),
    a.morale,
    (field || isFront(a)) && a.banner ? profile(s, a).xp : 0,
  );
}
export function enemyRatings(s: Game, b: Battle) {
  return rivalStaff(s, b.rival, b.clash?.deputy ?? b.assault?.deputy);
}
export function rivalStaff(s: Game, name: string, second?: string) {
  const leader = s.officers.findIndex((o) => o.id === name);
  const deputy = second ? s.officers.findIndex((o) => o.id === second) : -1;
  const g = leader >= 0 ? general(s, leader) : null;
  const d = deputy >= 0 ? general(s, deputy) : null;
  return {
    inspiration:
      (g?.inspiration ?? 70) + Math.round((d?.inspiration ?? 0) / 18),
    attack:
      (g ? Math.round((g.command * 2 + g.attack) / 3) : 60) +
      Math.round((d?.attack ?? 0) / 10),
    protection: g
      ? Math.round((clamp(g.defense + (d?.defense ?? 0) / 16) - 75) * 0.4)
      : 0,
  };
}

export function invasionSpirit(s: Game, r: Invasion) {
  const { inspiration } = rivalStaff(s, r.leader, r.deputy);
  return clamp(
    Math.round(63 + inspiration / 5 + Math.max(0, r.plan?.rank ?? 0)),
    0,
    100,
  );
}
// Only displayed after reconnaissance. Temporary ambush and alliance bonuses stay hidden.
export function invasionEstimate(s: Game, r: Invasion) {
  const cmd = rivalStaff(s, r.leader, r.deputy),
    will = r.march?.will ?? 80;
  const kit = doctrine(r.owner);
  const pressure = effects(r.target, s.day, kit.row, r.owner, true).pressure;
  const power = Math.round(
    (strengthOf(r) *
      commandPressure(r.difficulty, cmd.attack) *
      (0.68 + will / 210) *
      pressure) /
      100,
  );
  return { power, will, formation: kit.name };
}
