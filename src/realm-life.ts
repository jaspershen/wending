import {
  type Game,
  available,
  clamp,
  report,
  revoltPlan,
  riseAgainstCourt,
} from "./game.ts";
import { cash, room, fiscalYear } from "./accounts.ts";
import {
  type Century,
  clans,
  note,
  enacted,
  reforms,
  troubles,
  cap100,
} from "./century.ts";
import { auditPatents, loyalty } from "./patents.ts";
import { influence } from "./politics.ts";
import { biography, inService, file, remember, contacts } from "./careers.ts";

import { assigned } from "./regions.ts";
import { chosen } from "./dynasty.ts";

export const familySides = [0, 1, 2, 3];
export const regionName = (name: string) =>
  ["太原", "忻州", "代州", "潞州", "辽州", "镇州", "大名"].includes(name)
    ? 2
    : ["成都", "渝州", "梓州", "兴元", "秦州"].includes(name)
      ? 3
      : ["金陵", "杭州", "苏州", "扬州", "洪州", "寿州"].includes(name)
        ? 1
        : 0;
export const personAge = (s: Game, p: { born: number }) =>
  Math.floor((s.day - p.born) / 360);
export const elder = (s: Game, name: string) =>
  s.century?.elders.find((r) => r.name === name);
export const canServe = (s: Game, name: string) => !elder(s, name)?.retired;
export function clerkBonus(s: Game, name: string) {
  const r = elder(s, name);
  if (!r) return 0;
  return (
    Math.min(8, Math.floor((s.day - s.century!.since) / 720)) -
    (r.ill > s.day ? 16 : 0) -
    Math.max(0, personAge(s, r) - 60)
  );
}
function pay(s: Game, n: number, k: "兴业" | "朝廷赏赐" | "赈济杂支") {
  if (s.ending || s.event || s.battle || !s.century) return "请先料理当前事务";
  if (!s.points || s.money < n || (k === "兴业" && room(s, k) < n))
    return "政令、库银或兴业预算不足";
  s.points--;
  cash(s, k, n);
  return "";
}
export function household(s: Game, k: number, act: number) {
  const h = s.century?.houses[k];
  if (!h || ![0, 1, 2].includes(act) || (h.last >= 0 && s.day < h.last + 90))
    return "每家每季只议一次";
  if (act === 0 && h.married) return "已结姻亲";
  const err = pay(s, [900, 450, 300][act], "朝廷赏赐");
  if (err) return err;
  h.last = s.day;
  if (!act) h.married = true;
  h.power = cap100(h.power + [15, 6, -14][act]);
  h.favor = cap100(h.favor + [24, 14, -18][act]);
  influence(s, familySides[k], [6, 3, -5][act]);
  if (!act) influence(s, 5, 5);
  for (const [i, o] of s.officers.entries())
    if (inService(s, i) && familyFor(s, i) === k)
      loyalty(s, o.id, [4, 2, -4][act]);
  for (const p of s.civil.posts)
    if (
      !s.officers.some((o) => o.id === p.name) &&
      p.name.charCodeAt(0) % 4 === k
    )
      loyalty(s, p.name, [4, 2, -4][act]);
  note(s, clans[k] + ["与宗室联姻", "受赐田宅", "经御史清丈"][act] + "。");
  return "";
}
export function familyFor(s: Game, i: number) {
  const z = assigned(s, i);
  return z ? regionName(s.cities[z.hub].id) || i % 4 : i % 4;
}
export function school(s: Game, j: number, city = -1) {
  const x = s.century,
    p = x?.people[j];
  if (!p || !x || personAge(s, p) >= p.life) return "人选已变";
  if (city === -1) {
    if (
      personAge(s, p) < 6 ||
      p.training >= 100 ||
      (p.last >= 0 && s.day < p.last + 90)
    )
      return "六岁入学，每季可授课一次";
    const err = pay(s, 180, "兴业");
    if (err) return err;
    p.training = cap100(p.training + (enacted(s, 2) ? 22 : 14));
    p.last = s.day;
    note(s, p.name + "受业，学识 " + p.training + "。");
  } else {
    if (
      personAge(s, p) < 18 ||
      p.training < 30 ||
      s.cities[city]?.owner !== s.side
    )
      return "须年满十八、学识三十并选本国州府";
    if (x.people.some((q) => q.service === city && q.military === p.military))
      return "本州该职已有其人";
    const err = pay(s, 200, "朝廷赏赐");
    if (err) return err;
    p.service = city;
    x.houses[p.family].power = cap100(x.houses[p.family].power + 3);
    note(
      s,
      p.name +
        "任" +
        s.cities[city].name +
        (p.military ? "守备参军" : "劝农使") +
        "。",
    );
  }
  return "";
}
export function recallScholar(s: Game, j: number) {
  const p = s.century?.people[j];
  if (!p || p.service < 0) return "此人尚未出仕";
  p.service = -1;
  note(s, p.name + "卸任归京。");
  return "";
}
export function tend(s: Game, name: string) {
  const r = elder(s, name);
  if (!r || r.ill <= s.day || r.retired) return "当前无需诊治";
  const err = pay(s, 150, "赈济杂支");
  if (err) return err;
  r.ill = 0;
  note(s, name + "康复复职。");
  return "";
}
const families = ["赵", "陆", "郭", "李"],
  given = ["元", "彦", "仲", "景", "明", "允", "承", "崇", "德", "宗"];
const prospectName = (i: number) =>
  families[i % 4] +
  given[Math.floor(i / 12)] +
  "安远宁仪正翰定平章和清文"[i % 12];
function born(s: Game, x: Century, years: number) {
  if (x.people.length >= 120) {
    const old = x.people.findIndex((p) => personAge(s, p) >= p.life);
    if (old < 0) return;
    x.people.splice(old, 1);
  }
  const n = Array.from({ length: 120 }, (_, i) => i).find(
    (i) => !x.people.some((p) => p.name === prospectName(i)),
  )!;
  const family = n % 4,
    name = prospectName(n);
  x.people.push({
    name,
    born: s.day - 360 * years,
    family,
    military: (n + Math.floor(n / 4)) % 2 === 0,
    training: years >= 16 ? 26 : years,
    last: -1,
    life: 68 + ((n * 11) % 17),
    service: -1,
  });
  if (!years) note(s, clans[family] + "添丁，取名" + name + "。");
}
export function seedPeople(s: Game) {
  const x = s.century;
  if (!x || x.people.length) return;
  for (const a of [19, 18, 13, 9, 17, 16, 12, 6]) born(s, x, a);
}
function ages(s: Game, x: Century) {
  seedPeople(s);
  const year = fiscalYear(s.day);
  if ((s.day + 180) % 360 === 0) born(s, x, 0);
  for (const p of x.people) {
    const age = personAge(s, p);
    if (p.service >= 0 && s.cities[p.service].owner !== s.side) p.service = -1;
    if (age >= p.life) {
      if (p.service >= 0) {
        report(s, p.name + "病逝，地方差遣出缺。");
        p.service = -1;
      }
      continue;
    }
    if (s.day % 90 === 0 && age >= 6 && age < 25)
      p.training = cap100(p.training + (enacted(s, 2) ? 3 : 1));
  }
  const active = new Set(s.civil.posts.map((p) => p.name));
  for (const name of active) {
    if (s.officers.some((o) => o.id === name) || elder(s, name)) continue;
    x.elders.push({
      name,
      born:
        s.day -
        (27 + ((name.charCodeAt(1) * 13 + name.charCodeAt(0)) % 27)) * 360,
      ill: 0,
      retired: 0,
      death: 0,
    });
  }
  for (const r of x.elders) {
    const years = personAge(s, r);
    if (r.retired) {
      if (!r.death && years >= 76) {
        r.death = s.day;
        note(s, r.name + "辞世，享年 " + years + " 岁。");
      }
      continue;
    }
    if (!active.has(r.name)) continue;
    if (years >= 70 && !s.politics.petition) {
      s.civil.posts = s.civil.posts.filter((p) => p.name !== r.name);
      r.retired = s.day;
      r.ill = 0;
      auditPatents(s);
      note(s, r.name + "年满七十，致仕归里。");
    } else if (
      years >= 50 &&
      (s.day / 30 + r.name.charCodeAt(0) + r.name.charCodeAt(1)) % 61 === 0
    ) {
      r.ill = s.day + 60;
      note(s, r.name + "抱病，政务能力两月内降低。");
    }
  }
  for (let i = 1; i < s.officers.length; i++) {
    if (!inService(s, i)) continue;
    const age = biography(s, i).age;
    if (age >= 75 && available(s, i) && !s.politics.petition) {
      remember(s, i, "高龄致仕");
      const p = file(s, i);
      p.status = "致仕";
      delete p.course;
      for (const { t } of contacts(s, i)) {
        t.teacher = "";
        t.next = 0;
      }
      auditPatents(s);
      note(s, s.officers[i].name + "高龄致仕。");
    } else if (
      age >= 50 &&
      (year + i * 13 + s.day / 30) % 83 === 0 &&
      !file(s, i).injury
    ) {
      remember(s, i, "因病休养");
      file(s, i).injury = s.day + 18;
      note(s, s.officers[i].name + "患病休养十八日，可延医。");
    }
  }
}
export function reform(s: Game, id: number) {
  const x = s.century;
  if (
    !x ||
    !Number.isInteger(id) ||
    !reforms[id] ||
    x.project ||
    x.policy[id] === 1
  )
    return "当前无法推行此法";
  const err = pay(s, 1800, "兴业");
  if (err) return err;
  x.project = { id, due: s.day + 90 };
  note(s, reforms[id] + "试行九十日，届时按朝局判定成败。");
  return "";
}
export function support(x: Century) {
  return (
    Math.floor(
      (x.houses.reduce((v, h) => v + h.favor, 0) / 4 + x.culture) / 2,
    ) - Math.floor(x.fatigue / 5)
  );
}
export function decision(s: Game, local: boolean, expired = false) {
  const x = s.century,
    r = x?.crisis;
  if (!x || !r) return "暂无急务";
  const c = s.cities[r.city],
    k = r.kind;
  if (!expired) {
    if (!local && k === 3 && s.grain < 5000) return "开仓需要五千石";
    const err = pay(s, local ? 100 : 1000, "赈济杂支");
    if (err) return err;
    if (!local && k === 3) s.grain -= 5000;
  }
  const m = expired ? 10 : local ? -8 : -25;
  if (k === 0) x.land = cap100(x.land + m);
  if (k === 1) x.palace = cap100(x.palace + m);
  if (k === 2) s.glory = clamp(s.glory + (expired ? -12 : local ? -3 : 3));
  if (k === 3 && expired) {
    const n = Math.floor(c.pop * 0.06);
    c.pop -= n;
    c.refugees += n;
  }
  if (k === 4 && expired) {
    const j = s.officers.findIndex((o, i) => o.loyal < 60 && revoltPlan(s, i));
    if (j > 0) riseAgainstCourt(s, j);
    else s.trust = clamp(s.trust - 12);
  }
  if (c.owner === s.side)
    c.love = clamp(c.love + (expired ? -14 : local ? -3 : 6));
  if (local) {
    const h = x.houses[regionName(c.id)];
    h.power = cap100(h.power + 8);
  }
  note(
    s,
    c.name +
      troubles[k] +
      (expired
        ? "失期，朝野震动。"
        : local
          ? "交当地大族处置。"
          : "由朝廷平定。"),
  );
  x.crisis = null;
  return "";
}
export function resolvePolicy(s: Game, x: Century) {
  if (x.project && s.day >= x.project.due) {
    const id = x.project.id,
      good = support(x) >= 40;
    x.policy[id] = good ? 1 : 2;
    x.project = null;
    if (good) {
      x.culture = cap100(x.culture + 5);
      if (id === 0) x.land = cap100(x.land - 15);
      if (id === 1) x.palace = cap100(x.palace - 10);
    } else s.glory = clamp(s.glory - 5);
    report(
      s,
      reforms[id] + (good ? "颁行天下。" : "受阻，声望 −5。改善朝局后可重试。"),
    );
  }
  if (x.crisis && s.day >= x.crisis.due) decision(s, false, true);
}
export function dynastyMonth(s: Game, x: Century) {
  ages(s, x);
  if (s.day % 90 !== 0) return;
  x.culture = cap100(
    x.culture +
      (enacted(s, 2) ? 3 : s.money > 5000 ? 1 : 0) -
      (x.fatigue >= 70 ? 2 : 0),
  );
  for (const [i, h] of x.houses.entries()) {
    const seats = x.people.filter(
      (p) => p.family === i && p.service >= 0,
    ).length;
    h.power = cap100(h.power + (h.married ? 1 : 0) + Math.min(2, seats));
    if (h.power > 70) {
      influence(s, familySides[i], 2);
      h.favor = cap100(h.favor - 2);
    }
    if (h.favor < 35)
      for (let j = 1; j < s.officers.length; j++)
        if (inService(s, j) && familyFor(s, j) === i)
          loyalty(s, s.officers[j].name, -2);
  }
  const strong = x.houses.filter((h) => h.power > 70).length;
  x.land = cap100(x.land + 1 + strong - (enacted(s, 0) ? 2 : 0));
  x.palace = cap100(
    x.palace + 1 + Number(s.civil.posts.length > 100) - (enacted(s, 1) ? 2 : 0),
  );
  if (
    s.day - x.since < 360 ||
    x.crisis ||
    !s.cities.some((c) => c.owner === s.side)
  )
    return;
  const quarter = Math.floor(s.day / 90),
    k =
      x.land >= 70
        ? 0
        : x.palace >= 70
          ? 1
          : !chosen(s) && s.house.gen > 0 && quarter % 4 === 0
            ? 2
            : x.fatigue >= 65 || strong > 1
              ? 4
              : quarter % 4 === 2
                ? 3
                : -1;
  if (k < 0) return;
  const town = s.cities
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => c.owner === s.side)
    .sort((a, b) => a.c.love - b.c.love)[0].i;
  x.crisis = { kind: k, city: town, due: s.day + 60 };
  report(
    s,
    s.cities[town].name +
      "告急 · " +
      troubles[k] +
      "，六十日内请在国策「王朝」裁定。",
  );
}
