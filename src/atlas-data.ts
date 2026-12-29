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
export const geo = {
  ...base,
  cities,
  districts,
  borders,
  land: base.land.replace("960,0 0,0 0,1040", "960,-150 -390,-150 -390,1040"),
};
export const west = 390,
  span = 960 + west;
