import { recordDecision } from "./deliberation.ts";
import { type Game, available, frontier, leaders, log, clamp } from "./game.ts";
import { type Zone, assigned, bases, district } from "./regions.ts";
import { priorOfficers, roster91 } from "./frontier.ts";
import { unemployed } from "./command.ts";
import { general } from "./ratings.ts";
import { file, remember, inService } from "./careers.ts";
import { at } from "./civil.ts";
import { record } from "./annals.ts";
export const roles = ["chief", "deputy"] as const;
export type Role = (typeof roles)[number];
export const postName = (role: Role) => (role === "chief" ? "主将" : "副将");
export type StaffPetition = {
  day: number;
  zone: number;
  role: Role;
  current: string;
  nominee: string;
  author: string;
  reason: string;
  personal: boolean;
};
function protectedPost(s: Game, z: Zone, r: Role) {
  return r === "chief" && s.authority.marches.some((m) => m.zone === z.id);
}
const engaged = (s: Game, id: number) =>
  id > 0 &&
  [...s.defenses, ...s.rescues, ...s.fronts, ...s.legions].some((f) =>
    leaders(f).includes(id),
  );
const active = (s: Game, z: Zone) =>
  z.cities.some((i) => s.cities[i].owner === s.side);
const border = (s: Game, z: Zone) =>
  z.cities.some((i) => s.cities[i].owner === s.side && frontier(s, i));
export function suitability(s: Game, i: number, front: boolean) {
  if (i < 1) return -1;
  const g = general(s, i);
  return (
    Math.round(
      (front
        ? g.defense * 5 + g.command * 3 + g.loyal * 2
        : g.loyal * 5 + g.defense * 3 + g.command * 2) / 10,
    ) -
    Number(g.injury > 0) * 12
  );
}
function nominees(s: Game, z: Zone) {
  const edge = border(s, z);
  return s.officers
    .flatMap((_, i) =>
      i > 0 && available(s, i) && file(s, i).injury <= s.day ? [i] : [],
    )
    .sort((a, b) => suitability(s, b, edge) - suitability(s, a, edge));
}
// The initial roster is separate from wandering officers and historical commanders.
export function slate(s: Game, opening = false) {
  const own = bases(s).map((i) => district(i, s));
  const posts = own
    .map((z) => ({ z, edge: border(s, z) }))
    .sort((a, b) => Number(b.edge) - Number(a.edge) || a.z.id - b.z.id);
  const pool = s.officers.flatMap((o, i) =>
    i >= priorOfficers &&
    i < roster91 &&
    (opening ||
      (!o.hired &&
        !o.merit &&
        !o.honors.departures &&
        unemployed(s, i) &&
        !s.careers.files.some((f) => f.id === o.id)))
      ? [i]
      : [],
  );
  const reserve = opening
    ? []
    : s.officers.flatMap((_, i) =>
        i > 0 && available(s, i) && file(s, i).injury <= s.day ? [i] : [],
      );
  const plan: { id: number; role: Role; i: number }[] = [];
  for (const role of roles)
    for (const { z, edge } of posts) {
      if (z[role] !== -1 || protectedPost(s, z, role)) continue;
      const list = pool.length ? pool : reserve;
      if (!list.length) return plan;
      const i = list.sort(
        (a, b) => suitability(s, b, edge) - suitability(s, a, edge),
      )[0];
      list.shift();
      plan.push({ id: z.id, role, i });
    }
  return plan;
}
function install(s: Game, plan: ReturnType<typeof slate>) {
  for (const { id, role, i } of plan) {
    const z = s.zones.find((x) => x.id === id)!;
    s.officers[i].hired = true;
    z[role] = i;
    remember(s, i, "奉命出任" + z.name + postName(role) + "。");
  }
}
export function postOpening(s: Game) {
  install(s, slate(s, true));
}
export function fillStaff(s: Game, expected: string) {
  if (!s.points || s.event || s.battle || s.ending || !s.regional)
    return "需一道政令，且无待决事件";
  const plan = slate(s);
  if (!plan.length || JSON.stringify(plan) !== expected)
    return "人选已变，请重新核对";
  install(s, plan);
  s.points--;
  const text = "敕补军区主副将共 " + plan.length + " 席，原有任命不动。";
  record(s, "朝政", text);
  log(s, text);
  refreshPetition(s);
  return "";
}
export function validStaffPetition(s: Game) {
  const p = s.staffPetition;
  if (p === undefined) return true;
  return (
    !!p &&
    s.side === 7 &&
    Number.isSafeInteger(p.day) &&
    p.day >= 0 &&
    p.day <= s.day &&
    Number.isSafeInteger(p.zone) &&
    p.zone >= 0 &&
    roles.includes(p.role) &&
    typeof p.personal === "boolean" &&
    [p.reason, p.author].every(
      (x) => typeof x === "string" && x.length > 0 && x.length < 160,
    ) &&
    s.officers.some((o, i) => i && o.id === p.nominee) &&
    (p.current === "" || s.officers.some((o, i) => i && o.id === p.current)) &&
    p.current !== p.nominee
  );
}
export function currentPetition(s: Game) {
  const p = s.staffPetition;
  if (!p) return;
  const z = s.zones.find((z) => z.id === p.zone);
  if (
    !z ||
    !active(s, z) ||
    protectedPost(s, z, p.role) ||
    (s.officers[z[p.role]]?.id ?? "") !== p.current
  )
    return;
  return { p, z, proposed: s.officers.findIndex((o) => o.id === p.nominee) };
}
export function refreshPetition(s: Game) {
  if (s.staffPetition && !currentPetition(s)) delete s.staffPetition;
}
export function staffDay(s: Game) {
  if (!s.regional || s.side !== 7 || s.event || s.ending || s.battle) return;
  refreshPetition(s);
  const elapsed = s.day - s.startDay;
  if (s.staffPetition || elapsed < 30 || elapsed % 30 !== 0) return;
  const personal = elapsed % 60 === 0;
  const source = at(s, "枢密使") ?? at(s, "宰相");
  const options = [];
  for (const z of s.zones) {
    if (!active(s, z)) continue;
    const edge = border(s, z),
      [candidate] = nominees(s, z);
    for (const role of roles) {
      const id = z[role];
      if (
        protectedPost(s, z, role) ||
        engaged(s, id) ||
        (role === "deputy" && z.chief < 0)
      )
        continue;
      const old = s.officers[id],
        ill = id > 0 && file(s, id).injury > s.day;
      if (
        !ill &&
        s.counsel.minutes.some(
          (m) =>
            m.subject === z.name + postName(role) + "换防" &&
            m.day > s.day - 90,
        )
      )
        continue;
      if (!candidate) continue;
      const improvement =
        suitability(s, candidate, edge) - suitability(s, id, edge);
      const urgency = !old
        ? 100
        : ill
          ? 80
          : old.loyal < 55
            ? 65
            : improvement + (edge ? 3 : 0);
      const relief =
        personal && old && (ill || old.loyal < 55 || general(s, id).age >= 52);
      if (
        old &&
        !ill &&
        !relief &&
        old.loyal >= 55 &&
        improvement < (personal ? 0 : 2)
      )
        continue;
      const author = personal
        ? relief
          ? old.name
          : s.officers[candidate].name
        : (source?.name ?? "枢密院参议");
      const reason = relief
        ? ill
          ? "臣有伤在身，请卸任休养，望另委能将。"
          : "臣请卸任，望另委能将接防。"
        : personal
          ? "臣愿赴" + z.name + "任" + postName(role) + "，请陛下准臣效力。"
          : !old
            ? "此职空缺，宜尽快补任。"
            : ill
              ? "现任负伤，宜派人接防。"
              : old.loyal < 55
                ? "现任忠诚偏低，建议换防。"
                : edge
                  ? "此地临敌，宜择守御与统率兼优者。"
                  : "此区居内，宜选忠诚稳健之将。";
      options.push({
        urgency,
        p: {
          day: s.day,
          zone: z.id,
          role,
          current: old?.id ?? "",
          nominee: s.officers[candidate].id,
          author,
          personal,
          reason,
        },
      });
    }
  }
  if (!options.length) return;
  options.sort((a, b) => b.urgency - a.urgency);
  const p = options[0].p;
  s.staffPetition = p;
  log(
    s,
    p.author + (personal ? "上表请调" : "奏请换将") + "，请至御览台裁决。",
  );
}
export function verdictStaff(s: Game, day: number, person: string | null) {
  const request = currentPetition(s);
  if (!request || request.p.day !== day || s.event || s.battle || s.ending)
    return "原奏已失效，请重新查阅";
  const { z, p } = request;
  const old = z[p.role];
  let result = "";
  if (person === null) result = "不准所请，维持原任";
  else {
    const i = s.officers.findIndex((o) => o.id === person);
    if (!s.points) return "需一道政令";
    if (
      i < 1 ||
      !available(s, i) ||
      !inService(s, i) ||
      file(s, i).injury > s.day ||
      engaged(s, old) ||
      (p.role === "deputy" && z.chief < 0)
    )
      return "将领正在执行军令、受伤或已调任，请另选或稍后再议";
    z[p.role] = i;
    s.points--;
    const o = s.officers[i];
    if (p.personal && o.id === p.author) o.loyal = clamp(o.loyal + 2);
    result = (p.nominee === person ? "准奏，命" : "另命") + o.name + "接任";
    remember(s, i, "奉命出任" + z.name + postName(p.role));
    if (old > 0) remember(s, old, "卸任" + z.name + postName(p.role));
  }
  const text =
    p.author + "奏请调整" + z.name + postName(p.role) + "，" + result + "。";
  record(s, "朝政", text);
  recordDecision(
    s,
    "边防军备",
    z.name + postName(p.role) + "换防",
    result,
    [
      p.author + " · " + p.reason,
      "原任 " + (p.current || "空缺") + "，原议 " + p.nominee,
    ],
    "",
  );
  delete s.staffPetition;
  return "";
}
export function exchange(s: Game, a: number, b: number) {
  if (!s.points || s.event || s.battle || s.ending)
    return "需一道政令且无待决事件";
  const x = assigned(s, a),
    y = assigned(s, b);
  if (
    !x ||
    !y ||
    !active(s, x) ||
    !active(s, y) ||
    x === y ||
    a <= 0 ||
    b <= 0 ||
    !inService(s, a) ||
    !inService(s, b) ||
    engaged(s, a) ||
    engaged(s, b)
  )
    return "请选两个军区内可调任的将领";
  const u = x.chief === a ? "chief" : "deputy",
    v = y.chief === b ? "chief" : "deputy";
  if (protectedPost(s, x, u) || protectedPost(s, y, v))
    return "节度使仍掌节钺，请先到朝堂削藩";
  x[u] = b;
  y[v] = a;
  s.points--;
  const text =
    s.officers[a].name +
    "调任" +
    y.name +
    postName(v) +
    "，" +
    s.officers[b].name +
    "调任" +
    x.name +
    postName(u) +
    "。";
  record(s, "朝政", text);
  remember(s, a, text);
  remember(s, b, text);
  log(s, text);
  refreshPetition(s);
  return "";
}
