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
      if (j >= 0) borders.push({ a: i, b: j, d: path([p, q]) });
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
    for (let j = b + 1; j < cities.length; j++)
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

export const geo = {
  ...base,
  cities,
  districts,
  borders,
  land: base.land.replace("960,0 0,0 0,1040", "960,-150 -390,-150 -390,1040"),
};
export const west = 390,
  span = 960 + west;
