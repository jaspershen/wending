import { reign } from "./era.ts";
import { oldSplit } from "./frontier.ts";
import type { Game } from "./game.ts";

// These are possible branches of the scenario. Their dates follow the campaign clock.
export const incidents = [
  "昭义密报",
  "御前议潞",
  "李筠回奏",
  "淮南密约",
  "借道荆南",
  "江陵变局",
  "西川内乱",
  "南唐称臣",
  "吴越纳土",
  "辽廷易主",
  "烛影斧声",
  "贤士投书",
  "平叛善后",
] as const;
export type Incident = (typeof incidents)[number];
export const topics = ["朝政", "征战", "列国", "人物"] as const;
export type Entry = {
  day: number;
  ruler: string;
  kind: (typeof topics)[number];
  text: string;
};
export type Brief = { key: Incident; day: number; ref: string };
export const visitors = [
  "李昉",
  "扈蒙",
  "陶谷",
  "徐铉",
  "欧阳炯",
  "赞宁",
] as const;
export const scholarFrom = (name: string) =>
  (({ 徐铉: 3, 欧阳炯: 4, 赞宁: 5 }) as Record<string, number>)[name] ?? -1;
export const heirs = [
  { id: 3, name: "李煜", after: 360, regent: false },
  { id: 10, name: "周保权", after: 720, regent: true },
  { id: 6, name: "高继冲", after: 900, regent: false },
  { id: 1, name: "刘继元", after: 2520, regent: false },
  { id: 2, name: "耶律贤", after: 3240, regent: false },
];
export function newAnnals() {
  return {
    since: -1,
    next: 0,
    pending: null as Brief | null,
    seen: [] as Incident[],
    turn: 0,
    passage: false,
    records: [] as Entry[],
    omitted: 0,
    thrones: [] as { id: number; day: number }[],
    joined: [] as string[],
    search: 0,
    lastSearch: 0,
    refuge: [] as { name: string; realm: number }[],
  };
}
export function record(s: Game, kind: Entry["kind"], text: string) {
  const z = s.annals;
  if (!z) return;
  z.records.unshift({
    day: s.day,
    ruler: s.officers[0].name,
    kind,
    text: text.slice(0, 480),
  });
  if (z.records.length > 2000) {
    z.records.pop();
    z.omitted++;
  }
}
export function successor(s: Game, id: number) {
  if (!s.annals?.thrones.some((x) => x.id === id)) return;
  return heirs.find((h) => h.id === id);
}
export function unsettled(s: Game, id: number) {
  if (s.foreign?.courts.find((c) => c.id === id)?.generation) return 0;
  const v = s.annals?.thrones.find((x) => x.id === id);
  return v && s.day < v.day + (successor(s, id)?.regent ? 360 : 90)
    ? successor(s, id)?.regent
      ? 18
      : 10
    : 0;
}
export const forbidden = (s: Game, id: number) =>
  s.conflicts.some((w) =>
    w.generals.some(
      (g) => g.id === id && (g.action === "处决" || g.action === "流放"),
    ),
  );
export function formatYear(day: number) {
  return 959 + Math.floor((day + 180) / 360);
}
export function stamp(day: number) {
  return ((Math.floor(day / 30) + 6) % 12) + 1 + "月" + ((day % 30) + 1) + "日";
}
export function biographyText(s: Game) {
  const z = s.annals;
  let year = 0;
  const lines = [
    "问鼎 · 帝王纪",
    "本局推演　" +
      formatYear(s.day) +
      "年" +
      stamp(s.day) +
      " · " +
      reign(s) +
      "　" +
      s.officers[0].name +
      "在位",
    "辖州 " +
      s.cities.filter((c) => c.owner === s.side).length +
      "　胜绩 " +
      s.wins +
      "　声望 " +
      s.glory,
  ];
  if (z.omitted) lines.push("此前 " + z.omitted + " 条已移出本册。");
  if (!z.records.length) lines.push("尚无新记载。旧档从本次续玩起记事。");
  for (const r of [...z.records].reverse()) {
    if (year !== formatYear(r.day)) {
      year = formatYear(r.day);
      lines.push("", year + "年");
    }
    lines.push(
      stamp(r.day) +
        " · " +
        reign(s, r.day) +
        "　" +
        r.ruler +
        " · " +
        r.kind +
        "　" +
        r.text,
    );
  }
  if (s.ending) lines.push("", "本卷结局　" + s.ending);
  return lines.join("\n") + "\n";
}
export function validAnnals(s: Game) {
  const z = s.annals;
  const num = (n: number, max: number, min = 0) =>
    Number.isSafeInteger(n) && n >= min && n <= max;
  const str = (x: string, n: number) =>
    typeof x === "string" && x.length > 0 && x.length <= n;
  if (
    !z ||
    !num(z.since, s.day, -1) ||
    !num(z.next, s.day + 30) ||
    typeof z.passage !== "boolean" ||
    !num(z.turn, 2) ||
    !num(z.search, s.day + 15) ||
    !num(z.lastSearch, s.day + 60) ||
    !num(z.omitted, 1e9)
  )
    return false;
  const p = z.pending;
  if (
    !Array.isArray(z.seen) ||
    z.seen.length > incidents.length ||
    !z.seen.every((k) => incidents.includes(k)) ||
    new Set(z.seen).size !== z.seen.length
  )
    return false;
  if (
    p !== null &&
    (!p ||
      s.side !== 7 ||
      z.since < 0 ||
      !incidents.includes(p.key) ||
      !num(p.day, s.day, z.since) ||
      s.day > p.day + 30 ||
      !z.seen.includes(p.key) ||
      typeof p.ref !== "string" ||
      p.ref.length > 24)
  )
    return false;
  if (
    p &&
    ((p.key === "贤士投书" && !visitors.some((x) => p.ref === x)) ||
      (p.key === "平叛善后" && !["李筠", "李重进"].includes(p.ref)) ||
      (!["贤士投书", "平叛善后"].includes(p.key) && p.ref))
  )
    return false;
  if (
    (z.turn === 1 && !z.seen.includes("昭义密报")) ||
    (z.turn === 2 && !z.seen.includes("御前议潞")) ||
    (z.passage && !z.seen.includes("借道荆南"))
  )
    return false;
  if (z.search && z.lastSearch !== z.search + 45) return false;
  if (
    !Array.isArray(z.records) ||
    z.records.length > 2000 ||
    !z.records.every(
      (e, i) =>
        e &&
        num(e.day, i ? z.records[i - 1].day : s.day) &&
        topics.includes(e.kind) &&
        str(e.text, 480) &&
        str(e.ruler, 40),
    )
  )
    return false;
  if (
    !Array.isArray(z.thrones) ||
    z.thrones.length > heirs.length ||
    !z.thrones.every(
      (x) => x && num(x.day, s.day) && heirs.some((h) => h.id === x.id),
    ) ||
    new Set(z.thrones.map((x) => x.id)).size !== z.thrones.length
  )
    return false;
  if (
    !Array.isArray(z.joined) ||
    z.joined.length > visitors.length ||
    !z.joined.every((x) => visitors.some((v) => x === v)) ||
    new Set(z.joined).size !== z.joined.length
  )
    return false;
  return (
    Array.isArray(z.refuge) &&
    z.refuge.length <= s.officers.length &&
    z.refuge.every(
      (x) =>
        x &&
        (s.officers.some((o, i) => i > 0 && !o.hired && o.id === x.name) ||
          (scholarFrom(x.name) > 0 && !z.joined.includes(x.name))) &&
        (num(x.realm, 10, 1) || num(x.realm, s.wars.length - 1, oldSplit)) &&
        ![7, 8].includes(x.realm),
    ) &&
    new Set(z.refuge.map((x) => x.name)).size === z.refuge.length
  );
}
