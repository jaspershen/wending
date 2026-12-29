import { northStart } from "./liao.ts";
import { geo as base } from "./geography.ts";
import { sites, oldTowns } from "./frontier.ts";
type Point = [number, number];
const cities = base.cities.concat(sites.map((r) => [r[5], r[6]]));
const borders = base.borders.slice();
const districts = base.districts.slice();
// Reassign the old Quanzhou offshore patch before drawing the island's own districts.
districts[167] = districts[167]
  .split("M")
  .filter((d) => !d.startsWith("838.9,726.8"))
  .join("M");
const island = base.land
  .split("M")
  .find((x) => x.startsWith("877.1,719.3"))!
  .slice(0, -1)
  .split(" ")
  .map((pair) => pair.split(",").map(Number) as Point);
const path = (points: Point[]) =>
  "M" +
  points
    .map(([x, y]) => Math.round(x * 10) / 10 + "," + Math.round(y * 10) / 10)
    .join(" ");
// Clip the schematic frontier to the perpendicular bisectors of its towns.
function partition(start: number, end: number, outline: Point[]) {
  for (let i = oldTowns + start; i < oldTowns + end; i++) {
    let cell = outline;
    const [x, y] = cities[i];
    for (let j = oldTowns + start; j < oldTowns + end; j++) {
      if (i === j) continue;
      const [u, v] = cities[j];
      const side = ([a, b]: Point) =>
        (a - (x + u) / 2) * (u - x) + (b - (y + v) / 2) * (v - y);
      const next: Point[] = [];
      cell.forEach((p, k) => {
        const q = cell[(k + 1) % cell.length],
          a = side(p),
          b = side(q);
        if (a <= 0) next.push(p);
        if ((a < 0 && b > 0) || (a > 0 && b < 0))
          next.push([
            p[0] + ((q[0] - p[0]) * a) / (a - b),
            p[1] + ((q[1] - p[1]) * a) / (a - b),
          ]);
      });
      cell = next;
    }
    districts.push(path(cell) + "Z");
    cell.forEach((p, k) => {
      const q = cell[(k + 1) % cell.length];
      const j = cities.findIndex(
        ([u, v], index) =>
          index > i &&
          index < oldTowns + end &&
          [p, q].every(
            ([a, b]) =>
              Math.abs(
                (a - (x + u) / 2) * (u - x) + (b - (y + v) / 2) * (v - y),
              ) < 0.001,
          ),
      );
      if (j >= 0 && Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.05) {
        const previous = borders.find((line) => line.a === i && line.b === j);
        if (previous) previous.d += path([p, q]);
        else borders.push({ a: i, b: j, d: path([p, q]) });
      }
    });
  }
}
partition(0, 8, [
  [-80, 731],
  [-49, 659],
  [-25, 640],
  [7, 600],
  [44, 610],
  [77, 578],
  [118, 621],
  [168, 634],
  [211, 681],
  [226, 725],
  [186, 772],
  [134, 819],
  [80, 799],
  [41, 818],
  [-4, 768],
  [-65, 773],
]);
partition(8, 24, [
  [-380, 52],
  [-300, 15],
  [-222, 6],
  [-139, 9],
  [-68, 26],
  [-33, 72],
  [28, 89],
  [56, 130],
  [125, 137],
  [209, 190],
  [194, 253],
  [136, 277],
  [76, 233],
  [14, 210],
  [-84, 196],
  [-130, 234],
  [-207, 288],
  [-271, 279],
  [-333, 302],
  [-382, 260],
]);
partition(24, 28, island);
// Trace the shared edge of the old northern districts so new territory
// does not cover any existing city, including those in migrated campaigns.
const rim: Point[] = [];
const hetaoStart = oldTowns + 28;
function northernEdge(a: number, east: string, west: string) {
  const ring = base.districts[a].slice(1, -1).split(" ");
  const side = ring
    .slice(ring.indexOf(east), ring.indexOf(west) + 1)
    .map((v) => v.split(",").map(Number) as Point);
  rim.push(...side.slice(rim.length ? 1 : 0));
  let last = -1;
  for (let i = 1; i < side.length; i++) {
    const p = side[i - 1],
      q = side[i];
    const dist = ([x, y]: number[]) =>
      (p[0] + q[0] - 2 * x) ** 2 + (p[1] + q[1] - 2 * y) ** 2;
    let b = hetaoStart;
    for (let j = b + 1; j < northStart; j++)
      if (dist(cities[j]) < dist(cities[b])) b = j;
    if (b !== last) borders.push({ a, b, d: path([p, q]) });
    else borders[borders.length - 1].d += " " + q.join(",");
    last = b;
  }
}
northernEdge(140, "483,114.9", "471.9,125.8");
northernEdge(107, "471.9,125.8", "385,144.5");
northernEdge(70, "385,144.5", "379.2,149.7");
northernEdge(69, "379.2,149.7", "332.5,175.2");
northernEdge(72, "332.5,175.2", "303.3,181.4");
northernEdge(74, "303.3,181.4", "288.6,180.2");
northernEdge(73, "288.6,180.2", "224,172");
partition(28, 35, [
  ...rim,
  [209, 164],
  [206, 139],
  [224, 127],
  [235, 101],
  [261, 79],
  [306, 54],
  [350, 51],
  [380, 42],
  [419, 53],
  [452, 66],
  [471, 82],
]);

// Follow the existing north rim exactly. No legacy province changes shape.
const frontier: Point[] = [];
const northEdges = new Map<string, { a: number; b: number; d: string }>();
function edge(a: number, side: Point[]) {
  for (let k = 1; k < side.length; k++) {
    const p = side[k - 1],
      q = side[k];
    if (p[0] === q[0] && p[1] === q[1]) continue;
    const dist = ([x, y]: number[]) =>
      (p[0] + q[0] - 2 * x) ** 2 + (p[1] + q[1] - 2 * y) ** 2;
    let b = northStart;
    for (let j = b + 1; j < cities.length; j++)
      if (dist(cities[j]) < dist(cities[b])) b = j;
    const key = a + "-" + b;
    const entry = northEdges.get(key) ?? { a, b, d: "" };
    entry.d += path([p, q]);
    northEdges.set(key, entry);
  }
  frontier.push(...side.slice(frontier.length ? 1 : 0));
}
function follow(i: number, from: string, to: string) {
  const ring = districts[i].slice(1).split("Z")[0].split(" ");
  const l = ring.indexOf(from),
    r = ring.indexOf(to);
  if (l < 0 || r < l) throw Error("Unmatched map edge: " + i);
  edge(
    i,
    ring.slice(l, r + 1).map((v) => v.split(",").map(Number) as Point),
  );
}
follow(137, "789.2,122.4", "762.5,83.7");
follow(138, "762.5,83.7", "726.8,84.3");
follow(135, "726.8,84.3", "699.8,84.6");
follow(134, "699.8,84.6", "658.9,84.9");
follow(145, "658.9,84.9", "626.1,73.6");
follow(144, "626.1,73.6", "624.3,71.8");
follow(143, "624.3,71.8", "604,75");
follow(146, "604,75", "550.4,82.5");
follow(141, "550.4,82.5", "502.5,108.9");
follow(147, "502.5,108.9", "483,114.9");
edge(313, [
  [483, 114.9],
  [471, 82],
  [452, 66],
  [429.1, 57],
]);
edge(314, [
  [429.1, 57],
  [419, 53],
  [380, 42],
  [354, 49.8],
]);
edge(315, [
  [354, 49.8],
  [350, 51],
  [306, 54],
]);
borders.push(...northEdges.values());
const shore = base.land
  .slice(base.land.indexOf("791,122 "), base.land.indexOf("960,0 0,0"))
  .trim()
  .split(" ")
  .reverse()
  .map((v) => v.split(",").map(Number) as Point);
partition(northStart - oldTowns, sites.length, [
  ...frontier,
  [279, 31],
  [253, 25],
  [239, 10],
  [221, 11],
  [193, -17],
  [166, -18],
  [139, -33],
  [130, -60],
  [117, -79],
  [104, -76],
  [81, -106],
  [84, -123],
  [68, -142],
  [65, -167],
  [82, -170],
  [102, -197],
  [145, -204],
  [157, -197],
  [171, -217],
  [177, -236],
  [188, -242],
  [219, -237],
  [245, -253],
  [269, -254],
  [291, -277],
  [328, -269],
  [346, -249],
  [369, -240],
  [386, -245],
  [411, -237],
  [437, -254],
  [459, -254],
  [481, -247],
  [514, -251],
  [529, -261],
  [551, -264],
  [566, -286],
  [585, -289],
  [604, -282],
  [632, -298],
  [661, -299],
  [693, -326],
  [716, -320],
  [734, -307],
  [739, -285],
  [758, -272],
  [778, -269],
  [796, -248],
  [792, -218],
  [808, -189],
  [833, -183],
  [851, -165],
  [875, -161],
  [893, -176],
  [915, -168],
  [928, -132],
  [956, -138],
  [969, -121],
  [994, -133],
  [1006, -137],
  [1031, -130],
  [1044, -101],
  [1039, -83],
  [1052, -59],
  [1037, -32],
  [1022, -27],
  [1012, -6],
  [998, -6],
  [984, 14],
  [993, 32],
  [1003, 55],
  [992, 62],
  [986, 83],
  [973, 88],
  [959, 107],
  ...shore,
]);
export const north = 414,
  depth = 1040 + north;
export const geo = {
  ...base,
  cities,
  districts,
  borders,
  land: base.land.replace(
    "960,0 0,0 0,1040",
    "967,125 971,128 969,135 983,141 982,147 995,148 998,153 1003,165 1015,169 1017,185 1011,191 1014,198 1025,197 1037,205 1031,210 1036,217 1030,230 1045,239 1058,229 1068,241 1080,227 1080,-414 -390,-414 -390,1040",
  ),
};
export const west = 390,
  span = 1080 + west;
