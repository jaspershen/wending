import { sites } from "./frontier.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  army,
  advance,
  choose,
  council,
  factions,
  finish,
  fresh,
  start,
  tick,
} from "./game.ts";
import { decode } from "./migration.ts";
import { realms, fills, inks } from "./realms.ts";
import { geo } from "./atlas-data.ts";
test("剧本每城对应一块疆域，各势力颜色互异", () => {
  const s = fresh();
  assert.equal(geo.districts.length, s.cities.length);
  assert.equal(geo.cities.length, s.cities.length);
  assert.equal(fills.length, factions.length);
  assert.equal(inks.length, factions.length);
  assert.equal(new Set(fills).size, factions.length);
  assert.ok(geo.districts.every((d) => d.startsWith("M") && d.endsWith("Z")));
  assert.ok(
    geo.borders.every(
      ({ a, b, d }) => s.cities[a] && s.cities[b] && a !== b && d,
    ),
  );
});
test("开局十六方统计，驻军与亲军、禁军分列，原档不变", () => {
  const s = fresh(),
    before = structuredClone(s);
  const all = realms(s);
  assert.equal(all.length, 16);
  const zhou = all.find((r) => r.id === 0)!;
  assert.equal(
    zhou.guards,
    s.cities.filter((c) => !c.owner).reduce((n, c) => n + c.guards, 0),
  );
  assert.equal(
    zhou.population,
    s.cities.filter((c) => !c.owner).reduce((n, c) => n + c.pop, 0),
  );
  assert.equal(zhou.mobile, 32200);
  assert.ok(all.every((r) => r.mine || r.mobile === null));
  assert.equal(
    all.reduce((n, r) => n + r.cities.length, 0),
    351,
  );
  assert.ok(
    all.every((r) =>
      r.neighbors.every((i) =>
        all.find((other) => other.id === i)?.neighbors.includes(r.id),
      ),
    ),
  );
  assert.deepEqual(s, before);
});
test("议和、失地、收复和消亡实时变更势力信息", () => {
  const s = fresh();
  council(s, "和谈", 2);
  assert.equal(realms(s).find((r) => r.id === 2)?.relation, "停战 60 日");
  const before = realms(s)[0].guards;
  start(s, 4, 0, 8000, 2);
  advance(s, 10);
  for (let i = 0; i < 110 && !s.battle!.outcome; i++) tick(s);
  assert.equal(s.battle!.outcome, "大捷");
  const after = realms(s);
  assert.equal(after.find((r) => r.id === 0)?.guards, before + 500);
  assert.equal(after.find((r) => r.id === 1)?.cities.length, 9);
  for (const c of s.cities) if (c.owner === 1 && c.id !== "太原") c.owner = 0;
  s.battle = null;
  start(s, 3, 0, army(s), 2);
  advance(s, 10);
  finish(s, "大捷");
  assert.equal(
    realms(s).find((r) => r.id === 1),
    undefined,
  );
  assert.equal(realms(s).find((r) => r.mine)?.cities.length, 128);
});
test("自立后赵氏与后周分列，旧版大宋存档正常显示", () => {
  const s = fresh();
  s.event = "陈桥驿变";
  choose(s, 2);
  const after = realms(s);
  assert.deepEqual(after.find((r) => r.mine)?.cities, [0, 1, 13]);
  assert.equal(after.find((r) => r.id === 0)?.cities.length, 115);
  const song = decode(
    readFileSync(
      new URL("./fixtures/v1-campaign.json", import.meta.url),
      "utf8",
    ),
  );
  assert.equal(realms(song).find((r) => r.mine)?.name, "大宋");
  assert.equal(
    realms(song).find((r) => r.id === 0),
    undefined,
  );
});

import { roads, seats } from "./prefectures.ts";
test("周末州府、同名州及陆海通路全图连通", () => {
  const s = fresh();
  assert.deepEqual(
    factions.map((_, i) => s.cities.filter((c) => c.owner === i).length),
    [
      118,
      10,
      48,
      21,
      46,
      13,
      3,
      0,
      0,
      47,
      10,
      ...factions.slice(11, 70).map(() => 0),
      8,
      4,
      3,
      5,
      4,
      4,
      ...factions.slice(76, 100).map(() => 0),
      7,
      ...factions.slice(101).map(() => 0),
    ],
  );
  assert.equal(new Set(s.cities.map((c) => c.id)).size, seats.length);
  for (const [id, names] of [
    [0, "瀛州 莫州 霸州 雄州·冀 寿州 扬州 通州·淮"],
    [3, "金陵 泉州 漳州 洪州 剑州·闽"],
    [4, "成都 兴元 剑州·蜀 通州·蜀"],
    [9, "广州 雄州·粤 琼州"],
  ] as const) {
    for (const name of names.split(" "))
      assert.equal(s.cities.find((c) => c.name === name)?.owner, id);
  }
  const links = seats.map(() => new Set<number>());
  for (const [a, b] of roads) {
    assert.ok(a !== b && seats[a] && seats[b] && !links[a].has(b));
    links[a].add(b);
    links[b].add(a);
  }
  for (const id of [-1, ...realms(s).map((r) => r.id)]) {
    const rows = s.cities.flatMap((c, i) =>
      id === -1 || c.owner === id ? [i] : [],
    );
    const visited = new Set([rows[0]]);
    for (const i of visited)
      for (const j of links[i]) if (rows.includes(j)) visited.add(j);
    assert.equal(visited.size, rows.length);
  }
});

test("所有州城图钉和剧本坐标一一对应", () => {
  seats.forEach(([, , lon, lat], i) => {
    if (i >= 284) {
      assert.deepEqual(geo.cities[i], sites[i - 284].slice(5));
      return;
    }
    assert.deepEqual(geo.cities[i], [
      Math.round((lon - 100) * 400) / 10,
      Math.round((43 - lat) * 400) / 10,
    ]);
  });
});
