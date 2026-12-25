import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  army,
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
import { geo } from "./geography.ts";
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
test("开局七国统计，驻军与亲军、禁军分列，原档不变", () => {
  const s = fresh(),
    before = structuredClone(s);
  const all = realms(s);
  assert.equal(all.length, 7);
  const zhou = all.find((r) => r.id === 0)!;
  assert.equal(zhou.guards, 34700);
  assert.equal(zhou.population, 622000);
  assert.equal(zhou.mobile, 9000);
  assert.ok(all.every((r) => r.mine || r.mobile === null));
  assert.equal(
    all.reduce((n, r) => n + r.cities.length, 0),
    15,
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
  start(s, 4, 0, 8000, 2);
  for (let i = 0; i < 110 && !s.battle!.outcome; i++) tick(s);
  assert.equal(s.battle!.outcome, "大捷");
  const after = realms(s);
  assert.equal(after.find((r) => r.id === 0)?.guards, 35200);
  assert.deepEqual(after.find((r) => r.id === 1)?.cities, [3]);
  s.battle = null;
  start(s, 3, 0, army(s), 2);
  finish(s, "大捷");
  assert.equal(
    realms(s).find((r) => r.id === 1),
    undefined,
  );
  assert.equal(realms(s).find((r) => r.mine)?.cities.length, 10);
});
test("自立后赵氏与后周分列，旧版大宋存档正常显示", () => {
  const s = fresh();
  s.event = "陈桥驿变";
  choose(s, 2);
  const after = realms(s);
  assert.deepEqual(after.find((r) => r.mine)?.cities, [0, 1, 13]);
  assert.equal(after.find((r) => r.id === 0)?.cities.length, 5);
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
