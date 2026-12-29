import { liaoMap, liaoRoutes } from "./liao.ts";
// IDs 0–69, officers 0–43 and towns 0–283 are permanent in V0.61 saves.
// Western coordinates are compressed for the atlas only. Travel uses lon/lat.
// V0.62–65 assigned 70–75 to courts, 76–87 to their rebel generals
// and 88–99 to civil wars. Append subsequent realms in blocks of five.
// Save 67 appends Song officers and a rebellion slot per officer, after Hetao.
export const priorOfficers = 58,
  priorFactions = 105;
export const songStaff =
  "李继勋 田重进 崔彦进 米信 张琼 王继勋 郭守文 李汉琼 李怀忠 刘廷让 曹翰 侯章 张永安 赵延进 郭廷谓 马仁瑀 韩重赟 桑珪 赵赞 刘遇 王仁赡 张铎 白重赞 马怀德".split(
    " ",
  );
export const hetao = 100;
export const townsBeforeHetao = 312,
  officersBeforeHetao = 56;
export const realmsOfFrontier = [
  {
    name: "大理",
    region: "云南",
    ruler: "段思聪",
    seat: "羊苴咩",
    bio: "大理段氏据洱海，北通蜀地，东望岭南。山路险远，宜分守关口。",
    staff: ["高彦山", "董成川"],
    army: "洱海军",
    land: 1,
    order: [1, 0, 2],
    color: "#77b698",
    ink: "#145b43",
    titles: "滇洱",
    houses: "段高董",
    branch: ["洱海府", "拓东军", "段承安", "高怀川"],
  },
  {
    name: "甘州回鹘",
    region: "河西东段",
    ruler: "甘州可汗",
    seat: "甘州",
    bio: "以甘州为中心，控制河西商道的东段。可东出灵州，亦可西争瓜沙。可汗以称号代名。",
    staff: ["药罗葛宁", "安守道"],
    army: "甘州骑军",
    land: 0,
    order: [0, 2, 1],
    color: "#d9ba72",
    ink: "#745014",
    titles: "甘陇",
    houses: "安石康",
    branch: ["甘州府", "河西军", "安延德", "石善勇"],
  },
  {
    name: "归义军",
    region: "河西西段",
    ruler: "曹元忠",
    seat: "沙州",
    bio: "曹氏据瓜、沙二州，以敦煌为治所。商旅往来，向东通河西，向西联络绿洲诸国。",
    staff: ["曹延信", "索文远"],
    army: "瓜沙军",
    land: 3,
    order: [1, 2, 0],
    color: "#df917e",
    ink: "#803421",
    titles: "沙瓜",
    houses: "曹索张",
    branch: ["沙州府", "瓜州军", "曹怀明", "索玄武"],
  },
  {
    name: "高昌回鹘",
    region: "西域北道",
    ruler: "高昌王",
    seat: "高昌",
    bio: "据吐鲁番盆地，联结天山南北商道。王名以称号代替，形势按剧本概化。",
    staff: ["仆固安", "白延兴"],
    army: "天山军",
    land: 0,
    order: [0, 1, 2],
    color: "#92a8d6",
    ink: "#313d84",
    titles: "昌庭",
    houses: "白安康",
    branch: ["高昌府", "北庭军", "白怀忠", "安仁远"],
  },
  {
    name: "于阗",
    region: "西域南道",
    ruler: "李圣天",
    seat: "于阗城",
    bio: "于阗王庭依昆仑山北麓的绿洲而立。玉石与丝绸往来于沙州和西域诸地。",
    staff: ["尉迟明", "李怀玉"],
    army: "白玉军",
    land: 1,
    order: [2, 1, 0],
    color: "#c1cb81",
    ink: "#535d1f",
    titles: "于玉",
    houses: "李尉白",
    branch: ["白玉府", "南道军", "李延安", "白崇玉"],
  },
  {
    name: "台湾诸社",
    region: "台湾",
    ruler: "诸社盟首",
    seat: "淡水河口",
    bio: "架空设定。以台湾岛铁器时代聚落与海上往来为背景，假设各社推举盟首。地名用于定位，未假定当时全岛已有统一王朝。",
    staff: ["海岬", "潮石"],
    army: "海峡舟师",
    land: 2,
    order: [2, 0, 1],
    color: "#67bfca",
    ink: "#10586f",
    titles: "潮岬",
    houses: "海林石",
    branch: ["北岸诸社", "南岸诸社", "远潮", "南石"],
  },
  {
    name: "河套诸部",
    region: "河套",
    ruler: "王甲",
    seat: "丰州",
    bio: "王甲是藏才族首领，史载开宝二年归宋。剧本设想他在建隆元年与沿河各部结盟，以丰州为牙帐，扼守黄河渡口。联盟、辖界和据点建制均为架空。",
    staff: ["王承美", "贺兰朔"],
    army: "河套骑军",
    land: 0,
    order: [0, 1, 2],
    color: "#e0a575",
    ink: "#77370f",
    titles: "套丰",
    houses: "王贺拓",
    branch: ["丰州府", "阴山军", "王景元", "贺兰川"],
  },
  {
    name: "清源军",
    region: "泉漳",
    ruler: "留从效",
    seat: "泉州",
    bio: "留从效据泉、漳，奉南唐正朔而自掌军政，通商海外。剧本按实际控制单列。",
    staff: ["张汉思", "陈洪进"],
    army: "清源水军",
    land: 1,
    order: [2, 1, 0],
    color: "#83c6dd",
    ink: "#144c62",
    titles: "泉漳",
    houses: "留张陈",
    branch: ["泉州府", "漳州军", "留绍基", "陈文显"],
  },
  {
    name: "凉州诸部",
    region: "武威",
    ruler: "诸部首领",
    seat: "凉州",
    bio: "凉州蕃汉军民与诸部共守武威，扼河西东口。为便于推演合为一方，首领、将领与部界为设定。",
    staff: ["折逋延河", "温末罗丹"],
    army: "武威诸骑",
    land: 0,
    order: [0, 2, 1],
    color: "#dab68a",
    ink: "#713821",
    titles: "凉武",
    houses: "折温罗",
    branch: ["凉州府", "武威军", "折逋延川", "温末桑杰"],
  },
];
export const roster91 = priorOfficers + songStaff.length,
  factions91 = priorFactions + songStaff.length;
export const oldTowns = 284,
  oldOfficers = 44,
  oldFactions = 70,
  oldSplit = 54;
export const frontierId = (i: number) =>
  i < 6 ? oldFactions + i : i === 6 ? hetao : factions91 + (i - 7) * 5;
export const frontierIndex = (id: number) =>
  id < 76
    ? id - oldFactions
    : id === hetao
      ? 6
      : id < factions91
        ? -1
        : 7 + (id - factions91) / 5;
export const frontier = (id: number) => realmsOfFrontier[frontierIndex(id)];
// Keep the parallel tables for names, rulers, map fills and inks in save order.
export function frontierSlots<T>(realms: T[], rebels: T[], splits: T[]) {
  return [
    ...realms.slice(0, 6),
    ...rebels.slice(0, 12),
    ...splits.slice(0, 12),
    realms[6],
    ...rebels.slice(12, 14),
    ...splits.slice(12, 14),
    ...rebels.slice(14, roster91 - oldOfficers),
    ...realms.slice(7).flatMap((r, i) => {
      const j = roster91 - oldOfficers + 2 * i;
      return [
        r,
        ...rebels.slice(j, j + 2),
        ...splits.slice(14 + 2 * i, 16 + 2 * i),
      ];
    }),
  ];
}
export const rebelId = (index: number) =>
  index >= roster91
    ? factions91 +
      Math.floor((index - roster91) / 2) * 5 +
      1 +
      ((index - roster91) % 2)
    : index >= priorOfficers
      ? priorFactions + index - priorOfficers
      : index < oldOfficers
        ? 11 + index - 1
        : index < officersBeforeHetao
          ? 76 + index - oldOfficers
          : hetao +
            5 * Math.floor((index - officersBeforeHetao) / 2) +
            1 +
            ((index - officersBeforeHetao) % 2);
export const splitId = (k: number) =>
  k < 8 ? oldSplit + 2 * k : k < 14 ? 88 + 2 * (k - 8) : frontierId(k - 8) + 3;
const additionalSlot = (id: number) =>
  id >= hetao && id < priorFactions
    ? id - hetao
    : id >= factions91 && id < frontierId(realmsOfFrontier.length)
      ? (id - factions91) % 5
      : -1;
export const isRebel = (id: number) =>
  (id >= 11 && id < oldSplit) ||
  (id >= 76 && id < 88) ||
  [1, 2].includes(additionalSlot(id)) ||
  (id >= priorFactions && id < priorFactions + songStaff.length);
export const isSplit = (id: number) =>
  (id >= oldSplit && id < oldFactions) ||
  (id >= 88 && id < hetao) ||
  additionalSlot(id) >= 3;
export const sites: [string, number, number, number, string, number, number][] =
  [
    ["羊苴咩", 70, 100.16, 25.69, "大理/云南/洱海", 7, 692],
    ["善阐", 70, 102.71, 25.04, "昆明/拓东/滇池", 108, 719],
    ["弄栋", 70, 101.23, 25.5, "姚安/统矢府", 52, 700],
    ["永昌", 70, 99.16, 25.12, "保山", -34, 715],
    ["通海", 70, 102.76, 24.11, "玉溪", 111, 756],
    ["石城", 70, 103.8, 25.5, "曲靖", 152, 700],
    ["会川", 70, 102.26, 26.66, "会理/金沙江", 88, 647],
    ["鄯巨", 70, 100.19, 26.7, "鹤庆", 10, 651],
    ["甘州", 71, 100.46, 38.93, "张掖/河西走廊", 25, 162],
    ["肃州", 71, 98.49, 39.73, "酒泉/河西走廊", -23, 133],
    ["删丹", 71, 101.09, 38.79, "山丹/河西走廊", 68, 173],
    ["凉州", 71, 102.64, 37.93, "武威/河西走廊", 112, 206],
    ["沙州", 72, 94.66, 40.14, "敦煌/河西走廊", -92, 117],
    ["瓜州", 72, 95.93, 40.53, "锁阳城/河西走廊", -57, 98],
    ["寿昌", 72, 94.18, 39.89, "阳关/河西走廊", -129, 136],
    ["高昌", 73, 89.53, 42.85, "吐鲁番/西域", -181, 58],
    ["北庭", 73, 89.19, 44.01, "吉木萨尔/西域", -203, 21],
    ["伊州", 73, 93.51, 42.82, "哈密/西域", -115, 42],
    ["焉耆", 73, 86.57, 42.06, "喀喇沙尔/西域", -231, 82],
    ["龟兹", 73, 82.96, 41.72, "库车/西域", -294, 74],
    ["于阗城", 74, 79.93, 37.12, "和田/西域", -309, 234],
    ["皮山", 74, 78.28, 37.62, "西域", -345, 214],
    ["于田", 74, 81.68, 36.85, "于田/西域", -267, 245],
    ["且末", 74, 85.53, 38.15, "西域", -208, 194],
    ["淡水河口", 75, 121.4, 25.15, "台湾/臺灣/十三行", 857, 717],
    ["中部海岸", 75, 120.59, 24.14, "台湾/臺灣/台中", 831, 753],
    ["西南平原", 75, 120.2, 23, "台湾/臺灣/台南", 816, 801],
    ["东岸纵谷", 75, 121.17, 23.1, "台湾/臺灣/花东", 847, 795],
    [
      "丰州",
      hetao,
      110.44,
      39.22,
      "河套/藏才部/王甲/鄂尔多斯/准格尔旗",
      407,
      120,
    ],
    ["胜州故城", hetao, 111.36, 40.17, "河套/胜州/黄河渡口/准格尔旗", 448, 94],
    ["九原", hetao, 109.87, 40.62, "河套/包头/阴山/前套", 390, 71],
    [
      "天德故城",
      hetao,
      108.81,
      40.98,
      "河套/天德军/乌梁素海/乌拉特前旗",
      330,
      84,
    ],
    ["永丰", hetao, 107.78, 41.05, "河套/五原/临河/后套/巴彦淖尔", 276, 103],
    ["贺兰口", hetao, 105.99, 38.76, "河套/贺兰山/银川/西套", 236, 147],
    ["河曲营", hetao, 108.99, 39.59, "河套/鄂尔多斯/伊金霍洛旗/党项", 347, 134],
    ...liaoMap,
  ];
export const routesWest = [
  [0, 2],
  [0, 3],
  [0, 7],
  [1, 2],
  [1, 4],
  [1, 5],
  [1, 6],
  [2, 6],
  [2, 7],
  [3, 7],
  [4, 5],
  [5, 6],
  [6, 7],
  [8, 9],
  [8, 10],
  [9, 13],
  [10, 11],
  [12, 13],
  [12, 14],
  [12, 17],
  [13, 17],
  [14, 23],
  [15, 16],
  [15, 17],
  [15, 18],
  [16, 17],
  [18, 19],
  [19, 20],
  [20, 21],
  [20, 22],
  [22, 23],
  [24, 25],
  [24, 27],
  [25, 26],
  [25, 27],
  [26, 27],
  [28, 29],
  [28, 30],
  [28, 34],
  [29, 30],
  [30, 31],
  [30, 34],
  [31, 32],
  [31, 34],
  [32, 33],
  [32, 34],
  [33, 34],
]
  .map(([a, b]) => [a + oldTowns, b + oldTowns])
  .concat([
    [73, 295],
    [80, 295],
    [186, 290],
    [211, 289],
    [251, 288],
    [167, 309],
    [213, 308],
    [107, 312],
    [130, 312],
    [140, 313],
    [73, 317],
    [69, 318],
    [70, 312],
    ...liaoRoutes,
  ]);
