import { northStart } from "./liao.ts";
import { realmsOfFrontier } from "./frontier.ts";
import { seats } from "./prefectures.ts";
import type { Game } from "./game.ts";

// Scenario boundaries stay fixed as the frontier moves. The first friendly
// site nearest the original hub takes command if the hub is not held.
const anchors = [
  ["京畿", "开封"],
  ["河洛", "洛阳"],
  ["昭义", "潞州"],
  ["河北", "大名"],
  ["镇定", "镇州"],
  ["淄青", "青州"],
  ["徐泗", "徐州"],
  ["淮南", "寿州"],
  ["淮东", "扬州"],
  ["山南", "襄州"],
  ["关中", "京兆"],
  ["陇右", "秦州"],
  ["朔方", "夏州"],
  ["河东", "太原"],
  ["幽燕", "幽州"],
  ["云朔", "云州"],
  ["江南", "金陵"],
  ["江西", "洪州"],
  ["闽南", "泉州"],
  ["西川", "成都"],
  ["东川", "渝州"],
  ["汉中", "兴元"],
  ["两浙", "杭州"],
  ["荆南", "江陵"],
  ["岭南", "广州"],
  ["桂管", "桂州"],
  ["琼崖", "琼州"],
  ["湖南", "潭州"],
  ...realmsOfFrontier.slice(0, 7).map((r) => [r.region, r.seat]),
  ["临潢", "临潢府"],
  ["漠北", "胪朐河"],
  ["漠南", "阴山北麓"],
  ["奚地", "奚王帐"],
  ["辽西", "锦州"],
  ["辽东", "辽阳府"],
  ["黄龙", "黄龙府"],
];
export function distance(i: number, j: number) {
  const a = seats[i],
    b = seats[j];
  return Math.hypot(91 * (a[2] - b[2]), 111 * (a[3] - b[3]));
}
export type Zone = {
  id: number;
  name: string;
  hub: number;
  cities: number[];
  chief: number;
  deputy: number;
};
export const regions: Zone[] = anchors.map(([name, seat], id) => ({
  id,
  chief: -1,
  deputy: -1,
  name: name + "军区",
  hub: seats.findIndex((c) => c[0] === seat),
  cities: [] as number[],
}));
const byCity = seats.map(([, side], i) => {
  const region = regions
    .filter(
      (r) =>
        seats[r.hub][1] === side && i >= northStart === r.hub >= northStart,
    )
    .reduce((a, b) => (distance(i, a.hub) <= distance(i, b.hub) ? a : b));
  region.cities.push(i);
  return region;
});
for (const r of regions)
  r.cities.sort((a, b) => distance(a, r.hub) - distance(b, r.hub));
// Foreign commands keep their original geography even if the player redraws
// a captured district. Preserve the pre-960 scenario for old campaigns.
const indexOf = (name: string) => seats.findIndex((c) => c[0] === name);
const lin = indexOf("麟州"),
  quan = indexOf("泉州");
export const regions960 = regions.map((z) => ({
  ...z,
  cities:
    seats[z.hub][0] === "夏州"
      ? [...z.cities, lin]
      : z.cities.filter((i) => i !== lin),
}));
for (const [name, towns] of [
  ["武威军区", ["凉州"]],
  ["闽北军区", ["建州", "剑州·闽", "汀州"]],
] as const) {
  const cities = towns.map(indexOf);
  for (const z of regions960)
    z.cities = z.cities.filter((i) => !cities.includes(i));
  regions960.push({
    id: regions960.length,
    name,
    chief: -1,
    deputy: -1,
    hub: cities[0],
    cities,
  });
}
export const originalRegions = (s: Game) =>
  s.cities[quan]?.cap ? regions960 : regions;
export const foreignDistrict = (s: Game, i: number) =>
  originalRegions(s).find((z) => z.cities.includes(i))!;
// Zones are replaced as a whole when their boundaries change. The index
// is derived, never serialized, and never shared between campaigns.
const indices = new WeakMap<Zone[], Zone[]>();
export function district(city: number, s?: Game): Zone {
  if (!s?.zones.length) return byCity[city];
  let index = indices.get(s.zones);
  if (!index) {
    index = [];
    for (const zone of s.zones) for (const id of zone.cities) index[id] = zone;
    indices.set(s.zones, index);
  }
  return index[city];
}
export const assigned = (s: Game, i: number) =>
  i < 0 ? undefined : s.zones.find((z) => z.chief === i || z.deputy === i);
export function color(id: number) {
  const palette = [
    "#edb85b",
    "#82bfa0",
    "#c996d4",
    "#88b8e6",
    "#e39176",
    "#99cecc",
    "#c7cf75",
    "#df9ca8",
    "#8c9ad8",
    "#deaa77",
    "#87bbd3",
    "#c2a2e3",
    "#c1cb9d",
  ];
  return (
    palette[id] ?? "hsl(" + ((id * 137.508) % 360).toFixed(2) + " 51% 70%)"
  );
}

export function depot(s: Game, city: number) {
  if (!s.regional) return city;
  const area = district(city, s);
  if (s.cities[0].owner === s.side && area === district(0, s)) return 0;
  if (s.cities[0].owner !== s.side) {
    const seat = s.cities.findIndex((c) => c.owner === s.side);
    if (seat >= 0 && district(seat, s) === area) return seat;
  }
  if (s.cities[area.hub].owner === s.side) return area.hub;
  return area.cities.find((i) => s.cities[i].owner === s.side) ?? -1;
}
export function bases(s: Game) {
  return s.cities.flatMap((c, i) =>
    c.owner === s.side && depot(s, i) === i ? [i] : [],
  );
}
