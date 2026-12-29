import { priorOfficers } from "./frontier.ts";
import { abdicate, designate, teach } from "./dynasty.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {
  advance,
  capital,
  choose,
  date,
  held,
  localArmy,
  newCampaign,
  SONG_START,
  totalArmy,
  valid,
  zhouCampaign,
} from "./game.ts";
import { ledger } from "./accounts.ts";
import { decode } from "./migration.ts";
import { difficulties } from "./opposition.ts";

test("各难度直接建宋，承接后周州府和编制，开局白银两万五千两，粮草和兵力不变", () => {
  for (const difficulty of difficulties.keys()) {
    const s = newCampaign(difficulty, 959),
      old = zhouCampaign(difficulty, 959);
    assert.equal(s.difficulty, difficulty);
    assert.equal(date(s.day), "960年1月1日");
    assert.equal(s.startDay, SONG_START);
    assert.equal(s.house.since, s.day);
    assert.equal(s.side, 7);
    assert.equal(s.path, "黄袍加身");
    assert.equal(s.fear, 0);
    assert.equal(capital(s), 0);
    assert.equal(held(s).length, 119);
    assert.deepEqual(
      s.cities.map((c) => c.owner),
      old.cities.map((c) =>
        c.id === "麟州" || c.owner === 0
          ? 7
          : ["泉州", "漳州"].includes(c.id)
            ? 129
            : c.id === "凉州"
              ? 134
              : c.owner,
      ),
    );
    assert.deepEqual(
      [s.personal, s.regular, localArmy(s), totalArmy(s)],
      [30000, 50000, 200000, 280000],
    );
    assert.deepEqual([s.money, s.grain], [25000, old.grain]);
    for (const [i, o] of old.officers.entries()) {
      if (
        i < priorOfficers &&
        !s.authority.marches.some((m) => m.lord === o.id)
      )
        assert.deepEqual(s.officers[i], o);
    }
    assert.equal(ledger(s).start, SONG_START);
    assert.deepEqual(s.fiscal.history, []);
    assert.deepEqual(decode(JSON.stringify(s)), s);
    assert.ok(!valid({ ...s, day: s.startDay - 1 }));
  }
});

test("新局不再触发陈桥，首月纪事、税收和首次敌袭按开局日计算", () => {
  const s = newCampaign(1, 959);
  assert.equal(s.nextRaid, s.startDay + 43);
  for (let i = 1; i <= 43; i++) {
    advance(s, 1, () => 0.95);
    assert.equal(s.day, s.startDay + i);
    assert.equal(s.taxDay, i < 30 ? -1 : s.startDay + 30);
    if (i === 20) assert.equal(s.chronicle.pending?.kind, "杯酒论兵");
    assert.equal(s.event, i < 43 ? "" : "边关急报");
  }
  assert.ok(valid(s));
});

test("旧档保留后周起点与陈桥抉择", () => {
  const old = zhouCampaign(1, 959);
  old.day = SONG_START - 1;
  old.story = 3;
  old.nextRaid = 1000;
  const { startDay, ...saved } = old;
  const s = decode(JSON.stringify({ ...saved, version: 47 }));
  assert.deepEqual(s, old);
  advance(s, 1, () => 0.95);
  assert.equal(s.event, "陈桥驿变");
  assert.equal(choose(s, 0), "");
  assert.equal(s.path, "效忠后周");
  assert.equal(s.side, 0);
  assert.equal(s.startDay, 0);
  assert.deepEqual(decode(JSON.stringify(s)), s);
});

test("建宋后立储、传位、读档保留两朝的在位起点", () => {
  const s = newCampaign(1, 959);
  assert.equal(designate(s, "赵德昭"), "");
  assert.equal(teach(s, "赵德昭", 1), "");
  advance(s, 30, () => 0.95);
  assert.equal(abdicate(s, "赵德昭"), "");
  const g = decode(JSON.stringify(s));
  assert.equal(g.house.history[0].start, SONG_START);
  assert.equal(g.house.since, SONG_START + 30);
  assert.equal(g.officers[0].name, "赵德昭");
});
