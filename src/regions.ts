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
];
function distance(i: number, j: number) {
  const a = seats[i],
    b = seats[j];
  return Math.hypot(91 * (a[2] - b[2]), 111 * (a[3] - b[3]));
}
export const regions = anchors.map(([name, seat]) => ({
  name: name + "军区",
  hub: seats.findIndex((c) => c[0] === seat),
  cities: [] as number[],
}));
const byCity = seats.map(([, side], i) => {
  const region = regions
    .filter((r) => seats[r.hub][1] === side)
    .reduce((a, b) => (distance(i, a.hub) <= distance(i, b.hub) ? a : b));
  region.cities.push(i);
  return region;
});
for (const r of regions)
  r.cities.sort((a, b) => distance(a, r.hub) - distance(b, r.hub));
export const district = (city: number) => byCity[city];
export function depot(s: Game, city: number) {
  if (!s.regional) return city;
  const area = district(city);
  if (s.cities[0].owner !== s.side) {
    const seat = s.cities.findIndex((c) => c.owner === s.side);
    if (seat >= 0 && district(seat) === area) return seat;
  }
  return area.cities.find((i) => s.cities[i].owner === s.side) ?? -1;
}
export function bases(s: Game) {
  return s.cities.flatMap((c, i) =>
    c.owner === s.side && depot(s, i) === i ? [i] : [],
  );
}
