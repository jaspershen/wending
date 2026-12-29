import { regions960 } from "./regions.ts";
import type { Game } from "./game.ts";
import { frontierId } from "./frontier.ts";

export const qingyuan = frontierId(7),
  liangzhou = frontierId(8);
// Population and deployable soldiers in thousands. These are scenario inputs,
// not census returns. Never reapply during migration or a change of dynasty.
type Scale = { population: number; troops: number; basis: string };
export const opening: Record<number, Scale> = {
  1: {
    population: 350,
    troops: 30,
    basis:
      "北汉仅余太原及河东诸州。979 年归宋仅录 35,220 户，考虑战乱耗损与漏籍，上调开局推算。麟州已归后周。",
  },
  3: {
    population: 3275,
    troops: 120,
    basis:
      "南唐已失江北。975 年归宋录 655,065 户，泉、漳另计。据十九州布点，军镇并入邻州。重兵守金陵和长江沿线。",
  },
  4: {
    population: 2670,
    troops: 130,
    basis:
      "后蜀据两川、汉中。965 年归宋录 534,039 户，人口集中在成都平原，北守剑门、东守夔峡。",
  },
  5: {
    population: 2753,
    troops: 90,
    basis:
      "吴越据两浙与福州。978 年献 550,680 户、兵约 11.5 万。开局可用兵取较低值。",
  },
  6: {
    population: 711,
    troops: 15,
    basis: "荆南辖江陵、归、峡三州，963 年录 142,300 户。以江陵为水陆枢纽。",
  },
  9: {
    population: 1500,
    troops: 65,
    basis:
      "南汉据岭南、海南及郴州。971 年录 170,263 户，史载归宋时六十州，地图合并部分小州，考虑漏籍，人口为宽估。",
  },
  10: {
    population: 750,
    troops: 30,
    basis:
      "武平军据湖南，朗州为治所。湘西山地小州合并推演。963 年录 97,388 户，考虑连年战乱，开局人口取较高估值。",
  },
  [qingyuan]: {
    population: 760,
    troops: 18,
    basis: "留从效名义奉南唐，实掌泉漳。978 年陈洪进献二州 151,978 户。",
  },
  70: {
    population: 1050,
    troops: 42,
    basis: "据洱海、善阐、永昌及滇南等地，以八处城镇代表诸部与山地腹地。",
  },
  71: {
    population: 145,
    troops: 14,
    basis: "以甘州为中心，计肃州、删丹等绿洲和牧地。凉州另计。",
  },
  72: {
    population: 85,
    troops: 6,
    basis: "归义军以瓜、沙二州为主，寿昌代表阳关一带。",
  },
  73: {
    population: 280,
    troops: 17,
    basis: "以高昌、北庭及天山商路沿线绿洲为范围，西部据点归属从简。",
  },
  74: {
    population: 180,
    troops: 10,
    basis: "以于阗绿洲为中心，沿塔里木盆地南缘布置诸城。",
  },
  75: {
    population: 80,
    troops: 3,
    basis:
      "岛上各社分散居住，合并推演。没有统一政权或常备军，兵力表示可集结人手。",
  },
  100: {
    population: 115,
    troops: 11,
    basis: "以丰州与黄河渡口为据点，诸部联盟属剧本设定，兵力按可集结骑众估算。",
  },
  [liangzhou]: {
    population: 65,
    troops: 5,
    basis: "以武威绿洲代表凉州蕃汉地方势力。诸部合并推演。",
  },
};
const centers = new Set(
  "成都 广州 杭州 金陵 江陵 泉州 苏州 越州 洪州 鄂州 福州 潭州 善阐 永昌 桂州 明州 梓州 嘉州 润州 常州 渝州".split(
    " ",
  ),
);
const forts = new Set(
  "兴元 剑州·蜀 夔州 代州 忻州 辽州 鄂州 润州 江州 福州 苏州 潭州 岳州 郴州 韶州 邕州 会川 北庭 瓜州 肃州".split(
    " ",
  ),
);
export function setOpening960(s: Game) {
  const lin = s.cities.findIndex((c) => c.id === "麟州");
  Object.assign(s.cities[lin], { owner: s.side, guards: 0, pop: 15000 });
  // Replacing the zones array invalidates the cached city -> district lookup.
  s.zones = regions960.map((z) => ({
    ...z,
    cities: [...z.cities],
    chief: s.zones[z.id]?.chief ?? -1,
    deputy: s.zones[z.id]?.deputy ?? -1,
  }));
  for (const c of s.cities) {
    if (c.id === "泉州" || c.id === "漳州") c.owner = qingyuan;
    if (c.id === "凉州") c.owner = liangzhou;
    if (c.id === "泉州" || c.id === "凉州")
      Object.assign(c, { cap: true, wall: 85, wealth: 90 });
  }
  for (const [id, { population, troops }] of Object.entries(opening)) {
    const towns = s.cities.filter((c) => c.owner === Number(id));
    for (const key of ["pop", "guards"] as const) {
      // Allocate cumulative quotas to preserve exact totals after rounding.
      const weights = towns.map((c) =>
        key === "pop"
          ? c.cap
            ? 6
            : centers.has(c.id)
              ? 3
              : 1
          : c.cap
            ? 6
            : forts.has(c.id)
              ? 4
              : centers.has(c.id)
                ? 2
                : 1,
      );
      const total = weights.reduce((a, b) => a + b, 0),
        quota = key === "pop" ? population * 10 : troops * 10;
      let used = 0,
        weight = 0;
      towns.forEach((c, i) => {
        weight += weights[i];
        const upto = Math.round((quota * weight) / total);
        c[key] = (upto - used) * 100;
        used = upto;
      });
    }
  }
}
