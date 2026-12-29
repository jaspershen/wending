import { realmName } from "./foreign.ts";
import { brief } from "./maneuvers.ts";
import { nominate, opinions, reaction } from "./debate.ts";
import { type FieldOrder, fieldPreview, issueField } from "./field-council.ts";
import {
  type Game,
  totalArmy,
  type Timing,
  army,
  assemble,
  stagingSites,
  readyForRelief,
  fieldCounts,
  sum,
  posted,
  postedRoyal,
  localArmy,
  cityDefense,
  commandCandidates,
  choose,
  start,
  relieve,
  fmt,
  log,
  events,
  raidStrength,
  reason,
  musterPlan,
  payroll,
  rations,
  power,
  buyGrain,
  timings,
} from "./game.ts";
import { type Invasion, incoming, strengthOf } from "./invasions.ts";
import { autoMuster } from "./strategy.ts";
import { issue, siegeOrders, supplyOrder } from "./supply.ts";
import { enemyRelief } from "./opposition.ts";
import { at, cabinetSlate } from "./civil.ts";
import { briefing, decideStory } from "./chronicle.ts";
import { depot } from "./regions.ts";
import { grainPrice, grainError } from "./finance.ts";
import { retire, reductionPlan, availableGroups } from "./retirement.ts";

export type March = {
  kind: "驰援" | "攻取";
  target: number;
  owner: number;
  leader: number;
  count: number;
  local: boolean;
  timing: Timing;
  siege: number;
};
export type Order =
  | FieldOrder
  | March
  | {
      kind: "集结";
      target: number;
      owner: number;
      arrival: number;
      count: number;
      leader: number;
      local: boolean;
    }
  | { kind: "军团迎敌"; target: number; key: number }
  | { kind: "购粮"; count: number }
  | { kind: "遣散"; tier: number; count: number }
  | { kind: "裁决"; event: string; day: number; index: number }
  | { kind: "纪事"; day: number; index: number };
export type Advice = {
  seat: string;
  title: string;
  argument: string;
  order: Order;
};
export function speakers(s: Game) {
  const guests = cabinetSlate(s);
  return (seat: string) => {
    const post = at(s, seat);
    return post
      ? seat + " " + post.name
      : "参议 " + (guests.find((g) => g.seat === seat)?.name ?? seat);
  };
}
export const reserve = (s: Game) =>
  army(s) + posted(s) + postedRoyal(s) + localArmy(s);
export const eligible = (s: Game, help: boolean) =>
  commandCandidates(s, undefined, help).sort(
    (a, b) =>
      Number(a === 0) - Number(b === 0) ||
      s.officers[b].skill - s.officers[a].skill,
  );
export function dispatch(s: Game, o: March) {
  const help = o.kind === "驰援",
    c = s.cities[o.target];
  const rows = autoMuster(s, o.target, o.count, o.local);
  const plan = musterPlan(s, o.target, rows, 1000, help && !!incoming(s));
  const food = help ? 0 : s.regional ? issue(o.count) : 1200;
  const error =
    !c ||
    s.battle ||
    s.ending ||
    (help
      ? s.event !== "边关急报" ||
        s.ambush !== o.target ||
        s.raidOwner !== o.owner ||
        c.owner !== s.side
      : s.event || c.owner !== o.owner)
      ? "军情已变，请重新议事"
      : (!help && reason(s, o.target)) ||
        (!eligible(s, help).includes(o.leader) && "请选择可用主将") ||
        ((!timings.includes(o.timing) ||
          !siegeOrders.includes(o.siege) ||
          (help && o.timing !== "先到先战") ||
          ((help || !s.regional) && o.siege)) &&
          "请核对军令") ||
        ((!Number.isSafeInteger(o.count) || o.count < 1000) &&
          "至少调兵一千人") ||
        (!rows.length && "超过可调兵力") ||
        plan.error ||
        (food > s.grain && "出征粮草不足") ||
        "";
  return { rows, food, plan, error };
}
export function warningCouncil(s: Game, r: Invasion) {
  const enemy = brief(s, r).estimate,
    left = r.arrival - s.day;
  const muster = (local: boolean): Order => ({
    kind: "集结",
    target: r.target,
    owner: r.owner,
    arrival: r.arrival,
    leader: nominate(s, local ? "枢密使" : "宰相", eligible(s, false)),
    local,
    count: Math.min(
      reserve(s),
      Math.ceil((enemy * (local ? 1 : 1.6)) / 1000) * 1000,
    ),
  });
  const options: Advice[] = [
    {
      seat: "枢密使",
      title: "就近设防",
      argument: "先集结近营，免得远军未至便被迫接战。敌到时仍须下令迎战。",
      order: muster(true),
    },
    {
      seat: "宰相",
      title: "调禁军压阵",
      argument: "以禁军为先，集结重兵。兵力一经抽调，其余战线就得另寻援军。",
      order: muster(false),
    },
    {
      seat: "三司使",
      title: "备粮待敌",
      argument: "先备一旬粮，收到边关急报再决定如何迎战。",
      order: {
        kind: "购粮",
        count: Math.max(1, Math.ceil((rations(s) * 10) / grainPrice)),
      },
    },
  ];
  return {
    title: s.cities[r.target].name + "备战 · " + realmName(s, r.owner) + "将至",
    situation: "来敌 " + brief(s, r).range + " 人 · 还有 " + left + " 日抵达",
    options,
  };
}
export const reliefLegions = (s: Game) =>
  s.legions.filter(
    (a) =>
      readyForRelief(s, a) &&
      a.leader >= 0 &&
      a.banner.mission?.status !== "执行中",
  );
export function warCouncil(s: Game, target: number, help: boolean) {
  const c = s.cities[target],
    owner = help ? s.raidOwner : c.owner,
    assault = help && incoming(s);
  const enemy = help
    ? assault
      ? strengthOf(assault)
      : raidStrength(s.day, s.difficulty)
    : c.guards;
  const reinforcements = help ? 0 : enemyRelief(s, target).total;
  const n = enemy + reinforcements,
    cap = reserve(s),
    candidates = eligible(s, help);
  const force = (factor: number) =>
    Math.min(cap, Math.max(1000, Math.ceil((n * factor) / 1000) * 1000));
  const column = (factor: number, local: boolean, siege = 0): March => ({
    kind: help ? "驰援" : "攻取",
    target,
    owner,
    leader: nominate(
      s,
      siege ? "御史中丞" : local ? "枢密使" : "宰相",
      candidates,
    ),
    count: force(factor),
    local,
    timing: help || local ? "先到先战" : "会齐再战",
    siege: s.regional ? siege : 0,
  });
  const options: Advice[] = [
    {
      seat: "枢密使",
      title: help ? "就近驰援" : "轻兵抢攻",
      argument: help
        ? "近营先救，援军陆续接战。首批兵少，须防敌军集中突破。"
        : "从近营抽兵，争在敌援军前破城。先锋可能独自接战。",
      order: column(0.9, true),
    },
    {
      seat: "宰相",
      title: help ? "增调禁军" : "重兵合围",
      argument: help
        ? "先调禁军，再由各军区补足。此处可守，别处可用的援兵就少了。"
        : "集中优势兵力再打，留足余力应付援兵。沿途耗粮较多。",
      order: column(1.7, false),
    },
  ];
  if (help) {
    const waiting = reliefLegions(s).find((a) => a.city === target);
    if (waiting)
      options.unshift({
        seat: "御史中丞",
        title: "原地迎敌",
        argument: "已有军团在此待命，可保全其他军区的兵力。",
        order: { kind: "军团迎敌", target, key: waiting.banner.id },
      });
    const local = cityDefense(s, depot(s, target));
    options.push({
      seat: "三司使",
      title: "军区自守",
      argument:
        "本军区有 " +
        fmt(local) +
        " 人。就地合守可保留京师兵力，若败则防线空虚。",
      order: { kind: "裁决", event: s.event, day: s.day, index: 3 },
    });
    if (!incoming(s)?.siege)
      options.push({
        seat: "翰林学士",
        title: "募兵解围",
        argument:
          s.money >= 1800
            ? "动用库银，免调各路大军。事后余银 " +
              fmt(s.money - 1800) +
              " 两。"
            : "可免调各路军队，眼下还差 " + fmt(1800 - s.money) + " 两。",
        order: { kind: "裁决", event: s.event, day: s.day, index: 1 },
      });
  } else {
    options.push({
      seat: "三司使",
      title: "先备粮再议",
      argument: "若战事拖延，须顾及其余战线。先补半月口粮，暂缓出兵与宣战。",
      order: {
        kind: "购粮",
        count: Math.max(1, Math.ceil((rations(s) * 15) / grainPrice)),
      },
    });
    if (s.regional)
      options.push({
        seat: "御史中丞",
        title: "围而后攻",
        argument: "围城削弱守军再进攻，代价是延长战期，也给了敌军驰援的时间。",
        order: column(1.2, false, 6),
      });
  }
  return {
    title: help
      ? "救援" + c.name + " · " + realmName(s, owner) + "来袭"
      : (s.wars[owner] ? "进攻" : "宣战并进攻") +
        realmName(s, owner) +
        " · " +
        c.name,
    situation:
      (help ? "来敌 " : "守军 ") +
      fmt(enemy) +
      (help ? "" : " · 预计援兵 " + fmt(reinforcements)) +
      " · 我方留守 " +
      fmt(cap),
    options,
  };
}
export function fiscalCouncil(s: Game) {
  const food = rations(s),
    pay = payroll(s),
    cost = Math.ceil(Math.max(0, food * 30 - s.grain) / grainPrice);
  const options: Advice[] = [
    {
      seat: "三司使",
      title: "备足军粮",
      argument: cost
        ? "按当前日耗补足三十日军粮，购粮后还要留银发饷。"
        : "现粮已足一月，可再备一旬以防战事。",
      order: {
        kind: "购粮",
        count: Math.max(1, cost || Math.ceil((food * 10) / grainPrice)),
      },
    },
  ];
  for (const tier of [1, 0, 2]) {
    const n = availableGroups(s, tier)[0].max;
    if (!n) continue;
    options.push({
      seat: ["御史中丞", "枢密使", "宰相"][tier],
      title: ["裁减亲军", "精简禁军", "城防归农"][tier],
      argument: [
        "亲军饷重，裁少量即可减负，也会损失最精锐的兵力。",
        "保留亲军，减轻粮饷负担。禁军自动补员将暂停。",
        "留守城防军就地吃粮，归农只省军饷，边防也会削弱。",
      ][tier],
      order: { kind: "遣散", tier, count: Math.max(1, Math.floor(n / 10)) },
    });
  }
  return {
    title: "国库与军需",
    situation:
      "日需 " +
      fmt(pay) +
      " 两、" +
      fmt(food) +
      " 石" +
      (s.arrears ? " · 欠饷 " + fmt(s.arrears) + " 两" : ""),
    options,
  };
}
const debate: Record<string, string[]> = {
  河朔流民: [
    "赈济能安民心，军粮若紧，须尽快补仓。",
    "安置壮丁以充城防，朝廷或疑我扩军。",
  ],
  禁中密诏: [
    "让出部分禁军以消猜忌，京师兵力会削弱。",
    "留兵备战可稳军心，但得罪朝廷。",
  ],
  诸将夜宴: ["犒军可笼络诸将，须量入为出。", "少与诸将私会，以免招疑。"],
  陈桥驿变: [
    "保全后周旧部，继续受朝廷节制。",
    "趁诸将拥戴立国，须防忠诚不足者离去。",
    "只据腹地自立，宁可舍弃外围州府。",
  ],
};
export function eventCouncil(s: Game) {
  if (s.event === "边关急报") return warCouncil(s, s.ambush, true);
  const options: Advice[] = events[s.event].slice(1).map((v, index) => ({
    seat: ["宰相", "枢密使", "御史中丞"][index],
    title: v.split("｜")[0],
    argument: debate[s.event][index],
    order: { kind: "裁决", day: s.day, event: s.event, index },
  }));
  return {
    title: s.event,
    situation: "军权 " + power(s) + " · 军心 " + s.trust + " · 声望 " + s.glory,
    options,
  };
}
export function storyCouncil(s: Game) {
  const e = s.chronicle.pending!,
    info = briefing(s, e);
  const options: Advice[] = info.options.map((o, index) => ({
    seat: ["宰相", "三司使", "御史中丞"][index],
    title: o.title,
    argument: o.preview,
    order: { kind: "纪事", day: e.day, index },
  }));
  return { title: e.kind, situation: e.city + " · " + e.cause, options };
}
export const reduction = (o: { count: number; tier: number }) => ({
  site: "all",
  pause: true,
  count: o.count,
  tier: o.tier,
});
export function enact(s: Game, o: Order) {
  switch (o.kind) {
    case "督战":
      return issueField(s, o);
    case "集结": {
      const raid = s.invasions.find(
        (r) =>
          r.target === o.target &&
          r.owner === o.owner &&
          r.arrival === o.arrival,
      );
      if (
        !raid ||
        !s.wars[o.owner] ||
        !stagingSites(s, o.owner).includes(o.target)
      )
        return "敌军动向已变";
      const rows = autoMuster(s, o.target, o.count, o.local),
        plan = musterPlan(s, o.target, rows);
      if (!rows.length) return "调兵须至少一千且不能超过留守兵力";
      if (plan.routes.some((r) => r.arrival > raid.arrival))
        return "来不及集结，可减兵或改为就近调兵";
      return assemble(
        s,
        o.owner,
        o.target,
        o.leader,
        { name: "第" + s.nextLegion + "军团", deputies: [], generals: [] },
        rows,
      );
    }
    case "军团迎敌": {
      const a = reliefLegions(s).find((a) => a.banner.id === o.key);
      if (!a || s.ambush !== o.target) return "军情已变";
      return relieve(
        s,
        a.leader,
        {
          deputies: a.banner.deputies,
          generals: a.support.slice(Math.max(0, a.banner.deputies.length - 1)),
        },
        a.leader ? 2 : 0,
        [],
        o.key,
      );
    }
    case "购粮":
      return buyGrain(s, o.count);
    case "遣散":
      return retire(s, reduction(o));
    case "纪事":
      return decideStory(s, o.day, o.index);
    case "裁决":
      return s.day === o.day && s.event === o.event
        ? choose(s, o.index)
        : "议题已变";
    default: {
      const { rows, error } = dispatch(s, o);
      if (error) return error;
      if (o.kind === "驰援")
        return relieve(
          s,
          o.leader,
          { deputies: [], generals: [] },
          o.leader ? 2 : 0,
          rows,
        );
      const err = start(
        s,
        o.target,
        o.leader,
        rows,
        o.leader ? 3 : 0,
        false,
        -1,
        undefined,
        o.timing,
      );
      if (err || !o.siege) return err;
      return supplyOrder(s, o.target, { type: "围城", value: o.siege });
    }
  }
}
export function preview(s: Game, o: Order) {
  switch (o.kind) {
    case "督战":
      return fieldPreview(s, o);
    case "集结": {
      const q = musterPlan(
        s,
        o.target,
        autoMuster(s, o.target, o.count, o.local),
      );
      const days = Math.max(0, ...q.routes.map((r) => r.arrival - s.day));
      return {
        text:
          (s.officers[o.leader]?.name ?? "待选主将") +
          "率 " +
          fmt(o.count) +
          " 人，赴" +
          s.cities[o.target].name +
          "集结" +
          (days ? " · " + days + " 日到齐" : "") +
          "。集结后待旨。",
        error: enact(structuredClone(s), o),
      };
    }
    case "军团迎敌": {
      const a = reliefLegions(s).find((a) => a.banner.id === o.key);
      return {
        text: a
          ? s.officers[a.leader].name +
            "率" +
            a.banner.name +
            " " +
            fmt(sum(fieldCounts(a))) +
            " 人救援" +
            s.cities[o.target].name
          : "无待命军团",
        error: enact(structuredClone(s), o),
      };
    }
    case "购粮":
      return {
        text:
          "支出 " +
          fmt(o.count) +
          " 两，购粮 " +
          fmt(o.count * grainPrice) +
          " 石",
        error: grainError(s, o.count),
      };
    case "遣散": {
      const p = reductionPlan(s, reduction(o));
      return {
        text:
          "全国留守" +
          ["亲军", "禁军", "城防军"][o.tier] +
          "归民 " +
          fmt(o.count) +
          " 人，日省 " +
          fmt(p.cash) +
          " 两、" +
          fmt(p.grain) +
          " 石" +
          (p.pause ? "，暂停禁军自动补员" : ""),
        error: p.error,
      };
    }
    case "裁决":
      return {
        text: events[o.event][o.index + 1].replace("｜", " · "),
        error: enact(structuredClone(s), o),
      };
    case "纪事": {
      const e = s.chronicle.pending!,
        info = briefing(s, e),
        choice = info.options[o.index];
      return {
        text: choice.title + " · " + choice.preview,
        error: info.stale || choice.error,
      };
    }
    default: {
      const { food, plan, error } = dispatch(s, o),
        days = plan.routes.map((r) => r.arrival - s.day);
      const help = o.kind === "驰援";
      return {
        text:
          (s.officers[o.leader]?.name ?? "主将待定") +
          "率 " +
          fmt(o.count) +
          " 人" +
          o.kind +
          s.cities[o.target].name +
          " · " +
          (o.local ? "就近调兵" : "禁军优先") +
          " · " +
          o.timing +
          (help
            ? ""
            : (o.siege ? " · 围城 " + o.siege + " 日" : "") +
              " · 拨粮 " +
              fmt(food) +
              " 石" +
              (!s.wars[o.owner]
                ? " · 向" + realmName(s, o.owner) + "宣战"
                : "")),
        error,
        detail: error
          ? ""
          : "亲军 " +
            fmt(plan.counts[0]) +
            " · 禁军 " +
            fmt(plan.counts[1]) +
            " · 城防 " +
            fmt(plan.counts[2]) +
            (help ? "" : " · " + Math.max(...days) + " 日到齐"),
      };
    }
  }
}
// A second minister reviews the actual draft, including the player's edits.
export function review(s: Game, o: Order) {
  if (o.kind === "攻取" || o.kind === "驰援") {
    const { food, plan } = dispatch(s, o);
    const fronts = s.invasions.filter((r) => r.target !== o.target);
    if (fronts.length) {
      const left = reserve(s) - o.count,
        other = sum(fronts.map((r) => brief(s, r).estimate));
      return {
        seat: "三司使",
        text:
          "另有 " +
          fronts.length +
          " 路来敌，共 " +
          fmt(other) +
          " 人。按此案，留守可调 " +
          fmt(left) +
          " 人。" +
          (left < other ? "请为别处留兵。" : ""),
      };
    }
    const daily = rations(s, plan.counts[2]),
      days = Math.floor((s.grain - food) / Math.max(1, daily));
    const far = Math.max(...plan.routes.map((r) => r.arrival - s.day));
    return {
      seat: "三司使",
      text:
        "调兵后每日用粮 " +
        fmt(daily) +
        " 石，按此日耗，库粮可支 " +
        days +
        " 日。" +
        (days <= far + o.siege
          ? "请先补粮，以免开战前后断供。"
          : "尚未计入前线转运。"),
    };
  }
  if (o.kind === "购粮") {
    const balance = s.money - o.count - s.arrears,
      daily = payroll(s);
    if (daily)
      return {
        seat: "宰相",
        text:
          balance < daily
            ? "购粮后连一日军饷也难付清，宜少购。"
            : "扣除旧欠，余银还够发 " +
              Math.floor(balance / daily) +
              " 日军饷。",
      };
  }
  if (o.kind === "遣散")
    return {
      seat: "翰林学士",
      text:
        "此议若行，全军尚有 " +
        fmt(totalArmy(s) - o.count) +
        " 人。士兵归民后，恢复兵力须重新招募。",
    };
}
export function approve(s: Game, o: Order, who: string, edited: boolean) {
  const q = preview(s, o);
  if (q.error) return q.error;
  const votes = opinions(s, o);
  const error = enact(s, o);
  if (!error) reaction(s, votes);
  if (!error)
    log(
      s,
      "特别会议 · " +
        (edited ? "改议" : "采纳") +
        who +
        "之议，" +
        q.text +
        "。",
    );
  return error;
}
