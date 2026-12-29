import { frontierIndex } from "./frontier.ts";
import { scheduleSplit } from "./schisms.ts";
import { type Game, factions, report, log, clamp } from "./game.ts";
import { cash } from "./accounts.ts";
import { heirs, record, successor } from "./annals.ts";
import { sovereigns, foreignStaff } from "./command.ts";
import { rulerHeld } from "./captivity.ts";
import { activeIntel } from "./intel-state.ts";
import {
  type Court,
  blocs,
  court,
  dominant,
  minor,
  prince,
  title,
  onThrone,
} from "./foreign-state.ts";

export const realmName = (s: Game, id: number) => title(s, id, factions[id]);
export const monarch = (s: Game, id: number) => onThrone(s, id, sovereigns[id]);
export const alive = (s: Game, id: number) =>
  s.side === 7 && !!court(s, id) && s.cities.some((t) => t.owner === id);
export function leaders(s: Game, c: Court) {
  const general = foreignStaff(s, c.id)[0];
  const chancellor =
    [
      "",
      "崔彦修",
      "萧思谨",
      "韩文恭",
      "何承礼",
      "顾延章",
      "孙怀简",
      "",
      "",
      "卢景和",
      "邓伯安",
    ][c.id] ??
    ["杨守义", "安承志", "张行简", "石文安", "尉迟清", "南风", "安守津"][
      frontierIndex(c.id)
    ] ??
    "文臣联席";
  return [
    prince(c),
    chancellor,
    general ? s.officers[general.id].name : "诸镇联席",
  ];
}
function note(s: Game, c: Court, text: string, urgent = false) {
  const msg = realmName(s, c.id) + " · " + text;
  const z = s.foreign.news;
  z.unshift({ day: s.day, id: c.id, text: msg });
  if (z.length > 80) z.pop();
  record(s, "列国", msg);
  if (urgent) report(s, msg + " 详见「外交 → 列国朝廷」。");
  else log(s, msg);
}
// Draw seats from the strongest competing bloc, preserving exactly 100 in total.
function shift(c: Court, index: number, amount: number) {
  for (let i = 0; i < amount && c.power[index] < 100; i++) {
    const a = (index + 1) % 3,
      b = (index + 2) % 3;
    c.power[c.power[a] > c.power[b] ? a : b]--;
    c.power[index]++;
  }
}
function resetCrisis(c: Court) {
  c.crisis = "";
  c.due = 0;
}
function warning(s: Game, c: Court) {
  const high = Math.max(...c.power);
  if (
    !c.crisis &&
    (high >= 60 || (high >= 47 && c.mandate < 50) || c.mandate <= 25)
  ) {
    c.crisis = dominant(c);
    c.due = s.day + 30;
    note(
      s,
      c,
      c.crisis + "结党，谋划" + plot(c) + "。三十日内可派使干预。",
      true,
    );
  }
}
export function plot(c: Court) {
  return c.crisis === "武将"
    ? "兵变建国"
    : c.crisis === "文臣"
      ? "废立幼主"
      : "宗室夺位";
}
function succession(s: Game, c: Court, reason: string) {
  const prior = realmName(s, c.id) + "国主" + monarch(s, c.id);
  const change = c.crisis === "武将";
  const child = c.crisis === "文臣";
  c.generation++;
  if (change) c.dynasty++;
  c.since = s.day;
  c.minority = child ? s.day + 360 : 0;
  c.power = change ? [30, 30, 40] : child ? [26, 44, 30] : [40, 33, 27];
  c.mandate = change ? 54 : child ? 52 : 64;
  c.favor = Math.trunc(c.favor / 2);
  c.trend = reason;
  resetCrisis(c);
  const ruler = monarch(s, c.id);
  const message = change
    ? prior +
      "被废。诸军拥立" +
      ruler +
      "，改国号为" +
      realmName(s, c.id) +
      "，承继旧约与战事。"
    : child
      ? "宰辅废黜" + prior + "，拥立幼主" + ruler + "，摄政一年。"
      : reason === "传位"
        ? prior + "传位于" + ruler + "。"
        : "宗室迫使" + prior + "退位，改立" + ruler + "。";
  note(s, c, message, true);
  if (change || child) scheduleSplit(s, c.id);
}
export function historicalAccession(s: Game, id: number, text: string) {
  const c = court(s, id)!;
  c.since = s.day;
  c.mandate = 65;
  c.trend = "新君即位";
  s.foreign.news.unshift({ day: s.day, id, text });
  if (s.foreign.news.length > 80) s.foreign.news.pop();
}
function decide(s: Game, c: Court) {
  if (!c.crisis) return;
  if (c.power[blocs.indexOf(c.crisis)] + 35 >= c.mandate)
    succession(s, c, plot(c));
  else {
    c.trend = "国主平乱";
    c.power = [34, 33, 33];
    c.mandate = 74;
    resetCrisis(c);
    note(s, c, "国主平乱，三派重归平衡。");
  }
}
export function foreignDay(s: Game) {
  const z = s.foreign;
  if (s.side !== 7 || s.ending || z.last >= s.day) return;
  if (s.day % 30) {
    for (const c of z.courts)
      if (c.crisis && c.due <= s.day && alive(s, c.id) && !rulerHeld(s, c.id))
        decide(s, c);
    return;
  }
  const last = z.last;
  z.last = s.day;
  for (const c of z.courts) {
    const id = c.id;
    if (!alive(s, id) || rulerHeld(s, id)) continue;
    if (s.day % 90 === 0) c.favor -= Math.sign(c.favor);
    if (c.crisis) {
      if (c.due > s.day) continue;
      decide(s, c);
      continue;
    }
    if (c.minority && s.day >= c.minority) {
      c.minority = 0;
      c.mandate = Math.min(100, c.mandate + 10);
      note(s, c, monarch(s, id) + "亲政，辅臣还权。");
    }
    const heir = heirs.find((h) => h.id === id);

    // Begin reign clocks on the first simulated month in a migrated game.
    if (!c.since) c.since = s.day;
    if (
      (c.generation || !heir || successor(s, id)) &&
      s.day - c.since >= 360 * (10 + ((id + c.generation) % 7))
    ) {
      succession(s, c, "传位");
      continue;
    }
    const front = s.conflicts.find((w) => !w.result && w.enemy === id);
    const lost = s.world.news.some(
      (e) =>
        e.day >= last &&
        last >= 0 &&
        e.day < s.day &&
        ((e.b === id && e.kind === "攻克") ||
          (e.a === id && e.kind === "守住")),
    );
    const war =
      !!front ||
      s.world.relations.some(
        (r) => r.kind === "交战" && (r.a === id || r.b === id),
      );
    const defeat = lost || (!!front && front.wins > front.defeats);
    const discord = !!activeIntel(s, "反间计", id);
    // A local draw leaves the battle and world random streams untouched.
    let x =
      (s.world.seed ^
        Math.imul(id, 374761393) ^
        Math.imul(s.day, 668265263)) >>>
      0;
    x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0;
    const roll = x % 100;
    // New courts redistribute offices. Sustained defeats can still bring down a new ruler.
    const consolidate = c.generation > 0 && s.day - c.since <= 720;
    const change =
      (defeat
        ? -5
        : discord
          ? -6
          : minor(s, c)
            ? -2
            : war
              ? -1
              : roll < 24
                ? -4
                : 2) + (consolidate ? 2 : 0);
    c.mandate = clamp(c.mandate + change, 0, 100);
    // A strong ruler can check a rising faction by promoting a rival.
    if (
      c.mandate >= 70 &&
      Math.max(...c.power) >= 50 &&
      roll < 24 &&
      !discord &&
      !defeat
    ) {
      const party = dominant(c);
      shift(c, c.power.indexOf(Math.min(...c.power)), 10);
      c.mandate -= 8;
      c.trend = "制衡" + party;
      note(
        s,
        c,
        monarch(s, id) + "召见重臣，分拆" + party + "职权，君威消耗 8 点。",
      );
      continue;
    }
    const bloc = discord
      ? 0
      : consolidate && !defeat
        ? c.power.indexOf(Math.min(...c.power))
        : defeat
          ? roll < 65
            ? 1
            : 0
          : minor(s, c) && roll < 60
            ? 1
            : war && roll < 40
              ? 2
              : !war && roll < 30
                ? blocs.indexOf(dominant(c))
                : x % 3;
    shift(c, bloc, discord ? 5 : defeat ? 3 : 2);
    c.trend =
      (discord
        ? "君臣离间"
        : defeat
          ? "败报入朝"
          : consolidate
            ? "新君调任"
            : war
              ? "边事廷议"
              : minor(s, c)
                ? "辅政争权"
                : roll < 18
                  ? "朝臣争议"
                  : "朝会议政") +
      " · " +
      blocs[bloc] +
      "得势";
    warning(s, c);
  }
}
export const measures = [
  { name: "礼遇文臣", cost: 450, detail: "文臣 +12，邦交 +8。可促成主和。" },
  { name: "资助宗室", cost: 650, detail: "宗室 +15，君威 −10，邦交 +4。" },
  {
    name: "暗助武将",
    cost: 900,
    detail: "武将 +18，君威 −15，邦交 −8。或引发兵变。",
  },
  {
    name: "扶保国主",
    cost: 1200,
    detail: "立即平息危机，三派平衡，君威 +25，邦交 +10。",
  },
];
export function quote(s: Game, c: Court, i: number) {
  const intel = !!activeIntel(s, "刺探军情", c.id);
  const cost = (measures[i]?.cost ?? 0) - (intel ? 150 : 0);
  const error =
    !measures[i] || !alive(s, c.id)
      ? "该国已不宜干预"
      : rulerHeld(s, c.id)
        ? "国主被俘，朝政冻结"
        : s.ending || s.battle || s.event
          ? "请先处理当前事务"
          : i === 3 && !c.crisis
            ? "仅在危机中可用"
            : i !== 3 && c.crisis
              ? "危机中只能扶保国主"
              : i !== 3 && c.cooldown > s.day
                ? "还需 " + (c.cooldown - s.day) + " 日"
                : s.points < 1
                  ? "本旬政令已用尽"
                  : s.money < cost
                    ? "库银不足"
                    : "";
  return { cost, error, intel };
}
export function influence(s: Game, id: number, i: number) {
  const c = court(s, id);
  if (!c || !Number.isInteger(i) || i < 0 || i >= measures.length)
    return "无效决策";
  const q = quote(s, c, i);
  if (q.error) return q.error;
  cash(s, "外交军情", q.cost);
  s.points--;
  c.cooldown = s.day + 60;
  if (i === 3) {
    c.power = [34, 33, 33];
    resetCrisis(c);
  } else shift(c, [1, 0, 2][i], [12, 15, 18][i]);
  c.favor = clamp(c.favor + [8, 4, -8, 10][i], -25, 25);
  c.mandate = clamp(c.mandate + [0, -10, -15, 25][i], 0, 100);
  c.trend = "我朝" + measures[i].name;
  note(s, c, c.trend + "，支出" + q.cost + "两。");
  warning(s, c);
  return "";
}
