import {
  type Game,
  available,
  fmt,
  holdCity,
  intercept,
  links,
  relieve,
  report,
  strength,
  fieldArmy,
  objectives,
  start,
  guardsAt,
} from "./game.ts";
import { type BorderOrder, note, edictActive } from "./century.ts";
import { cash } from "./accounts.ts";
import { depot, district, bases } from "./regions.ts";
import { pressure, rescueFor, suggestions } from "./blockade.ts";
import { type Invasion, incoming } from "./invasions.ts";
import { activeIntel } from "./intel-state.ts";
import { realmName } from "./foreign.ts";
export const danger = ["安定", "紧张", "集结", "将袭", "交战"];
export const replies = ["固守三日再报", "就近驰援", "提前截击"];
export function observeCity(s: Game, i: number) {
  const x = s.century,
    c = s.cities[i];
  if (!x || !c || c.owner === s.side) return;
  x.reports = x.reports.filter((r) => r.city !== i);
  x.reports.unshift({
    city: i,
    enemy: c.owner,
    day: s.day,
    men: guardsAt(s, i),
  });
}
export function agent(s: Game, i: number) {
  const x = s.century;
  if (!x) return "请先启用新政";
  if (x.agents.includes(i)) {
    x.agents = x.agents.filter((j) => j !== i);
    x.agentsPaid = x.agentsPaid.filter((p) => p.city !== i);
    return "";
  }
  const c = s.cities[i];
  if (!c || c.owner === s.side || !activeIntel(s, "刺探军情", c.owner, c.id))
    return "需先刺探本州得手";
  if (x.agents.length >= 5) return "最多五处常驻";
  if (s.money < 120 + (edictActive(s)?.floor ?? 0))
    return "库银不足或触及留银线";
  cash(s, "外交军情", 120);
  x.agents.push(i);
  x.agentsPaid.push({ city: i, day: s.day });
  observeCity(s, i);
  note(s, c.name + "设常驻密探，首期银 120 两。");
  return "";
}
export function networkDay(s: Game) {
  const x = s.century;
  if (!x) return;
  x.reports = x.reports.filter(
    (r) => s.cities[r.city].owner === r.enemy && s.day - r.day <= 180,
  );
  x.agents = x.agents.filter((i) => {
    const r = x.reports.find((r) => r.city === i),
      c = s.cities[i];
    if (!r) {
      note(s, c.name + "易主，撤回密探。");
      return false;
    }
    const last = x.agentsPaid.find((p) => p.city === i)!;
    if (s.day >= last.day + 30) {
      if (s.money < 120 + (edictActive(s)?.floor ?? 0)) {
        report(s, c.name + "密探经费不足，停驻。");
        return false;
      }
      last.day = s.day;
      cash(s, "外交军情", 120);
    }
    if (s.day - r.day >= 5) observeCity(s, i);
    return true;
  });
  x.agentsPaid = x.agentsPaid.filter((r) => x.agents.includes(r.city));
}
export function levelAt(s: Game, i: number) {
  const c = s.cities[i];
  if (c.owner !== s.side) return -1;
  const r = s.invasions.find((a) => a.target === i);
  if (r) return r.arrival <= s.day ? 4 : 3;
  if (s.defenses.some((b) => b.target === i)) return 4;
  const near = links[i].filter(
    (j) => s.cities[j].owner !== s.side && s.truce[s.cities[j].owner] <= s.day,
  );
  if (!near.length) return 0;
  if (
    s.rivals.some((z) => z.host && near.includes(z.host.origin)) ||
    near.some((j) => s.league.members.some((m) => m.id === s.cities[j].owner))
  )
    return 2;
  return near.some(
    (j) =>
      s.wars[s.cities[j].owner] ||
      s.cities[j].guards >= 10000 ||
      s.century?.goals.some(
        (g) => g.id === s.cities[j].owner && g.target === s.side && g.way === 2,
      ),
  )
    ? 1
    : 0;
}
export function setOrder(s: Game, o: BorderOrder, remove = false) {
  const x = s.century;
  if (!x) return "请先启用新政";
  if (
    !remove &&
    (!bases(s).includes(o.hub) ||
      ![o.keep, o.cap].every(
        (n) => Number.isSafeInteger(n) && n >= 0 && n <= 1000000,
      ) ||
      ![0, 1, 2].includes(o.tactic) ||
      ![0, 1, 2].includes(o.level) ||
      (o.priority !== -1 &&
        (s.cities[o.priority]?.owner !== s.side ||
          depot(s, o.priority) !== o.hub)) ||
      (o.enemy !== -1 &&
        (o.enemy === s.side || !s.cities.some((c) => c.owner === o.enemy))))
  )
    return "请检查辖区、兵额和防御方向";
  x.orders = x.orders.filter((p) => p.hub !== o.hub);
  if (!remove) x.orders.push({ ...o });
  note(
    s,
    s.cities[o.hub].name +
      (remove ? "撤销预案" : "颁行预案 · " + replies[o.tactic]),
  );
  return "";
}
const orderFor = (s: Game, r: Invasion) =>
  s.century?.orders.find(
    (o) =>
      o.hub === depot(s, r.target) && (o.enemy === -1 || o.enemy === r.owner),
  );
function notify(s: Game, msg: string) {
  note(s, msg);
  report(s, "边防 · " + msg);
}
function respond(s: Game, r: Invasion, o: BorderOrder, early: boolean) {
  const x = s.century!,
    d = edictActive(s),
    c = s.cities[r.target];
  const key = [r.departed, r.owner, r.target, Number(early)].join("/");
  if (x.responses.includes(key) || rescueFor(s, r)) return false;
  x.responses.unshift(key);
  x.responses.length = Math.min(80, x.responses.length);
  if (o.tactic !== 0) {
    const leader = s.officers.findIndex((_, i) => i > 0 && available(s, i));
    const limit = Math.min(o.cap, d ? d.cap - fieldArmy(s) : Infinity);
    for (const option of suggestions(s, r)) {
      // Do not cancel existing corps orders or draw the Emperor's household guard.
      if (option.key !== undefined || leader < 0 || !option.rows.length)
        continue;
      const src = option.rows[0].source;
      if (src < 0) continue;
      const home = depot(s, option.origin),
        other = x.orders.find((p) => p.hub === home);
      if (
        home !== o.hub &&
        (!o.aid ||
          (other && !other.aid) ||
          s.invasions.some((a) => depot(s, a.target) === home))
      )
        continue;
      const keep =
        home === o.hub
          ? o.keep
          : (other?.keep ?? Math.ceil(strength(s, src) / 2));
      const n = Math.min(option.count, limit, strength(s, src) - keep);
      if (n < 1000 || (!early && option.days >= pressure(s, r).days)) continue;
      const rows = [{ source: src, count: n }];
      const error = early
        ? intercept(s, r.target, "正面迎击", leader, rows)
        : relieve(s, leader, { generals: [], deputies: [] }, 1, rows);
      if (!error) {
        notify(
          s,
          c.name +
            "依预案由" +
            s.officers[leader].name +
            "率" +
            s.cities[src].name +
            "兵 " +
            fmt(n) +
            (early ? " 人截击。" : " 人驰援。"),
        );
        return true;
      }
    }
    if (early) {
      notify(s, c.name + "无可及时截击的部队，抵城时再议驰援。");
      return false;
    }
  }
  if (pressure(s, r).days <= 3) {
    notify(s, c.name + "恐撑不过三日，请陛下亲裁。");
    return false;
  }
  if (!holdCity(s)) {
    notify(
      s,
      c.name + (o.tactic ? "未能调援，" : "") + "闭城固守，三日后再报。",
    );
    return true;
  }
  return false;
}
export function answerAlarm(s: Game) {
  if (!s.century || s.event !== "边关急报") return false;
  const r = incoming(s),
    o = r && orderFor(s, r);
  return !!(r && o && o.level > 0 && !r.siege && respond(s, r, o, false));
}
export function priorityOf(s: Game, r: Invasion) {
  const o = orderFor(s, r);
  return o
    ? o.level +
        3 * Number(o.priority === r.target) +
        6 * Number(edictActive(s)?.guard === r.owner)
    : 0;
}
export function patrol(s: Game) {
  const x = s.century;
  if (!x || s.ending || s.event || s.battle) return;
  x.orders = x.orders.filter(
    (o) => s.cities[o.hub].owner === s.side && depot(s, o.hub) === o.hub,
  );
  for (const r of [...s.invasions].sort(
    (a, b) => priorityOf(s, b) - priorityOf(s, a) || a.arrival - b.arrival,
  )) {
    const o = orderFor(s, r);
    if (!o || !o.level || r.arrival <= s.day) continue;
    if (o.tactic === 2 && (o.level === 2 || r.arrival - s.day <= 6))
      respond(s, r, o, true);
  }
  const d = edictActive(s);
  if (
    !d ||
    !d.attack ||
    !s.wars[d.enemy] ||
    d.last + 30 > s.day ||
    s.money < d.floor ||
    s.grain < 2400 ||
    s.invasions.length ||
    s.fronts.some((f) => s.cities[f.target].owner === d.enemy)
  )
    return;
  const leader = s.officers.findIndex((_, i) => i > 0 && available(s, i));
  if (leader < 0) return;
  for (const o of x.orders) {
    if (!o.cross || !o.level || o.enemy !== d.enemy) continue;
    const n = Math.min(
      o.cap,
      d.cap - fieldArmy(s),
      strength(s, o.hub) - o.keep,
    );
    if (n < 1000) continue;
    const i = objectives(s, d.enemy).find((i) =>
      links[i].some(
        (j) => s.cities[j].owner === s.side && depot(s, j) === o.hub,
      ),
    );
    if (i === undefined) continue;
    if (!start(s, i, leader, n, 3, false, -1, o.hub)) {
      d.last = s.day;
      notify(
        s,
        district(o.hub, s).name +
          "奉诏越境，攻" +
          realmName(s, d.enemy) +
          s.cities[i].name +
          "。",
      );
      break;
    }
  }
}
